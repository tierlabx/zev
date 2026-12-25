import { useCallback, useEffect, useState } from "react";
import { ScreenTopBar } from "./components/ScreenTopBar";
import { useTelemetry } from "./data/useTelemetry";
import { AiClusterScreen } from "./screens/AiClusterScreen";
import { IndustrialCockpitScreen } from "./screens/IndustrialCockpitScreen";
import { RumbEyeScreen } from "./screens/RumbEyeScreen";
import { applyScreenTheme, SCREEN_FIXED_THEMES, type ScreenPageId } from "./themes";

function parseInitialScreen(): ScreenPageId {
	if (typeof window === "undefined") return "industrial";
	const hash = window.location.hash.replace(/^#/, "").trim();
	if (hash === "rumb" || hash === "ai-cluster" || hash === "industrial") {
		return hash;
	}
	return "industrial";
}

export default function App() {
	const [activeScreen, setActiveScreen] = useState<ScreenPageId>(parseInitialScreen);
	const [autoPatrol, setAutoPatrol] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);

	const { data, scanEpoch, triggerRescan } = useTelemetry(false);
	const activeTheme = SCREEN_FIXED_THEMES[activeScreen];

	// 每块大屏自动应用专属固定高定配色，无自由颜色切换
	useEffect(() => {
		applyScreenTheme(activeTheme);
	}, [activeTheme]);

	useEffect(() => {
		const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener("fullscreenchange", onFsChange);
		return () => document.removeEventListener("fullscreenchange", onFsChange);
	}, []);

	const handleSelectScreen = useCallback((next: ScreenPageId) => {
		setActiveScreen(next);
		window.history.replaceState(null, "", `#${next}`);
	}, []);

	const toggleFullscreen = useCallback(() => {
		if (!document.fullscreenElement) {
			document.documentElement.requestFullscreen().catch(() => undefined);
		} else {
			document.exitFullscreen().catch(() => undefined);
		}
	}, []);

	// 全局多屏快捷键（Alt+1 工业能碳 / Alt+2 智算中枢 / Alt+3 机械之眼 / f 全屏 / r 重扫）
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			const isInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
			if (isInput) return;

			if (e.altKey && e.key === "1") {
				e.preventDefault();
				handleSelectScreen("industrial");
			} else if (e.altKey && e.key === "2") {
				e.preventDefault();
				handleSelectScreen("ai-cluster");
			} else if (e.altKey && e.key === "3") {
				e.preventDefault();
				handleSelectScreen("rumb");
			} else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
				if (e.key.toLowerCase() === "r") triggerRescan();
				else if (e.key.toLowerCase() === "f") toggleFullscreen();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [handleSelectScreen, triggerRescan, toggleFullscreen]);

	return (
		<div className="dv-cockpit-bg relative flex min-h-screen w-full flex-col overflow-x-hidden text-[var(--dv-text)] lg:h-screen lg:overflow-hidden">
			{/* 74px 双翼机甲通栏大标题 + 多大屏切换菜单（无颜色切换按钮） */}
			<ScreenTopBar
				activeScreen={activeScreen}
				onSelectScreen={handleSelectScreen}
				autoPatrol={autoPatrol}
				onTogglePatrol={() => setAutoPatrol((v) => !v)}
				isFullscreen={isFullscreen}
				onToggleFullscreen={toggleFullscreen}
			/>

			{activeScreen === "industrial" ? (
				<IndustrialCockpitScreen data={data} autoPatrol={autoPatrol} onTogglePatrol={() => setAutoPatrol((v) => !v)} />
			) : activeScreen === "ai-cluster" ? (
				<AiClusterScreen data={data} autoPatrol={autoPatrol} onTogglePatrol={() => setAutoPatrol((v) => !v)} />
			) : (
				<RumbEyeScreen data={data} scanEpoch={scanEpoch} triggerRescan={triggerRescan} theme={activeTheme} />
			)}
		</div>
	);
}
