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
import type { ReactNode } from "react";
import { useId } from "react";
import { type TranslationKey, useI18n } from "@/i18n";
import { DEFAULT_LOGIN_TRANSITION, type LoginTransitionPreset, useThemeSettingsStore } from "@/store/theme-settings";

interface ThemeSettingsDrawerProps {
	trigger: ReactNode;
}

interface ThemeSettingsSectionProps {
	id: string;
	title: string;
	description: string;
	children: ReactNode;
}

/**
 * 可扩展主题设置分区容器：后续追加界面密度、动效节奏等偏好模块时直接追加同构 Section，
 * 严禁在外层套卡片或堆砌装饰性序号，统一以发丝线与留白建立信息层级。
 */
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

/**
 * 极简自定义水墨线稿微示意 SVG（零依赖，严格呼应 Zev 双鲤水墨美学）
 */
function TransitionInkGlyph({ preset, active }: { preset: LoginTransitionPreset; active: boolean }) {
	const strokeMain = active ? "text-foreground" : "text-muted-foreground";
	const strokeAccent = active ? "text-[var(--color-morandi-mist)]" : "text-muted-foreground/55";

	if (preset === "ink-surge") {
		return (
			<svg viewBox="0 0 44 32" fill="none" aria-hidden="true" focusable="false" className="h-8 w-11 shrink-0">
				{/* S 形水墨主浪线 */}
				<path
					d="M4 26C12 25 14 17 22 15C30 13 33 7 40 6"
					stroke="currentColor"
					strokeWidth="1.6"
					strokeLinecap="round"
					className={strokeMain}
				/>
				{/* 伴随潮波副纹 */}
				<path
					d="M8 29C16 28 19 21 27 19C33 17.5 36 13.5 41 12"
					stroke="currentColor"
					strokeWidth="1.1"
					strokeLinecap="round"
					strokeDasharray="2.5 2.5"
					className={strokeAccent}
				/>
				{/* 左上白鱼与右下黑鱼破浪弧迹 */}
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
			{/* 纵深镜头透视环 */}
			<ellipse cx="22" cy="16" rx="16" ry="10.5" stroke="currentColor" strokeWidth="1.2" className={strokeAccent} />
			<ellipse cx="22" cy="16" rx="10" ry="6.5" stroke="currentColor" strokeWidth="1.45" className={strokeMain} />
			<circle cx="22" cy="16" r="2.2" fill="currentColor" className={strokeMain} />
			{/* 穿水下潜引导对角微线 */}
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
 * - 首版严格聚焦「登录过场动画」二选一分组，选择即时持久化生效；
 * - 严禁明暗切换、严禁预览按钮、严禁嵌套卡片与默认亮蓝；
 * - 底部吸底区仅承载次级按钮「恢复默认」。
 */
export function ThemeSettingsDrawer({ trigger }: ThemeSettingsDrawerProps) {
	const { t } = useI18n();
	const sectionHeadingId = useId();
	const radioGroupName = useId();
	const loginTransition = useThemeSettingsStore((state) => state.loginTransition);
	const setLoginTransition = useThemeSettingsStore((state) => state.setLoginTransition);
	const resetThemeSettings = useThemeSettingsStore((state) => state.resetThemeSettings);

	const isDefault = loginTransition === DEFAULT_LOGIN_TRANSITION;

	return (
		<Sheet>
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

				{/* 可扩展分区滚动正文区：后续新增模块直接追加 ThemeSettingsSection */}
				<div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-border/65">
					<ThemeSettingsSection
						id={sectionHeadingId}
						title={t("themeSettings.loginTransition.title")}
						description={t("themeSettings.loginTransition.description")}
					>
						<fieldset aria-labelledby={sectionHeadingId} className="m-0 border-0 p-0 flex flex-col gap-2.5">
							{LOGIN_TRANSITION_OPTIONS.map((option) => {
								const isSelected = loginTransition === option.value;
								return (
									<label
										key={option.value}
										className={cn(
											"group relative flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition-[border-color,background-color,box-shadow] duration-150 cursor-pointer has-[:focus-visible]:shadow-[var(--shadow-focus)]",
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
	);
}
