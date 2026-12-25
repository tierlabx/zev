import { AnimateIcon } from "@animate-ui/react/icons";
import { type Resolved, type ThemeSelection, ThemeToggler } from "@animate-ui/react/primitives/effects/theme-toggler";
import {
	transition as motionTransition,
	useShouldReduceMotion,
	useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { Maximize } from "@zev/ui/components/animate-ui/icons/maximize";
import { Minimize } from "@zev/ui/components/animate-ui/icons/minimize";
import { Moon } from "@zev/ui/components/animate-ui/icons/moon";
import { Settings } from "@zev/ui/components/animate-ui/icons/settings";
import { Sun } from "@zev/ui/components/animate-ui/icons/sun";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { LocaleSwitcherPopover } from "./locale-switcher";
import { ThemeSettingsDrawer } from "./theme-settings-drawer";

function toThemeSelection(value: string | undefined): ThemeSelection {
	if (value === "light" || value === "dark" || value === "system") {
		return value;
	}
	return "system";
}

function toResolvedTheme(value: string | undefined): Resolved {
	return value === "dark" ? "dark" : "light";
}

function SwapIcon({ iconKey, children }: { iconKey: string; children: React.ReactNode }) {
	const reduce = useShouldReduceMotion();
	const swapTransition = useTempoTransition(motionTransition.swap);

	return (
		<AnimatePresence mode="wait" initial={false}>
			<motion.span
				key={iconKey}
				initial={reduce ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.8 }}
				animate={reduce ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
				exit={reduce ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.8 }}
				transition={swapTransition}
				className="inline-flex items-center justify-center"
			>
				{children}
			</motion.span>
		</AnimatePresence>
	);
}

export function HeaderActions() {
	const { theme, resolvedTheme, systemTheme, setTheme } = useTheme();
	const { t } = useI18n();
	const reduce = useShouldReduceMotion();
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [rippleKey, setRippleKey] = useState(0);

	useEffect(() => {
		const handleFullscreenChange = () => {
			setIsFullscreen(!!document.fullscreenElement);
		};
		document.addEventListener("fullscreenchange", handleFullscreenChange);
		return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
	}, []);

	const toggleFullscreen = () => {
		if (!document.fullscreenElement) {
			document.documentElement.requestFullscreen().catch(() => {});
		} else {
			document.exitFullscreen().catch(() => {});
		}
	};

	return (
		<>
			<AnimateIcon animateOnHover asChild>
				<button
					type="button"
					onClick={toggleFullscreen}
					aria-label={isFullscreen ? t("header.exitFullscreen") : t("header.fullscreen")}
					title={isFullscreen ? t("header.exitFullscreen") : t("header.fullscreen")}
					className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group cursor-pointer"
				>
					<SwapIcon iconKey={isFullscreen ? "minimize" : "maximize"}>
						{isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
					</SwapIcon>
				</button>
			</AnimateIcon>

			<ThemeToggler
				theme={toThemeSelection(theme)}
				resolvedTheme={toResolvedTheme(resolvedTheme)}
				setTheme={setTheme}
				direction="ltr"
			>
				{({ resolved, toggleTheme }) => {
					const isDark = resolved === "dark";
					const handleToggle = () => {
						const targetTheme: Resolved = isDark ? "light" : "dark";
						if (!reduce) {
							setRippleKey((n) => n + 1);
						}
						// 目标主题与系统偏好一致时恢复为跟随系统，避免隐性钉死主题
						toggleTheme(targetTheme === systemTheme ? "system" : targetTheme);
					};

					return (
						<AnimateIcon animateOnHover asChild>
							<motion.button
								type="button"
								onClick={handleToggle}
								whileTap={reduce ? undefined : { scaleY: 0.84, scaleX: 1.08 }}
								transition={{ type: "spring", stiffness: 520, damping: 24 }}
								aria-label={isDark ? t("header.switchToLight") : t("header.switchToDark")}
								title={isDark ? t("header.switchToLight") : t("header.switchToDark")}
								className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-visible rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group cursor-pointer"
							>
								{/* UI Moments · 墨滴扩散涟漪环 */}
								{!reduce && rippleKey > 0 ? (
									<motion.span
										key={rippleKey}
										aria-hidden="true"
										initial={{ scale: 0.55, opacity: 0.6 }}
										animate={{ scale: 2.1, opacity: 0 }}
										transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
										className="pointer-events-none absolute inset-0 rounded-full border border-primary"
									/>
								) : null}
								<SwapIcon iconKey={isDark ? "sun" : "moon"}>
									{isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
								</SwapIcon>
							</motion.button>
						</AnimateIcon>
					);
				}}
			</ThemeToggler>

			<ThemeSettingsDrawer
				trigger={
					<button
						type="button"
						aria-label={t("header.themeSettings")}
						title={t("header.themeSettings")}
						className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group outline-none focus-visible:shadow-[var(--shadow-focus)] cursor-pointer"
					>
						{/* 置入 SheetTrigger 内部，避免双层 asChild ref 覆盖导致抽屉无法打开 */}
						<AnimateIcon animateOnHover className="inline-flex items-center justify-center">
							<Settings className="size-4" />
						</AnimateIcon>
					</button>
				}
			/>

			<LocaleSwitcherPopover />
		</>
	);
}
