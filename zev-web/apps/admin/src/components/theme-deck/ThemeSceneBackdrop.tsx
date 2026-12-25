import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion } from "motion/react";
import { useThemeSettingsStore } from "@/store/theme-settings";
import { IndustrialBackdropStage } from "./IndustrialThemeArt";
import {
	getPaletteCardMeta,
	getThemePosterUrl,
	getThemeVideoUrl,
	getThemeWidescreenPosterUrl,
	getThemeWidescreenVideoUrl,
} from "./palettes";

/**
 * 全域主题画风沉浸底图：
 * 优先使用原生 1920×1080 宽屏高清底图/动态循环视频（已由 raea 渲染的主题），
 * 其余主题回退至原图并保持 1:1 无多余拉伸，柔和融入整个工作台背后。
 */
export function ThemeSceneBackdrop() {
	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const reduce = useShouldReduceMotion();
	const meta = getPaletteCardMeta(colorTheme);
	const posterUrl = meta.hasWidescreenAsset ? getThemeWidescreenPosterUrl(colorTheme) : getThemePosterUrl(colorTheme);
	const useLiveVideo = Boolean(meta.hasVideo && !reduce);
	const videoUrl =
		meta.hasWidescreenAsset && meta.hasWidescreenVideo
			? getThemeWidescreenVideoUrl(colorTheme)
			: getThemeVideoUrl(colorTheme);
	const objectPosition = meta.hasWidescreenAsset ? (meta.widescreenFocalPoint ?? "center") : "center";

	return (
		<div
			aria-hidden="true"
			className="zev-scene-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
		>
			{/* 基础渐变底盘 */}
			<div className="absolute inset-0" style={{ background: "var(--zev-stage-bg)" }} />

			{/* 主题艺术插画 / 动态视频沉浸层（程序化工业主题使用纯矢量舞台，零外部资源依赖） */}
			{meta.isProcedural && colorTheme === "aether-industrial" ? (
				<IndustrialBackdropStage variant="workspace" />
			) : (
				<AnimatePresence mode="sync">
					<motion.div
						key={colorTheme}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: reduce ? 0.15 : 0.55, ease: [0.22, 1, 0.36, 1] }}
						className="zev-scene-media absolute inset-0"
					>
						<img
							src={posterUrl}
							alt=""
							decoding="async"
							style={{ objectPosition }}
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
								preload="metadata"
								style={{ objectPosition }}
								className="absolute inset-0 h-full w-full object-cover"
							/>
						) : null}
					</motion.div>
				</AnimatePresence>
			)}

			{/* 画风专属纹理层（波普网点 / 赛博扫描网格 / 水墨宣纸 / 晶透光晕） */}
			<div className="zev-art-pattern absolute inset-0" />

			{/* 可读性柔和压层：确保各业务页面文字、表格与按钮始终高对比清晰 */}
			<div className="zev-scene-scrim absolute inset-0" />
		</div>
	);
}
