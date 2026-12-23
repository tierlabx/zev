import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import type { Locale } from "@/store/locale";

export interface CityPalette {
	skyDay: readonly [string, string, string];
	skyNight: readonly [string, string, string];
	accentDay: string;
	accentNight: string;
	horizonDay: string;
	horizonNight: string;
}

export const CITY_PALETTES: Record<Locale, CityPalette> = {
	"zh-CN": {
		skyDay: ["#dbe9e4", "#ecf3f0", "#f8faf9"],
		skyNight: ["#122429", "#0f1c22", "#0a1317"],
		accentDay: "#5b8577",
		accentNight: "#f2c879",
		horizonDay:
			"linear-gradient(90deg, transparent 0%, rgba(91,133,119,0.5) 28%, rgba(91,133,119,0.8) 72%, transparent 100%)",
		horizonNight:
			"linear-gradient(90deg, transparent 0%, rgba(242,200,121,0.38) 32%, rgba(242,200,121,0.88) 74%, transparent 100%)",
	},
	"en-US": {
		skyDay: ["#d1dfee", "#e7eef6", "#f6f9fc"],
		skyNight: ["#111c32", "#0d1628", "#090f1d"],
		accentDay: "#527194",
		accentNight: "#f3c778",
		horizonDay:
			"linear-gradient(90deg, transparent 0%, rgba(82,113,148,0.48) 28%, rgba(82,113,148,0.82) 72%, transparent 100%)",
		horizonNight:
			"linear-gradient(90deg, transparent 0%, rgba(122,165,224,0.42) 28%, rgba(243,199,120,0.88) 74%, transparent 100%)",
	},
};

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
	return 1 - (1 - t) ** 3;
}

function parseHexRgb(hex: string): [number, number, number] {
	const raw = hex.replace("#", "");
	const num = Number.parseInt(raw, 16);
	return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixHex(a: string, b: string, t: number): string {
	const [r1, g1, b1] = parseHexRgb(a);
	const [r2, g2, b2] = parseHexRgb(b);
	const r = Math.round(lerp(r1, r2, t));
	const g = Math.round(lerp(g1, g2, t));
	const bl = Math.round(lerp(b1, b2, t));
	return `rgb(${r}, ${g}, ${bl})`;
}

interface StarParticle {
	x: number;
	y: number;
	r: number;
	phase: number;
	speed: number;
}

interface RainParticle {
	x: number;
	y: number;
	len: number;
	speed: number;
	drift: number;
	alpha: number;
}

interface SplashParticle {
	x: number;
	y: number;
	r: number;
	maxR: number;
	alpha: number;
}

interface PetalParticle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	rot: number;
	size: number;
	phase: number;
}

interface CloudBlob {
	x: number;
	y: number;
	rx: number;
	ry: number;
	speed: number;
	alpha: number;
}

const STARS: StarParticle[] = [
	{ x: 0.34, y: 0.14, r: 1.2, phase: 0.2, speed: 1.9 },
	{ x: 0.42, y: 0.22, r: 0.9, phase: 1.1, speed: 2.3 },
	{ x: 0.49, y: 0.11, r: 1.4, phase: 2.4, speed: 1.6 },
	{ x: 0.56, y: 0.28, r: 1.0, phase: 0.8, speed: 2.6 },
	{ x: 0.62, y: 0.12, r: 1.3, phase: 3.1, speed: 1.8 },
	{ x: 0.69, y: 0.19, r: 0.85, phase: 4.0, speed: 2.1 },
	{ x: 0.76, y: 0.1, r: 1.5, phase: 1.7, speed: 1.5 },
	{ x: 0.83, y: 0.21, r: 1.0, phase: 2.9, speed: 2.4 },
	{ x: 0.89, y: 0.14, r: 1.2, phase: 0.5, speed: 2.0 },
	{ x: 0.94, y: 0.26, r: 0.95, phase: 3.8, speed: 2.2 },
	{ x: 0.73, y: 0.33, r: 0.8, phase: 5.1, speed: 2.7 },
	{ x: 0.86, y: 0.31, r: 1.1, phase: 1.3, speed: 1.7 },
];

const CLOUDS: CloudBlob[] = [
	{ x: 0.38, y: 0.26, rx: 46, ry: 12, speed: 4.5, alpha: 0.55 },
	{ x: 0.66, y: 0.18, rx: 58, ry: 14, speed: 3.2, alpha: 0.48 },
	{ x: 0.88, y: 0.28, rx: 42, ry: 10, speed: 5.1, alpha: 0.42 },
];

/** 基于 ResizeObserver 缓存尺寸的双 Canvas 引擎，零回流且支持离屏/减动效真休眠 */
export function LocaleCityCanvasStage({
	locale,
	dark,
	active,
	reduce,
}: {
	locale: Locale;
	dark: boolean;
	active: boolean;
	reduce: boolean;
}) {
	const backRef = useRef<HTMLCanvasElement | null>(null);
	const frontRef = useRef<HTMLCanvasElement | null>(null);
	const sizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 424, h: 212, dpr: 1 });

	const targetLocaleRef = useRef<Locale>(locale);
	const prevLocaleRef = useRef<Locale>(locale);
	const skyProgressRef = useRef(1);
	const skyStartRef = useRef(0);

	const targetNightRef = useRef(dark ? 1 : 0);
	const nightProgressRef = useRef(dark ? 1 : 0);

	const rainRef = useRef<RainParticle[]>([]);
	const splashesRef = useRef<SplashParticle[]>([]);
	const petalsRef = useRef<PetalParticle[]>([]);

	useEffect(() => {
		if (targetLocaleRef.current !== locale) {
			prevLocaleRef.current = targetLocaleRef.current;
			targetLocaleRef.current = locale;
			skyProgressRef.current = 0;
			skyStartRef.current = performance.now();
		}
	}, [locale]);

	useEffect(() => {
		targetNightRef.current = dark ? 1 : 0;
	}, [dark]);

	useEffect(() => {
		const backCanvas = backRef.current;
		const frontCanvas = frontRef.current;
		if (!backCanvas || !frontCanvas) return;

		const backCtx = backCanvas.getContext("2d");
		const frontCtx = frontCanvas.getContext("2d");
		if (!backCtx || !frontCtx) return;

		// 初始化粒子池（固定长度，避免每帧分配）
		if (rainRef.current.length === 0) {
			for (let i = 0; i < 42; i++) {
				rainRef.current.push({
					x: Math.random(),
					y: Math.random(),
					len: 9 + Math.random() * 12,
					speed: 0.72 + Math.random() * 0.45,
					drift: -0.18 - Math.random() * 0.08,
					alpha: 0.22 + Math.random() * 0.28,
				});
			}
		}
		if (petalsRef.current.length === 0) {
			for (let i = 0; i < 16; i++) {
				petalsRef.current.push({
					x: 0.25 + Math.random() * 0.78,
					y: Math.random(),
					vx: 0.018 + Math.random() * 0.02,
					vy: 0.055 + Math.random() * 0.045,
					rot: Math.random() * Math.PI * 2,
					size: 2.1 + Math.random() * 1.9,
					phase: Math.random() * Math.PI * 2,
				});
			}
		}

		const applyCanvasSize = (width: number, height: number) => {
			if (width <= 0 || height <= 0) return;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			sizeRef.current = { w: width, h: height, dpr };
			for (const canvas of [backCanvas, frontCanvas]) {
				canvas.width = Math.round(width * dpr);
				canvas.height = Math.round(height * dpr);
			}
			backCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
			frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};

		const ro = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (!rect) return;
			applyCanvasSize(rect.width, rect.height);
		});
		ro.observe(backCanvas);

		const paintSky = (ctx: CanvasRenderingContext2D, w: number, h: number, loc: Locale, night: number) => {
			const p = CITY_PALETTES[loc];
			const g = ctx.createRadialGradient(w * 0.74, h * 0.26, 8, w * 0.7, h * 0.34, Math.max(w, h) * 0.96);
			g.addColorStop(0, mixHex(p.skyDay[0], p.skyNight[0], night));
			g.addColorStop(0.56, mixHex(p.skyDay[1], p.skyNight[1], night));
			g.addColorStop(1, mixHex(p.skyDay[2], p.skyNight[2], night));
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, w, h);
		};

		const paintLondonEye = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, night: number) => {
			const cx = w * 0.84;
			const cy = h * 0.56;
			const radius = Math.min(h * 0.34, 68);
			const rot = reduce ? 0.15 : t * 0.16;

			ctx.save();
			ctx.translate(cx, cy);

			// 支撑 A 型斜架
			ctx.strokeStyle = mixHex("#6e849e", "#364b6e", night);
			ctx.lineWidth = 1.6;
			ctx.beginPath();
			ctx.moveTo(0, 0);
			ctx.lineTo(-radius * 0.58, radius * 1.18);
			ctx.moveTo(0, 0);
			ctx.lineTo(radius * 0.58, radius * 1.18);
			ctx.stroke();

			// 双层轮缘
			ctx.strokeStyle = mixHex("#5a7391", "#6c87b0", night);
			ctx.globalAlpha = lerp(0.58, 0.8, night);
			ctx.lineWidth = 1.4;
			ctx.beginPath();
			ctx.arc(0, 0, radius, 0, Math.PI * 2);
			ctx.stroke();
			ctx.lineWidth = 0.9;
			ctx.beginPath();
			ctx.arc(0, 0, radius * 0.84, 0, Math.PI * 2);
			ctx.stroke();

			// 24 根辐射钢索与 24 个椭圆客舱
			ctx.globalAlpha = lerp(0.45, 0.65, night);
			ctx.lineWidth = 0.7;
			for (let i = 0; i < 24; i++) {
				const angle = rot + (i / 24) * Math.PI * 2;
				const px = Math.cos(angle) * radius;
				const py = Math.sin(angle) * radius;
				ctx.beginPath();
				ctx.moveTo(0, 0);
				ctx.lineTo(px, py);
				ctx.stroke();

				// 夜间客舱点亮暖金/冷白微光
				ctx.save();
				ctx.translate(px, py);
				ctx.fillStyle = night > 0.35 ? `rgba(248, 212, 138, ${lerp(0.3, 0.95, night)})` : "#eef3f8";
				ctx.strokeStyle = mixHex("#4f6885", "#f6d796", night);
				ctx.lineWidth = 0.75;
				ctx.globalAlpha = lerp(0.92, 0.96, night);
				ctx.beginPath();
				ctx.ellipse(0, 0, 3.1, 2.2, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
				ctx.restore();
			}

			// 轮毂中心光点
			ctx.fillStyle = mixHex("#4a627d", "#f3ca7d", night);
			ctx.beginPath();
			ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		};

		const renderFrame = (nowMs: number, dt: number) => {
			const { w, h } = sizeRef.current;
			if (w <= 0 || h <= 0) return;

			const t = nowMs * 0.001;
			// 非对称暗夜对比度曲线过渡
			if (reduce) {
				nightProgressRef.current = targetNightRef.current;
				skyProgressRef.current = 1;
			} else {
				const nRate = targetNightRef.current > nightProgressRef.current ? 4.2 : 3.2;
				nightProgressRef.current += (targetNightRef.current - nightProgressRef.current) * Math.min(1, dt * nRate);
				if (Math.abs(targetNightRef.current - nightProgressRef.current) < 0.002) {
					nightProgressRef.current = targetNightRef.current;
				}
				if (skyProgressRef.current < 1) {
					const elapsed = nowMs - skyStartRef.current;
					skyProgressRef.current = Math.min(1, elapsed / 950);
				}
			}

			const night = nightProgressRef.current;
			const curLoc = targetLocaleRef.current;
			const prevLoc = prevLocaleRef.current;

			// ========== BACK CANVAS ==========
			backCtx.clearRect(0, 0, w, h);
			if (skyProgressRef.current < 1 && prevLoc !== curLoc) {
				paintSky(backCtx, w, h, prevLoc, night);
				const e = easeOutCubic(skyProgressRef.current);
				const maxR = Math.hypot(w, h) * 1.05;
				backCtx.save();
				backCtx.beginPath();
				backCtx.arc(w * 0.72, h * 0.3, Math.max(1, maxR * e), 0, Math.PI * 2);
				backCtx.clip();
				paintSky(backCtx, w, h, curLoc, night);
				backCtx.restore();
			} else {
				paintSky(backCtx, w, h, curLoc, night);
			}

			// 暗夜星群（闪烁）
			if (night > 0.02) {
				for (const star of STARS) {
					const twinkle = reduce ? 0.8 : 0.45 + 0.55 * Math.sin(t * star.speed + star.phase);
					backCtx.fillStyle = `rgba(244, 241, 228, ${night * twinkle * 0.88})`;
					backCtx.beginPath();
					backCtx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
					backCtx.fill();
				}

				// 沿弧线升起的新月
				const moonCurve = easeOutCubic(night);
				const moonX = lerp(w * 0.66, w * 0.58, moonCurve);
				const moonY = lerp(h * 0.46, h * 0.21, moonCurve);
				backCtx.save();
				backCtx.globalAlpha = moonCurve * 0.96;
				const halo = backCtx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 34);
				halo.addColorStop(0, "rgba(246, 229, 184, 0.34)");
				halo.addColorStop(1, "rgba(246, 229, 184, 0)");
				backCtx.fillStyle = halo;
				backCtx.beginPath();
				backCtx.arc(moonX, moonY, 34, 0, Math.PI * 2);
				backCtx.fill();

				backCtx.fillStyle = "#f7e9c4";
				backCtx.beginPath();
				backCtx.arc(moonX, moonY, 12.5, 0, Math.PI * 2);
				backCtx.fill();

				const p = CITY_PALETTES[curLoc];
				backCtx.fillStyle = mixHex(p.skyDay[0], p.skyNight[0], night);
				backCtx.beginPath();
				backCtx.arc(moonX + 5.2, moonY - 3.6, 10.6, 0, Math.PI * 2);
				backCtx.fill();
				backCtx.restore();
			}

			// 白天水彩云雾带（江南与雾都均柔和流动）
			if (night < 0.95) {
				const cloudAlpha = 1 - night;
				backCtx.save();
				for (const c of CLOUDS) {
					const drift = reduce ? 0 : (t * c.speed) % (w + c.rx * 2.8);
					const x = ((c.x * w + drift) % (w + c.rx * 2.2)) - c.rx;
					const y = c.y * h;
					const grad = backCtx.createRadialGradient(x, y, 2, x, y, c.rx);
					grad.addColorStop(0, `rgba(255, 255, 255, ${c.alpha * cloudAlpha})`);
					grad.addColorStop(1, "rgba(255, 255, 255, 0)");
					backCtx.fillStyle = grad;
					backCtx.beginPath();
					backCtx.ellipse(x, y, c.rx, c.ry, 0, 0, Math.PI * 2);
					backCtx.fill();
				}
				backCtx.restore();
			}

			// 雾都 London Eye（在大本钟后方真实平滑旋转）
			if (curLoc === "en-US") {
				paintLondonEye(backCtx, w, h, t, night);
			}

			// ========== FRONT CANVAS ==========
			frontCtx.clearRect(0, 0, w, h);

			if (curLoc === "en-US") {
				// 夜间大本钟塔尖双束旋转金色探照灯
				if (night > 0.08) {
					const originX = w * 0.688;
					const originY = h * 0.25;
					const sweepA = reduce ? -0.45 : -0.45 + Math.sin(t * 0.55) * 0.58;
					const sweepB = reduce ? 0.38 : 0.38 + Math.cos(t * 0.48) * 0.52;

					frontCtx.save();
					frontCtx.globalCompositeOperation = "lighter";
					for (const ang of [sweepA, sweepB]) {
						frontCtx.save();
						frontCtx.translate(originX, originY);
						frontCtx.rotate(ang);
						const beam = frontCtx.createLinearGradient(0, 0, 0, -h * 0.95);
						beam.addColorStop(0, `rgba(246, 206, 122, ${0.34 * night})`);
						beam.addColorStop(0.55, `rgba(246, 206, 122, ${0.1 * night})`);
						beam.addColorStop(1, "rgba(246, 206, 122, 0)");
						frontCtx.fillStyle = beam;
						frontCtx.beginPath();
						frontCtx.moveTo(-2, 0);
						frontCtx.lineTo(-28, -h * 0.95);
						frontCtx.lineTo(28, -h * 0.95);
						frontCtx.lineTo(2, 0);
						frontCtx.closePath();
						frontCtx.fill();
						frontCtx.restore();
					}
					frontCtx.restore();
				}

				// 雾都灰蓝斜雨与落地微溅水花
				const rainColor = night > 0.5 ? "186, 212, 245" : "88, 120, 156";
				frontCtx.lineWidth = 1;
				for (const drop of rainRef.current) {
					if (!reduce) {
						drop.y += drop.speed * dt;
						drop.x += drop.drift * dt;
						if (drop.y > 0.91) {
							if (splashesRef.current.length < 18) {
								splashesRef.current.push({
									x: drop.x,
									y: 0.91 + Math.random() * 0.03,
									r: 1,
									maxR: 4 + Math.random() * 4,
									alpha: 0.45,
								});
							}
							drop.y = -0.05;
							drop.x = 0.22 + Math.random() * 0.92;
						}
					}
					const px = drop.x * w;
					const py = drop.y * h;
					frontCtx.strokeStyle = `rgba(${rainColor}, ${drop.alpha * lerp(0.85, 0.52, night)})`;
					frontCtx.beginPath();
					frontCtx.moveTo(px, py);
					frontCtx.lineTo(px + drop.drift * 16, py + drop.len);
					frontCtx.stroke();
				}

				for (let i = splashesRef.current.length - 1; i >= 0; i--) {
					const sp = splashesRef.current[i];
					if (!sp) continue;
					if (!reduce) {
						sp.r += dt * 16;
						sp.alpha -= dt * 1.4;
					}
					if (sp.alpha <= 0 || sp.r > sp.maxR) {
						splashesRef.current.splice(i, 1);
						continue;
					}
					frontCtx.strokeStyle = `rgba(${rainColor}, ${sp.alpha * 0.7})`;
					frontCtx.lineWidth = 0.8;
					frontCtx.beginPath();
					frontCtx.ellipse(sp.x * w, sp.y * h, sp.r, sp.r * 0.3, 0, 0, Math.PI * 2);
					frontCtx.stroke();
				}

				// 雨湿路面暖金与微红流光倒影
				if (night > 0.1) {
					const yBase = h * 0.92;
					for (let i = 0; i < 6; i++) {
						const rx = w * (0.46 + i * 0.085);
						const shimmer = reduce ? 1 : 0.65 + 0.35 * Math.sin(t * 2.4 + i * 1.3);
						frontCtx.fillStyle =
							i === 2
								? `rgba(220, 78, 68, ${0.28 * night * shimmer})`
								: `rgba(244, 198, 114, ${0.26 * night * shimmer})`;
						frontCtx.fillRect(rx - 14, yBase + (i % 2) * 3, 28, 2);
					}
				}
			} else {
				// 江南烟雨：柔和落英花瓣与水面波纹
				for (const petal of petalsRef.current) {
					if (!reduce) {
						petal.y += petal.vy * dt;
						petal.x += (petal.vx + Math.sin(t * 1.6 + petal.phase) * 0.015) * dt;
						petal.rot += dt * 1.1;
						if (petal.y > 0.92 || petal.x > 1.04) {
							petal.y = -0.04;
							petal.x = 0.32 + Math.random() * 0.66;
						}
					}
					frontCtx.save();
					frontCtx.translate(petal.x * w, petal.y * h);
					frontCtx.rotate(petal.rot);
					frontCtx.fillStyle =
						night > 0.45 ? `rgba(246, 206, 134, ${lerp(0.55, 0.34, night)})` : "rgba(224, 152, 162, 0.62)";
					frontCtx.beginPath();
					frontCtx.ellipse(0, 0, petal.size, petal.size * 0.52, 0, 0, Math.PI * 2);
					frontCtx.fill();
					frontCtx.restore();
				}

				// 湖面水平涟漪与夜间金色灯火倒影
				const waterY = h * 0.915;
				for (let i = 0; i < 8; i++) {
					const waveX = w * (0.38 + i * 0.075) + (reduce ? 0 : Math.sin(t * 1.4 + i) * 5);
					const waveW = 14 + (i % 3) * 10;
					const alpha = reduce ? 0.42 : 0.24 + 0.24 * Math.sin(t * 2.1 + i * 1.1);
					frontCtx.fillStyle =
						night > 0.25
							? `rgba(244, 202, 118, ${alpha * lerp(0.4, 1.15, night)})`
							: `rgba(91, 133, 119, ${alpha * 0.7})`;
					frontCtx.fillRect(waveX, waterY + (i % 3) * 4, waveW, 1.4);
				}
			}
		};

		// 初始绘制一帧完整静态画面
		renderFrame(performance.now(), 0.016);

		if (!active || reduce || document.hidden) {
			return () => {
				ro.disconnect();
			};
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
			renderFrame(now, dt);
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
	}, [active, reduce]);

	return (
		<>
			<canvas ref={backRef} className="pointer-events-none absolute inset-0 z-[1] h-full w-full" />
			<canvas ref={frontRef} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />
		</>
	);
}

/** 江南烟雨 · 西湖画桥（七层飞檐古塔 + 马头墙粉墙黛瓦 + 石拱桥 + 垂柳 + 乌篷船 + 孔明灯） */
export function JiangnanCitySvg({ dark, reduce }: { dark: boolean; reduce: boolean }) {
	const farMtn = dark ? "#182c31" : "#9db8b2";
	const midMtn = dark ? "#132327" : "#789892";
	const roof = dark ? "#1d3133" : "#3a5452";
	const wall = dark ? "#2a3f42" : "#e5ece9";
	const bridge = dark ? "#1b2c2f" : "#445f5d";
	const gold = "#f4c872";
	const lantern = "#e66b4c";

	return (
		<svg viewBox="0 0 424 212" fill="none" className="h-full w-full" aria-hidden="true">
			{/* 水墨远山 */}
			<path
				d="M 110 192 Q 186 118 268 152 T 424 126 L 424 212 L 110 212 Z"
				fill={farMtn}
				opacity={dark ? 0.65 : 0.44}
			/>
			<path
				d="M 176 196 Q 246 132 324 162 T 424 144 L 424 212 L 176 212 Z"
				fill={midMtn}
				opacity={dark ? 0.72 : 0.38}
			/>

			{/* 七层飞檐古塔（雷峰/六和神韵） */}
			<g transform="translate(332, 34)">
				<line x1="22" y1="0" x2="22" y2="14" stroke={roof} strokeWidth="2" />
				<circle cx="22" cy="4" r="2.2" fill={dark ? gold : roof} />
				{[0, 1, 2, 3, 4, 5].map((tier) => {
					const y = 14 + tier * 20;
					const halfW = 11 + tier * 2.5;
					const eavesW = halfW + 7;
					return (
						<g key={`tier-${tier}`}>
							<path
								d={`M ${22 - eavesW} ${y + 9} Q 22 ${y + 3} ${22 + eavesW} ${y + 9} L ${22 + halfW} ${y + 2} L ${22 - halfW} ${y + 2} Z`}
								fill={roof}
							/>
							<rect
								x={22 - halfW + 2}
								y={y + 9}
								width={(halfW - 2) * 2}
								height="11"
								fill={dark ? "#223739" : "#dce6e3"}
							/>
							{/* 像素对齐暖黄窗格 */}
							<rect
								x={20}
								y={y + 12}
								width="4"
								height="5"
								fill={dark ? gold : "#5c7573"}
								opacity={dark ? 0.92 : 0.48}
							/>
						</g>
					);
				})}
				{/* 底座基台 */}
				<rect x="0" y="134" width="44" height="24" fill={bridge} />
			</g>

			{/* 白墙黛瓦马头墙江南民居群 */}
			<g>
				{/* 左屋 */}
				<path d="M 218 158 L 240 144 L 266 158 Z" fill={roof} />
				<rect x="222" y="158" width="40" height="34" fill={wall} opacity={dark ? 0.8 : 0.94} />
				<path d="M 220 158 L 220 150 L 226 150 L 226 144 L 232 144" stroke={roof} strokeWidth="2" />
				<rect x="232" y="166" width="6" height="6" fill={dark ? gold : "#5b7472"} opacity={dark ? 0.95 : 0.55} />
				<rect x="246" y="166" width="6" height="6" fill={dark ? gold : "#5b7472"} opacity={dark ? 0.82 : 0.42} />
				<rect x="238" y="178" width="8" height="14" fill={roof} opacity="0.82" />

				{/* 右水榭 */}
				<path d="M 272 154 Q 298 145 324 154 Z" fill={roof} />
				<rect x="276" y="154" width="44" height="38" fill={wall} opacity={dark ? 0.78 : 0.92} />
				<rect x="284" y="162" width="5" height="6" fill={dark ? gold : "#5b7472"} opacity={dark ? 0.9 : 0.5} />
				<rect x="296" y="162" width="5" height="6" fill={dark ? gold : "#5b7472"} opacity={dark ? 0.95 : 0.55} />
				<rect x="308" y="162" width="5" height="6" fill={dark ? gold : "#5b7472"} opacity={dark ? 0.72 : 0.35} />
				{/* 廊下红灯笼 */}
				<circle cx="280" cy="158" r="2.6" fill={lantern} opacity={dark ? 0.98 : 0.78} />
				<circle cx="316" cy="158" r="2.6" fill={lantern} opacity={dark ? 0.98 : 0.78} />
			</g>

			{/* 石拱桥 */}
			<path d="M 188 192 Q 262 146 336 192 L 336 212 L 188 212 Z" fill={bridge} opacity={dark ? 0.92 : 0.85} />
			<path d="M 232 212 A 30 23 0 0 1 292 212 Z" fill={dark ? "#0f1e22" : "#d8e7e2"} />

			{/* 摇曳垂柳 */}
			<g opacity={dark ? 0.72 : 0.85}>
				<path d="M 206 192 Q 198 156 184 134" stroke={roof} strokeWidth="2.4" strokeLinecap="round" />
				<motion.g
					style={{ transformOrigin: "184px 134px" }}
					initial={false}
					animate={reduce ? { rotate: 0 } : { rotate: [-2.5, 2.5, -2.5] }}
					transition={reduce ? undefined : { duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
				>
					<path d="M 184 134 Q 176 156 174 178" stroke={dark ? "#2c504b" : "#5e8f7b"} strokeWidth="1.4" />
					<path d="M 184 134 Q 186 158 188 182" stroke={dark ? "#2c504b" : "#6ca08b"} strokeWidth="1.2" />
					<path d="M 184 134 Q 196 152 200 172" stroke={dark ? "#2c504b" : "#568572"} strokeWidth="1.2" />
				</motion.g>
			</g>

			{/* 乌篷画舫（随波轻晃） */}
			<motion.g
				initial={false}
				animate={reduce ? { x: 0, y: 0 } : { x: [0, 18, 0], y: [0, -1.8, 0] }}
				transition={reduce ? undefined : { duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
			>
				<path d="M 148 188 Q 168 197 190 188 L 182 194 Q 168 199 156 194 Z" fill={bridge} />
				<path d="M 159 188 Q 168 178 178 188 Z" fill={dark ? "#243b3e" : "#4f6b68"} />
				<circle cx="183" cy="183" r="2.2" fill={dark ? gold : lantern} opacity={dark ? 1 : 0.85} />
				{/* 船灯倒影 */}
				{dark ? <ellipse cx="183" cy="197" rx="6" ry="1.4" fill={gold} opacity="0.45" /> : null}
			</motion.g>

			{/* 飞掠白鹭 */}
			<motion.g
				initial={false}
				animate={reduce ? { x: 0 } : { x: [-20, 48], y: [0, -6, 0] }}
				transition={reduce ? undefined : { duration: 9, repeat: Infinity, ease: "linear" }}
			>
				<path
					d="M 244 76 Q 248 72 252 76 Q 256 72 260 76"
					stroke={dark ? "#d4e3e0" : "#567572"}
					strokeWidth="1.2"
					fill="none"
					strokeLinecap="round"
				/>
			</motion.g>

			{/* 暗夜缓缓升空的孔明灯（4 盏，呼吸暖光） */}
			{dark ? (
				<g>
					{[
						{ x: 248, y: 122, s: 1.0, dur: 6.4, delay: 0 },
						{ x: 288, y: 94, s: 0.78, dur: 7.8, delay: 1.2 },
						{ x: 378, y: 108, s: 0.86, dur: 7.1, delay: 0.5 },
						{ x: 214, y: 78, s: 0.65, dur: 8.4, delay: 2.0 },
					].map((item) => (
						<motion.g
							key={`lantern-${item.x}-${item.y}`}
							initial={false}
							animate={reduce ? { y: 0, opacity: 0.9 } : { y: [8, -24, 8], x: [0, 5, 0], opacity: [0.55, 1, 0.55] }}
							transition={
								reduce ? undefined : { duration: item.dur, repeat: Infinity, ease: "easeInOut", delay: item.delay }
							}
						>
							<circle cx={item.x} cy={item.y} r={9 * item.s} fill={gold} opacity="0.2" />
							<rect
								x={item.x - 3.6 * item.s}
								y={item.y - 4.8 * item.s}
								width={7.2 * item.s}
								height={9.2 * item.s}
								rx={2 * item.s}
								fill="#f7d188"
							/>
							<circle cx={item.x} cy={item.y + 1.5 * item.s} r={1.8 * item.s} fill="#fff4d1" />
						</motion.g>
					))}
				</g>
			) : null}
		</svg>
	);
}

/** 泰晤士都会 · 雾都钟楼（大本钟 + 议会大厦哥特尖顶 + 塔桥远影 + 红双层巴士） */
export function LondonCitySvg({ dark, reduce }: { dark: boolean; reduce: boolean }) {
	const farCity = dark ? "#16243d" : "#a0b5cb";
	const body = dark ? "#1e304e" : "#445c7a";
	const roof = dark ? "#14223a" : "#30445e";
	const glow = "#f5ca78";

	return (
		<svg viewBox="0 0 424 212" fill="none" className="h-full w-full" aria-hidden="true">
			{/* 远景都会建筑群 */}
			<g fill={farCity} opacity={dark ? 0.72 : 0.48}>
				<rect x="166" y="132" width="24" height="62" />
				<rect x="196" y="114" width="28" height="80" />
				<rect x="230" y="142" width="22" height="52" />
				<rect x="330" y="128" width="28" height="66" />
				<rect x="366" y="140" width="26" height="54" />
				<rect x="396" y="122" width="22" height="72" />
			</g>

			{/* 议会大厦主体与哥特尖顶 */}
			<g fill={body}>
				<rect x="218" y="144" width="114" height="48" />
				{/* 维多利亚塔 */}
				<rect x="212" y="106" width="22" height="86" />
				<polygon points="212,106 223,78 234,106" fill={roof} />
				{/* 屋顶尖刺 */}
				<polygon points="244,144 248,126 252,144" fill={roof} />
				<polygon points="264,144 268,122 272,144" fill={roof} />
				<polygon points="310,144 314,126 318,144" fill={roof} />
			</g>

			{/* 像素对齐的议会大厦暖窗阵列 */}
			{[240, 250, 260, 270, 280, 308, 318].map((wx) => (
				<g key={`win-${wx}`}>
					<rect
						x={wx}
						y="156"
						width="4"
						height="7"
						fill={dark ? glow : "#7a95b3"}
						opacity={dark ? (wx % 20 === 0 ? 0.92 : 0.65) : 0.48}
					/>
					<rect
						x={wx}
						y="169"
						width="4"
						height="7"
						fill={dark ? glow : "#7a95b3"}
						opacity={dark ? (wx % 30 === 0 ? 0.55 : 0.88) : 0.35}
					/>
				</g>
			))}

			{/* 大本钟 Elizabeth Tower */}
			<g>
				<rect x="280" y="72" width="24" height="120" fill={body} />
				<rect x="276" y="70" width="32" height="28" fill={body} />
				<polygon points="278,70 292,32 306,70" fill={roof} />
				<line x1="292" y1="20" x2="292" y2="34" stroke={roof} strokeWidth="1.6" />
				{/* 钟盘发光 */}
				<circle cx="292" cy="84" r="9.5" fill={dark ? "#fce7b2" : "#f1f5f9"} />
				<circle cx="292" cy="84" r="9.5" stroke={dark ? "#c79a46" : "#3a506b"} strokeWidth="1.2" />
				<line x1="292" y1="84" x2="292" y2="78" stroke="#1e293b" strokeWidth="1.3" strokeLinecap="round" />
				<line x1="292" y1="84" x2="297" y2="85" stroke="#1e293b" strokeWidth="1.1" strokeLinecap="round" />
				{/* 夜间钟塔顶灯 */}
				{dark ? <circle cx="292" cy="52" r="2.6" fill={glow} /> : null}
			</g>

			{/* 街道地平线底层 */}
			<rect x="0" y="192" width="424" height="20" fill={dark ? "#0d1626" : "#d3dfec"} opacity="0.6" />

			{/* 经典红色双层巴士（沿街道平稳巡航 + 夜间前照灯光锥 + 地面投影） */}
			<motion.g
				initial={false}
				animate={reduce ? { x: 226 } : { x: [120, 396] }}
				transition={reduce ? undefined : { duration: 11, repeat: Infinity, ease: "linear" }}
			>
				{/* 地面投影 */}
				<ellipse cx="22" cy="193" rx="22" ry="2.2" fill="#0b1220" opacity={dark ? 0.6 : 0.22} />
				{/* 夜间暖白车灯光锥 */}
				{dark ? <polygon points="43,186 84,178 84,193 43,190" fill="url(#bus-headlight-grad)" opacity="0.68" /> : null}
				<defs>
					<linearGradient id="bus-headlight-grad" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor="#fff2c6" stopOpacity="0.95" />
						<stop offset="100%" stopColor="#fff2c6" stopOpacity="0" />
					</linearGradient>
				</defs>
				{/* 车身 */}
				<rect x="2" y="170" width="41" height="20" rx="3" fill={dark ? "#c43832" : "#d9413b"} />
				{/* 车窗 */}
				<rect x="6" y="173" width="7" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="15" y="173" width="7" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="24" y="173" width="7" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="33" y="173" width="7" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="6" y="181" width="9" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="17" y="181" width="9" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				<rect x="28" y="181" width="12" height="5" rx="1" fill={dark ? "#ffe8a3" : "#dce8f5"} />
				{/* 车轮 */}
				<circle cx="11" cy="190" r="3.4" fill="#18202e" />
				<circle cx="34" cy="190" r="3.4" fill="#18202e" />
				{/* 前后车灯 */}
				<circle cx="42.5" cy="187" r="1.4" fill="#fff3c4" />
				<circle cx="2.5" cy="187" r="1.3" fill="#ff665c" />
			</motion.g>

			{/* 海鸥剪影 */}
			<motion.g
				initial={false}
				animate={reduce ? { x: 0 } : { x: [14, -36], y: [0, -5, 0] }}
				transition={reduce ? undefined : { duration: 10.5, repeat: Infinity, ease: "linear" }}
			>
				<path
					d="M 244 62 Q 248 58 252 62 Q 256 58 260 62"
					stroke={dark ? "#8da5c4" : "#4f6885"}
					strokeWidth="1.2"
					fill="none"
					strokeLinecap="round"
				/>
			</motion.g>
		</svg>
	);
}
