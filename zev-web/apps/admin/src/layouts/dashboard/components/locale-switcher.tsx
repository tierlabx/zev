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
import { CITY_PALETTES, LocaleCityStage } from "./locale-scene-canvas";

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
		cityEn: "Jiangnan · West Lake",
		subtitleZh: "简体中文 · 东方水彩界面",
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
 * 参考 city-checkout 统一单 rAF 物理引擎重构的 ZEV 5 层景深水彩语言切换弹窗：
 * - 双城地标与前景载具常驻 DOM，切城时旧城退场与新城欠阻尼弹簧入场同步重叠进行（零空窗）
 * - 明暗主题切换采用径向暮色日蚀扫掠，地标滤镜、水面波纹与夜间灯火逐帧锁死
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
					className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group outline-none focus-visible:shadow-[var(--shadow-focus)] cursor-pointer"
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
				{/* 上半部 5 层景深水彩动态城市舞台 */}
				<div className="relative h-[212px] w-full overflow-hidden">
					<LocaleCityStage locale={locale} dark={isDark} active={open} reduce={reduce} />

					{/* 第 3 层：水际微光地平线 */}
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-[16px] z-[3] h-[1px] transition-[background] duration-500"
						style={{ background: isDark ? palette.horizonNight : palette.horizonDay }}
					/>

					{/* 第 6 层：左侧文字槽位与脉动指示器（使用 popLayout 同步滑入滑出，零等待停顿） */}
					<div
						className={cn(
							"relative z-10 flex h-full max-w-[235px] flex-col justify-between p-5 pb-7 transition-colors duration-500",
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
										transition={{ duration: 0.78, ease: "easeOut" }}
										className="absolute inset-0 rounded-full"
										style={{ backgroundColor: accentColor }}
									/>
								) : null}
								<span
									className="relative size-2 rounded-full transition-colors duration-300"
									style={{ backgroundColor: accentColor }}
								/>
							</span>
							<span
								className={cn(
									"text-[10.5px] font-semibold uppercase tracking-[0.14em] transition-colors duration-500",
									isDark ? "text-white/75" : "text-black/60",
								)}
							>
								{t("localeSwitcher.kicker")} · {isDark ? t("localeSwitcher.nightfall") : t("localeSwitcher.daylight")}
							</span>
						</div>

						<div className="space-y-1">
							<div className="relative h-10 overflow-hidden">
								<AnimatePresence mode="popLayout" initial={false}>
									<motion.div
										key={scene.code}
										initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
										animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
										exit={reduce ? { opacity: 0 } : { opacity: 0, y: -20 }}
										transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
										className="font-mono text-[36px] font-bold leading-none tracking-[-0.035em] tabular-nums"
									>
										{scene.code}
									</motion.div>
								</AnimatePresence>
							</div>
							<div className="relative h-[18px] overflow-hidden">
								<AnimatePresence mode="popLayout" initial={false}>
									<motion.p
										key={`${locale}-city-label`}
										initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
										animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
										exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
										transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
										className="text-[13px] font-semibold leading-tight"
									>
										{isEn ? scene.cityEn : scene.cityZh}
									</motion.p>
								</AnimatePresence>
							</div>
							<p
								className={cn("text-[11px] transition-colors duration-500", isDark ? "text-white/70" : "text-black/60")}
							>
								{isEn ? scene.subtitleEn : scene.subtitleZh}
							</p>
						</div>
					</div>
				</div>

				{/* 下半部界面语言分段切换区 */}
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
