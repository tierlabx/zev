import { AnimateIcon } from "@animate-ui/react/icons";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { Globe } from "@zev/ui/components/animate-ui/icons/globe";
import { Popover, PopoverContent, PopoverTrigger } from "@zev/ui/components/popover";
import { cn } from "@zev/ui/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { LOCALE_OPTIONS, useI18n } from "@/i18n";
import type { Locale } from "@/store/locale";
import { CITY_PALETTES, JiangnanCitySvg, LocaleCityCanvasStage, LondonCitySvg } from "./locale-scene-canvas";

interface SceneMeta {
	code: string;
	cityZh: string;
	cityEn: string;
	subtitleZh: string;
	subtitleEn: string;
}

const LOCALE_SCENES: Record<Locale, SceneMeta> = {
	"zh-CN": {
		code: "ZH",
		cityZh: "江南烟雨 · 西湖画桥",
		cityEn: "Jiangnan · Ink Pavilion",
		subtitleZh: "简体中文 · 东方水墨界面",
		subtitleEn: "Simplified Chinese locale",
	},
	"en-US": {
		code: "EN",
		cityZh: "泰晤士都会 · 雾都钟楼",
		cityEn: "London · Thames Skyline",
		subtitleZh: "English · 国际协作界面",
		subtitleEn: "English · International UI",
	},
};

/**
 * 参考 city-checkout 编排的 ZEV 双境域多层 Canvas 语言切换动效弹窗：
 * - 5 层景深：backCanvas（径向天色铺开/新月星群/24 舱摩天轮）+ 建筑剪影（0.95s 阻尼视差升落）
 *   + horizon-rule 发光地平线 + 动态前景载具（乌篷船/孔明灯/双层巴士）+ frontCanvas（斜雨/花瓣/探照灯/倒影）
 * - 自动跟随全局明暗模式渲染白昼 / 暗夜双态光影，底部仅保留简洁语言切换控件
 */
export function LocaleSwitcherPopover() {
	const { locale, setLocale, t } = useI18n();
	const { resolvedTheme } = useTheme();
	const reduce = useShouldReduceMotion();
	const [open, setOpen] = useState(false);

	const isDark = resolvedTheme === "dark";
	const scene = LOCALE_SCENES[locale];
	const palette = CITY_PALETTES[locale];
	const isEn = locale === "en-US";
	const accentColor = isDark ? palette.accentNight : palette.accentDay;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label={t("header.switchLanguage")}
					title={t("header.switchLanguage")}
					className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full transition-colors group outline-none focus-visible:shadow-[var(--shadow-focus)] cursor-pointer"
				>
					<AnimateIcon animateOnHover className="inline-flex items-center justify-center">
						<Globe className="size-4" />
					</AnimateIcon>
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				sideOffset={8}
				className="zev-squircle w-[424px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[var(--ui-radius-popover)] border-[length:var(--ui-border-width)] border-[var(--color-line-strong)] bg-[var(--color-surface-raised)] p-0 shadow-[var(--ui-popover-shadow)]"
			>
				{/* 上半部 5 层景深动态城市舞台 */}
				<div className="relative h-[212px] w-full overflow-hidden">
					<LocaleCityCanvasStage locale={locale} dark={isDark} active={open} reduce={reduce} />

					{/* 第 2 层：高精细建筑剪影（左缘渐隐蒙版 + 0.95s 阻尼弹簧视差升落） */}
					<AnimatePresence mode="wait" initial={false}>
						<motion.div
							key={`${locale}-city`}
							initial={reduce ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.95 }}
							animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
							exit={reduce ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.97 }}
							transition={{ duration: reduce ? 0.16 : 0.95, ease: [0.22, 1, 0.36, 1] }}
							style={{
								transformOrigin: "78% 100%",
								maskImage: "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.68) 18%, rgba(0,0,0,1) 36%)",
								WebkitMaskImage: "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.68) 18%, rgba(0,0,0,1) 36%)",
							}}
							className="pointer-events-none absolute inset-0 z-[2]"
						>
							{locale === "zh-CN" ? (
								<JiangnanCitySvg dark={isDark} reduce={reduce} />
							) : (
								<LondonCitySvg dark={isDark} reduce={reduce} />
							)}
						</motion.div>
					</AnimatePresence>

					{/* 第 3 层：发光地平线分隔线 */}
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-[18px] z-[3] h-[1.5px]"
						style={{ background: isDark ? palette.horizonNight : palette.horizonDay }}
					/>
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-[18px]"
						style={{
							background: isDark
								? "linear-gradient(180deg, rgba(10,16,28,0.25) 0%, rgba(10,16,28,0.72) 100%)"
								: "linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.62) 100%)",
						}}
					/>

					{/* 第 6 层：左侧文字槽位与脉动指示器 */}
					<div
						className={cn(
							"relative z-10 flex h-full max-w-[235px] flex-col justify-between p-5 pb-7",
							isDark ? "text-[#f2f4f8]" : "text-[#141a22]",
						)}
					>
						<div className="flex items-center gap-2">
							<span className="relative flex size-2.5 items-center justify-center">
								{!reduce ? (
									<motion.span
										key={`${locale}-${isDark ? "d" : "l"}`}
										initial={{ scale: 0.65, opacity: 0.92 }}
										animate={{ scale: 2.5, opacity: 0 }}
										transition={{ duration: 0.85, ease: "easeOut" }}
										className="absolute inset-0 rounded-full"
										style={{ backgroundColor: accentColor }}
									/>
								) : null}
								<span className="relative size-2 rounded-full" style={{ backgroundColor: accentColor }} />
							</span>
							<span
								className={cn(
									"text-[10.5px] font-semibold uppercase tracking-[0.14em]",
									isDark ? "text-white/75" : "text-black/60",
								)}
							>
								{t("localeSwitcher.kicker")} · {isDark ? t("localeSwitcher.nightfall") : t("localeSwitcher.daylight")}
							</span>
						</div>

						<div className="space-y-1">
							<div className="h-11 overflow-hidden">
								<AnimatePresence mode="wait" initial={false}>
									<motion.div
										key={scene.code}
										initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
										animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
										exit={reduce ? { opacity: 0 } : { opacity: 0, y: -24 }}
										transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
										className="font-mono text-[36px] font-bold leading-none tracking-[-0.035em] tabular-nums"
									>
										{scene.code}
									</motion.div>
								</AnimatePresence>
							</div>
							<p className="text-[13px] font-semibold leading-tight">{isEn ? scene.cityEn : scene.cityZh}</p>
							<p className={cn("text-[11px]", isDark ? "text-white/70" : "text-black/60")}>
								{isEn ? scene.subtitleEn : scene.subtitleZh}
							</p>
						</div>
					</div>
				</div>

				{/* 下半部界面语言分段切换区（自动联动顶栏全局明暗模式，不重复放置外观开关） */}
				<div className="flex flex-col gap-2.5 border-t border-border/75 bg-[var(--color-surface-raised)] p-4">
					<div className="flex items-center justify-between text-xs">
						<span className="font-medium text-muted-foreground">{t("localeSwitcher.label")}</span>
						<span className="font-medium text-foreground/85">
							{LOCALE_OPTIONS.find((item) => item.value === locale)?.label}
						</span>
					</div>
					<div className="grid grid-cols-2 rounded-[var(--ui-radius-control)] border border-border bg-[var(--color-surface-inset)] p-1">
						<Highlight
							hover
							controlledItems
							className="pointer-events-none inset-0 rounded-[var(--ui-radius-item)] bg-card shadow-xs"
						>
							{LOCALE_OPTIONS.map((option) => {
								const isActive = locale === option.value;
								return (
									<HighlightItem key={option.value} value={option.value}>
										<button
											type="button"
											onClick={() => setLocale(option.value)}
											className={cn(
												"relative z-[1] flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[var(--ui-radius-item)] py-2 text-xs font-medium transition-colors",
												isActive ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
											)}
										>
											<span className="font-mono text-[10px] opacity-65">{option.value === "zh-CN" ? "ZH" : "EN"}</span>
											<span>{option.label}</span>
										</button>
									</HighlightItem>
								);
							})}
						</Highlight>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	);
}
