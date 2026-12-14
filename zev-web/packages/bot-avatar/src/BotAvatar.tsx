import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { LayeredImageRig } from "./LayeredImageRig";
import {
	type ActiveClip,
	BUILTIN_CLIPS,
	clamp,
	EXPRESSION_PRESETS,
	getClipDuration,
	pointerToGaze,
	type SpringValue,
	sampleClipTrack,
	stepSpring,
} from "./physics";
import type {
	AvatarAction,
	AvatarChannel,
	AvatarClip,
	AvatarRenderState,
	BotAvatarHandle,
	BotAvatarProps,
} from "./types";
import { WebGLImageRig } from "./WebGLImageRig";
import { ZevWolfRig } from "./ZevWolfRig";

const DEFAULT_IDLE: [number, number] = [10, -7];

function createInitialRenderState(idle: [number, number], lid: number, bend: number, cut: number): AvatarRenderState {
	return {
		headYaw: idle[0],
		headPitch: idle[1],
		headRoll: 0,
		eyeYaw: idle[0],
		eyePitch: idle[1],
		hairLagX: 0,
		hairLagY: 0,
		lid,
		bend,
		cut,
		offsetX: 0,
		offsetY: 0,
		squashY: 0,
	};
}

/**
 * ZEV 自主实现的 2.5D 伪 3D 动态头像组件（@zev/bot-avatar）。
 * - 眼睛先看向鼠标，头部随后弹性跟上，前发/耳羽具备惯性回弹
 * - 内置 ZEV 莫兰迪墨韵小狼矢量角色，亦支持单图/四层自定义图片
 * - 离开视口或页面隐藏时自动休眠 RAF，完整兼容 prefers-reduced-motion
 */
export const BotAvatar = forwardRef<BotAvatarHandle, BotAvatarProps>(function BotAvatar(
	{
		size = 36,
		track = "hover",
		pose,
		idle = DEFAULT_IDLE,
		expression = "neutral",
		blink = "auto",
		src,
		layers,
		renderer = "webgl",
		depth = 0.34,
		alt = "Bot Avatar",
		fallbackToMascot = true,
		breathing = true,
		className,
		style,
	},
	ref,
) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [failedSource, setFailedSource] = useState<string | null>(null);
	const [webglFallbackSource, setWebglFallbackSource] = useState<string | null>(null);
	const [reducedMotion, setReducedMotion] = useState(false);

	const initialExpr = EXPRESSION_PRESETS[expression];
	const initialGaze = pose ?? idle;
	const [renderState, setRenderState] = useState<AvatarRenderState>(() =>
		createInitialRenderState(initialGaze, initialExpr.lid, initialExpr.bend, initialExpr.cut),
	);

	// 监听系统减少动态效果偏好
	useEffect(() => {
		if (typeof window === "undefined" || !window.matchMedia) return;
		const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReducedMotion(mq.matches);
		const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
		mq.addEventListener("change", onChange);
		return () => mq.removeEventListener("change", onChange);
	}, []);

	// 物理仿真与动作队列的可变引用（避免高频 React re-render 破坏闭包）
	const configRef = useRef({ track, pose, idle, expression, blink, breathing, reducedMotion, size });
	useEffect(() => {
		configRef.current = { track, pose, idle, expression, blink, breathing, reducedMotion, size };
		wakeRef.current();
	}, [track, pose, idle, expression, blink, breathing, reducedMotion, size]);

	const pointerRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
	const visibleRef = useRef(true);
	const actionClipRef = useRef<ActiveClip | null>(null);
	const blinkClipRef = useRef<ActiveClip | null>(null);
	const currentChannelsRef = useRef<Record<AvatarChannel, number>>({
		lid: initialExpr.lid,
		bend: initialExpr.bend,
		cut: initialExpr.cut,
		yaw: 0,
		pitch: 0,
		roll: 0,
		x: 0,
		y: 0,
		sy: 0,
	});
	const wakeRef = useRef<() => void>(() => {});

	const startClip = useCallback((input: AvatarAction | AvatarClip): Promise<void> => {
		const clip = typeof input === "string" ? BUILTIN_CLIPS[input] : input;
		if (!clip) return Promise.resolve();

		return new Promise<void>((resolve) => {
			const slot = clip.layer === "blink" ? blinkClipRef : actionClipRef;
			if (slot.current) {
				slot.current.resolve();
			}
			slot.current = {
				clip,
				elapsed: 0,
				duration: getClipDuration(clip),
				fromValues: { ...currentChannelsRef.current },
				resolve,
			};
			wakeRef.current();
		});
	}, []);

	useImperativeHandle(
		ref,
		() => ({
			play: startClip,
			blink: () => startClip("blink"),
		}),
		[startClip],
	);

	// 切换表情时通过一次轻眨眼平滑过渡
	const prevExpressionRef = useRef(expression);
	useEffect(() => {
		if (prevExpressionRef.current !== expression) {
			prevExpressionRef.current = expression;
			if (!configRef.current.reducedMotion && !configRef.current.pose) {
				void startClip("blink");
			} else {
				wakeRef.current();
			}
		}
	}, [expression, startClip]);

	// 主物理循环 + 指针追踪 + 视口休眠
	useEffect(() => {
		if (typeof window === "undefined") return;
		const node = containerRef.current;
		if (!node) return;

		const initGaze = configRef.current.pose ?? configRef.current.idle;
		const headYaw: SpringValue = { value: initGaze[0], velocity: 0 };
		const headPitch: SpringValue = { value: initGaze[1], velocity: 0 };
		const eyeYaw: SpringValue = { value: initGaze[0], velocity: 0 };
		const eyePitch: SpringValue = { value: initGaze[1], velocity: 0 };
		const hairLagX: SpringValue = { value: 0, velocity: 0 };
		const hairLagY: SpringValue = { value: 0, velocity: 0 };
		const exprLid: SpringValue = { value: EXPRESSION_PRESETS[configRef.current.expression].lid, velocity: 0 };
		const exprBend: SpringValue = { value: EXPRESSION_PRESETS[configRef.current.expression].bend, velocity: 0 };
		const exprCut: SpringValue = { value: EXPRESSION_PRESETS[configRef.current.expression].cut, velocity: 0 };

		let rafId: number | null = null;
		let lastTime = performance.now();
		let blinkTimer: number | null = null;
		let running = false;
		let lastCommitAt = 0;
		let lastRectMeasureAt = 0;
		const rectCache = {
			left: 0,
			top: 0,
			width: configRef.current.size,
			height: configRef.current.size,
			dirty: true,
		};
		const lastCommitted: AvatarRenderState = createInitialRenderState(
			initGaze,
			exprLid.value,
			exprBend.value,
			exprCut.value,
		);

		const readRect = (now: number) => {
			if (rectCache.dirty && (lastRectMeasureAt === 0 || now - lastRectMeasureAt >= 250)) {
				const r = node.getBoundingClientRect();
				rectCache.left = r.left;
				rectCache.top = r.top;
				rectCache.width = r.width || configRef.current.size;
				rectCache.height = r.height || configRef.current.size;
				rectCache.dirty = false;
				lastRectMeasureAt = now;
			}
			return rectCache;
		};

		const markRectDirty = () => {
			rectCache.dirty = true;
		};

		const scheduleNextBlink = () => {
			if (blinkTimer !== null) window.clearTimeout(blinkTimer);
			const delayMs = 2400 + Math.random() * 3800;
			blinkTimer = window.setTimeout(() => {
				const cfg = configRef.current;
				if (visibleRef.current && !document.hidden && cfg.blink !== "off" && !cfg.pose && !cfg.reducedMotion) {
					void startClip("blink").then(() => {
						// 18% 概率自然连眨两下
						if (Math.random() < 0.18 && visibleRef.current && !document.hidden) {
							window.setTimeout(() => {
								if (visibleRef.current && !document.hidden) {
									void startClip("blink");
								}
							}, 140);
						}
					});
				}
				scheduleNextBlink();
			}, delayMs);
		};

		const step = (now: number) => {
			if (!visibleRef.current || document.hidden) {
				running = false;
				rafId = null;
				return;
			}

			const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
			lastTime = now;

			const cfg = configRef.current;
			const preset = EXPRESSION_PRESETS[cfg.expression];

			// 1. 计算目标视线 [yaw, pitch]
			let targetYaw = cfg.idle[0];
			let targetPitch = cfg.idle[1];
			if (cfg.pose) {
				targetYaw = cfg.pose[0];
				targetPitch = cfg.pose[1];
			} else if (pointerRef.current.active && !cfg.reducedMotion) {
				const rect = readRect(now);
				const cx = rect.left + rect.width / 2;
				const cy = rect.top + rect.height / 2;
				const radius =
					cfg.track === "page"
						? Math.max(220, Math.min(window.innerWidth, window.innerHeight) * 0.35)
						: Math.max(96, rect.width * 2.6);
				const [gy, gp] = pointerToGaze(pointerRef.current.x - cx, pointerRef.current.y - cy, radius);
				targetYaw = gy;
				targetPitch = gp;
			}

			// 2. 弹簧步进：眼睛高刚度迅速锁定，头部低刚度优雅跟随
			const goalHeadYaw = cfg.reducedMotion ? targetYaw * 0.25 : targetYaw * 0.82;
			const goalHeadPitch = cfg.reducedMotion ? targetPitch * 0.25 : targetPitch * 0.78;
			const goalEyeYaw = cfg.reducedMotion ? targetYaw * 0.45 : targetYaw;
			const goalEyePitch = cfg.reducedMotion ? targetPitch * 0.45 : targetPitch;

			const prevHeadYaw = headYaw.value;
			const prevHeadPitch = headPitch.value;

			if (cfg.reducedMotion) {
				headYaw.value = goalHeadYaw;
				headPitch.value = goalHeadPitch;
				eyeYaw.value = goalEyeYaw;
				eyePitch.value = goalEyePitch;
				headYaw.velocity = 0;
				headPitch.velocity = 0;
				eyeYaw.velocity = 0;
				eyePitch.velocity = 0;
				hairLagX.value = 0;
				hairLagY.value = 0;
				hairLagX.velocity = 0;
				hairLagY.velocity = 0;
			} else {
				stepSpring(eyeYaw, goalEyeYaw, 210, 22, dt);
				stepSpring(eyePitch, goalEyePitch, 210, 22, dt);
				stepSpring(headYaw, goalHeadYaw, 72, 13.5, dt);
				stepSpring(headPitch, goalHeadPitch, 72, 13.5, dt);

				// 前发滞后惯性（根据头部角速度反推摆动）
				const headVelX = (headYaw.value - prevHeadYaw) / dt;
				const headVelY = (headPitch.value - prevHeadPitch) / dt;
				stepSpring(hairLagX, clamp(-headVelX * 0.028, -2.6, 2.6), 95, 11, dt);
				stepSpring(hairLagY, clamp(-headVelY * 0.022, -1.8, 1.8), 95, 11, dt);
			}

			// 表情平滑过渡
			if (cfg.reducedMotion) {
				exprLid.value = preset.lid;
				exprBend.value = preset.bend;
				exprCut.value = preset.cut;
				exprLid.velocity = 0;
				exprBend.velocity = 0;
				exprCut.velocity = 0;
			} else {
				stepSpring(exprLid, preset.lid, 160, 20, dt);
				stepSpring(exprBend, preset.bend, 150, 19, dt);
				stepSpring(exprCut, preset.cut, 150, 19, dt);
			}

			// 3. 采样关键帧动作与眨眼层
			const baseChannels: Record<AvatarChannel, number> = {
				lid: exprLid.value,
				bend: exprBend.value,
				cut: exprCut.value,
				yaw: 0,
				pitch: 0,
				roll: 0,
				x: 0,
				y: 0,
				sy: 0,
			};

			const sampled: Record<AvatarChannel, number> = { ...baseChannels };

			const advanceSlot = (slot: { current: ActiveClip | null }) => {
				const active = slot.current;
				if (!active) return;
				active.elapsed += dt;
				for (const [ch, keys] of Object.entries(active.clip.tracks)) {
					if (!keys) continue;
					const channel = ch as AvatarChannel;
					const val = sampleClipTrack(keys, active.elapsed, channel, baseChannels, active.fromValues);
					if (channel === "lid" || channel === "bend" || channel === "cut") {
						sampled[channel] = val;
					} else if (!cfg.reducedMotion) {
						sampled[channel] += val;
					}
				}
				if (active.elapsed >= active.duration) {
					slot.current = null;
					active.resolve();
				}
			};

			advanceSlot(actionClipRef);
			advanceSlot(blinkClipRef);

			currentChannelsRef.current = sampled;

			// 4. 克制呼吸微动效
			const isBreathingActive = cfg.breathing && !cfg.reducedMotion && !cfg.pose;
			const breathY = isBreathingActive ? Math.sin(now * 0.0022) * 0.012 : 0;

			// 判断物理弹簧与动作是否均已收敛
			const springsSettled =
				!actionClipRef.current &&
				!blinkClipRef.current &&
				Math.abs(headYaw.value - goalHeadYaw) < 0.08 &&
				Math.abs(headPitch.value - goalHeadPitch) < 0.08 &&
				Math.abs(eyeYaw.value - goalEyeYaw) < 0.08 &&
				Math.abs(eyePitch.value - goalEyePitch) < 0.08 &&
				Math.abs(headYaw.velocity) < 0.1 &&
				Math.abs(eyeYaw.velocity) < 0.1 &&
				Math.abs(hairLagX.value) < 0.02 &&
				Math.abs(hairLagY.value) < 0.02 &&
				Math.abs(exprLid.value - preset.lid) < 0.01 &&
				Math.abs(exprBend.value - preset.bend) < 0.01 &&
				Math.abs(exprCut.value - preset.cut) < 0.01;

			const nextState: AvatarRenderState = {
				headYaw: clamp(headYaw.value + sampled.yaw, -28, 28),
				headPitch: clamp(headPitch.value + sampled.pitch, -20, 20),
				headRoll: clamp(sampled.roll + headYaw.value * 0.14, -14, 14),
				eyeYaw: clamp(eyeYaw.value + sampled.yaw * 0.5, -28, 28),
				eyePitch: clamp(eyePitch.value + sampled.pitch * 0.5, -20, 20),
				hairLagX: hairLagX.value,
				hairLagY: hairLagY.value,
				lid: clamp(sampled.lid, 0, 1),
				bend: clamp(sampled.bend, 0, 1),
				cut: clamp(sampled.cut, 0, 1),
				offsetX: sampled.x,
				offsetY: sampled.y + breathY,
				squashY: sampled.sy,
			};

			// 仅剩缓慢正弦呼吸稳态时降频至 ~20FPS 提交 React 状态；指针/动作/弹簧收敛阶段维持 60FPS
			const isPureBreathingIdle = springsSettled && isBreathingActive;
			const shouldThrottleCommit = isPureBreathingIdle && lastCommitAt > 0 && now - lastCommitAt < 50;

			if (!shouldThrottleCommit) {
				const changed =
					Math.abs(nextState.headYaw - lastCommitted.headYaw) >= 0.0008 ||
					Math.abs(nextState.headPitch - lastCommitted.headPitch) >= 0.0008 ||
					Math.abs(nextState.headRoll - lastCommitted.headRoll) >= 0.0008 ||
					Math.abs(nextState.eyeYaw - lastCommitted.eyeYaw) >= 0.0008 ||
					Math.abs(nextState.eyePitch - lastCommitted.eyePitch) >= 0.0008 ||
					Math.abs(nextState.hairLagX - lastCommitted.hairLagX) >= 0.0008 ||
					Math.abs(nextState.hairLagY - lastCommitted.hairLagY) >= 0.0008 ||
					Math.abs(nextState.lid - lastCommitted.lid) >= 0.0008 ||
					Math.abs(nextState.bend - lastCommitted.bend) >= 0.0008 ||
					Math.abs(nextState.cut - lastCommitted.cut) >= 0.0008 ||
					Math.abs(nextState.offsetX - lastCommitted.offsetX) >= 0.0004 ||
					Math.abs(nextState.offsetY - lastCommitted.offsetY) >= 0.0004 ||
					Math.abs(nextState.squashY - lastCommitted.squashY) >= 0.0008;
				if (changed || !isPureBreathingIdle) {
					Object.assign(lastCommitted, nextState);
					lastCommitAt = now;
					setRenderState(nextState);
				}
			}

			if (springsSettled && !isBreathingActive) {
				running = false;
				rafId = null;
				return;
			}

			rafId = window.requestAnimationFrame(step);
		};

		const wake = () => {
			if (running || !visibleRef.current || document.hidden) return;
			running = true;
			lastTime = performance.now();
			rafId = window.requestAnimationFrame(step);
		};

		wakeRef.current = wake;

		// 指针事件绑定
		const zone = configRef.current.track === "hover" ? (node.closest<HTMLElement>("[data-bot-zone]") ?? node) : null;

		const onPagePointerMove = (e: PointerEvent) => {
			pointerRef.current = { active: true, x: e.clientX, y: e.clientY };
			wake();
		};
		const onPagePointerLeave = () => {
			pointerRef.current.active = false;
			wake();
		};
		const onZonePointerMove = (e: PointerEvent) => {
			pointerRef.current = { active: true, x: e.clientX, y: e.clientY };
			wake();
		};
		const onZonePointerLeave = () => {
			pointerRef.current.active = false;
			wake();
		};

		if (track === "page") {
			window.addEventListener("pointermove", onPagePointerMove, { passive: true });
			document.addEventListener("pointerleave", onPagePointerLeave);
		} else if (zone) {
			zone.addEventListener("pointermove", onZonePointerMove, { passive: true });
			zone.addEventListener("pointerleave", onZonePointerLeave);
		}

		// 视口与标签页可见性监听（不可见时自动休眠）
		const observer =
			typeof IntersectionObserver !== "undefined"
				? new IntersectionObserver(
						(entries) => {
							const entry = entries[0];
							if (!entry) return;
							visibleRef.current = entry.isIntersecting;
							if (entry.isIntersecting) wake();
						},
						{ threshold: 0.05 },
					)
				: null;
		observer?.observe(node);

		const resizeObserver =
			typeof ResizeObserver !== "undefined"
				? new ResizeObserver(() => {
						markRectDirty();
					})
				: null;
		resizeObserver?.observe(node);
		window.addEventListener("resize", markRectDirty, { passive: true });
		window.addEventListener("scroll", markRectDirty, { capture: true, passive: true });

		const onVisibilityChange = () => {
			if (!document.hidden && visibleRef.current) {
				wake();
			}
		};
		document.addEventListener("visibilitychange", onVisibilityChange);

		scheduleNextBlink();
		wake();

		return () => {
			if (rafId !== null) window.cancelAnimationFrame(rafId);
			if (blinkTimer !== null) window.clearTimeout(blinkTimer);
			observer?.disconnect();
			resizeObserver?.disconnect();
			window.removeEventListener("resize", markRectDirty);
			window.removeEventListener("scroll", markRectDirty, { capture: true });
			document.removeEventListener("visibilitychange", onVisibilityChange);
			if (track === "page") {
				window.removeEventListener("pointermove", onPagePointerMove);
				document.removeEventListener("pointerleave", onPagePointerLeave);
			} else if (zone) {
				zone.removeEventListener("pointermove", onZonePointerMove);
				zone.removeEventListener("pointerleave", onZonePointerLeave);
			}
			actionClipRef.current?.resolve();
			blinkClipRef.current?.resolve();
			actionClipRef.current = null;
			blinkClipRef.current = null;
		};
	}, [track, startClip]);

	const activeImageSource = layers?.face ?? src ?? null;
	const useImageMode = Boolean(activeImageSource && failedSource !== activeImageSource);
	const useWebGL = useImageMode && renderer === "webgl" && webglFallbackSource !== activeImageSource;

	return (
		<div
			ref={containerRef}
			className={className}
			style={{
				width: size,
				height: size,
				position: "relative",
				display: "inline-flex",
				alignItems: "center",
				justifyContent: "center",
				borderRadius: "9999px",
				flexShrink: 0,
				...style,
			}}
		>
			{useWebGL ? (
				<WebGLImageRig
					state={renderState}
					size={size}
					depth={depth}
					src={src}
					layers={layers}
					alt={alt}
					onWebGLFallback={() => {
						if (activeImageSource) {
							setWebglFallbackSource(activeImageSource);
						}
					}}
				/>
			) : useImageMode ? (
				<LayeredImageRig
					state={renderState}
					src={src}
					layers={layers}
					alt={alt}
					onError={() => {
						if (fallbackToMascot && activeImageSource) {
							setFailedSource(activeImageSource);
						}
					}}
				/>
			) : (
				<ZevWolfRig state={renderState} size={size} alt={alt} />
			)}
		</div>
	);
});
