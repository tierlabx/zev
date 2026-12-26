import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useEffect, useState } from "react";
import ShaderCraneBackground from "@/components/ShaderCraneBackground";
import ShaderKoiBackground, { type ShaderKoiBackgroundHandle } from "@/components/ShaderKoiBackground";
import { IndustrialBackdropStage } from "@/components/theme-deck/IndustrialThemeArt";
import {
	getPaletteCardMeta,
	getThemePosterUrl,
	getThemeVideoUrl,
	getThemeWidescreenPosterUrl,
	getThemeWidescreenVideoUrl,
} from "@/components/theme-deck/palettes";
import { type ColorThemePreset, useThemeSettingsStore } from "@/store/theme-settings";

interface LoginThemeBackgroundProps {
	onCanvasReadyChange?: (ready: boolean) => void;
}

const KOI_THEMES = new Set<ColorThemePreset>(["morandi-ink"]);
const CRANE_3D_THEMES = new Set<ColorThemePreset>(["crane-ink"]);

const LOGIN_PARTICLE_COLORS: Partial<
	Record<ColorThemePreset, { color: string; mode: "petals" | "fireflies" | "embers" | "stars" }>
> = {
	"blossom-giant": { color: "#F7B8D6", mode: "petals" },
	"sakura-halftone": { color: "#E870A2", mode: "petals" },
	"summer-alley": { color: "#FF6B5A", mode: "petals" },
	"forest-fireflies": { color: "#D4F857", mode: "fireflies" },
	"matrix-fern": { color: "#45C774", mode: "embers" },
	"ember-matrix": { color: "#F7B538", mode: "embers" },
	"midnight-tide": { color: "#F2AB84", mode: "stars" },
	"abyss-wave": { color: "#7CEBFF", mode: "stars" },
	"crystal-valley": { color: "#9CE8F8", mode: "stars" },
	"sky-whale": { color: "#C6E3FF", mode: "stars" },
	"acid-flora": { color: "#C9F23A", mode: "stars" },
	"monster-pop": { color: "#FFB800", mode: "stars" },
	"aether-industrial": { color: "#00F0FF", mode: "stars" },
};

const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
	id: i,
	left: `${(i * 7.1 + 4) % 92}%`,
	top: `${(i * 17.3 + 8) % 88}%`,
	size: 4 + (i % 4) * 2.2,
	duration: 5.5 + (i % 5) * 1.4,
	delay: (i * 0.55) % 4.2,
}));

function LoginAmbientParticles({ themeId, reduce }: { themeId: ColorThemePreset; reduce: boolean }) {
	if (reduce) return null;
	const cfg = LOGIN_PARTICLE_COLORS[themeId] ?? { color: "#FFFFFF", mode: "stars" };

	if (cfg.mode === "petals") {
		return (
			<div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
				{PARTICLES.slice(0, 12).map((p) => (
					<motion.svg
						key={p.id}
						width={p.size + 6}
						height={p.size + 6}
						viewBox="0 0 16 16"
						initial={{ y: -24, x: 0, rotate: 0, opacity: 0 }}
						animate={{
							y: ["-5vh", "105vh"],
							x: [0, p.id % 2 === 0 ? -42 : 28, -18],
							rotate: [0, 220, 420],
							opacity: [0, 0.9, 0.85, 0],
						}}
						transition={{
							duration: p.duration + 3,
							delay: p.delay,
							repeat: Number.POSITIVE_INFINITY,
							ease: "easeInOut",
						}}
						style={{ left: p.left }}
						className="absolute top-0"
					>
						<path d="M8 1C12 4 14 9 8 15C2 9 4 4 8 1Z" fill={cfg.color} />
					</motion.svg>
				))}
			</div>
		);
	}

	return (
		<div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
			{PARTICLES.map((p) => (
				<motion.span
					key={p.id}
					animate={
						cfg.mode === "embers"
							? {
									y: [30, -140],
									x: [0, p.id % 2 === 0 ? 18 : -18],
									opacity: [0, 0.95, 0],
									scale: [0.5, 1.2, 0.3],
								}
							: {
									y: [0, -28, 12, 0],
									x: [0, p.id % 2 === 0 ? 16 : -16, 0],
									opacity: [0.18, 0.95, 0.25, 0.18],
									scale: [0.7, 1.35, 0.8, 0.7],
								}
					}
					transition={{
						duration: p.duration,
						delay: p.delay,
						repeat: Number.POSITIVE_INFINITY,
						ease: "easeInOut",
					}}
					style={{
						left: p.left,
						top: p.top,
						width: p.size,
						height: p.size,
						backgroundColor: cfg.color,
						boxShadow: `0 0 ${p.size * 2.5}px ${cfg.color}`,
						borderRadius: cfg.mode === "embers" ? "2px" : "9999px",
						transform: cfg.mode === "embers" ? "rotate(45deg)" : undefined,
					}}
					className="absolute"
				/>
			))}
		</div>
	);
}

/**
 * 全主题定制登录背景舞台（三轨自适应，消除模糊、裁切与水印）：
 * - 轨道 A（仅墨韵月雾 morandi-ink）：保留实时 3D WebGL 锦鲤池 ShaderKoiBackground
 * - 轨道 B（其余 14 套已升级 raea 16:9 高清宽屏主题）：原生 1920×1080 像素 1:1 锐利呈现 + GPU 无缝循环视频（无重复 DOM 粒子）
 * - 轨道 C（兜底兼容未生成宽屏原画的竖版主题）：桌面端采用「沉浸柔焦宽屏环境 + 左侧原比例完整画廊舞台」
 */
export const LoginThemeBackground = forwardRef<ShaderKoiBackgroundHandle, LoginThemeBackgroundProps>(
	function LoginThemeBackground({ onCanvasReadyChange }, ref) {
		const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
		const reduce = useShouldReduceMotion();
		const isKoiTheme = KOI_THEMES.has(colorTheme);
		const isCrane3DTheme = CRANE_3D_THEMES.has(colorTheme);
		const is3DTheme = isKoiTheme || isCrane3DTheme;
		const meta = getPaletteCardMeta(colorTheme);
		const [readyVideoKey, setReadyVideoKey] = useState<string | null>(null);

		useEffect(() => {
			if (!is3DTheme) {
				onCanvasReadyChange?.(true);
			}
		}, [is3DTheme, onCanvasReadyChange]);

		if (isKoiTheme) {
			return <ShaderKoiBackground ref={ref} onCanvasReadyChange={onCanvasReadyChange} />;
		}

		// img2threejs 单图程序化重建：朱砂玄鹤 3D 水墨赤日松林舞台
		if (isCrane3DTheme) {
			return <ShaderCraneBackground ref={ref} onCanvasReadyChange={onCanvasReadyChange} />;
		}

		// 程序化工业主题（深空工业 aether-industrial）：纯矢量数字孪生沙盘舞台
		if (meta.isProcedural && colorTheme === "aether-industrial") {
			return <IndustrialBackdropStage variant="login" />;
		}

		// 轨道 B：raea 1920×1080 原生宽屏高清动画背景
		if (meta.hasWidescreenAsset) {
			const posterUrl = getThemeWidescreenPosterUrl(colorTheme);
			const videoUrl = getThemeWidescreenVideoUrl(colorTheme);
			const useLiveVideo = Boolean(meta.hasWidescreenVideo && !reduce);
			const isVideoReady = readyVideoKey === colorTheme;
			const focalPoint = meta.widescreenFocalPoint ?? "32% 50%";

			return (
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 overflow-hidden select-none"
					style={{ backgroundColor: meta.cardBg }}
				>
					<AnimatePresence mode="sync">
						<motion.div
							key={colorTheme}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							exit={{ opacity: 0 }}
							transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.22, 1, 0.36, 1] }}
							className="absolute inset-0"
						>
							<img
								src={posterUrl}
								alt=""
								decoding="async"
								draggable={false}
								style={{ objectPosition: focalPoint }}
								className="h-full w-full object-cover"
							/>
							{useLiveVideo ? (
								<video
									key={videoUrl}
									src={videoUrl}
									poster={posterUrl}
									autoPlay
									loop
									muted
									playsInline
									preload="auto"
									onCanPlay={() => setReadyVideoKey(colorTheme)}
									style={{ objectPosition: focalPoint }}
									className={cn(
										"absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
										isVideoReady ? "opacity-100" : "opacity-0",
									)}
								/>
							) : null}
						</motion.div>
					</AnimatePresence>

					{/* 左侧保持清澈通透，仅右侧轻柔暗角提升登录卡片对比度 */}
					<div className="absolute inset-0 bg-gradient-to-r from-transparent via-black/8 to-black/40" />
				</div>
			);
		}

		// 轨道 C：其余尚未补齐宽屏原画的竖版主题
		const portraitPoster = getThemePosterUrl(colorTheme);
		const portraitVideo = getThemeVideoUrl(colorTheme);
		const usePortraitVideo = Boolean(meta.hasVideo && !reduce);
		const isPortraitVideoReady = readyVideoKey === colorTheme;
		const cropWatermark = Boolean(meta.hasPortraitWatermark);

		return (
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 overflow-hidden select-none"
				style={{ backgroundColor: meta.cardBg }}
			>
				<AnimatePresence mode="sync">
					<motion.div
						key={colorTheme}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.22, 1, 0.36, 1] }}
						className="absolute inset-0"
					>
						{/* 桌面宽屏底层沉浸柔焦环境，消除黑边并延展主题色调至登录卡片后方 */}
						<img
							src={portraitPoster}
							alt=""
							decoding="async"
							draggable={false}
							className="hidden h-full w-full scale-110 object-cover object-center blur-3xl saturate-125 brightness-[0.68] md:block"
						/>

						{/* 移动端 / 窄竖屏：满屏原比例铺展（有水印主题向上偏移裁去底部文字带） */}
						<div className="absolute inset-0 overflow-hidden md:hidden">
							<img
								src={portraitPoster}
								alt=""
								decoding="async"
								draggable={false}
								className={cn(
									"w-full object-cover",
									cropWatermark ? "absolute inset-x-0 top-0 h-[121%] object-top" : "h-full object-center",
								)}
							/>
							{usePortraitVideo ? (
								<video
									key={`mobile-${portraitVideo}`}
									src={portraitVideo}
									poster={portraitPoster}
									autoPlay
									loop
									muted
									playsInline
									preload="metadata"
									onCanPlay={() => setReadyVideoKey(colorTheme)}
									className={cn(
										"absolute inset-x-0 top-0 w-full object-cover transition-opacity duration-500",
										cropWatermark ? "h-[121%] object-top" : "h-full object-center",
										isPortraitVideoReady ? "opacity-100" : "opacity-0",
									)}
								/>
							) : null}
						</div>

						{/* 桌面宽屏左侧主画幅画廊舞台：原比例完整展示，避免横向放大模糊与主体裁切 */}
						<div className="absolute inset-y-[5vh] left-[4vw] right-[calc(420px+12vw)] hidden items-center justify-center md:flex">
							<div
								className={cn(
									"relative h-full max-h-full max-w-full overflow-hidden rounded-2xl ring-1 ring-white/15 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.65)]",
									cropWatermark ? "aspect-[10/19]" : "aspect-[3/4]",
								)}
							>
								<img
									src={portraitPoster}
									alt=""
									decoding="async"
									draggable={false}
									className={cn(
										"w-full object-cover",
										cropWatermark ? "absolute inset-x-0 top-0 h-[121%] object-top" : "h-full object-center",
									)}
								/>
								{usePortraitVideo ? (
									<video
										key={`desktop-${portraitVideo}`}
										src={portraitVideo}
										poster={portraitPoster}
										autoPlay
										loop
										muted
										playsInline
										preload="metadata"
										onCanPlay={() => setReadyVideoKey(colorTheme)}
										className={cn(
											"absolute inset-x-0 top-0 w-full object-cover transition-opacity duration-500",
											cropWatermark ? "h-[121%] object-top" : "h-full object-center",
											isPortraitVideoReady ? "opacity-100" : "opacity-0",
										)}
									/>
								) : null}
							</div>
						</div>
					</motion.div>
				</AnimatePresence>

				{/* 右侧轻柔暗角压层，保证登录卡片高对比清晰 */}
				<div className="absolute inset-0 bg-gradient-to-r from-black/5 via-black/14 to-black/44" />

				{/* 主题专属动态前景粒子（仅竖版过渡主题启用） */}
				<LoginAmbientParticles themeId={colorTheme} reduce={reduce} />
			</div>
		);
	},
);
