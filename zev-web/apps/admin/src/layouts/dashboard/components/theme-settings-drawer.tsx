import { Button } from "@zev/ui/components/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@zev/ui/components/sheet";
import { cn } from "@zev/ui/lib/utils";
import { Layers } from "lucide-react";
import { lazy, type ReactNode, Suspense, useId, useState } from "react";
import { ColorCardArt, getPaletteCardMeta } from "@/components/theme-deck";

const LazyThemeColorDeckDialog = lazy(() =>
	import("@/components/theme-deck/ThemeColorDeckDialog").then((m) => ({ default: m.ThemeColorDeckDialog })),
);

import { type TranslationKey, useI18n } from "@/i18n";
import {
	DEFAULT_COLOR_THEME,
	DEFAULT_LOGIN_STYLE,
	DEFAULT_LOGIN_TRANSITION,
	DEFAULT_RADIUS_STYLE,
	DEFAULT_SIDEBAR_STYLE,
	DEFAULT_SURFACE_STYLE,
	DEFAULT_TAGS_STYLE,
	type LoginTransitionPreset,
	type RadiusStylePreset,
	type SidebarStylePreset,
	type SurfaceStylePreset,
	useThemeSettingsStore,
} from "@/store/theme-settings";

interface ThemeSettingsDrawerProps {
	trigger: ReactNode;
}

interface ThemeSettingsSectionProps {
	id: string;
	title: string;
	description: string;
	children: ReactNode;
}

function ThemeSettingsSection({ id, title, description, children }: ThemeSettingsSectionProps) {
	return (
		<section aria-labelledby={id} className="flex flex-col gap-3 pt-5 first:pt-0">
			<div className="flex flex-col gap-1">
				<h3 id={id} className="text-[13.5px] font-semibold tracking-[-0.01em] text-foreground leading-snug">
					{title}
				</h3>
				<p className="text-[12px] leading-relaxed text-muted-foreground">{description}</p>
			</div>
			{children}
		</section>
	);
}

interface LoginTransitionOptionMeta {
	value: LoginTransitionPreset;
	nameKey: TranslationKey;
	descKey: TranslationKey;
	tagKey: TranslationKey;
	tagToneClass: string;
}

const LOGIN_TRANSITION_OPTIONS: readonly LoginTransitionOptionMeta[] = [
	{
		value: "ink-surge",
		nameKey: "themeSettings.loginTransition.presets.inkSurge.name",
		descKey: "themeSettings.loginTransition.presets.inkSurge.description",
		tagKey: "themeSettings.loginTransition.presets.inkSurge.tag",
		tagToneClass: "bg-[var(--color-morandi-mist-soft)] text-[var(--color-morandi-mist)]",
	},
	{
		value: "camera-dive",
		nameKey: "themeSettings.loginTransition.presets.cameraDive.name",
		descKey: "themeSettings.loginTransition.presets.cameraDive.description",
		tagKey: "themeSettings.loginTransition.presets.cameraDive.tag",
		tagToneClass: "bg-[var(--color-morandi-sand-soft)] text-[var(--color-morandi-sand)]",
	},
] as const;

const SIDEBAR_STYLE_OPTIONS: ReadonlyArray<{
	value: SidebarStylePreset;
	nameKey: TranslationKey;
}> = [
	{ value: "classic", nameKey: "themeSettings.sidebarStyle.classic" },
	{ value: "floating", nameKey: "themeSettings.sidebarStyle.floating" },
	{ value: "dual", nameKey: "themeSettings.sidebarStyle.dual" },
	{ value: "header-dark", nameKey: "themeSettings.sidebarStyle.headerDark" },
];

const RADIUS_STYLE_OPTIONS: ReadonlyArray<{
	value: RadiusStylePreset;
	nameKey: TranslationKey;
}> = [
	{ value: "sharp", nameKey: "themeSettings.radiusStyle.sharp" },
	{ value: "soft", nameKey: "themeSettings.radiusStyle.soft" },
	{ value: "squircle", nameKey: "themeSettings.radiusStyle.squircle" },
	{ value: "brutal", nameKey: "themeSettings.radiusStyle.brutal" },
];

const SURFACE_STYLE_OPTIONS: ReadonlyArray<{
	value: SurfaceStylePreset;
	nameKey: TranslationKey;
}> = [
	{ value: "silk", nameKey: "themeSettings.surfaceStyle.silk" },
	{ value: "glass", nameKey: "themeSettings.surfaceStyle.glass" },
	{ value: "wireframe", nameKey: "themeSettings.surfaceStyle.wireframe" },
	{ value: "brutal", nameKey: "themeSettings.surfaceStyle.brutal" },
];

function RadiusGlyph({ style, active }: { style: RadiusStylePreset; active: boolean }) {
	const cls = active ? "border-primary bg-primary/15" : "border-muted-foreground/45 bg-muted/40";
	const radiusCls =
		style === "sharp"
			? "rounded-none"
			: style === "soft"
				? "rounded-[5px]"
				: style === "brutal"
					? "rounded-[3px] border-2"
					: "rounded-[10px]";
	return <div className={cn("h-7 w-7 border transition-colors", cls, radiusCls)} />;
}

function SurfaceGlyph({ style, active }: { style: SurfaceStylePreset; active: boolean }) {
	const base = "h-7 w-10 rounded-[6px] transition-colors";
	if (style === "glass") {
		return (
			<div
				className={cn(
					base,
					"border border-white/50 bg-primary/12 backdrop-blur-xs shadow-xs",
					active && "border-primary",
				)}
			/>
		);
	}
	if (style === "wireframe") {
		return <div className={cn(base, "border border-foreground/55 bg-transparent", active && "border-primary")} />;
	}
	if (style === "brutal") {
		return (
			<div
				className={cn(
					base,
					"border-[1.5px] border-foreground bg-card shadow-[2.5px_2.5px_0_0_currentColor] text-foreground",
					active && "text-primary border-primary",
				)}
			/>
		);
	}
	return <div className={cn(base, "border border-border bg-card shadow-xs", active && "border-primary/80")} />;
}

function SidebarStyleGlyph({ style, active }: { style: SidebarStylePreset; active: boolean }) {
	const railBg = active ? "bg-foreground/85" : "bg-muted-foreground/45";
	const softBg = active ? "bg-primary/25" : "bg-muted-foreground/20";

	if (style === "floating") {
		return (
			<div className="flex h-12 w-full items-stretch gap-1.5 rounded-[8px] bg-muted/60 p-1.5">
				<div className={cn("w-5 rounded-[5px] border border-border/80 bg-card shadow-xs")} />
				<div className="flex-1 rounded-[5px] bg-card/70 p-1.5">
					<div className={cn("h-1.5 w-8 rounded-full", softBg)} />
				</div>
			</div>
		);
	}

	if (style === "dual") {
		return (
			<div className="flex h-12 w-full items-stretch gap-0 overflow-hidden rounded-[8px] border border-border/60 bg-muted/50">
				<div className={cn("w-2.5", railBg)} />
				<div className="w-5 border-r border-border/70 bg-card" />
				<div className="flex-1 p-1.5">
					<div className={cn("h-1.5 w-8 rounded-full", softBg)} />
				</div>
			</div>
		);
	}

	if (style === "header-dark") {
		return (
			<div className="flex h-12 w-full items-stretch gap-0 overflow-hidden rounded-[8px] border border-border/60 bg-muted/50">
				<div className="flex w-7 flex-col border-r border-border/70 bg-card">
					<div className={cn("h-3.5 w-full", railBg)} />
					<div className="flex-1 p-1 space-y-1">
						<div className={cn("h-1 w-full rounded-full", softBg)} />
						<div className={cn("h-1 w-3/4 rounded-full", softBg)} />
					</div>
				</div>
				<div className="flex-1 p-1.5">
					<div className={cn("h-1.5 w-8 rounded-full", softBg)} />
				</div>
			</div>
		);
	}

	return (
		<div className="flex h-12 w-full items-stretch gap-0 overflow-hidden rounded-[8px] border border-border/60 bg-muted/50">
			<div className="w-7 border-r border-border/70 bg-card p-1 space-y-1">
				<div className={cn("h-1.5 w-3 rounded-full", railBg)} />
				<div className={cn("h-1 w-full rounded-full", softBg)} />
				<div className={cn("h-1 w-4/5 rounded-full", softBg)} />
			</div>
			<div className="flex-1 p-1.5">
				<div className={cn("h-1.5 w-8 rounded-full", softBg)} />
			</div>
		</div>
	);
}

function TransitionInkGlyph({ preset, active }: { preset: LoginTransitionPreset; active: boolean }) {
	const strokeMain = active ? "text-foreground" : "text-muted-foreground";
	const strokeAccent = active ? "text-[var(--color-morandi-mist)]" : "text-muted-foreground/55";

	if (preset === "ink-surge") {
		return (
			<svg viewBox="0 0 44 32" fill="none" aria-hidden="true" focusable="false" className="h-8 w-11 shrink-0">
				<path
					d="M4 26C12 25 14 17 22 15C30 13 33 7 40 6"
					stroke="currentColor"
					strokeWidth="1.6"
					strokeLinecap="round"
					className={strokeMain}
				/>
				<path
					d="M8 29C16 28 19 21 27 19C33 17.5 36 13.5 41 12"
					stroke="currentColor"
					strokeWidth="1.1"
					strokeLinecap="round"
					strokeDasharray="2.5 2.5"
					className={strokeAccent}
				/>
				<path
					d="M11 11.5C13.8 9.2 17.2 9.4 19.5 11.2"
					stroke="currentColor"
					strokeWidth="1.4"
					strokeLinecap="round"
					className={strokeMain}
				/>
				<path
					d="M25.5 22.8C28.2 24.4 31.4 24.2 34 22.2"
					stroke="currentColor"
					strokeWidth="1.4"
					strokeLinecap="round"
					className={strokeAccent}
				/>
			</svg>
		);
	}

	return (
		<svg viewBox="0 0 44 32" fill="none" aria-hidden="true" focusable="false" className="h-8 w-11 shrink-0">
			<ellipse cx="22" cy="16" rx="16" ry="10.5" stroke="currentColor" strokeWidth="1.2" className={strokeAccent} />
			<ellipse cx="22" cy="16" rx="10" ry="6.5" stroke="currentColor" strokeWidth="1.45" className={strokeMain} />
			<circle cx="22" cy="16" r="2.2" fill="currentColor" className={strokeMain} />
			<path
				d="M6 7L12 11M38 25L32 21"
				stroke="currentColor"
				strokeWidth="1.2"
				strokeLinecap="round"
				className={strokeAccent}
			/>
		</svg>
	);
}

/**
 * 顶栏 Theme Settings 右侧 E4 抽屉：
 * 1. 主题色卡（点击弹出 9 套扇形卡牌切换器，滚轮实时换色）
 * 2. 侧栏样式（4 套无底部折叠条布局）
 * 3. 登录过场动画
 */
export function ThemeSettingsDrawer({ trigger }: ThemeSettingsDrawerProps) {
	const { locale, t } = useI18n();
	const isEn = locale.startsWith("en");
	const [sheetOpen, setSheetOpen] = useState(false);
	const [deckOpen, setDeckOpen] = useState(false);

	const colorSectionId = useId();
	const sidebarSectionId = useId();
	const radiusSectionId = useId();
	const surfaceSectionId = useId();
	const transitionSectionId = useId();
	const radioGroupName = useId();

	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const sidebarStyle = useThemeSettingsStore((state) => state.sidebarStyle);
	const setSidebarStyle = useThemeSettingsStore((state) => state.setSidebarStyle);
	const radiusStyle = useThemeSettingsStore((state) => state.radiusStyle);
	const setRadiusStyle = useThemeSettingsStore((state) => state.setRadiusStyle);
	const surfaceStyle = useThemeSettingsStore((state) => state.surfaceStyle);
	const setSurfaceStyle = useThemeSettingsStore((state) => state.setSurfaceStyle);
	const tagsStyle = useThemeSettingsStore((state) => state.tagsStyle);
	const loginStyle = useThemeSettingsStore((state) => state.loginStyle);
	const loginTransition = useThemeSettingsStore((state) => state.loginTransition);
	const setLoginTransition = useThemeSettingsStore((state) => state.setLoginTransition);
	const resetThemeSettings = useThemeSettingsStore((state) => state.resetThemeSettings);

	const activePalette = getPaletteCardMeta(colorTheme);
	const isDefault =
		loginTransition === DEFAULT_LOGIN_TRANSITION &&
		colorTheme === DEFAULT_COLOR_THEME &&
		sidebarStyle === DEFAULT_SIDEBAR_STYLE &&
		radiusStyle === DEFAULT_RADIUS_STYLE &&
		surfaceStyle === DEFAULT_SURFACE_STYLE &&
		tagsStyle === DEFAULT_TAGS_STYLE &&
		loginStyle === DEFAULT_LOGIN_STYLE;

	return (
		<>
			<Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
				<SheetTrigger asChild>{trigger}</SheetTrigger>
				<SheetContent
					side="right"
					overlayClassName="bg-[#111317]/28 dark:bg-black/58 backdrop-blur-[4px]"
					className="flex flex-col p-0 gap-0 w-full max-w-[380px] sm:w-[380px] sm:max-w-[380px] bg-[var(--color-surface-raised)] border-l border-[var(--color-line-strong)] shadow-[var(--shadow-popover)]"
				>
					<SheetHeader className="px-6 pt-5 pb-4 border-b border-border/65 text-left space-y-1">
						<SheetTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground pr-6">
							{t("themeSettings.title")}
						</SheetTitle>
						<SheetDescription className="text-[12px] leading-relaxed text-muted-foreground">
							{t("themeSettings.description")}
						</SheetDescription>
					</SheetHeader>

					<div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-border/65 space-y-5">
						{/* 分区 1：主题色卡 */}
						<ThemeSettingsSection
							id={colorSectionId}
							title={t("themeSettings.colorDeck.sectionTitle")}
							description={t("themeSettings.colorDeck.sectionDesc")}
						>
							<button
								type="button"
								onClick={() => {
									setSheetOpen(false);
									setDeckOpen(true);
								}}
								className="zev-squircle group flex w-full cursor-pointer items-center gap-3.5 rounded-[14px] border border-[var(--color-line)] bg-transparent p-2.5 text-left transition-[border-color,background-color,box-shadow] hover:border-[var(--color-line-strong)] hover:bg-muted/40 focus-visible:shadow-[var(--shadow-focus)] outline-none"
							>
								<ColorCardArt themeId={activePalette.id} className="h-14 w-12 shrink-0 rounded-[9px] shadow-xs" />
								<div className="flex-1 min-w-0 space-y-1">
									<div className="flex items-center justify-between gap-2">
										<span className="truncate text-[13.5px] font-semibold text-foreground">
											{isEn ? activePalette.nameEn : activePalette.nameZh}
										</span>
										<span className="inline-flex items-center gap-1 rounded-[6px] bg-accent px-1.5 py-0.5 text-[10.5px] font-medium text-foreground shrink-0">
											<Layers className="h-3 w-3" />
											{t("themeSettings.colorDeck.open")}
										</span>
									</div>
									<p className="truncate text-[11.5px] text-muted-foreground">
										{isEn ? activePalette.moodEn : activePalette.moodZh}
									</p>
									<div className="flex items-center gap-1.5 pt-0.5">
										{activePalette.swatches.map((hex) => (
											<span
												key={hex}
												className="h-2.5 w-2.5 rounded-full border border-black/15"
												style={{ backgroundColor: hex }}
											/>
										))}
									</div>
								</div>
							</button>
						</ThemeSettingsSection>

						{/* 分区 2：侧栏布局样式 */}
						<ThemeSettingsSection
							id={sidebarSectionId}
							title={t("themeSettings.sidebarStyle.title")}
							description={t("themeSettings.sidebarStyle.description")}
						>
							<div className="grid grid-cols-2 gap-2.5">
								{SIDEBAR_STYLE_OPTIONS.map((opt) => {
									const isActive = sidebarStyle === opt.value;
									return (
										<button
											key={opt.value}
											type="button"
											onClick={() => setSidebarStyle(opt.value)}
											className={cn(
												"zev-squircle flex cursor-pointer flex-col gap-2 rounded-[12px] border p-2.5 text-left transition-[border-color,background-color] outline-none focus-visible:shadow-[var(--shadow-focus)]",
												isActive
													? "border-primary bg-[var(--color-accent-soft)]/75"
													: "border-[var(--color-line)] bg-transparent hover:border-[var(--color-line-strong)] hover:bg-muted/40",
											)}
										>
											<SidebarStyleGlyph style={opt.value} active={isActive} />
											<span className="text-[12px] font-medium text-foreground">{t(opt.nameKey)}</span>
										</button>
									);
								})}
							</div>
						</ThemeSettingsSection>

						{/* 分区 2.5：圆角几何 */}
						<ThemeSettingsSection
							id={radiusSectionId}
							title={t("themeSettings.radiusStyle.title")}
							description={t("themeSettings.radiusStyle.description")}
						>
							<div className="grid grid-cols-4 gap-2">
								{RADIUS_STYLE_OPTIONS.map((opt) => {
									const isActive = radiusStyle === opt.value;
									return (
										<button
											key={opt.value}
											type="button"
											onClick={() => setRadiusStyle(opt.value)}
											className={cn(
												"flex cursor-pointer flex-col items-center gap-1.5 rounded-[var(--ui-radius-item)] border px-1.5 py-2.5 text-center transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
												isActive
													? "border-primary bg-[var(--color-accent-soft)]/75 text-foreground"
													: "border-[var(--color-line)] bg-transparent text-muted-foreground hover:border-[var(--color-line-strong)] hover:text-foreground",
											)}
										>
											<RadiusGlyph style={opt.value} active={isActive} />
											<span className="text-[11px] font-medium whitespace-nowrap">{t(opt.nameKey)}</span>
										</button>
									);
								})}
							</div>
						</ThemeSettingsSection>

						{/* 分区 2.6：表面材质 */}
						<ThemeSettingsSection
							id={surfaceSectionId}
							title={t("themeSettings.surfaceStyle.title")}
							description={t("themeSettings.surfaceStyle.description")}
						>
							<div className="grid grid-cols-4 gap-2">
								{SURFACE_STYLE_OPTIONS.map((opt) => {
									const isActive = surfaceStyle === opt.value;
									return (
										<button
											key={opt.value}
											type="button"
											onClick={() => setSurfaceStyle(opt.value)}
											className={cn(
												"flex cursor-pointer flex-col items-center gap-1.5 rounded-[var(--ui-radius-item)] border px-1.5 py-2.5 text-center transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
												isActive
													? "border-primary bg-[var(--color-accent-soft)]/75 text-foreground"
													: "border-[var(--color-line)] bg-transparent text-muted-foreground hover:border-[var(--color-line-strong)] hover:text-foreground",
											)}
										>
											<SurfaceGlyph style={opt.value} active={isActive} />
											<span className="text-[11px] font-medium whitespace-nowrap">{t(opt.nameKey)}</span>
										</button>
									);
								})}
							</div>
						</ThemeSettingsSection>

						{/* 分区 3：登录过场动画 */}
						<ThemeSettingsSection
							id={transitionSectionId}
							title={t("themeSettings.loginTransition.title")}
							description={t("themeSettings.loginTransition.description")}
						>
							<fieldset aria-labelledby={transitionSectionId} className="m-0 border-0 p-0 flex flex-col gap-2.5">
								{LOGIN_TRANSITION_OPTIONS.map((option) => {
									const isSelected = loginTransition === option.value;
									return (
										<label
											key={option.value}
											className={cn(
												"zev-squircle group relative flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition-[border-color,background-color,box-shadow] duration-150 cursor-pointer has-[:focus-visible]:shadow-[var(--shadow-focus)]",
												isSelected
													? "border-primary bg-[var(--color-accent-soft)]/75"
													: "border-[var(--color-line)] bg-transparent hover:border-[var(--color-line-strong)] hover:bg-muted/45",
											)}
										>
											<input
												type="radio"
												name={radioGroupName}
												value={option.value}
												checked={isSelected}
												onChange={() => setLoginTransition(option.value)}
												className="sr-only"
											/>

											<TransitionInkGlyph preset={option.value} active={isSelected} />

											<span className="flex-1 min-w-0 flex flex-col gap-1">
												<span className="flex items-center gap-2 flex-wrap">
													<span className="text-[13.5px] font-semibold tracking-[-0.01em] text-foreground leading-snug">
														{t(option.nameKey)}
													</span>
													<span
														className={cn(
															"inline-flex items-center rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
															option.tagToneClass,
														)}
													>
														{t(option.tagKey)}
													</span>
												</span>
												<span className="text-[12px] leading-snug text-muted-foreground">{t(option.descKey)}</span>
											</span>

											<span
												aria-hidden="true"
												className={cn(
													"flex size-4 shrink-0 items-center justify-center rounded-full border transition-[border-color,background-color] duration-150",
													isSelected
														? "border-primary bg-primary"
														: "border-[var(--color-line-strong)] bg-transparent group-hover:border-foreground/50",
												)}
											>
												{isSelected ? <span className="size-1.5 rounded-full bg-primary-foreground" /> : null}
											</span>
										</label>
									);
								})}
							</fieldset>
						</ThemeSettingsSection>
					</div>

					<SheetFooter className="px-6 py-4 border-t border-border/65 bg-[var(--color-surface-raised)] flex-row items-center justify-end sm:justify-end">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isDefault}
							onClick={resetThemeSettings}
							className="h-8 rounded-[10px] border-[var(--color-line)] bg-[var(--color-surface-raised)] text-[12.5px] font-medium text-foreground hover:border-[var(--color-line-strong)] hover:bg-muted/50 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
						>
							{t("themeSettings.resetDefault")}
						</Button>
					</SheetFooter>
				</SheetContent>
			</Sheet>

			{deckOpen ? (
				<Suspense fallback={null}>
					<LazyThemeColorDeckDialog open={deckOpen} onOpenChange={setDeckOpen} />
				</Suspense>
			) : null}
		</>
	);
}
