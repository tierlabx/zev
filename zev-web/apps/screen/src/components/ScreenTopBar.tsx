import { Cpu, Eye, Factory, Maximize2, Minimize2, Pause, Play, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { SCREEN_THEMES, type ScreenFrameMode, type ScreenThemeId } from "../themes";

export type ScreenPageId = "industrial" | "rumb" | "ai-cluster";

interface ScreenNavItem {
	id: ScreenPageId;
	code: string;
	label: string;
	shortHint: string;
	icon: typeof Factory;
}

export const SCREEN_NAV_ITEMS: readonly ScreenNavItem[] = [
	{ id: "industrial", code: "01", label: "工业总控", shortHint: "Alt+1", icon: Factory },
	{ id: "rumb", code: "02", label: "机械之眼", shortHint: "Alt+2", icon: Eye },
	{ id: "ai-cluster", code: "03", label: "智算中枢", shortHint: "Alt+3", icon: Cpu },
] as const;

interface ScreenTopBarProps {
	activeScreen: ScreenPageId;
	onSelectScreen: (id: ScreenPageId) => void;
	themeId: ScreenThemeId;
	onSelectTheme: (id: ScreenThemeId) => void;
	frameMode: ScreenFrameMode;
	onToggleFrameMode: () => void;
	paused: boolean;
	onTogglePaused: () => void;
	scanning: boolean;
	onTriggerRescan: () => void;
	isFullscreen: boolean;
	onToggleFullscreen: () => void;
}

function formatClock(now: Date): string {
	const yyyy = now.getFullYear();
	const mm = String(now.getMonth() + 1).padStart(2, "0");
	const dd = String(now.getDate()).padStart(2, "0");
	const hh = String(now.getHours()).padStart(2, "0");
	const mi = String(now.getMinutes()).padStart(2, "0");
	const ss = String(now.getSeconds()).padStart(2, "0");
	return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

/**
 * 工业大屏双翼对称顶部导航菜单（复刻 aether-dv-ui 大标题光翼结构，支持多块大屏即时切换）
 */
export function ScreenTopBar({
	activeScreen,
	onSelectScreen,
	themeId,
	onSelectTheme,
	frameMode,
	onToggleFrameMode,
	paused,
	onTogglePaused,
	scanning,
	onTriggerRescan,
	isFullscreen,
	onToggleFullscreen,
}: ScreenTopBarProps) {
	const [clockText, setClockText] = useState(() => formatClock(new Date()));

	useEffect(() => {
		const timer = window.setInterval(() => {
			setClockText(formatClock(new Date()));
		}, 1000);
		return () => window.clearInterval(timer);
	}, []);

	return (
		<header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--dv-line)] bg-[var(--dv-panel)] px-3 py-1.5 backdrop-blur-xs">
			{/* 底部双翼渐变高光轨 */}
			<span
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
				style={{
					background:
						"linear-gradient(90deg, transparent 0%, rgba(var(--dv-accent-rgb), 0.35) 22%, var(--dv-accent) 50%, var(--dv-accent-2) 78%, transparent 100%)",
				}}
			/>

			{/* 左侧：品牌标识 + 在线灯 + 实时时钟 */}
			<div className="flex items-center gap-3">
				<div className="flex items-center gap-2">
					<span
						className="inline-block h-2.5 w-2.5 rotate-45 border"
						style={{
							borderColor: "var(--dv-accent)",
							backgroundColor: "rgba(var(--dv-accent-rgb), 0.25)",
							boxShadow: "0 0 8px rgba(var(--dv-accent-rgb), 0.45)",
						}}
					/>
					<span className="text-[12px] font-semibold tracking-[0.14em] text-[var(--dv-text)]">
						{"ZEV // AETHER DV"}
					</span>
				</div>
				<span className="hidden h-3 w-px bg-[var(--dv-line)] sm:inline-block" />
				<span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.06em] text-[var(--dv-muted)]">
					<span
						className={`h-1.5 w-1.5 rounded-full ${paused ? "" : "dv-checking-pulse"}`}
						style={{ backgroundColor: paused ? "var(--dv-warn)" : "var(--dv-accent)" }}
					/>
					{paused ? "PAUSED" : "ONLINE"}
				</span>
				<span className="hidden text-[10px] text-[var(--dv-muted)] tabular-nums xl:inline-block">{clockText}</span>
			</div>

			{/* 中间：切角大屏切换导航菜单 */}
			<nav
				aria-label="大屏切换菜单"
				className="dv-header-deck flex items-center gap-1 border border-[var(--dv-line-strong)] bg-[rgba(var(--dv-accent-rgb),0.04)] px-3 py-0.5"
			>
				{SCREEN_NAV_ITEMS.map((item) => {
					const Icon = item.icon;
					const active = activeScreen === item.id;
					return (
						<button
							key={item.id}
							type="button"
							title={`${item.label} (${item.shortHint})`}
							aria-current={active ? "page" : undefined}
							onClick={() => onSelectScreen(item.id)}
							className="relative flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[11px] tracking-[0.08em] transition-colors"
							style={{
								color: active ? "var(--dv-accent)" : "var(--dv-muted)",
								backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "transparent",
								boxShadow: active ? "inset 0 -2px 0 var(--dv-accent)" : "none",
							}}
						>
							<span className="text-[9px] opacity-70 tabular-nums">{item.code}</span>
							<Icon className="h-3.5 w-3.5" />
							<span className="font-medium whitespace-nowrap">{item.label}</span>
						</button>
					);
				})}
			</nav>

			{/* 右侧：8 套工业配色快切 + 细框/展厅 + 采样/重扫/全屏 */}
			<div className="flex items-center gap-2">
				<fieldset className="m-0 flex items-center gap-1.5 border-0 p-0" aria-label="切换大屏配色">
					{SCREEN_THEMES.map((theme) => {
						const active = theme.id === themeId;
						return (
							<button
								key={theme.id}
								type="button"
								title={theme.name}
								aria-label={theme.name}
								onClick={() => onSelectTheme(theme.id)}
								className="h-3 w-3 cursor-pointer rounded-full transition-transform hover:scale-125"
								style={{
									backgroundColor: theme.accent,
									opacity: active ? 1 : 0.42,
									boxShadow: active ? `0 0 0 2px ${theme.bg}, 0 0 0 3px ${theme.accent}` : "none",
								}}
							/>
						);
					})}
				</fieldset>

				<button
					type="button"
					onClick={onToggleFrameMode}
					className="cursor-pointer border border-[var(--dv-line)] px-2 py-0.5 text-[9.5px] tracking-[0.08em] text-[var(--dv-muted)] transition-colors hover:border-[var(--dv-line-strong)] hover:text-[var(--dv-text)]"
				>
					{frameMode === "duty" ? "细框值班" : "展厅切角"}
				</button>

				<button
					type="button"
					onClick={onTriggerRescan}
					title="重新扫描 (r)"
					aria-label="重新扫描"
					className="cursor-pointer p-1 text-[var(--dv-muted)] transition-colors hover:text-[var(--dv-text)]"
				>
					<RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
				</button>
				<button
					type="button"
					onClick={onTogglePaused}
					title="暂停 / 继续采样 (Space)"
					aria-label="暂停或继续采样"
					className="cursor-pointer p-1 text-[var(--dv-muted)] transition-colors hover:text-[var(--dv-text)]"
				>
					{paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
				</button>
				<button
					type="button"
					onClick={onToggleFullscreen}
					title="全屏 (f)"
					aria-label="切换全屏"
					className="cursor-pointer p-1 text-[var(--dv-muted)] transition-colors hover:text-[var(--dv-text)]"
				>
					{isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
				</button>
			</div>
		</header>
	);
}
