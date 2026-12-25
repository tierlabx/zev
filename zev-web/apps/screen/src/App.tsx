import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type ScreenPageId, ScreenTopBar } from "./components/ScreenTopBar";
import { useTelemetry } from "./data/useTelemetry";
import { AiClusterScreen } from "./screens/AiClusterScreen";
import { IndustrialParkScreen } from "./screens/IndustrialParkScreen";
import { RumbEyeScreen } from "./screens/RumbEyeScreen";
import { applyScreenTheme, SCREEN_THEMES, type ScreenFrameMode, type ScreenThemeId } from "./themes";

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
	const [themeId, setThemeId] = useState<ScreenThemeId>(() =>
		parseInitialScreen() === "rumb" ? "rumb-phosphor" : "deep-aurora",
	);
	const [frameMode, setFrameMode] = useState<ScreenFrameMode>(() =>
		parseInitialScreen() === "rumb" ? "duty" : "showroom",
	);
	const [paused, setPaused] = useState(false);
	const [showOptions, setShowOptions] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);

	const { data, scanEpoch, triggerRescan } = useTelemetry(paused);
	const activeTheme = useMemo(() => SCREEN_THEMES.find((item) => item.id === themeId) ?? SCREEN_THEMES[0], [themeId]);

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

	// 全局多屏切换与控制快捷键（Alt+1/2/3 切屏，r 重扫，f 全屏，Space 暂停/继续）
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
				handleSelectScreen("rumb");
			} else if (e.altKey && e.key === "3") {
				e.preventDefault();
				handleSelectScreen("ai-cluster");
			} else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
				if (e.key.toLowerCase() === "r") {
					triggerRescan();
				} else if (e.key.toLowerCase() === "f") {
					toggleFullscreen();
				} else if (e.key === " ") {
					e.preventDefault();
					setPaused((v) => !v);
				} else if (e.key === "Escape" && activeScreen !== "rumb") {
					setShowOptions((v) => !v);
				}
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [activeScreen, handleSelectScreen, triggerRescan, toggleFullscreen]);

	const isCheckingAny = data.topCards.some((card) => card.checking);

	return (
		<div className="dv-scanlines dv-blueprint-grid relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[var(--dv-bg)] text-[var(--dv-text)] lg:h-screen lg:overflow-hidden">
			{/* 顶部多大屏切换导航菜单栏 */}
			<ScreenTopBar
				activeScreen={activeScreen}
				onSelectScreen={handleSelectScreen}
				themeId={themeId}
				onSelectTheme={setThemeId}
				frameMode={frameMode}
				onToggleFrameMode={() => setFrameMode((m) => (m === "duty" ? "showroom" : "duty"))}
				paused={paused}
				onTogglePaused={() => setPaused((v) => !v)}
				scanning={isCheckingAny}
				onTriggerRescan={triggerRescan}
				isFullscreen={isFullscreen}
				onToggleFullscreen={toggleFullscreen}
			/>

			{/* 多大屏动态主舞台 */}
			{activeScreen === "industrial" ? (
				<IndustrialParkScreen data={data} theme={activeTheme} frameMode={frameMode} paused={paused} />
			) : activeScreen === "rumb" ? (
				<RumbEyeScreen
					data={data}
					scanEpoch={scanEpoch}
					triggerRescan={triggerRescan}
					theme={activeTheme}
					frameMode={frameMode}
					showOptions={showOptions}
					onToggleOptions={(next) => setShowOptions((prev) => (next !== undefined ? next : !prev))}
				/>
			) : (
				<AiClusterScreen data={data} theme={activeTheme} frameMode={frameMode} paused={paused} />
			)}

			{/* 底部统一状态与快捷键提示条 */}
			<footer className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--dv-line)] bg-[var(--dv-panel)]/75 px-3 py-1 text-[9.5px] tracking-[0.04em] text-[var(--dv-muted)]">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<span>Alt+1/2/3 切换大屏</span>
					<span>·</span>
					{activeScreen === "rumb" ? (
						<>
							<span>1-5 显隐</span>
							<span>·</span>
							<span>Tab 聚焦</span>
							<span>·</span>
							<span>↑↓ Enter 详情</span>
							<span>·</span>
							<span>/ 过滤</span>
							<span>·</span>
						</>
					) : (
						<>
							<span>拖拽旋转 3D 沙盘</span>
							<span>·</span>
							<span>滚轮缩放</span>
							<span>·</span>
							<span>点击标记点查看遥测</span>
							<span>·</span>
						</>
					)}
					<span>Esc 选项</span>
					<span>·</span>
					<span>r 重扫</span>
					<span>·</span>
					<span>f 全屏</span>
				</div>
				<span className="tabular-nums">
					{activeTheme.name} · {frameMode === "showroom" ? "展厅切角" : "细框值班"} · demo data
				</span>
			</footer>

			{/* Esc 呼出的大屏全局控制台选项 */}
			{showOptions ? (
				<div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
					<div className="w-full max-w-md border border-[var(--dv-line-strong)] bg-[var(--dv-bg)] p-5 shadow-2xl">
						<div className="flex items-center justify-between border-b border-[var(--dv-line)] pb-3">
							<h3 className="text-sm font-semibold tracking-[0.12em] uppercase">大屏控制台选项</h3>
							<button
								type="button"
								onClick={() => setShowOptions(false)}
								aria-label="关闭选项"
								className="cursor-pointer text-[var(--dv-muted)] hover:text-[var(--dv-text)]"
							>
								<X className="h-4 w-4" />
							</button>
						</div>
						<div className="mt-4 space-y-4 text-xs">
							<div>
								<p className="mb-2 tracking-[0.08em] text-[var(--dv-muted)] uppercase">
									配色方案 ({SCREEN_THEMES.length} 套)
								</p>
								<div className="grid grid-cols-2 gap-2">
									{SCREEN_THEMES.map((t) => (
										<button
											key={t.id}
											type="button"
											onClick={() => setThemeId(t.id)}
											className="flex cursor-pointer items-center gap-2 border px-2.5 py-1.5 text-left transition-colors"
											style={{
												borderColor: t.id === themeId ? t.accent : "var(--dv-line)",
												color: t.id === themeId ? t.accent : "var(--dv-text)",
											}}
										>
											<span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.accent }} />
											<span>{t.name}</span>
										</button>
									))}
								</div>
							</div>
							<div>
								<p className="mb-2 tracking-[0.08em] text-[var(--dv-muted)] uppercase">边框语义</p>
								<div className="grid grid-cols-2 gap-2">
									<button
										type="button"
										onClick={() => setFrameMode("duty")}
										className="cursor-pointer border px-3 py-1.5"
										style={{ borderColor: frameMode === "duty" ? "var(--dv-accent)" : "var(--dv-line)" }}
									>
										值班细框 (Duty)
									</button>
									<button
										type="button"
										onClick={() => setFrameMode("showroom")}
										className="cursor-pointer border px-3 py-1.5"
										style={{ borderColor: frameMode === "showroom" ? "var(--dv-accent)" : "var(--dv-line)" }}
									>
										展厅切角 (Showroom)
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
