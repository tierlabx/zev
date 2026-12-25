import { cn } from "@zev/ui/lib/utils";
import { useEffect, useRef } from "react";
import type { ColorThemePreset } from "@/store/theme-settings";
import { IndustrialCardPoster } from "./IndustrialThemeArt";
import { getPaletteCardMeta, getThemePosterUrl, getThemeVideoUrl } from "./palettes";

interface ColorCardArtProps {
	themeId: ColorThemePreset;
	className?: string;
	/** 为动态视频主题卡启用静音循环播放（仅在激活或悬停时开启以节省性能） */
	playVideo?: boolean;
}

/**
 * 全出血艺术插画与动态循环视频封面（统一呈现 15 套主题设计包）
 */
export function ColorCardArt({ themeId, className, playVideo = false }: ColorCardArtProps) {
	const meta = getPaletteCardMeta(themeId);
	const posterUrl = getThemePosterUrl(themeId);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const shouldPlayVideo = Boolean(meta.hasVideo && !meta.isProcedural && playVideo);

	useEffect(() => {
		const el = videoRef.current;
		if (!el) return;
		if (shouldPlayVideo) {
			const promise = el.play();
			if (promise && typeof promise.catch === "function") {
				promise.catch(() => {});
			}
		} else {
			el.pause();
		}
	}, [shouldPlayVideo]);

	if (meta.isProcedural && themeId === "aether-industrial") {
		return <IndustrialCardPoster className={className} />;
	}

	return (
		<div
			className={cn("relative overflow-hidden", className)}
			style={{ backgroundColor: meta.cardBg }}
			aria-hidden="true"
		>
			<img
				src={posterUrl}
				alt=""
				loading="lazy"
				decoding="async"
				draggable={false}
				className="h-full w-full object-cover object-center"
			/>
			{shouldPlayVideo ? (
				<video
					ref={videoRef}
					src={getThemeVideoUrl(themeId)}
					poster={posterUrl}
					autoPlay
					loop
					muted
					playsInline
					preload="metadata"
					className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
				/>
			) : null}
		</div>
	);
}
