import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useEffect } from "react";
import ShaderKoiBackground, { type ShaderKoiBackgroundHandle } from "@/components/ShaderKoiBackground";
import { getPaletteCardMeta, getThemePosterUrl, getThemeVideoUrl } from "@/components/theme-deck/palettes";
import { type ColorThemePreset, useThemeSettingsStore } from "@/store/theme-settings";

interface LoginThemeBackgroundProps {
	onCanvasReadyChange?: (ready: boolean) => void;
}

const KOI_THEMES = new Set<ColorThemePreset>(["morandi-ink", "crane-ink", "dune-terracotta"]);

const LOGIN_PARTICLE_COLORS: Partial<Record<ColorThemePreset, { color: string; mode: "petals" | "fireflies" | "embers" | "stars" }>> = {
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
};

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
	id: i,
	left: `${(i * 6.3 + 4) % 94}%`,
	top: `${(i * 17.3 + 8) % 88}%`,
	size: 4 + (i % 4) * 2.4,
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
 * 全主题定制登录背景舞台：
 * - 墨韵月雾 / 朱砂玄鹤 / 大漠赤陶：保留并升级 3D 霁蓝金箔 × 朱红珍珠纱斗鱼锦鲤池（支持 ink-surge / camera-dive 过场）
 * - 晶穹花谷 / 夏巷贩卖机 / 云海苍鲸：全屏高清动态循环视频 + 呼吸运镜 + 主题粒子
 * - 其余 9 套主题：全屏高清插画 + 柔和 Ken Burns 运镜 + 专属花瓣 / 萤火虫 / 熔岩火星 / 星尘动效
 */
export const LoginThemeBackground = forwardRef<ShaderKoiBackgroundHandle, LoginThemeBackgroundProps>(
	function LoginThemeBackground({ onCanvasReadyChange }, ref) {
		const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
		const reduce = useShouldReduceMotion();
		const isKoiTheme = KOI_THEMES.has(colorTheme);
		const meta = getPaletteCardMeta(colorTheme);

		useEffect(() => {
			if (!isKoiTheme) {
				onCanvasReadyChange?.(true);
			}
		}, [isKoiTheme, onCanvasReadyChange]);

		if (isKoiTheme) {
			return <ShaderKoiBackground ref={ref} onCanvasReadyChange={onCanvasReadyChange} />;
		}

		const posterUrl = getThemePosterUrl(colorTheme);
		const useLiveVideo = Boolean(meta.hasVideo && !reduce);

		return (
			<div aria-hidden="true" className="absolute inset-0 overflow-hidden select-none pointer-events-none bg-[#0b1017]">
				<AnimatePresence mode="sync">
					<motion.div
						key={colorTheme}
						initial={{ opacity: 0, scale: 1.08 }}
						animate={
							reduce
								? { opacity: 1, scale: 1 }
								: {
										opacity: 1,
										scale: [1.02, 1.07, 1.02],
										x: [0, -10, 0],
									}
						}
						exit={{ opacity: 0 }}
						transition={
							reduce
								? { duration: 0.2 }
								: {
										opacity: { duration: 0.5 },
										scale: { duration: 22, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" },
										x: { duration: 26, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" },
									}
						}
						className="absolute inset-0"
					>
						<img
							src={posterUrl}
							alt=""
							decoding="async"
							className="h-full w-full object-cover object-center"
						/>
						{useLiveVideo ? (
							<video
								src={getThemeVideoUrl(colorTheme)}
								poster={posterUrl}
								autoPlay
								loop
								muted
								playsInline
								preload="metadata"
								className="absolute inset-0 h-full w-full object-cover object-center"
							/>
						) : null}
					</motion.div>
				</AnimatePresence>

				{/* 右侧轻柔暗角压层，让左侧插画完全清晰、右侧登录卡片对比度极佳 */}
				<div className="absolute inset-0 bg-gradient-to-r from-black/10 via-black/18 to-black/48" />

				{/* 主题专属动态前景粒子 / 飘落花瓣 / 萤火虫 / 火星 */}
				<LoginAmbientParticles themeId={colorTheme} reduce={reduce} />
			</div>
		);
	},
);
