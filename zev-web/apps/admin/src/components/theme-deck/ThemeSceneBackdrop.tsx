import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion } from "motion/react";
import { useThemeSettingsStore } from "@/store/theme-settings";
import { getPaletteCardMeta, getThemePosterUrl, getThemeVideoUrl } from "./palettes";

/**
 * 全域主题画风沉浸底图：
 * 将当前主题的艺术插画 / 动态循环视频与对应画风纹理（波普网点、赛博网格、水墨云气、晶透极光）
 * 柔和融入整个工作台背后，让切卡不再只是换色，而是整体切换视觉世界。
 */
export function ThemeSceneBackdrop() {
	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const reduce = useShouldReduceMotion();
	const meta = getPaletteCardMeta(colorTheme);
	const posterUrl = getThemePosterUrl(colorTheme);
	const useLiveVideo = Boolean(meta.hasVideo && !reduce);

	return (
		<div
			aria-hidden="true"
			className="zev-scene-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
		>
			{/* 基础渐变底盘 */}
			<div className="absolute inset-0" style={{ background: "var(--zev-stage-bg)" }} />

			{/* 主题艺术插画 / 动态视频沉浸层 */}
			<AnimatePresence mode="sync">
				<motion.div
					key={colorTheme}
					initial={{ opacity: 0, scale: 1.06 }}
					animate={{ opacity: 1, scale: 1.02 }}
					exit={{ opacity: 0 }}
					transition={{ duration: reduce ? 0.15 : 0.65, ease: [0.22, 1, 0.36, 1] }}
					className="zev-scene-media absolute inset-0"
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

			{/* 画风专属纹理层（波普网点 / 赛博扫描网格 / 水墨宣纸 / 晶透光晕） */}
			<div className="zev-art-pattern absolute inset-0" />

			{/* 可读性柔和压层：确保各业务页面文字、表格与按钮始终高对比清晰 */}
			<div className="zev-scene-scrim absolute inset-0" />
		</div>
	);
}
