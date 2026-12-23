import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { Button } from "@zev/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@zev/ui/components/dialog";
import { cn } from "@zev/ui/lib/utils";
import { Check, ChevronLeft, ChevronRight, Columns3, Rows3 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import {
	type ColorThemePreset,
	DEFAULT_COLOR_THEME,
	THEME_PACK_PRESETS,
	useThemeSettingsStore,
} from "@/store/theme-settings";
import { ColorCardArt } from "./ColorCardArt";
import { COLOR_PALETTE_CARDS, getPaletteCardMeta } from "./palettes";

interface ThemeColorDeckDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

type DeckLayout = "horizontal" | "vertical";

export function ThemeColorDeckDialog({ open, onOpenChange }: ThemeColorDeckDialogProps) {
	const { locale, t } = useI18n();
	const isEn = locale.startsWith("en");
	const reduce = useShouldReduceMotion();

	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const applyThemePack = useThemeSettingsStore((state) => state.applyThemePack);
	const resetThemeSettings = useThemeSettingsStore((state) => state.resetThemeSettings);

	const [layout, setLayout] = useState<DeckLayout>("horizontal");
	const wheelLockRef = useRef(0);

	const activeIndex = Math.max(
		0,
		COLOR_PALETTE_CARDS.findIndex((card) => card.id === colorTheme),
	);
	const activeCard = getPaletteCardMeta(colorTheme);
	const activePack = THEME_PACK_PRESETS[activeCard.id];

	const getSidebarLabel = (style: (typeof activePack)["sidebarStyle"]) => {
		if (style === "floating") return t("themeSettings.sidebarStyle.floating");
		if (style === "dual") return t("themeSettings.sidebarStyle.dual");
		if (style === "header-dark") return t("themeSettings.sidebarStyle.headerDark");
		return t("themeSettings.sidebarStyle.classic");
	};
	const getRadiusLabel = (style: (typeof activePack)["radiusStyle"]) => {
		if (style === "sharp") return t("themeSettings.radiusStyle.sharp");
		if (style === "soft") return t("themeSettings.radiusStyle.soft");
		if (style === "brutal") return t("themeSettings.radiusStyle.brutal");
		return t("themeSettings.radiusStyle.squircle");
	};
	const getSurfaceLabel = (style: (typeof activePack)["surfaceStyle"]) => {
		if (style === "glass") return t("themeSettings.surfaceStyle.glass");
		if (style === "wireframe") return t("themeSettings.surfaceStyle.wireframe");
		if (style === "brutal") return t("themeSettings.surfaceStyle.brutal");
		return t("themeSettings.surfaceStyle.silk");
	};

	const stepBy = useCallback(
		(delta: number) => {
			const total = COLOR_PALETTE_CARDS.length;
			const nextIndex = (activeIndex + delta + total) % total;
			const nextCard = COLOR_PALETTE_CARDS[nextIndex];
			if (nextCard) {
				applyThemePack(nextCard.id);
			}
		},
		[activeIndex, applyThemePack],
	);

	// 滚轮阻尼切换：无论横向扇形还是纵向滚动，均一次顺滑切一张
	const handleWheel = useCallback(
		(e: React.WheelEvent<HTMLDivElement>) => {
			const now = Date.now();
			if (now - wheelLockRef.current < 180) return;
			const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
			if (Math.abs(dominant) < 12) return;
			wheelLockRef.current = now;
			stepBy(dominant > 0 ? 1 : -1);
		},
		[stepBy],
	);

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "ArrowRight" || e.key === "ArrowDown") {
				e.preventDefault();
				stepBy(1);
			} else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
				e.preventDefault();
				stepBy(-1);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [open, stepBy]);

	const selectCard = (id: ColorThemePreset) => {
		applyThemePack(id);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="zev-squircle flex max-h-[88vh] w-[calc(100vw-2rem)] sm:max-w-[920px] flex-col gap-4 overflow-hidden rounded-[22px] border border-[var(--color-line-strong)] bg-[var(--color-surface-raised)]/92 p-0 backdrop-blur-xl shadow-[var(--shadow-popover)]">
				{/* 顶部标题与视图切换 */}
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-6 pt-5 pb-4 pr-12 shrink-0">
					<DialogHeader className="space-y-1 text-left">
						<DialogTitle className="text-[16px] font-semibold tracking-[-0.015em] text-foreground">
							{t("themeSettings.colorDeck.title")}
						</DialogTitle>
						<DialogDescription className="text-xs text-muted-foreground">
							{t("themeSettings.colorDeck.description")}
						</DialogDescription>
					</DialogHeader>

					<div className="inline-flex items-center rounded-[10px] border border-border bg-[var(--color-surface-inset)] p-0.5">
						<Highlight hover controlledItems className="pointer-events-none inset-0 rounded-[8px] bg-card shadow-xs">
							<HighlightItem value="horizontal">
								<button
									type="button"
									onClick={() => setLayout("horizontal")}
									className={cn(
										"relative z-[1] inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors",
										layout === "horizontal" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
									)}
								>
									<Columns3 className="h-3.5 w-3.5" />
									{t("themeSettings.colorDeck.horizontal")}
								</button>
							</HighlightItem>
							<HighlightItem value="vertical">
								<button
									type="button"
									onClick={() => setLayout("vertical")}
									className={cn(
										"relative z-[1] inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors",
										layout === "vertical" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
									)}
								>
									<Rows3 className="h-3.5 w-3.5" />
									{t("themeSettings.colorDeck.vertical")}
								</button>
							</HighlightItem>
						</Highlight>
					</div>
				</div>

				{/* 卡牌舞台区 */}
				<div
					onWheel={handleWheel}
					className="relative flex-1 min-h-[360px] select-none overflow-hidden px-6 py-4 flex items-center justify-center"
				>
					<AnimatePresence mode="wait" initial={false}>
						{layout === "horizontal" ? (
							<motion.div
								key="deck-horizontal"
								initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
								animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
								exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16 }}
								transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
								className="relative flex h-[320px] w-full items-center justify-center"
							>
								{COLOR_PALETTE_CARDS.map((card, index) => {
									const total = COLOR_PALETTE_CARDS.length;
									let offset = index - activeIndex;
									if (offset > total / 2) offset -= total;
									if (offset < -total / 2) offset += total;
									const abs = Math.abs(offset);
									const isActive = offset === 0;
									const visible = abs <= 3;

									return (
										<motion.button
											key={card.id}
											type="button"
											onClick={() => selectCard(card.id)}
											initial={reduce ? { opacity: 1 } : { opacity: 0, y: 120, rotate: offset * 14, scale: 0.72 }}
											animate={
												reduce
													? { opacity: visible ? 1 : 0, x: offset * 124, scale: isActive ? 1.04 : 0.88 }
													: {
															opacity: visible ? (isActive ? 1 : Math.max(0.45, 1 - abs * 0.2)) : 0,
															x: offset * 118,
															y: abs * abs * 8 + (isActive ? -8 : 10),
															rotate: offset * 6.5,
															scale: isActive ? 1.08 : Math.max(0.76, 0.94 - abs * 0.06),
															zIndex: 20 - abs,
														}
											}
											transition={{ type: "spring", stiffness: 280, damping: 26, mass: 0.85 }}
											whileHover={!reduce && !isActive ? { y: abs * abs * 8 - 4 } : undefined}
											style={{
												pointerEvents: visible ? "auto" : "none",
												backgroundColor: card.cardBg,
												color: card.cardInk,
											}}
											className={cn(
												"zev-squircle absolute flex h-[282px] w-[198px] cursor-pointer flex-col overflow-hidden rounded-[20px] border text-left shadow-[var(--shadow-panel)] outline-none focus-visible:shadow-[var(--shadow-focus)]",
												isActive ? "border-primary ring-2 ring-primary/35" : "border-white/20",
											)}
										>
											<ColorCardArt themeId={card.id} className="h-[196px] w-full shrink-0 object-cover" />
											<div className="flex flex-1 flex-col justify-between px-3.5 py-2.5">
												<div className="flex items-start justify-between gap-2">
													<div className="min-w-0">
														<span className="block font-mono text-[10px] opacity-65 tabular-nums">
															{card.code} / 09
														</span>
														<span className="block truncate text-[13.5px] font-semibold leading-tight mt-0.5">
															{isEn ? card.nameEn : card.nameZh}
														</span>
													</div>
													{isActive ? (
														<span
															className="flex size-5 shrink-0 items-center justify-center rounded-full"
															style={{ backgroundColor: card.accent, color: card.cardBg }}
														>
															<Check className="h-3 w-3" strokeWidth={2.8} />
														</span>
													) : null}
												</div>
												<div className="flex items-center justify-between gap-1 pt-1">
													<div className="flex items-center gap-1">
														{card.swatches.map((hex) => (
															<span
																key={hex}
																className="h-2.5 w-2.5 rounded-full border border-black/15"
																style={{ backgroundColor: hex }}
															/>
														))}
													</div>
													<span className="truncate rounded-[4px] bg-black/12 px-1.5 py-0.5 text-[9.5px] font-medium opacity-85">
														{getRadiusLabel(THEME_PACK_PRESETS[card.id].radiusStyle)}
													</span>
												</div>
											</div>
										</motion.button>
									);
								})}

								<Button
									type="button"
									variant="outline"
									size="icon"
									onClick={() => stepBy(-1)}
									aria-label={t("themeSettings.colorDeck.prev")}
									className="absolute left-0 top-1/2 z-30 h-9 w-9 -translate-y-1/2 rounded-full bg-[var(--color-surface-raised)]/90 shadow-sm backdrop-blur-sm"
								>
									<ChevronLeft className="h-4 w-4" />
								</Button>
								<Button
									type="button"
									variant="outline"
									size="icon"
									onClick={() => stepBy(1)}
									aria-label={t("themeSettings.colorDeck.next")}
									className="absolute right-0 top-1/2 z-30 h-9 w-9 -translate-y-1/2 rounded-full bg-[var(--color-surface-raised)]/90 shadow-sm backdrop-blur-sm"
								>
									<ChevronRight className="h-4 w-4" />
								</Button>
							</motion.div>
						) : (
							<motion.div
								key="deck-vertical"
								initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
								animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
								exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
								transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
								className="grid max-h-[340px] w-full grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3"
							>
								{COLOR_PALETTE_CARDS.map((card, index) => {
									const isActive = card.id === colorTheme;
									return (
										<motion.button
											key={card.id}
											type="button"
											onClick={() => selectCard(card.id)}
											initial={reduce ? undefined : { opacity: 0, y: 14 }}
											animate={reduce ? undefined : { opacity: 1, y: 0 }}
											transition={{ duration: 0.22, delay: reduce ? 0 : index * 0.03 }}
											style={{ backgroundColor: card.cardBg, color: card.cardInk }}
											className={cn(
												"zev-squircle flex cursor-pointer items-center gap-3 overflow-hidden rounded-[14px] border p-2 text-left transition-shadow outline-none focus-visible:shadow-[var(--shadow-focus)]",
												isActive
													? "border-primary ring-2 ring-primary/35 shadow-md"
													: "border-white/15 hover:shadow-sm",
											)}
										>
											<ColorCardArt themeId={card.id} className="h-16 w-14 shrink-0 rounded-[9px]" />
											<div className="min-w-0 flex-1 space-y-1">
												<div className="flex items-center justify-between gap-1">
													<span className="truncate text-xs font-semibold">{isEn ? card.nameEn : card.nameZh}</span>
													{isActive ? <Check className="h-3.5 w-3.5 shrink-0" style={{ color: card.accent }} /> : null}
												</div>
												<p className="truncate text-[10.5px] opacity-75">{isEn ? card.moodEn : card.moodZh}</p>
												<div className="flex items-center gap-1 pt-0.5">
													{card.swatches.map((hex) => (
														<span
															key={hex}
															className="h-2.5 w-2.5 rounded-full border border-black/15"
															style={{ backgroundColor: hex }}
														/>
													))}
												</div>
											</div>
										</motion.button>
									);
								})}
							</motion.div>
						)}
					</AnimatePresence>
				</div>

				{/* 底部当前色卡信息与快捷操作 */}
				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-[var(--color-surface-inset)]/45 px-6 py-3.5 shrink-0">
					<div className="flex items-center gap-3 min-w-0">
						<div className="flex -space-x-1">
							{activeCard.swatches.map((hex) => (
								<span
									key={hex}
									className="h-4 w-4 rounded-full border border-background shadow-xs"
									style={{ backgroundColor: hex }}
								/>
							))}
						</div>
						<div className="min-w-0">
							<div className="flex items-center gap-2 flex-wrap">
								<span className="text-xs font-semibold text-foreground">
									{activeCard.code} · {isEn ? activeCard.nameEn : activeCard.nameZh}
								</span>
								<span className="hidden sm:inline-flex items-center gap-1 rounded-[var(--ui-radius-item)] border border-border bg-card px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
									{getSidebarLabel(activePack.sidebarStyle)} · {getRadiusLabel(activePack.radiusStyle)} ·{" "}
									{getSurfaceLabel(activePack.surfaceStyle)}
								</span>
							</div>
							<span className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">
								{isEn ? activeCard.moodEn : activeCard.moodZh}
							</span>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-8 text-xs"
							disabled={colorTheme === DEFAULT_COLOR_THEME}
							onClick={resetThemeSettings}
						>
							{t("themeSettings.resetDefault")}
						</Button>
						<Button type="button" size="sm" className="h-8 text-xs" onClick={() => onOpenChange(false)}>
							{t("themeSettings.colorDeck.done")}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
