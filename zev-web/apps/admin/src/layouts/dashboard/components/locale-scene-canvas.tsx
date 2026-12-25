import { useEffect, useRef } from "react";
import jiangnanBoatUrl from "@/assets/locale-stage/jiangnan-boat.webp";
import jiangnanLandmarkUrl from "@/assets/locale-stage/jiangnan-landmark.webp";
import londonBusUrl from "@/assets/locale-stage/london-bus.webp";
import londonLandmarkUrl from "@/assets/locale-stage/london-landmark.webp";
import type { Locale } from "@/store/locale";

export interface CityPalette {
	skyDayBase: string;
	skyNightTop: string;
	skyNightBottom: string;
	dayWashA: readonly [number, number, number, number];
	dayWashB: readonly [number, number, number, number];
	waterDay: readonly [number, number, number, number];
	waterNight: readonly [number, number, number, number];
	accentDay: string;
	accentNight: string;
	horizonDay: string;
	horizonNight: string;
}

export const CITY_PALETTES: Record<Locale, CityPalette> = {
	"zh-CN": {
		skyDayBase: "#fbfcfa",
		skyNightTop: "#0e1d22",
		skyNightBottom: "#142930",
		dayWashA: [174, 214, 200, 0.34],
		dayWashB: [246, 224, 192, 0.3],
		waterDay: [154, 194, 186, 0.34],
		waterNight: [18, 40, 48, 0.62],
		accentDay: "#4c8070",
		accentNight: "#f2c879",
		horizonDay:
			"linear-gradient(90deg, rgba(154,194,186,0.1) 0%, rgba(114,158,146,0.44) 42%, rgba(114,158,146,0.56) 78%, rgba(154,194,186,0.14) 100%)",
		horizonNight:
			"linear-gradient(90deg, rgba(242,200,121,0.08) 0%, rgba(242,200,121,0.34) 40%, rgba(242,200,121,0.62) 78%, rgba(242,200,121,0.12) 100%)",
	},
	"en-US": {
		skyDayBase: "#fafcff",
		skyNightTop: "#0c1526",
		skyNightBottom: "#15233d",
		dayWashA: [172, 194, 220, 0.38],
		dayWashB: [208, 219, 232, 0.24],
		waterDay: [152, 182, 210, 0.32],
		waterNight: [16, 28, 52, 0.65],
		accentDay: "#c83b32",
		accentNight: "#f3c778",
		horizonDay:
			"linear-gradient(90deg, rgba(136,164,194,0.1) 0%, rgba(110,140,174,0.42) 42%, rgba(110,140,174,0.56) 78%, rgba(136,164,194,0.14) 100%)",
		horizonNight:
			"linear-gradient(90deg, rgba(122,165,224,0.1) 0%, rgba(243,199,120,0.34) 42%, rgba(243,199,120,0.62) 78%, rgba(122,165,224,0.12) 100%)",
	},
};

function clamp01(v: number): number {
	return Math.min(1, Math.max(0, v));
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
	const u = 1 - clamp01(t);
	return 1 - u * u * u;
}

/** 轻微欠阻尼弹簧收敛曲线，复刻参考卡片切城时的物理落位质感 */
function springSettle(t: number): number {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	return 1 - Math.exp(-6.4 * t) * Math.cos(5.2 * t);
}

/** 先加速冲出、随后丝滑减速的入场缓动曲线（速度峰值在 ~22% 处，结尾无缝衔接慢速巡航） */
function easeSurgeOut(u: number): number {
	const x = clamp01(u);
	const accel = x * x * (3 - 2 * x);
	const decel = 1 - (1 - x) ** 4;
	return lerp(accel, decel, Math.min(1, x * 1.65));
}

function parseHexRgb(hex: string): [number, number, number] {
	const raw = hex.replace("#", "");
	const num = Number.parseInt(raw, 16);
	return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a: readonly [number, number, number], b: readonly [number, number, number], t: number): string {
	return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;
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

const STARS: StarParticle[] = [
	{ x: 0.36, y: 0.14, r: 1.15, phase: 0.2, speed: 1.9 },
	{ x: 0.44, y: 0.22, r: 0.85, phase: 1.1, speed: 2.3 },
	{ x: 0.51, y: 0.11, r: 1.35, phase: 2.4, speed: 1.6 },
	{ x: 0.58, y: 0.27, r: 0.95, phase: 0.8, speed: 2.6 },
	{ x: 0.64, y: 0.12, r: 1.25, phase: 3.1, speed: 1.8 },
	{ x: 0.71, y: 0.19, r: 0.85, phase: 4.0, speed: 2.1 },
	{ x: 0.78, y: 0.1, r: 1.4, phase: 1.7, speed: 1.5 },
	{ x: 0.85, y: 0.2, r: 0.95, phase: 2.9, speed: 2.4 },
	{ x: 0.91, y: 0.14, r: 1.15, phase: 0.5, speed: 2.0 },
	{ x: 0.95, y: 0.25, r: 0.9, phase: 3.8, speed: 2.2 },
];

const LANDMARK_MASK = "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.48) 14%, rgba(0,0,0,1) 30%)";

/**
 * 统一单 rAF 物理引擎驱动的 5 层景深水彩城市舞台：
 * - 两个城市的 WebP 地标与前景载具常驻 DOM（零挂载/卸载卡顿、零图片重解码闪烁）
 * - 切换语言时旧城退场与新城欠阻尼弹簧入场同时重叠进行（彻底消除 mode="wait" 空窗停顿）
 * - 明暗模式切换采用径向暮色日蚀扫掠 + 精灵滤镜逐帧同步插值
 * - 巴士车灯、乌篷船灯火倒影与精灵坐标在同一 rAF 帧内像素级锁死
 */
export function LocaleCityStage({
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
	const stageRef = useRef<HTMLDivElement | null>(null);
	const backRef = useRef<HTMLCanvasElement | null>(null);
	const frontRef = useRef<HTMLCanvasElement | null>(null);

	// 常驻 DOM 精灵引用（由 rAF 直接写 transform / opacity / filter，零 React 重渲染）
	const zhLandmarkWrapRef = useRef<HTMLDivElement | null>(null);
	const enLandmarkWrapRef = useRef<HTMLDivElement | null>(null);
	const zhLandmarkImgRef = useRef<HTMLImageElement | null>(null);
	const enLandmarkImgRef = useRef<HTMLImageElement | null>(null);
	const zhBoatWrapRef = useRef<HTMLDivElement | null>(null);
	const enBusWrapRef = useRef<HTMLDivElement | null>(null);
	const zhBoatImgRef = useRef<HTMLImageElement | null>(null);
	const enBusImgRef = useRef<HTMLImageElement | null>(null);

	const sizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 424, h: 212, dpr: 1 });

	// 动画状态机（支持随时中断、平滑衔接）
	const stateRef = useRef({
		currentLocale: locale,
		prevLocale: locale,
		cityT: 1, // 0 -> 1 (切城重叠过渡进度)
		night: dark ? 1 : 0,
		targetNight: dark ? 1 : 0,
		eclipseT: 1, // 明暗切换径向日蚀扫掠进度
		eclipseToDark: dark,
		zhBoatElapsed: 0, // 切换至江南后的经过时间（触发先加速后减速入场）
		enBusElapsed: 0, // 切换至伦敦后的经过时间（触发先加速后减速入场）
		lastFilterKey: "",
	});

	const rainRef = useRef<RainParticle[]>([]);
	const splashesRef = useRef<SplashParticle[]>([]);
	const petalsRef = useRef<PetalParticle[]>([]);

	useEffect(() => {
		const s = stateRef.current;
		if (s.currentLocale !== locale) {
			s.prevLocale = s.currentLocale;
			s.currentLocale = locale;
			s.cityT = reduce ? 1 : 0;
			// 仅重置即将入场城市的载具计时器，退场城市保持原位平滑淡出
			if (locale === "zh-CN") {
				s.zhBoatElapsed = reduce ? 1.5 : 0;
			} else {
				s.enBusElapsed = reduce ? 1.5 : 0;
			}
		}
	}, [locale, reduce]);

	useEffect(() => {
		if (!active) return;
		const s = stateRef.current;
		// 每次打开语言弹窗时触发当前城市载具的“加速出来 -> 丝滑减速”开场编排
		if (s.currentLocale === "zh-CN") {
			s.zhBoatElapsed = reduce ? 1.5 : 0;
		} else {
			s.enBusElapsed = reduce ? 1.5 : 0;
		}
	}, [active, reduce]);

	useEffect(() => {
		const s = stateRef.current;
		const nextTarget = dark ? 1 : 0;
		if (s.targetNight !== nextTarget) {
			s.targetNight = nextTarget;
			s.eclipseToDark = dark;
			s.eclipseT = reduce ? 1 : 0;
		}
	}, [dark, reduce]);

	useEffect(() => {
		const stageEl = stageRef.current;
		const backCanvas = backRef.current;
		const frontCanvas = frontRef.current;
		if (!stageEl || !backCanvas || !frontCanvas) return;

		const backCtx = backCanvas.getContext("2d");
		const frontCtx = frontCanvas.getContext("2d");
		if (!backCtx || !frontCtx) return;

		// 离屏预渲染新月精灵（避免每帧重新合成月牙）
		const moonSprite = document.createElement("canvas");
		moonSprite.width = 64;
		moonSprite.height = 64;
		const mCtx = moonSprite.getContext("2d");
		if (mCtx) {
			const halo = mCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
			halo.addColorStop(0, "rgba(248, 232, 186, 0.42)");
			halo.addColorStop(0.55, "rgba(248, 232, 186, 0.12)");
			halo.addColorStop(1, "rgba(248, 232, 186, 0)");
			mCtx.fillStyle = halo;
			mCtx.beginPath();
			mCtx.arc(32, 32, 30, 0, Math.PI * 2);
			mCtx.fill();

			mCtx.save();
			mCtx.fillStyle = "#f9ecc8";
			mCtx.beginPath();
			mCtx.arc(32, 32, 11.5, 0, Math.PI * 2);
			mCtx.fill();
			mCtx.globalCompositeOperation = "destination-out";
			mCtx.beginPath();
			mCtx.arc(37.2, 28.6, 10.2, 0, Math.PI * 2);
			mCtx.fill();
			mCtx.restore();
		}

		if (rainRef.current.length === 0) {
			for (let i = 0; i < 34; i++) {
				rainRef.current.push({
					x: 0.26 + Math.random() * 0.8,
					y: Math.random(),
					len: 8 + Math.random() * 11,
					speed: 0.78 + Math.random() * 0.42,
					drift: -0.17 - Math.random() * 0.06,
					alpha: 0.16 + Math.random() * 0.22,
				});
			}
		}
		if (petalsRef.current.length === 0) {
			for (let i = 0; i < 12; i++) {
				petalsRef.current.push({
					x: 0.34 + Math.random() * 0.66,
					y: Math.random(),
					vx: 0.014 + Math.random() * 0.018,
					vy: 0.048 + Math.random() * 0.036,
					rot: Math.random() * Math.PI * 2,
					size: 2.0 + Math.random() * 1.5,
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

		const initRect = stageEl.getBoundingClientRect();
		if (initRect.width > 0 && initRect.height > 0) {
			applyCanvasSize(initRect.width, initRect.height);
		}

		const ro = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (!rect) return;
			applyCanvasSize(rect.width, rect.height);
		});
		ro.observe(stageEl);

		const zhDayRgb = parseHexRgb(CITY_PALETTES["zh-CN"].skyDayBase);
		const enDayRgb = parseHexRgb(CITY_PALETTES["en-US"].skyDayBase);
		const zhNightTopRgb = parseHexRgb(CITY_PALETTES["zh-CN"].skyNightTop);
		const enNightTopRgb = parseHexRgb(CITY_PALETTES["en-US"].skyNightTop);
		const zhNightBotRgb = parseHexRgb(CITY_PALETTES["zh-CN"].skyNightBottom);
		const enNightBotRgb = parseHexRgb(CITY_PALETTES["en-US"].skyNightBottom);

		const paintSkyMood = (
			ctx: CanvasRenderingContext2D,
			w: number,
			h: number,
			zhW: number,
			enW: number,
			night: number,
			t: number,
		) => {
			const total = Math.max(0.0001, zhW + enW);
			const enRatio = enW / total;

			const dayTop = mixRgb(zhDayRgb, enDayRgb, enRatio);
			const nightTop = mixRgb(zhNightTopRgb, enNightTopRgb, enRatio);
			const nightBot = mixRgb(zhNightBotRgb, enNightBotRgb, enRatio);

			const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
			if (night <= 0.001) {
				bgGrad.addColorStop(0, dayTop);
				bgGrad.addColorStop(1, "#ffffff");
			} else if (night >= 0.999) {
				bgGrad.addColorStop(0, nightTop);
				bgGrad.addColorStop(1, nightBot);
			} else {
				const dTop = [
					lerp(zhDayRgb[0], enDayRgb[0], enRatio),
					lerp(zhDayRgb[1], enDayRgb[1], enRatio),
					lerp(zhDayRgb[2], enDayRgb[2], enRatio),
				] as const;
				const nTop = [
					lerp(zhNightTopRgb[0], enNightTopRgb[0], enRatio),
					lerp(zhNightTopRgb[1], enNightTopRgb[1], enRatio),
					lerp(zhNightTopRgb[2], enNightTopRgb[2], enRatio),
				] as const;
				const nBot = [
					lerp(zhNightBotRgb[0], enNightBotRgb[0], enRatio),
					lerp(zhNightBotRgb[1], enNightBotRgb[1], enRatio),
					lerp(zhNightBotRgb[2], enNightBotRgb[2], enRatio),
				] as const;
				bgGrad.addColorStop(0, mixRgb(dTop, nTop, night));
				bgGrad.addColorStop(1, mixRgb([255, 255, 255], nBot, night));
			}
			ctx.fillStyle = bgGrad;
			ctx.fillRect(0, 0, w, h);

			// 白昼双层水彩径向晕染（按权重平滑交叉淡入淡出）
			if (night < 0.98) {
				const dayAlpha = 1 - night;
				const drawCityWash = (p: CityPalette, weight: number) => {
					if (weight <= 0.01) return;
					const [rA, gA, bA, aA] = p.dayWashA;
					const washA = ctx.createRadialGradient(w * 0.78, h * 0.22, 8, w * 0.76, h * 0.28, w * 0.56);
					washA.addColorStop(0, `rgba(${rA}, ${gA}, ${bA}, ${aA * dayAlpha * weight})`);
					washA.addColorStop(0.65, `rgba(${rA}, ${gA}, ${bA}, ${aA * 0.35 * dayAlpha * weight})`);
					washA.addColorStop(1, `rgba(${rA}, ${gA}, ${bA}, 0)`);
					ctx.fillStyle = washA;
					ctx.fillRect(0, 0, w, h);

					const [rB, gB, bB, aB] = p.dayWashB;
					const washB = ctx.createRadialGradient(w * 0.56, h * 0.16, 4, w * 0.54, h * 0.22, w * 0.44);
					washB.addColorStop(0, `rgba(${rB}, ${gB}, ${bB}, ${aB * dayAlpha * weight})`);
					washB.addColorStop(1, `rgba(${rB}, ${gB}, ${bB}, 0)`);
					ctx.fillStyle = washB;
					ctx.fillRect(0, 0, w, h);
				};
				drawCityWash(CITY_PALETTES["zh-CN"], zhW);
				drawCityWash(CITY_PALETTES["en-US"], enW);

				// 江南白昼右上柔和斜光与淡墨远空飞鸟
				if (zhW > 0.01) {
					ctx.save();
					ctx.translate(w * 0.74, -h * 0.1);
					ctx.rotate(0.46);
					for (let i = 0; i < 3; i++) {
						const bx = -44 + i * 38;
						const beam = ctx.createLinearGradient(0, 0, 0, h * 1.15);
						beam.addColorStop(0, `rgba(255, 240, 208, ${(0.22 - i * 0.04) * dayAlpha * zhW})`);
						beam.addColorStop(0.65, `rgba(255, 240, 208, ${0.06 * dayAlpha * zhW})`);
						beam.addColorStop(1, "rgba(255, 240, 208, 0)");
						ctx.fillStyle = beam;
						ctx.fillRect(bx, 0, 24, h * 1.15);
					}
					ctx.restore();

					ctx.save();
					ctx.strokeStyle = `rgba(92, 108, 104, ${0.4 * dayAlpha * zhW})`;
					ctx.lineWidth = 1.15;
					ctx.lineCap = "round";
					const birds = [
						{ x: 0.58, y: 0.24, s: 5.5, sp: 0.9 },
						{ x: 0.67, y: 0.16, s: 4.5, sp: 1.15 },
						{ x: 0.72, y: 0.28, s: 4.0, sp: 0.8 },
					];
					for (const b of birds) {
						const bx = ((b.x * w + (reduce ? 0 : t * 4.5 * b.sp)) % (w * 0.65)) + w * 0.38;
						const by = b.y * h + (reduce ? 0 : Math.sin(t * 2.4 * b.sp + b.x * 10) * 2.2);
						const wing = reduce ? 1.5 : 1.2 + Math.sin(t * 5.2 * b.sp + b.x * 8) * 1.4;
						ctx.beginPath();
						ctx.moveTo(bx - b.s, by + wing);
						ctx.quadraticCurveTo(bx - b.s * 0.45, by - wing, bx, by);
						ctx.quadraticCurveTo(bx + b.s * 0.45, by - wing, bx + b.s, by + wing);
						ctx.stroke();
					}
					ctx.restore();
				}
			}

			// 暗夜星群与离屏新月精灵
			if (night > 0.02) {
				for (const star of STARS) {
					const twinkle = reduce ? 0.8 : 0.45 + 0.55 * Math.sin(t * star.speed + star.phase);
					ctx.fillStyle = `rgba(244, 241, 228, ${night * twinkle * 0.85})`;
					ctx.beginPath();
					ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
					ctx.fill();
				}

				const moonCurve = easeOutCubic(night);
				const moonX = lerp(w * 0.62, w * 0.54, moonCurve);
				const moonY = lerp(h * 0.42, h * 0.19, moonCurve);
				ctx.save();
				ctx.globalAlpha = moonCurve * 0.95;
				ctx.drawImage(moonSprite, moonX - 32, moonY - 32);
				ctx.restore();
			}
		};

		const paintLondonEye = (
			ctx: CanvasRenderingContext2D,
			w: number,
			h: number,
			t: number,
			night: number,
			weight: number,
		) => {
			if (weight <= 0.01) return;
			const cx = w * 0.68;
			const cy = h * 0.47;
			const radius = Math.min(h * 0.265, 54);
			const rot = reduce ? 0.15 : t * 0.14;

			ctx.save();
			ctx.translate(cx, cy);

			const rimRgb = [lerp(151, 100, night), lerp(174, 130, night), lerp(198, 176, night)] as const;
			const spokeRgb = [lerp(178, 79, night), lerp(196, 107, night), lerp(214, 150, night)] as const;
			const rimStroke = `rgb(${Math.round(rimRgb[0])}, ${Math.round(rimRgb[1])}, ${Math.round(rimRgb[2])})`;
			const spokeStroke = `rgb(${Math.round(spokeRgb[0])}, ${Math.round(spokeRgb[1])}, ${Math.round(spokeRgb[2])})`;

			ctx.strokeStyle = rimStroke;
			ctx.globalAlpha = lerp(0.36, 0.55, night) * weight;
			ctx.lineWidth = 1.25;
			ctx.beginPath();
			ctx.moveTo(0, 0);
			ctx.lineTo(-radius * 0.46, radius * 1.15);
			ctx.moveTo(0, 0);
			ctx.lineTo(radius * 0.46, radius * 1.15);
			ctx.stroke();

			ctx.globalAlpha = lerp(0.46, 0.72, night) * weight;
			ctx.lineWidth = 1.25;
			ctx.beginPath();
			ctx.arc(0, 0, radius, 0, Math.PI * 2);
			ctx.stroke();
			ctx.lineWidth = 0.75;
			ctx.beginPath();
			ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
			ctx.stroke();

			ctx.strokeStyle = spokeStroke;
			ctx.globalAlpha = lerp(0.32, 0.52, night) * weight;
			ctx.lineWidth = 0.6;
			for (let i = 0; i < 24; i++) {
				const angle = rot + (i / 24) * Math.PI * 2;
				const px = Math.cos(angle) * radius;
				const py = Math.sin(angle) * radius;
				ctx.beginPath();
				ctx.moveTo(0, 0);
				ctx.lineTo(px, py);
				ctx.stroke();

				ctx.save();
				ctx.translate(px, py);
				ctx.fillStyle = night > 0.35 ? `rgba(248, 214, 146, ${lerp(0.35, 0.9, night)})` : "#f4f8fc";
				ctx.strokeStyle = rimStroke;
				ctx.lineWidth = 0.65;
				ctx.globalAlpha = lerp(0.68, 0.9, night) * weight;
				ctx.beginPath();
				ctx.ellipse(0, 0, 2.5, 1.75, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
				ctx.restore();
			}

			ctx.fillStyle = night > 0.45 ? "#f3ca7d" : rimStroke;
			ctx.globalAlpha = lerp(0.55, 0.85, night) * weight;
			ctx.beginPath();
			ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		};

		const paintSoftGlow = (
			ctx: CanvasRenderingContext2D,
			x: number,
			y: number,
			r: number,
			rgb: string,
			alpha: number,
		) => {
			if (alpha <= 0.005) return;
			const g = ctx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
			g.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.38})`);
			g.addColorStop(1, `rgba(${rgb}, 0)`);
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fill();
		};

		const applySpriteTransform = (
			el: HTMLDivElement | null,
			alpha: number,
			tx: number,
			ty: number,
			scale: number,
			rotDeg = 0,
		) => {
			if (!el) return;
			if (alpha <= 0.004) {
				el.style.opacity = "0";
				el.style.visibility = "hidden";
				return;
			}
			el.style.visibility = "visible";
			el.style.opacity = alpha.toFixed(3);
			el.style.transform =
				rotDeg !== 0
					? `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotDeg.toFixed(2)}deg)`
					: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
		};

		const renderFrame = (nowMs: number, dt: number) => {
			const { w, h } = sizeRef.current;
			if (w <= 0 || h <= 0) return;

			const s = stateRef.current;
			const t = nowMs * 0.001;

			// 1. 推进状态机（支持切城、明暗随时无缝中断）
			if (reduce) {
				s.cityT = 1;
				s.night = s.targetNight;
				s.eclipseT = 1;
				s.zhBoatElapsed = 1.5;
				s.enBusElapsed = 1.5;
			} else {
				if (s.cityT < 1) {
					s.cityT = Math.min(1, s.cityT + dt / 0.86);
				}
				if (s.eclipseT < 1) {
					s.eclipseT = Math.min(1, s.eclipseT + dt / 0.72);
				}
				const nRate = s.targetNight > s.night ? 4.6 : 3.8;
				s.night += (s.targetNight - s.night) * Math.min(1, dt * nRate);
				if (Math.abs(s.targetNight - s.night) < 0.002) {
					s.night = s.targetNight;
				}
				// 推进当前与退场城市的载具入场/巡航时间
				if (s.currentLocale === "zh-CN" || s.cityT < 1) {
					s.zhBoatElapsed += dt;
				}
				if (s.currentLocale === "en-US" || s.cityT < 1) {
					s.enBusElapsed += dt;
				}
			}

			const night = s.night;
			const isTransitioning = s.prevLocale !== s.currentLocale && s.cityT < 1;

			// 2. 计算两个城市的实时重叠权重与弹簧位移（零空窗）
			let zhAlpha = s.currentLocale === "zh-CN" ? 1 : 0;
			let enAlpha = s.currentLocale === "en-US" ? 1 : 0;
			let zhTx = 0;
			let zhTy = 0;
			let zhScale = 1;
			let enTx = 0;
			let enTy = 0;
			let enScale = 1;

			if (isTransitioning) {
				const enterSpring = springSettle(s.cityT);
				const enterAlpha = easeOutCubic(clamp01(s.cityT * 1.65));
				const leaveE = easeOutCubic(clamp01(s.cityT * 1.55));
				const leaveAlpha = (1 - leaveE) ** 1.35;

				if (s.currentLocale === "zh-CN") {
					zhAlpha = enterAlpha;
					zhTy = (1 - enterSpring) * 24;
					zhScale = 0.955 + 0.045 * enterSpring;

					enAlpha = leaveAlpha;
					enTx = -16 * leaveE;
					enTy = 12 * leaveE;
					enScale = 1 - 0.035 * leaveE;
				} else {
					enAlpha = enterAlpha;
					enTy = (1 - enterSpring) * 24;
					enScale = 0.955 + 0.045 * enterSpring;

					zhAlpha = leaveAlpha;
					zhTx = -16 * leaveE;
					zhTy = 12 * leaveE;
					zhScale = 1 - 0.035 * leaveE;
				}
			}

			// 3. 同步更新常驻 DOM 地标与前景载具（GPU 合成 transform3d，零 React 重渲染）
			applySpriteTransform(zhLandmarkWrapRef.current, zhAlpha, zhTx, zhTy, zhScale);
			applySpriteTransform(enLandmarkWrapRef.current, enAlpha, enTx, enTy, enScale);

			// 暗夜水彩滤镜逐帧同步插值（避免 CSS transition 与 Canvas 脱节）
			const filterKey = Math.round(night * 100).toString();
			if (s.lastFilterKey !== filterKey) {
				s.lastFilterKey = filterKey;
				const lmFilter =
					night <= 0.005
						? "none"
						: `brightness(${lerp(1, 0.5, night).toFixed(3)}) contrast(${lerp(1, 1.14, night).toFixed(3)}) saturate(${lerp(1, 0.78, night).toFixed(3)}) hue-rotate(${lerp(0, -7, night).toFixed(2)}deg)`;
				const acFilter =
					night <= 0.005
						? "none"
						: `brightness(${lerp(1, 0.58, night).toFixed(3)}) contrast(${lerp(1, 1.12, night).toFixed(3)}) saturate(${lerp(1, 0.84, night).toFixed(3)}) hue-rotate(${lerp(0, -5, night).toFixed(2)}deg)`;
				if (zhLandmarkImgRef.current) zhLandmarkImgRef.current.style.filter = lmFilter;
				if (enLandmarkImgRef.current) enLandmarkImgRef.current.style.filter = lmFilter;
				if (zhBoatImgRef.current) zhBoatImgRef.current.style.filter = acFilter;
				if (enBusImgRef.current) enBusImgRef.current.style.filter = acFilter;
			}

			// 江南乌篷船：切换后从左侧短促加速滑出 -> 丝滑减速 -> 持续向右划过西湖水面（出界后从左柔和回环）
			const boatTau = s.zhBoatElapsed;
			const boatStart = -24;
			const boatEnd = w + 16;
			const boatSpan = boatEnd - boatStart;
			const boatTravel = 72 * easeSurgeOut(boatTau / 1.1) + boatTau * 11.5;
			const boatX = reduce ? 42 : boatStart + (boatTravel % boatSpan);
			const boatFade = reduce
				? 1
				: clamp01(boatTau / 0.22) * clamp01((boatX - boatStart) / 22) * clamp01((boatEnd - boatX) / 36);
			const boatBobY = reduce ? 0 : Math.sin(t * 1.45) * 1.55;
			const boatRot = reduce ? 0 : Math.sin(t * 1.1 + 0.6) * 1.2;
			applySpriteTransform(
				zhBoatWrapRef.current,
				zhAlpha * boatFade,
				boatX + zhTx * 0.7,
				boatBobY + zhTy * 0.5,
				1,
				boatRot,
			);

			// 伦敦双层巴士：切换后从右侧桥头短促加速冲出 -> 丝滑减速 -> 平稳向左慢速巡航（出界后从右柔和回环）
			const busTau = s.enBusElapsed;
			const busEntryStart = w - 62;
			const busWrapStart = w + 14;
			const busEnd = -92;
			const busTravel = 108 * easeSurgeOut(busTau / 1.05) + busTau * 10;
			const busFirstSpan = busEntryStart - busEnd;
			const busWrapSpan = busWrapStart - busEnd;
			const busX = reduce
				? 228
				: busTravel < busFirstSpan
					? busEntryStart - busTravel
					: busWrapStart - ((busTravel - busFirstSpan) % busWrapSpan);
			const busEdgeFade = reduce
				? 1
				: clamp01(busTau / 0.22) * clamp01((busWrapStart - busX) / 24) * clamp01((busX - busEnd) / 36);
			const busBobY = reduce ? 0 : Math.sin(t * 13) * (busTau < 1.0 ? 0.5 : 0.26);
			applySpriteTransform(enBusWrapRef.current, enAlpha * busEdgeFade, busX + enTx * 0.7, busBobY + enTy * 0.5, 1);

			// ========== BACK CANVAS ==========
			backCtx.clearRect(0, 0, w, h);
			if (s.eclipseT < 1) {
				// 明暗切换：径向暮色日蚀扫掠（复刻参考视频丝滑切夜效果）
				const oldNight = s.eclipseToDark ? 0 : 1;
				const newNight = s.eclipseToDark ? 1 : 0;
				paintSkyMood(backCtx, w, h, zhAlpha, enAlpha, oldNight, t);
				const ec = easeOutCubic(s.eclipseT);
				const maxR = Math.hypot(w, h) * 1.15;
				backCtx.save();
				backCtx.beginPath();
				backCtx.arc(w * 0.56, h * 0.2, Math.max(1, maxR * ec), 0, Math.PI * 2);
				backCtx.clip();
				paintSkyMood(backCtx, w, h, zhAlpha, enAlpha, newNight, t);
				backCtx.restore();
			} else {
				paintSkyMood(backCtx, w, h, zhAlpha, enAlpha, night, t);
			}

			// 伦敦远景摩天轮（随 enAlpha 平滑淡入淡出）
			paintLondonEye(backCtx, w, h, t, night, enAlpha);

			// ========== FRONT CANVAS ==========
			frontCtx.clearRect(0, 0, w, h);

			// 底部水面柔光条带（双城水色平滑插值）
			const waterTop = h - 16;
			const totalW = Math.max(0.0001, zhAlpha + enAlpha);
			const enR = enAlpha / totalW;
			const wdZ = CITY_PALETTES["zh-CN"].waterDay;
			const wdE = CITY_PALETTES["en-US"].waterDay;
			const wnZ = CITY_PALETTES["zh-CN"].waterNight;
			const wnE = CITY_PALETTES["en-US"].waterNight;
			const wR = Math.round(lerp(lerp(wdZ[0], wdE[0], enR), lerp(wnZ[0], wnE[0], enR), night));
			const wG = Math.round(lerp(lerp(wdZ[1], wdE[1], enR), lerp(wnZ[1], wnE[1], enR), night));
			const wB = Math.round(lerp(lerp(wdZ[2], wdE[2], enR), lerp(wnZ[2], wnE[2], enR), night));
			const wA = lerp(lerp(wdZ[3], wdE[3], enR), lerp(wnZ[3], wnE[3], enR), night);

			const wg = frontCtx.createLinearGradient(0, waterTop, 0, h);
			wg.addColorStop(0, `rgba(${wR}, ${wG}, ${wB}, ${wA.toFixed(3)})`);
			wg.addColorStop(1, night > 0.5 ? `rgba(8, 16, 28, ${(0.86 * night).toFixed(3)})` : "rgba(255, 255, 255, 0.72)");
			frontCtx.fillStyle = wg;
			frontCtx.fillRect(0, waterTop, w, 16);

			for (let i = 0; i < 9; i++) {
				const rx = w * (0.14 + i * 0.095) + (reduce ? 0 : Math.sin(t * 1.3 + i * 1.1) * 4.5);
				const rw = 16 + (i % 3) * 12;
				const shimmer = reduce ? 0.45 : 0.24 + 0.26 * Math.sin(t * 2.1 + i * 1.35);
				frontCtx.fillStyle =
					night > 0.35
						? enR > 0.5 && i === 3
							? `rgba(224, 88, 76, ${0.32 * night * shimmer})`
							: `rgba(246, 206, 128, ${0.34 * night * shimmer})`
						: `rgba(255, 255, 255, ${0.65 * shimmer})`;
				frontCtx.fillRect(rx, waterTop + 3 + (i % 3) * 3.8, rw, 1.35);
			}

			// ----- 伦敦前景层（细雨 + 夜间 screen 灯光 + 巴士实时车灯） -----
			if (enAlpha > 0.01) {
				if (night > 0.05) {
					frontCtx.save();
					frontCtx.globalCompositeOperation = "screen";
					const nEn = night * enAlpha;

					const clockPulse = reduce ? 1 : 0.92 + 0.08 * Math.sin(t * 2.1);
					paintSoftGlow(frontCtx, w * 0.875, h * 0.42, 22, "255, 222, 148", 0.56 * nEn * clockPulse);
					paintSoftGlow(frontCtx, w * 0.875, h * 0.25, 14, "255, 214, 132", 0.32 * nEn);

					for (let i = 0; i < 6; i++) {
						const gx = w * (0.5 + i * 0.062);
						const gy = h * (0.68 + (i % 2) * 0.03);
						const flick = reduce ? 1 : 0.82 + 0.18 * Math.sin(t * 1.9 + i * 1.7);
						paintSoftGlow(frontCtx, gx, gy, 15, "252, 206, 122", 0.34 * nEn * flick);
					}

					// 与双层巴士像素级同步的车头灯束与车厢暖光
					if (busEdgeFade > 0.05) {
						const bx = busX + enTx * 0.7;
						const by = h - 38 + busBobY + enTy * 0.5;
						const busGlowAlpha = nEn * busEdgeFade;
						paintSoftGlow(frontCtx, bx + 2, by + 4, 16, "255, 228, 160", 0.52 * busGlowAlpha);
						paintSoftGlow(frontCtx, bx + 28, by - 4, 18, "255, 210, 135", 0.24 * busGlowAlpha);
					}

					const originX = w * 0.875;
					const originY = h * 0.22;
					const sweepA = reduce ? -0.42 : -0.42 + Math.sin(t * 0.5) * 0.48;
					const sweepB = reduce ? 0.34 : 0.34 + Math.cos(t * 0.44) * 0.42;
					for (const ang of [sweepA, sweepB]) {
						frontCtx.save();
						frontCtx.translate(originX, originY);
						frontCtx.rotate(ang);
						const beam = frontCtx.createLinearGradient(0, 0, 0, -h * 0.88);
						beam.addColorStop(0, `rgba(246, 206, 122, ${0.26 * nEn})`);
						beam.addColorStop(0.55, `rgba(246, 206, 122, ${0.08 * nEn})`);
						beam.addColorStop(1, "rgba(246, 206, 122, 0)");
						frontCtx.fillStyle = beam;
						frontCtx.beginPath();
						frontCtx.moveTo(-2, 0);
						frontCtx.lineTo(-24, -h * 0.88);
						frontCtx.lineTo(24, -h * 0.88);
						frontCtx.lineTo(2, 0);
						frontCtx.closePath();
						frontCtx.fill();
						frontCtx.restore();
					}
					frontCtx.restore();
				}

				const rainColor = night > 0.5 ? "186, 212, 245" : "98, 128, 162";
				frontCtx.lineWidth = 0.9;
				for (const drop of rainRef.current) {
					if (!reduce) {
						drop.y += drop.speed * dt;
						drop.x += drop.drift * dt;
						if (drop.y > 0.92) {
							if (splashesRef.current.length < 14) {
								splashesRef.current.push({
									x: drop.x,
									y: 0.92 + Math.random() * 0.03,
									r: 1,
									maxR: 3.5 + Math.random() * 3.5,
									alpha: 0.38,
								});
							}
							drop.y = -0.05;
							drop.x = 0.28 + Math.random() * 0.82;
						}
					}
					const px = drop.x * w;
					const py = drop.y * h;
					frontCtx.strokeStyle = `rgba(${rainColor}, ${drop.alpha * lerp(0.75, 0.45, night) * enAlpha})`;
					frontCtx.beginPath();
					frontCtx.moveTo(px, py);
					frontCtx.lineTo(px + drop.drift * 15, py + drop.len);
					frontCtx.stroke();
				}

				for (let i = splashesRef.current.length - 1; i >= 0; i--) {
					const sp = splashesRef.current[i];
					if (!sp) continue;
					if (!reduce) {
						sp.r += dt * 14;
						sp.alpha -= dt * 1.35;
					}
					if (sp.alpha <= 0 || sp.r > sp.maxR) {
						splashesRef.current.splice(i, 1);
						continue;
					}
					frontCtx.strokeStyle = `rgba(${rainColor}, ${sp.alpha * 0.65 * enAlpha})`;
					frontCtx.lineWidth = 0.75;
					frontCtx.beginPath();
					frontCtx.ellipse(sp.x * w, sp.y * h, sp.r, sp.r * 0.28, 0, 0, Math.PI * 2);
					frontCtx.stroke();
				}
			}

			// ----- 江南前景层（落英 + 乌篷船实时水影/灯火 + 夜间古塔与孔明灯） -----
			if (zhAlpha > 0.01) {
				for (const petal of petalsRef.current) {
					if (!reduce) {
						petal.y += petal.vy * dt;
						petal.x += (petal.vx + Math.sin(t * 1.5 + petal.phase) * 0.014) * dt;
						petal.rot += dt * 1.0;
						if (petal.y > 0.92 || petal.x > 1.04) {
							petal.y = -0.04;
							petal.x = 0.38 + Math.random() * 0.62;
						}
					}
					frontCtx.save();
					frontCtx.translate(petal.x * w, petal.y * h);
					frontCtx.rotate(petal.rot);
					frontCtx.fillStyle =
						night > 0.45
							? `rgba(246, 206, 134, ${lerp(0.45, 0.3, night) * zhAlpha})`
							: `rgba(224, 158, 168, ${0.52 * zhAlpha})`;
					frontCtx.beginPath();
					frontCtx.ellipse(0, 0, petal.size, petal.size * 0.5, 0, 0, Math.PI * 2);
					frontCtx.fill();
					frontCtx.restore();
				}

				// 与乌篷船像素级同步的湖面柔和倒影
				const bx = boatX + zhTx * 0.7;
				frontCtx.fillStyle =
					night > 0.45
						? `rgba(246, 206, 122, ${0.26 * night * zhAlpha})`
						: `rgba(76, 128, 112, ${0.16 * (1 - night) * zhAlpha})`;
				frontCtx.beginPath();
				frontCtx.ellipse(bx + 46, h - 8, 34, 2.2, 0, 0, Math.PI * 2);
				frontCtx.fill();

				if (night > 0.05) {
					frontCtx.save();
					frontCtx.globalCompositeOperation = "screen";
					const nZh = night * zhAlpha;

					// 乌篷船船头灯笼与水中倒影微光
					paintSoftGlow(frontCtx, bx + 84, h - 25 + boatBobY, 12, "255, 210, 120", 0.62 * nZh);
					paintSoftGlow(frontCtx, bx + 84, h - 8, 14, "255, 198, 108", 0.32 * nZh);

					const tiers = [0.29, 0.39, 0.49, 0.59, 0.7];
					tiers.forEach((ty, idx) => {
						const pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 1.8 + idx * 0.9);
						paintSoftGlow(frontCtx, w * 0.835, h * ty, 15, "255, 206, 118", 0.42 * nZh * pulse);
					});

					const lanterns = [
						{ x: 0.62, y: 0.77 },
						{ x: 0.71, y: 0.76 },
						{ x: 0.76, y: 0.76 },
					];
					for (const lt of lanterns) {
						paintSoftGlow(frontCtx, w * lt.x, h * lt.y, 13, "250, 140, 88", 0.44 * nZh);
					}

					const skyLanterns = [
						{ x: 0.52, y: 0.44, s: 1.0, sp: 0.35, ph: 0 },
						{ x: 0.63, y: 0.28, s: 0.8, sp: 0.28, ph: 1.8 },
						{ x: 0.72, y: 0.38, s: 0.72, sp: 0.32, ph: 3.1 },
					];
					for (const sl of skyLanterns) {
						const dy = reduce ? 0 : Math.sin(t * sl.sp + sl.ph) * 8;
						const dx = reduce ? 0 : Math.cos(t * sl.sp * 0.8 + sl.ph) * 4;
						const lx = w * sl.x + dx;
						const ly = h * sl.y + dy;
						paintSoftGlow(frontCtx, lx, ly, 12 * sl.s, "255, 206, 122", 0.48 * nZh);
						frontCtx.fillStyle = `rgba(255, 224, 156, ${0.88 * nZh})`;
						frontCtx.beginPath();
						frontCtx.roundRect(lx - 2.4 * sl.s, ly - 3.2 * sl.s, 4.8 * sl.s, 6.2 * sl.s, 1.4 * sl.s);
						frontCtx.fill();
					}
					frontCtx.restore();
				}
			}
		};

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
		<div ref={stageRef} className="pointer-events-none absolute inset-0 overflow-hidden">
			{/* 第 1 层：天色晕染、星月与远景摩天轮 */}
			<canvas ref={backRef} className="absolute inset-0 z-[1] h-full w-full" />

			{/* 第 2 层：常驻 DOM 的双城水彩地标（单 rAF 同步重叠交叉过渡，零卸载闪烁） */}
			<div
				ref={zhLandmarkWrapRef}
				style={{
					transformOrigin: "82% 100%",
					willChange: "transform, opacity",
					maskImage: LANDMARK_MASK,
					WebkitMaskImage: LANDMARK_MASK,
				}}
				className="absolute inset-0 z-[2] overflow-hidden"
			>
				<img
					ref={zhLandmarkImgRef}
					src={jiangnanLandmarkUrl}
					alt=""
					aria-hidden="true"
					decoding="sync"
					draggable={false}
					className="absolute -right-1 bottom-[8px] h-[196px] w-auto max-w-none select-none object-contain object-bottom"
				/>
			</div>

			<div
				ref={enLandmarkWrapRef}
				style={{
					transformOrigin: "82% 100%",
					willChange: "transform, opacity",
					maskImage: LANDMARK_MASK,
					WebkitMaskImage: LANDMARK_MASK,
				}}
				className="absolute inset-0 z-[2] overflow-hidden"
			>
				<img
					ref={enLandmarkImgRef}
					src={londonLandmarkUrl}
					alt=""
					aria-hidden="true"
					decoding="sync"
					draggable={false}
					className="absolute -right-2 bottom-[10px] h-[184px] w-auto max-w-none select-none object-contain object-bottom"
				/>
			</div>

			{/* 第 4 层：常驻 DOM 的前景动态水彩载具（由同一 rAF 驱动，与 frontCanvas 灯光倒影逐帧同步） */}
			<div
				ref={zhBoatWrapRef}
				style={{ willChange: "transform, opacity" }}
				className="absolute bottom-[9px] left-0 z-[4]"
			>
				<img
					ref={zhBoatImgRef}
					src={jiangnanBoatUrl}
					alt=""
					aria-hidden="true"
					decoding="sync"
					draggable={false}
					className="h-[22px] w-auto select-none drop-shadow-[0_2px_2px_rgba(20,40,42,0.18)]"
				/>
			</div>

			<div
				ref={enBusWrapRef}
				style={{ willChange: "transform, opacity" }}
				className="absolute bottom-[28px] left-0 z-[4]"
			>
				<div className="relative">
					<img
						ref={enBusImgRef}
						src={londonBusUrl}
						alt=""
						aria-hidden="true"
						decoding="sync"
						draggable={false}
						className="h-[32px] w-auto select-none"
					/>
					<span
						aria-hidden="true"
						className="absolute -bottom-[1.5px] left-[6%] right-[6%] h-[3px] rounded-full bg-black/25 blur-[1.5px]"
					/>
				</div>
			</div>

			{/* 第 5 层：水面柔光、天气粒子与暗夜 screen 混合灯火 */}
			<canvas ref={frontRef} className="absolute inset-0 z-[5] h-full w-full" />
		</div>
	);
}
