import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { BloubFlatRig } from "./BloubFlatRig";
import { BloubPlushRig } from "./BloubPlushRig";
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
import { DEFAULT_MASCOT_SPEC, parseAvatarSource } from "./presets";
import type {
	AvatarAction,
	AvatarChannel,
	AvatarClip,
	AvatarExpression,
	AvatarMaterial,
	AvatarRenderState,
	AvatarShape,
	AvatarState,
	BotAvatarHandle,
	BotAvatarProps,
} from "./types";
import { WebGLImageRig } from "./WebGLImageRig";

const DEFAULT_IDLE: [number, number] = [8, -5];

const ANIMATED_STATES = new Set<AvatarState>([
	"thinking",
	"notify",
	"alert",
	"exclaim",
	"sleep",
	"egg",
	"hexagon",
	"play",
	"orbit",
	"burst",
	"comet",
	"swirl",
]);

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
 * ZEV 新一代 2.5D / Bloub 双材质动态头像组件（@zev/bot-avatar）。
 * - 默认渲染高级墨曜丝绒毛绒超椭圆（彻底告别旧版幼稚小狼）
 * - 支持 14 种几何形状 × 扁平矢量 / WebGL 毛绒双材质 × 8 种表情 × 11 种状态动效
 * - 支持 zev-avatar://preset/<id> 与 zev-avatar://custom?... 统一协议
 * - 支持上传普通 2D 图片直转 WebGL 64×64 球面深度网格（含眼区焦点微视差）与多层视差
 */
export const BotAvatar = forwardRef<BotAvatarHandle, BotAvatarProps>(function BotAvatar(
	{
		size = 36,
		track = "hover",
		pose,
		idle = DEFAULT_IDLE,
		expression,
		blink = "auto",
		shape,
		material,
		color,
		state,
		transition = "flip",
		focusX,
		focusY,
		frozen = false,
		src,
		layers,
		renderer = "webgl",
		depth,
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
	const [animTime, setAnimTime] = useState(0);
	const [isTransitioning, setIsTransitioning] = useState(false);

	// 统一解析头像源（显式 prop 覆盖 URI 内部参数）
	const parsed = useMemo(() => parseAvatarSource(src), [src]);
	const hasExplicitBloubProps = shape !== undefined || material !== undefined || color !== undefined;
	const hasImageCandidate =
		!hasExplicitBloubProps && (Boolean(layers?.face) || (parsed.kind === "image" && failedSource !== parsed.url));

	const activeImageUrl = layers?.face ?? (parsed.kind === "image" ? parsed.url : null);
	const effectiveDepth = depth ?? (parsed.kind === "image" ? parsed.depth : undefined) ?? 0.34;
	const effectiveFocusX = focusX ?? (parsed.kind === "image" ? parsed.focusX : undefined) ?? 0.5;
	const effectiveFocusY = focusY ?? (parsed.kind === "image" ? parsed.focusY : undefined) ?? 0.46;

	const useImageMode = Boolean(hasImageCandidate && activeImageUrl && failedSource !== activeImageUrl);
	const useWebGL = useImageMode && renderer === "webgl" && webglFallbackSource !== activeImageUrl;

	// Bloub 渲染规格
	const baseSpec = parsed.kind === "preset" || parsed.kind === "custom" ? parsed.spec : DEFAULT_MASCOT_SPEC;
	const effectiveShape: AvatarShape = shape ?? baseSpec.shape;
	const effectiveMaterial: AvatarMaterial = material ?? baseSpec.material;
	const effectiveColor: string = color ?? baseSpec.color;
	const effectiveExpression: AvatarExpression = expression ?? baseSpec.expression ?? "neutral";
	const effectiveState: AvatarState = state ?? baseSpec.state ?? "idle";

	const isStateAnimated = !useImageMode && ANIMATED_STATES.has(effectiveState) && !frozen && !reducedMotion;

	// 切换形状/材质/状态时触发柔和过渡动效
	const visualKey = useImageMode
		? `img:${activeImageUrl}`
		: `bloub:${effectiveShape}:${effectiveMaterial}:${effectiveState}`;
	const prevVisualKeyRef = useRef(visualKey);
	useEffect(() => {
		if (prevVisualKeyRef.current !== visualKey) {
			prevVisualKeyRef.current = visualKey;
			if (!frozen && !reducedMotion) {
				setIsTransitioning(true);
				const timer = window.setTimeout(() => setIsTransitioning(false), 260);
				return () => window.clearTimeout(timer);
			}
		}
	}, [visualKey, frozen, reducedMotion]);

	const initialExpr = EXPRESSION_PRESETS[effectiveExpression];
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

	// 物理仿真与动作队列的可变引用
	const configRef = useRef({
		track,
		pose,
		idle,
		expression: effectiveExpression,
		blink,
		breathing,
		reducedMotion,
		frozen,
		isStateAnimated,
		size,
	});
	useEffect(() => {
		configRef.current = {
			track,
			pose,
			idle,
			expression: effectiveExpression,
			blink,
			breathing,
			reducedMotion,
			frozen,
			isStateAnimated,
			size,
		};
		wakeRef.current();
	}, [track, pose, idle, effectiveExpression, blink, breathing, reducedMotion, frozen, isStateAnimated, size]);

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
	const prevExpressionRef = useRef(effectiveExpression);
	useEffect(() => {
		if (prevExpressionRef.current !== effectiveExpression) {
			prevExpressionRef.current = effectiveExpression;
			if (!configRef.current.reducedMotion && !configRef.current.pose && !configRef.current.frozen) {
				void startClip("blink");
			} else {
				wakeRef.current();
			}
		}
	}, [effectiveExpression, startClip]);

	// 主物理循环 + 指针追踪 + 状态时间 + 视口休眠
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
		let lastAnimCommitAt = 0;
		let elapsedAnim = 0;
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
				if (
					visibleRef.current &&
					!document.hidden &&
					cfg.blink !== "off" &&
					!cfg.pose &&
					!cfg.reducedMotion &&
					!cfg.frozen
				) {
					void startClip("blink").then(() => {
						if (Math.random() < 0.18 && visibleRef.current && !document.hidden) {
							window.setTimeout(() => {
								if (visibleRef.current && !document.hidden && !configRef.current.frozen) {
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

			// 冻结模式下仅确保表情与目标位姿静止收敛，随即停止 rAF
			if (cfg.frozen) {
				running = false;
				rafId = null;
				return;
			}

			if (cfg.isStateAnimated) {
				elapsedAnim += dt;
				if (lastAnimCommitAt === 0 || now - lastAnimCommitAt >= 33) {
					lastAnimCommitAt = now;
					setAnimTime(elapsedAnim);
				}
			}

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
				if (changed || (!isPureBreathingIdle && !springsSettled)) {
					Object.assign(lastCommitted, nextState);
					lastCommitAt = now;
					setRenderState(nextState);
				}
			}

			if (springsSettled && !isBreathingActive && !cfg.isStateAnimated) {
				running = false;
				rafId = null;
				return;
			}

			rafId = window.requestAnimationFrame(step);
		};

		const wake = () => {
			if (running || !visibleRef.current || document.hidden || configRef.current.frozen) return;
			running = true;
			lastTime = performance.now();
			rafId = window.requestAnimationFrame(step);
		};

		wakeRef.current = wake;

		const zone = configRef.current.track === "hover" ? (node.closest<HTMLElement>("[data-bot-zone]") ?? node) : null;

		const onPointerMove = (e: PointerEvent) => {
			if (configRef.current.frozen) return;
			pointerRef.current = { active: true, x: e.clientX, y: e.clientY };
			wake();
		};
		const onPointerLeave = () => {
			pointerRef.current.active = false;
			wake();
		};

		if (track === "page") {
			window.addEventListener("pointermove", onPointerMove, { passive: true });
			document.addEventListener("pointerleave", onPointerLeave);
		} else if (zone) {
			zone.addEventListener("pointermove", onPointerMove, { passive: true });
			zone.addEventListener("pointerleave", onPointerLeave);
		}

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
				window.removeEventListener("pointermove", onPointerMove);
				document.removeEventListener("pointerleave", onPointerLeave);
			} else if (zone) {
				zone.removeEventListener("pointermove", onPointerMove);
				zone.removeEventListener("pointerleave", onPointerLeave);
			}
			actionClipRef.current?.resolve();
			blinkClipRef.current?.resolve();
			actionClipRef.current = null;
			blinkClipRef.current = null;
		};
	}, [track, startClip]);

	// 柔和切换过渡样式
	const transitionTransform = isTransitioning
		? transition === "flip"
			? "perspective(240px) rotateY(16deg) scale(0.92)"
			: transition === "morph"
				? "scale(0.9, 1.06)"
				: "scale(0.86)"
		: "none";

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
				transform: transitionTransform,
				transition: reducedMotion ? undefined : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
				...style,
			}}
		>
			{useWebGL && activeImageUrl ? (
				<WebGLImageRig
					state={renderState}
					size={size}
					depth={effectiveDepth}
					focusX={effectiveFocusX}
					focusY={effectiveFocusY}
					src={activeImageUrl}
					layers={layers}
					alt={alt}
					onWebGLFallback={() => {
						if (activeImageUrl) {
							setWebglFallbackSource(activeImageUrl);
						}
					}}
				/>
			) : useImageMode && activeImageUrl ? (
				<LayeredImageRig
					state={renderState}
					src={activeImageUrl}
					layers={layers}
					alt={alt}
					onError={() => {
						if (fallbackToMascot && activeImageUrl) {
							setFailedSource(activeImageUrl);
						}
					}}
				/>
			) : effectiveMaterial === "plush" ? (
				<BloubPlushRig
					state={renderState}
					size={size}
					shape={effectiveShape}
					color={effectiveColor}
					expression={effectiveExpression}
					stateType={effectiveState}
					animTime={animTime}
					alt={alt}
				/>
			) : (
				<BloubFlatRig
					state={renderState}
					size={size}
					shape={effectiveShape}
					color={effectiveColor}
					expression={effectiveExpression}
					stateType={effectiveState}
					animTime={animTime}
					alt={alt}
				/>
			)}
		</div>
	);
});
