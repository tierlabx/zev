import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { Button } from "@zev/ui/components/button";
import { cn } from "@zev/ui/lib/utils";
import { BookOpen, Check, ChevronLeft, ChevronRight, Columns3, Rows3, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

type DeckLayout = "horizontal" | "vertical" | "bookshelf";

export function ThemeColorDeckDialog({ open, onOpenChange }: ThemeColorDeckDialogProps) {
	const { locale, t } = useI18n();
	const isEn = locale.startsWith("en");
	const reduce = useShouldReduceMotion();

	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const applyThemePack = useThemeSettingsStore((state) => state.applyThemePack);
	const resetThemeSettings = useThemeSettingsStore((state) => state.resetThemeSettings);

	const [layout, setLayout] = useState<DeckLayout>("horizontal");
	const [hoveredId, setHoveredId] = useState<ColorThemePreset | null>(null);
	const [wasOpen, setWasOpen] = useState(open);
	const [isDealing, setIsDealing] = useState(!reduce && open);
	const wheelLockRef = useRef(0);

	if (open !== wasOpen) {
		setWasOpen(open);
		setIsDealing(open && !reduce);
	}

	const switchLayout = (next: DeckLayout) => {
		if (next === layout) return;
		if (!reduce) setIsDealing(true);
		setLayout(next);
	};

	const totalCards = COLOR_PALETTE_CARDS.length;
	const totalCode = String(totalCards).padStart(2, "0");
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

	const closeDeck = useCallback(() => {
		onOpenChange(false);
	}, [onOpenChange]);

	const stepBy = useCallback(
		(delta: number) => {
			setIsDealing(false);
			const nextIndex = (activeIndex + delta + totalCards) % totalCards;
			const nextCard = COLOR_PALETTE_CARDS[nextIndex];
			if (nextCard) {
				applyThemePack(nextCard.id);
			}
		},
		[activeIndex, applyThemePack],
	);

	// 滚轮阻尼切换：无论横向扇形还是纵向画廊，均一次顺滑切一张
	const handleWheel = useCallback(
		(e: React.WheelEvent<HTMLDivElement>) => {
			if (layout === "vertical") return;
			const now = Date.now();
			if (now - wheelLockRef.current < 180) return;
			const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
			if (Math.abs(dominant) < 12) return;
			wheelLockRef.current = now;
			stepBy(dominant > 0 ? 1 : -1);
		},
		[layout, stepBy],
	);

	// 发牌阶段结束后清零延迟，保证滚轮/方向键/点击切卡零拖影
	useEffect(() => {
		if (!open || !isDealing) return;
		const timer = window.setTimeout(() => setIsDealing(false), 820);
		return () => window.clearTimeout(timer);
	}, [open, isDealing]);

	// 锁定背景页面滚动，防止滚轮切卡时带动页面滚动
	useEffect(() => {
		if (!open) return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => {
			document.body.style.overflow = prevOverflow;
		};
	}, [open]);

	// 方向键切卡 + Esc 键收牌关闭
	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				e.preventDefault();
				closeDeck();
			} else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
				e.preventDefault();
				stepBy(1);
			} else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
				e.preventDefault();
				stepBy(-1);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [open, stepBy, closeDeck]);

	const selectCard = (id: ColorThemePreset) => {
		setIsDealing(false);
		applyThemePack(id);
	};

	if (typeof document === "undefined") return null;

	return createPortal(
		<AnimatePresence>
			{open ? (
				<motion.div
					key="theme-deck-overlay"
					role="dialog"
					aria-modal="true"
					aria-label={t("themeSettings.colorDeck.title")}
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: reduce ? 0.1 : 0.22 }}
					onWheel={handleWheel}
					onClick={closeDeck}
					className="fixed inset-0 z-[70] flex flex-col items-center justify-between overflow-hidden px-4 py-6 select-none sm:px-8 sm:py-8"
				>
					{/* 轻量半透遮罩：让背后的真实页面配色变化清晰可见，点击空白处直接收牌关闭 */}
					<div
						aria-hidden="true"
						className="pointer-events-none fixed inset-0 bg-black/32 backdrop-blur-[4px] dark:bg-black/52"
					/>

					{/* 顶部悬浮视图切换胶囊 */}
					<motion.div
						initial={reduce ? undefined : { opacity: 0, y: -18, scale: 0.96 }}
						animate={reduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
						exit={reduce ? undefined : { opacity: 0, y: -14, scale: 0.96 }}
						transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
						onClick={(e) => e.stopPropagation()}
						className="relative z-30 inline-flex items-center gap-2 rounded-full border border-border/65 bg-[var(--color-surface-raised)]/82 px-2 py-1.5 shadow-[var(--shadow-popover)] backdrop-blur-xl"
					>
						<div className="inline-flex items-center rounded-full bg-[var(--color-surface-inset)]/80 p-0.5">
							<Highlight hover controlledItems className="pointer-events-none inset-0 rounded-full bg-card shadow-xs">
								<HighlightItem value="horizontal">
									<button
										type="button"
										onClick={() => switchLayout("horizontal")}
										className={cn(
											"relative z-[1] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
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
										onClick={() => switchLayout("vertical")}
										className={cn(
											"relative z-[1] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
											layout === "vertical" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
										)}
									>
										<Rows3 className="h-3.5 w-3.5" />
										{t("themeSettings.colorDeck.vertical")}
									</button>
								</HighlightItem>
								<HighlightItem value="bookshelf">
									<button
										type="button"
										onClick={() => switchLayout("bookshelf")}
										className={cn(
											"relative z-[1] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
											layout === "bookshelf" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
										)}
									>
										<BookOpen className="h-3.5 w-3.5" />
										{t("themeSettings.colorDeck.bookshelf")}
									</button>
								</HighlightItem>
							</Highlight>
						</div>

						<span aria-hidden="true" className="h-4 w-px bg-border/70" />

						<button
							type="button"
							onClick={closeDeck}
							aria-label={t("themeSettings.colorDeck.done")}
							className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
						>
							<X className="h-3.5 w-3.5" />
						</button>
					</motion.div>

					{/* 中央无弹窗发牌舞台：全出血艺术海报卡牌从屏幕下方一张张跳入 */}
					<div className="relative z-20 flex w-full flex-1 items-center justify-center">
						<AnimatePresence mode="wait">
							{layout === "horizontal" ? (
								<motion.div
									key="deck-horizontal"
									initial={{ opacity: 1 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0 }}
									transition={{ duration: 0.16 }}
									className="relative flex h-[360px] w-full max-w-[1080px] items-center justify-center sm:h-[400px]"
								>
									{COLOR_PALETTE_CARDS.map((card, index) => {
										let offset = index - activeIndex;
										if (offset > totalCards / 2) offset -= totalCards;
										if (offset < -totalCards / 2) offset += totalCards;
										const abs = Math.abs(offset);
										const isActive = offset === 0;
										const visible = abs <= 3;
										const dealOrder = Math.max(0, offset + 3);
										const dealDelay = !reduce && isDealing && visible ? 0.03 + dealOrder * 0.068 : 0;
										const shouldPlay = !reduce && (isActive || hoveredId === card.id);

										return (
											<motion.button
												key={card.id}
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													selectCard(card.id);
												}}
												onMouseEnter={() => setHoveredId(card.id)}
												onMouseLeave={() => setHoveredId((prev) => (prev === card.id ? null : prev))}
												initial={
													reduce
														? { opacity: 0 }
														: {
																opacity: 0,
																x: -140,
																y: 440,
																rotate: -24 + dealOrder * 2,
																scale: 0.48,
															}
												}
												animate={
													reduce
														? { opacity: visible ? 1 : 0, x: offset * 128, scale: isActive ? 1.05 : 0.88 }
														: {
																opacity: visible ? (isActive ? 1 : Math.max(0.62, 1 - abs * 0.14)) : 0,
																x: offset * 130,
																y: abs * abs * 9 + (isActive ? -14 : 10),
																rotate: offset * 6.8,
																scale: isActive ? 1.12 : Math.max(0.76, 0.94 - abs * 0.06),
																zIndex: 20 - abs,
															}
												}
												exit={
													reduce
														? { opacity: 0 }
														: {
																opacity: 0,
																y: 280,
																scale: 0.62,
																rotate: offset * 10 - 8,
																transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] },
															}
												}
												transition={
													isDealing
														? { type: "spring", stiffness: 335, damping: 21, mass: 0.72, delay: dealDelay }
														: { type: "spring", stiffness: 295, damping: 25, mass: 0.82, delay: 0 }
												}
												whileHover={!reduce && !isActive ? { y: abs * abs * 9 - 10 } : undefined}
												style={{
													pointerEvents: visible ? "auto" : "none",
													backgroundColor: card.cardBg,
												}}
												className={cn(
													"zev-squircle group absolute flex h-[314px] w-[216px] cursor-pointer flex-col justify-between overflow-hidden rounded-[22px] border text-left text-white shadow-[0_28px_64px_-18px_rgba(0,0,0,0.55)] outline-none focus-visible:shadow-[var(--shadow-focus)]",
													isActive ? "border-white/75 ring-2 ring-primary/60" : "border-white/25 hover:border-white/50",
												)}
											>
												{/* 全出血插画 / 动态视频底层 */}
												<ColorCardArt
													themeId={card.id}
													playVideo={shouldPlay}
													className="absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
												/>

												{/* 柔和玻璃边缘高光 + 底部暗角渐变托底 */}
												<div
													aria-hidden="true"
													className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/20"
												/>
												<div
													aria-hidden="true"
													className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-black/88 via-black/42 to-transparent"
												/>

												{/* 顶部悬浮徽标：动态视频标识 & 选中勾 */}
												<div className="relative z-10 flex items-start justify-between p-3">
													{card.hasVideo ? (
														<span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2 py-0.5 text-[9.5px] font-semibold tracking-wider text-white/95 uppercase backdrop-blur-md">
															<Sparkles className="h-2.5 w-2.5" style={{ color: card.accent }} />
															LIVE
														</span>
													) : (
														<span />
													)}
													{isActive ? (
														<span
															className="flex size-6 shrink-0 items-center justify-center rounded-full shadow-md"
															style={{ backgroundColor: card.accent, color: "#0B0F14" }}
														>
															<Check className="h-3.5 w-3.5" strokeWidth={3} />
														</span>
													) : null}
												</div>

												{/* 底部杂志风排印 */}
												<div className="relative z-10 flex flex-col gap-2 px-3.5 pb-3.5">
													<div>
														<span className="block font-mono text-[10px] tracking-[0.14em] text-white/72 tabular-nums">
															{card.code} / {totalCode}
														</span>
														<span className="mt-0.5 block truncate text-[15px] font-semibold tracking-[-0.01em] text-white drop-shadow-xs">
															{isEn ? card.nameEn : card.nameZh}
														</span>
													</div>
													<div className="flex items-center justify-between gap-1.5">
														<div className="flex items-center gap-1">
															{card.swatches.map((hex) => (
																<span
																	key={hex}
																	className="h-2.5 w-2.5 rounded-full border border-white/45 shadow-xs"
																	style={{ backgroundColor: hex }}
																/>
															))}
														</div>
														<span className="truncate rounded-full border border-white/20 bg-white/14 px-2 py-0.5 text-[9.5px] font-medium text-white/92 backdrop-blur-md">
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
										onClick={(e) => {
											e.stopPropagation();
											stepBy(-1);
										}}
										aria-label={t("themeSettings.colorDeck.prev")}
										className="absolute left-1 top-1/2 z-30 h-10 w-10 -translate-y-1/2 cursor-pointer rounded-full border-border/65 bg-[var(--color-surface-raised)]/82 shadow-lg backdrop-blur-md hover:bg-[var(--color-surface-raised)] sm:left-4"
									>
										<ChevronLeft className="h-4 w-4" />
									</Button>
									<Button
										type="button"
										variant="outline"
										size="icon"
										onClick={(e) => {
											e.stopPropagation();
											stepBy(1);
										}}
										aria-label={t("themeSettings.colorDeck.next")}
										className="absolute right-1 top-1/2 z-30 h-10 w-10 -translate-y-1/2 cursor-pointer rounded-full border-border/65 bg-[var(--color-surface-raised)]/82 shadow-lg backdrop-blur-md hover:bg-[var(--color-surface-raised)] sm:right-4"
									>
										<ChevronRight className="h-4 w-4" />
									</Button>
								</motion.div>
							) : layout === "vertical" ? (
								<motion.div
									key="deck-vertical"
									initial={{ opacity: 1 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0 }}
									transition={{ duration: 0.16 }}
									onClick={(e) => e.stopPropagation()}
									className="grid max-h-[72vh] w-full max-w-[960px] grid-cols-2 gap-3.5 overflow-y-auto px-2 py-2 sm:grid-cols-3 md:grid-cols-5"
								>
									{COLOR_PALETTE_CARDS.map((card, index) => {
										const isActive = card.id === colorTheme;
										const col = index % 5;
										const shouldPlay = !reduce && (isActive || hoveredId === card.id);
										return (
											<motion.button
												key={card.id}
												type="button"
												onClick={() => selectCard(card.id)}
												onMouseEnter={() => setHoveredId(card.id)}
												onMouseLeave={() => setHoveredId((prev) => (prev === card.id ? null : prev))}
												initial={
													reduce
														? { opacity: 0 }
														: {
																opacity: 0,
																x: (2 - col) * 60,
																y: 320,
																scale: 0.58,
																rotate: -12 + index * 1.4,
															}
												}
												animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
												exit={
													reduce
														? { opacity: 0 }
														: {
																opacity: 0,
																y: 220,
																scale: 0.68,
																transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] },
															}
												}
												transition={{
													type: "spring",
													stiffness: 345,
													damping: 22,
													mass: 0.74,
													delay: reduce ? 0 : 0.02 + index * 0.036,
												}}
												whileHover={!reduce ? { y: -6, scale: 1.03 } : undefined}
												style={{ backgroundColor: card.cardBg }}
												className={cn(
													"zev-squircle group relative flex aspect-[3/4] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[18px] border text-left text-white shadow-[0_18px_38px_-14px_rgba(0,0,0,0.48)] outline-none focus-visible:shadow-[var(--shadow-focus)]",
													isActive ? "border-white/80 ring-2 ring-primary/65" : "border-white/20 hover:border-white/45",
												)}
											>
												<ColorCardArt
													themeId={card.id}
													playVideo={shouldPlay}
													className="absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.05]"
												/>
												<div
													aria-hidden="true"
													className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/88 via-black/40 to-transparent"
												/>
												<div className="relative z-10 flex items-start justify-between p-2.5">
													{card.hasVideo ? (
														<span className="inline-flex items-center gap-0.5 rounded-full border border-white/25 bg-black/45 px-1.5 py-0.5 text-[8.5px] font-semibold tracking-wider text-white/95 uppercase backdrop-blur-md">
															<Sparkles className="h-2.5 w-2.5" style={{ color: card.accent }} />
															LIVE
														</span>
													) : (
														<span />
													)}
													{isActive ? (
														<span
															className="flex size-5 shrink-0 items-center justify-center rounded-full shadow-sm"
															style={{ backgroundColor: card.accent, color: "#0B0F14" }}
														>
															<Check className="h-3 w-3" strokeWidth={3} />
														</span>
													) : null}
												</div>
												<div className="relative z-10 px-2.5 pb-2.5">
													<span className="block font-mono text-[9.5px] text-white/70 tabular-nums">{card.code}</span>
													<span className="block truncate text-[12.5px] font-semibold leading-tight text-white">
														{isEn ? card.nameEn : card.nameZh}
													</span>
													<div className="mt-1.5 flex items-center gap-1">
														{card.swatches.map((hex) => (
															<span
																key={hex}
																className="h-2 w-2 rounded-full border border-white/45"
																style={{ backgroundColor: hex }}
															/>
														))}
													</div>
												</div>
											</motion.button>
										);
									})}
								</motion.div>
							) : layout === "bookshelf" ? (
								/* B2 · ThreeUI 风格纯 CSS 3D 立体精装主题书架（零额外 WebGL 开销） */
								<motion.div
									key="deck-bookshelf"
									initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28 }}
									animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
									exit={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
									transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
									onClick={(e) => e.stopPropagation()}
									style={{ perspective: "1400px" }}
									className="relative flex w-full max-w-[1040px] flex-col items-center justify-end px-4 py-6"
								>
									<div
										className="flex h-[320px] w-full items-end justify-center gap-1.5 overflow-x-auto px-2 pb-2 sm:h-[360px] sm:gap-2"
										style={{ transformStyle: "preserve-3d" }}
									>
										{COLOR_PALETTE_CARDS.map((card) => {
											const isActive = card.id === colorTheme;
											const isHovered = hoveredId === card.id;
											return (
												<motion.button
													key={card.id}
													type="button"
													onClick={() => selectCard(card.id)}
													onMouseEnter={() => setHoveredId(card.id)}
													onMouseLeave={() => setHoveredId((prev) => (prev === card.id ? null : prev))}
													animate={
														reduce
															? { width: isActive ? 220 : 42 }
															: {
																	width: isActive ? 236 : isHovered ? 52 : 42,
																	y: isActive ? -14 : isHovered ? -10 : 0,
																	rotateY: isActive ? 0 : -14,
																}
													}
													transition={{ type: "spring", stiffness: 320, damping: 28 }}
													style={{
														backgroundColor: card.cardBg,
														transformStyle: "preserve-3d",
													}}
													className={cn(
														"group relative flex h-[288px] shrink-0 cursor-pointer overflow-hidden rounded-[6px] border text-left text-white shadow-[0_18px_36px_-12px_rgba(0,0,0,0.62)] outline-none sm:h-[324px]",
														isActive ? "border-white/75 ring-2 ring-primary/65" : "border-white/20",
													)}
												>
													{isActive ? (
														<>
															<ColorCardArt
																themeId={card.id}
																playVideo={!reduce}
																className="absolute inset-0 h-full w-full"
															/>
															<div
																aria-hidden="true"
																className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-black/88 via-black/38 to-transparent"
															/>
															{/* 左侧烫银装帧书脊高光线 */}
															<div
																aria-hidden="true"
																className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-white/28 to-transparent"
															/>
															<div className="relative z-10 mt-auto w-full p-4">
																<span className="block font-mono text-[10px] text-white/75 tabular-nums">
																	VOL.{card.code}
																</span>
																<span className="mt-0.5 block text-[17px] font-semibold leading-tight text-white">
																	{isEn ? card.nameEn : card.nameZh}
																</span>
																<div className="mt-2 flex items-center gap-1.5">
																	{card.swatches.map((hex) => (
																		<span
																			key={hex}
																			className="h-2.5 w-2.5 rounded-full border border-white/45"
																			style={{ backgroundColor: hex }}
																		/>
																	))}
																</div>
															</div>
														</>
													) : (
														/* 未展开书脊状态：编号 + 竖排书名 + 4 色装帧色环 */
														<div className="relative flex h-full w-full flex-col items-center justify-between py-3">
															<span className="font-mono text-[9.5px] text-white/70 tabular-nums">{card.code}</span>
															<span
																className="text-[11.5px] font-medium tracking-[0.14em] text-white/92"
																style={{ writingMode: "vertical-rl" }}
															>
																{isEn ? card.nameEn : card.nameZh}
															</span>
															<div className="flex flex-col items-center gap-1">
																{card.swatches.slice(0, 3).map((hex) => (
																	<span
																		key={hex}
																		className="h-2 w-2 rounded-full border border-white/35"
																		style={{ backgroundColor: hex }}
																	/>
																))}
															</div>
															<span
																aria-hidden="true"
																className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-white/18"
															/>
														</div>
													)}
												</motion.button>
											);
										})}
									</div>
									{/* 极简墨曜书架托板与底部阴影 */}
									<div
										aria-hidden="true"
										className="h-2.5 w-full max-w-[980px] rounded-full border border-white/15 bg-gradient-to-b from-zinc-700/75 to-zinc-950/90 shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
									/>
								</motion.div>
							) : null}
						</AnimatePresence>
					</div>

					{/* 底部悬浮当前色卡信息与快捷操作 Dock */}
					<motion.div
						initial={reduce ? undefined : { opacity: 0, y: 22, scale: 0.96 }}
						animate={reduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
						exit={reduce ? undefined : { opacity: 0, y: 18, scale: 0.96 }}
						transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
						onClick={(e) => e.stopPropagation()}
						className="relative z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/65 bg-[var(--color-surface-raised)]/86 px-4 py-2.5 shadow-[var(--shadow-popover)] backdrop-blur-xl sm:gap-5 sm:px-5"
					>
						<div className="flex min-w-0 items-center gap-3">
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
								<div className="flex flex-wrap items-center gap-2">
									<span className="text-xs font-semibold text-foreground">
										{activeCard.code} · {isEn ? activeCard.nameEn : activeCard.nameZh}
									</span>
									<span className="hidden items-center gap-1 rounded-[var(--ui-radius-item)] border border-border bg-card/85 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground sm:inline-flex">
										{getSidebarLabel(activePack.sidebarStyle)} · {getRadiusLabel(activePack.radiusStyle)} ·{" "}
										{getSurfaceLabel(activePack.surfaceStyle)}
									</span>
								</div>
								<span className="mt-0.5 hidden text-[11px] text-muted-foreground sm:block">
									{isEn ? activeCard.moodEn : activeCard.moodZh}
								</span>
							</div>
						</div>
						<div className="flex items-center gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="h-8 cursor-pointer text-xs"
								disabled={colorTheme === DEFAULT_COLOR_THEME}
								onClick={resetThemeSettings}
							>
								{t("themeSettings.resetDefault")}
							</Button>
							<Button type="button" size="sm" className="h-8 cursor-pointer text-xs" onClick={closeDeck}>
								{t("themeSettings.colorDeck.done")}
							</Button>
						</div>
					</motion.div>
				</motion.div>
			) : null}
		</AnimatePresence>,
		document.body,
	);
}
