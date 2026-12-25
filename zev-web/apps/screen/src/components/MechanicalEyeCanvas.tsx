import { useEffect, useRef } from "react";
import type { PanelId } from "../data/useTelemetry";

interface MechanicalEyeCanvasProps {
	themeAccentRgb: string;
	loadFactor: number;
	focusTarget: PanelId | null;
	scanEpoch: number;
	onTriggerScan: () => void;
}

const TARGET_GAZE_OFFSETS: Record<PanelId, [number, number]> = {
	pending: [-0.72, -0.58],
	"problems-kpi": [-0.42, -0.62],
	"since-upgrade": [-0.14, -0.64],
	"owner-update": [0.16, -0.64],
	"disk-usage": [0.44, -0.62],
	"before-update": [0.74, -0.58],
	cpu: [-0.88, -0.26],
	ram: [-0.88, 0.28],
	gpu: [0.88, -0.26],
	net: [0.88, 0.28],
	updates: [-0.62, 0.66],
	problems: [0.0, 0.68],
	events: [0.62, 0.66],
};

interface NebulaLobe {
	angle: number;
	dist: number;
	radius: number;
	speed: number;
	alpha: number;
}

const NEBULA_LOBES: NebulaLobe[] = Array.from({ length: 18 }, (_, i) => ({
	angle: (i / 18) * Math.PI * 2,
	dist: 0.72 + (i % 3) * 0.11,
	radius: 0.24 + (i % 4) * 0.06,
	speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 5) * 0.09),
	alpha: 0.18 + (i % 3) * 0.1,
}));

/**
 * 复刻并升级截图中央「可动机械之眼」60FPS Canvas 引擎：
 * - 杏仁双层高光眼睑 + 精密分度外刻度
 * - 4 层反向微旋机械光学环与弧形游标
 * - 动态呼吸的星云等离子虹膜（随大屏 7 套主题色实时同步）
 * - 鼠标注视弹簧追踪 + 聚焦面板自动转睛 + 自然周期眨眼 + 点击/按 r 触发雷达扫描脉冲
 */
export function MechanicalEyeCanvas({
	themeAccentRgb,
	loadFactor,
	focusTarget,
	scanEpoch,
	onTriggerScan,
}: MechanicalEyeCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const sizeRef = useRef<{ w: number; h: number }>({ w: 480, h: 320 });
	const accentRef = useRef(themeAccentRgb);
	const loadRef = useRef(loadFactor);
	const focusRef = useRef<PanelId | null>(focusTarget);

	const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
	const gazeRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
	const pulseRef = useRef<number>(1);
	const blinkRef = useRef<{ phase: number; nextAt: number }>({ phase: 0, nextAt: 4200 });

	useEffect(() => {
		accentRef.current = themeAccentRgb;
	}, [themeAccentRgb]);

	useEffect(() => {
		loadRef.current = loadFactor;
	}, [loadFactor]);

	useEffect(() => {
		focusRef.current = focusTarget;
	}, [focusTarget]);

	useEffect(() => {
		if (scanEpoch > 0) {
			pulseRef.current = 0;
		}
	}, [scanEpoch]);

	useEffect(() => {
		const onMove = (e: PointerEvent) => {
			const w = window.innerWidth || 1;
			const h = window.innerHeight || 1;
			pointerRef.current = {
				x: ((e.clientX / w) * 2 - 1) * 1.15,
				y: ((e.clientY / h) * 2 - 1) * 1.15,
				active: true,
			};
		};
		const onLeave = () => {
			pointerRef.current.active = false;
		};
		window.addEventListener("pointermove", onMove, { passive: true });
		window.addEventListener("pointerleave", onLeave);
		return () => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerleave", onLeave);
		};
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

		const resize = (width: number, height: number) => {
			if (width <= 0 || height <= 0) return;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			sizeRef.current = { w: width, h: height };
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};

		const ro = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (rect) resize(rect.width, rect.height);
		});
		ro.observe(canvas);

		const drawFrame = (nowMs: number, dt: number) => {
			const { w, h } = sizeRef.current;
			if (w <= 0 || h <= 0) return;
			const rgb = accentRef.current;
			const loadBoost = 1 + Math.max(0, Math.min(1, loadRef.current)) * 0.7;
			const t = nowMs * 0.001;

			// 目标视线（优先响应聚焦/悬停面板，其次平滑追踪鼠标）
			let targetX = 0;
			let targetY = 0;
			if (focusRef.current) {
				[targetX, targetY] = TARGET_GAZE_OFFSETS[focusRef.current];
			} else if (pointerRef.current.active) {
				targetX = pointerRef.current.x;
				targetY = pointerRef.current.y;
			} else if (!reduce) {
				targetX = Math.sin(t * 0.43) * 0.24;
				targetY = Math.cos(t * 0.31) * 0.12;
			}

			// 限制在舒适的椭圆形眼眶运动范围内
			const smooth = reduce ? 1 : Math.min(1, dt * 6.5);
			gazeRef.current.x += (targetX - gazeRef.current.x) * smooth;
			gazeRef.current.y += (targetY - gazeRef.current.y) * smooth;

			// 眨眼状态机（每隔 5-9s 自然轻眨一次）
			let blinkAmount = 0;
			if (!reduce) {
				if (nowMs >= blinkRef.current.nextAt && blinkRef.current.phase === 0) {
					blinkRef.current.phase = 0.001;
				}
				if (blinkRef.current.phase > 0) {
					blinkRef.current.phase += dt * 4.4;
					if (blinkRef.current.phase >= 1) {
						blinkRef.current.phase = 0;
						blinkRef.current.nextAt = nowMs + 5000 + Math.random() * 4200;
					} else {
						blinkAmount = Math.sin(blinkRef.current.phase * Math.PI);
					}
				}
			}

			// 雷达脉冲扫描波
			if (pulseRef.current < 1) {
				pulseRef.current = reduce ? 1 : Math.min(1, pulseRef.current + dt * 0.88);
			}

			ctx.clearRect(0, 0, w, h);
			const cx = w * 0.5;
			const cy = h * 0.5;
			const eyeHalfW = Math.min(w * 0.46, h * 0.82, 270);
			const eyeMaxHalfH = eyeHalfW * 0.52;
			const eyeHalfH = eyeMaxHalfH * (1 - blinkAmount * 0.92);
			const irisR = eyeMaxHalfH * 0.83;

			// 背景深邃柔光辉晕
			const ambient = ctx.createRadialGradient(cx, cy, irisR * 0.25, cx, cy, eyeHalfW * 1.15);
			ambient.addColorStop(0, `rgba(${rgb}, 0.12)`);
			ambient.addColorStop(0.55, `rgba(${rgb}, 0.04)`);
			ambient.addColorStop(1, `rgba(${rgb}, 0)`);
			ctx.fillStyle = ambient;
			ctx.beginPath();
			ctx.arc(cx, cy, eyeHalfW * 1.15, 0, Math.PI * 2);
			ctx.fill();

			// 扫描雷达波环
			if (pulseRef.current < 1) {
				const p = pulseRef.current;
				const pr = irisR * (0.4 + p * 2.1);
				ctx.save();
				ctx.strokeStyle = `rgba(${rgb}, ${(1 - p) * 0.72})`;
				ctx.lineWidth = 2 * (1 - p) + 0.5;
				ctx.beginPath();
				ctx.arc(cx, cy, pr, 0, Math.PI * 2);
				ctx.stroke();
				ctx.restore();
			}

			// 定义杏仁眼睑裁剪路径
			const traceAlmond = (scaleW = 1, scaleH = 1) => {
				const ew = eyeHalfW * scaleW;
				const eh = Math.max(2, eyeHalfH * scaleH);
				ctx.beginPath();
				ctx.moveTo(cx - ew, cy);
				ctx.bezierCurveTo(cx - ew * 0.48, cy - eh * 1.32, cx + ew * 0.48, cy - eh * 1.32, cx + ew, cy);
				ctx.bezierCurveTo(cx + ew * 0.48, cy + eh * 1.32, cx - ew * 0.48, cy + eh * 1.32, cx - ew, cy);
				ctx.closePath();
			};

			// 眼眶内景绘制（裁剪于杏仁眼睑内）
			ctx.save();
			traceAlmond(1, 1);
			ctx.clip();

			// 眼底机械暗盘
			const sclera = ctx.createRadialGradient(cx, cy, irisR * 0.1, cx, cy, eyeHalfW * 1.05);
			sclera.addColorStop(0, "rgba(18, 22, 18, 0.95)");
			sclera.addColorStop(0.68, "rgba(7, 9, 7, 0.98)");
			sclera.addColorStop(1, "rgba(2, 3, 2, 1)");
			ctx.fillStyle = sclera;
			ctx.fillRect(cx - eyeHalfW - 4, cy - eyeMaxHalfH - 4, eyeHalfW * 2 + 8, eyeMaxHalfH * 2 + 8);

			// 眼球两侧弧形机械甲片线
			ctx.strokeStyle = `rgba(${rgb}, 0.12)`;
			ctx.lineWidth = 1;
			for (const rMul of [1.18, 1.36, 1.56]) {
				ctx.beginPath();
				ctx.arc(cx, cy, irisR * rMul, 0, Math.PI * 2);
				ctx.stroke();
			}

			// 瞳孔/虹膜跟随偏置
			const maxShiftX = eyeHalfW * 0.16;
			const maxShiftY = eyeMaxHalfH * 0.13;
			const gx = cx + Math.max(-1, Math.min(1, gazeRef.current.x)) * maxShiftX;
			const gy = cy + Math.max(-1, Math.min(1, gazeRef.current.y)) * maxShiftY;

			// 4 层反向微旋机械光学环
			const rotA = reduce ? 0 : t * 0.22 * loadBoost;
			const rotB = reduce ? 0 : -t * 0.34 * loadBoost;
			const rotC = reduce ? 0 : t * 0.48 * loadBoost;

			// 外环刻度盘
			ctx.save();
			ctx.translate(gx, gy);
			ctx.rotate(rotA);
			ctx.strokeStyle = `rgba(${rgb}, 0.22)`;
			ctx.lineWidth = 1.2;
			ctx.beginPath();
			ctx.arc(0, 0, irisR * 0.98, 0, Math.PI * 2);
			ctx.stroke();
			for (let i = 0; i < 64; i++) {
				const a = (i / 64) * Math.PI * 2;
				const inner = i % 4 === 0 ? irisR * 0.89 : irisR * 0.935;
				ctx.strokeStyle = i % 8 === 0 ? `rgba(${rgb}, 0.56)` : `rgba(${rgb}, 0.2)`;
				ctx.lineWidth = i % 8 === 0 ? 1.3 : 0.8;
				ctx.beginPath();
				ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
				ctx.lineTo(Math.cos(a) * irisR * 0.98, Math.sin(a) * irisR * 0.98);
				ctx.stroke();
			}
			ctx.restore();

			// 中间弧形游标环
			ctx.save();
			ctx.translate(gx, gy);
			ctx.rotate(rotB);
			ctx.strokeStyle = `rgba(${rgb}, 0.46)`;
			ctx.lineWidth = 1.6;
			for (let i = 0; i < 4; i++) {
				const start = i * (Math.PI / 2) + 0.22;
				ctx.beginPath();
				ctx.arc(0, 0, irisR * 0.84, start, start + 0.72);
				ctx.stroke();
			}
			ctx.restore();

			// 星云等离子流动虹膜（核心亮点）
			ctx.save();
			ctx.translate(gx, gy);
			const pulseScale = reduce ? 1 : 1 + Math.sin(t * 2.1 * loadBoost) * 0.03;
			ctx.globalCompositeOperation = "lighter";
			for (const lobe of NEBULA_LOBES) {
				const a = lobe.angle + (reduce ? 0 : t * lobe.speed * loadBoost);
				const dist = irisR * lobe.dist * 0.76 * pulseScale;
				const lx = Math.cos(a) * dist;
				const ly = Math.sin(a) * dist;
				const lr = irisR * lobe.radius;
				const neb = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
				neb.addColorStop(0, `rgba(${rgb}, ${lobe.alpha * 1.15})`);
				neb.addColorStop(0.55, `rgba(${rgb}, ${lobe.alpha * 0.45})`);
				neb.addColorStop(1, `rgba(${rgb}, 0)`);
				ctx.fillStyle = neb;
				ctx.beginPath();
				ctx.arc(lx, ly, lr, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();

			// 内圈高光瞳孔环
			const pupilShrink = pulseRef.current < 1 ? 1 - Math.sin(pulseRef.current * Math.PI) * 0.16 : 1;
			const pupilR = irisR * 0.42 * pupilShrink;
			const ringGlow = ctx.createRadialGradient(gx, gy, pupilR * 0.84, gx, gy, pupilR * 1.48);
			ringGlow.addColorStop(0, `rgba(${rgb}, 0)`);
			ringGlow.addColorStop(0.32, `rgba(${rgb}, 0.82)`);
			ringGlow.addColorStop(0.6, `rgba(${rgb}, 0.22)`);
			ringGlow.addColorStop(1, `rgba(${rgb}, 0)`);
			ctx.fillStyle = ringGlow;
			ctx.beginPath();
			ctx.arc(gx, gy, pupilR * 1.48, 0, Math.PI * 2);
			ctx.fill();

			// 纯黑深渊瞳孔核心
			ctx.fillStyle = "#020302";
			ctx.beginPath();
			ctx.arc(gx, gy, pupilR, 0, Math.PI * 2);
			ctx.fill();

			// 精密内光学准星弧
			ctx.save();
			ctx.translate(gx, gy);
			ctx.rotate(rotC);
			ctx.strokeStyle = `rgba(${rgb}, 0.72)`;
			ctx.lineWidth = 1.15;
			ctx.beginPath();
			ctx.arc(0, 0, pupilR * 1.05, 0.2, 1.3);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(0, 0, pupilR * 1.05, Math.PI + 0.3, Math.PI + 1.45);
			ctx.stroke();
			ctx.restore();

			ctx.restore(); // 结束眼睑裁剪

			// 双层高光杏仁眼睑轮廓
			ctx.save();
			ctx.shadowColor = `rgba(${rgb}, 0.55)`;
			ctx.shadowBlur = 12;
			traceAlmond(1, 1);
			ctx.strokeStyle = `rgba(${rgb}, 0.78)`;
			ctx.lineWidth = 1.6;
			ctx.stroke();
			ctx.restore();

			traceAlmond(1.035, 1.045);
			ctx.strokeStyle = `rgba(${rgb}, 0.24)`;
			ctx.lineWidth = 1;
			ctx.stroke();

			// 左右眼角精密端锚点
			for (const sx of [-1, 1]) {
				const ex = cx + sx * eyeHalfW * 1.035;
				ctx.fillStyle = `rgba(${rgb}, 0.65)`;
				ctx.beginPath();
				ctx.arc(ex, cy, 2.2, 0, Math.PI * 2);
				ctx.fill();
			}
		};

		drawFrame(performance.now(), 0.016);
		if (reduce) {
			return () => ro.disconnect();
		}

		let rafId = 0;
		let last = performance.now();
		const tick = (now: number) => {
			if (document.hidden) {
				rafId = 0;
				return;
			}
			const dt = Math.min(0.05, Math.max(0.001, (now - last) * 0.001));
			last = now;
			drawFrame(now, dt);
			rafId = requestAnimationFrame(tick);
		};
		rafId = requestAnimationFrame(tick);

		const onVisibility = () => {
			if (document.hidden && rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			} else if (!document.hidden && !rafId) {
				last = performance.now();
				rafId = requestAnimationFrame(tick);
			}
		};
		document.addEventListener("visibilitychange", onVisibility);

		return () => {
			ro.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
			if (rafId) cancelAnimationFrame(rafId);
		};
	}, []);

	return (
		<button
			type="button"
			onClick={onTriggerScan}
			title="点击触发全局光学雷达扫描 (r)"
			aria-label="机械之眼实时态势监视器，点击触发重新扫描"
			className="relative h-full w-full cursor-pointer border-0 bg-transparent p-0 outline-none"
		>
			<canvas ref={canvasRef} className="block h-full w-full" />
		</button>
	);
}
