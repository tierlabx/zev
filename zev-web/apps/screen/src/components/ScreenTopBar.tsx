import { CloudSun, Cpu, Eye, Factory, Maximize2, Minimize2, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import type { ScreenPageId } from "../themes";

interface ScreenHeaderConfig {
	title: string;
	subtitle: string;
}

const SCREEN_HEADER_MAP: Record<ScreenPageId, ScreenHeaderConfig> = {
	industrial: {
		title: "ZEV 智慧能碳数字孪生总控平台",
		subtitle: "ZEV ZERO-CARBON · INDUSTRIAL DIGITAL TWIN COCKPIT",
	},
	"ai-cluster": {
		title: "ZEV 全域智算集群指挥中枢",
		subtitle: "ZEV AI COMPUTE FABRIC · H200 CLUSTER COMMAND",
	},
	rumb: {
		title: "ZEV 机械之眼 · 主机核心遥测台",
		subtitle: "ZEV-RUMB 0.2.0 · REALTIME KERNEL HUD",
	},
};

const SCREEN_NAV_ITEMS: readonly {
	id: ScreenPageId;
	label: string;
	code: string;
	hint: string;
	icon: typeof Factory;
}[] = [
	{ id: "industrial", label: "工业能碳", code: "01", hint: "Alt+1", icon: Factory },
	{ id: "ai-cluster", label: "智算中枢", code: "02", hint: "Alt+2", icon: Cpu },
	{ id: "rumb", label: "机械之眼", code: "03", hint: "Alt+3", icon: Eye },
] as const;

interface ScreenTopBarProps {
	activeScreen: ScreenPageId;
	onSelectScreen: (id: ScreenPageId) => void;
	autoPatrol: boolean;
	onTogglePatrol: () => void;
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
 * 74px 通栏双翼机甲大标题顶栏（1:1 汲取恒神智慧能碳驾驶舱与柳杉光翼设计）：
 * 彻底移除自由颜色切换按钮，保留左侧气象/时钟/同步态、中央激光扫光大标题与右侧多大屏切换菜单。
 */
export function ScreenTopBar({
	activeScreen,
	onSelectScreen,
	autoPatrol,
	onTogglePatrol,
	isFullscreen,
	onToggleFullscreen,
}: ScreenTopBarProps) {
	const [clockText, setClockText] = useState(() => formatClock(new Date()));
	const headerCfg = SCREEN_HEADER_MAP[activeScreen];

	useEffect(() => {
		const timer = window.setInterval(() => {
			setClockText(formatClock(new Date()));
		}, 1000);
		return () => window.clearInterval(timer);
	}, []);

	return (
		<header className="relative z-30 flex h-[68px] w-full shrink-0 items-center justify-between overflow-hidden px-3 lg:h-[74px] lg:px-5">
			{/* 通栏对称双翼机甲 SVG 背景装饰 */}
			<svg
				viewBox="0 0 1920 74"
				className="pointer-events-none absolute inset-0 h-full w-full"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<defs>
					<linearGradient id="dv-hdr-bg" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="rgba(4,20,46,0.92)" />
						<stop offset="100%" stopColor="rgba(2,11,28,0.68)" />
					</linearGradient>
					<linearGradient id="dv-hdr-wing" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor="var(--dv-accent)" stopOpacity="0" />
						<stop offset="35%" stopColor="var(--dv-accent)" stopOpacity="0.45" />
						<stop offset="50%" stopColor="var(--dv-accent)" stopOpacity="0.95" />
						<stop offset="65%" stopColor="var(--dv-accent-2)" stopOpacity="0.45" />
						<stop offset="100%" stopColor="var(--dv-accent-2)" stopOpacity="0" />
					</linearGradient>
				</defs>

				{/* 顶底基底 */}
				<rect width="1920" height="58" fill="url(#dv-hdr-bg)" />

				{/* 中央梯形主控台护盾 */}
				<polygon
					points="610,0 1310,0 1255,70 665,70"
					fill="rgba(var(--dv-accent-rgb), 0.08)"
					stroke="rgba(var(--dv-accent-rgb), 0.58)"
					strokeWidth="1.4"
				/>
				<polygon
					points="635,0 1285,0 1238,63 682,63"
					fill="none"
					stroke="rgba(var(--dv-accent-rgb), 0.22)"
					strokeWidth="1"
				/>

				{/* 左翼 45° 斜切光翼与阶梯刻度 */}
				<polygon points="0,56 648,56 665,70 0,70" fill="rgba(var(--dv-accent-rgb), 0.05)" />
				<path d="M24 44 H545 L580 56 H648" stroke="rgba(var(--dv-accent-rgb), 0.38)" strokeWidth="1.2" fill="none" />
				<path d="M0 57 H646 L665 70" stroke="var(--dv-accent)" strokeWidth="1.6" fill="none" opacity="0.65" />
				{[0, 1, 2, 3, 4].map((i) => (
					<polygon
						key={`lw-${i}`}
						points={`${535 + i * 16},20 ${544 + i * 16},20 ${538 + i * 16},34 ${529 + i * 16},34`}
						fill="var(--dv-accent)"
						opacity={0.18 + i * 0.14}
					/>
				))}

				{/* 右翼对称 45° 斜切光翼 */}
				<polygon points="1920,56 1272,56 1255,70 1920,70" fill="rgba(var(--dv-accent-rgb), 0.05)" />
				<path
					d="M1896 44 H1375 L1340 56 H1272"
					stroke="rgba(var(--dv-accent-rgb), 0.38)"
					strokeWidth="1.2"
					fill="none"
				/>
				<path d="M1920 57 H1274 L1255 70" stroke="var(--dv-accent)" strokeWidth="1.6" fill="none" opacity="0.65" />
				{[0, 1, 2, 3, 4].map((i) => (
					<polygon
						key={`rw-${i}`}
						points={`${1385 - i * 16},20 ${1376 - i * 16},20 ${1382 - i * 16},34 ${1391 - i * 16},34`}
						fill="var(--dv-accent)"
						opacity={0.18 + i * 0.14}
					/>
				))}

				{/* 贯穿底部的渐变激光线 */}
				<rect x="0" y="70" width="1920" height="2" fill="url(#dv-hdr-wing)" />
			</svg>

			{/* 左侧翼胶囊：气象 / 实时日期时钟 / 数据同步态 */}
			<div className="relative z-10 flex min-w-0 items-center gap-3 pb-2 text-[11px]">
				<div className="flex items-center gap-1.5 text-[var(--dv-text)]">
					<CloudSun className="h-3.5 w-3.5 text-[var(--dv-accent)]" />
					<span className="dv-num font-semibold">18°C</span>
				</div>
				<span className="hidden h-3 w-px bg-[var(--dv-line-strong)]/50 sm:inline-block" />
				<span className="dv-num hidden tracking-[0.04em] text-[var(--dv-text)] sm:inline-block">{clockText}</span>
				<span className="hidden h-3 w-px bg-[var(--dv-line-strong)]/50 xl:inline-block" />
				<span className="hidden items-center gap-1.5 text-[10px] text-[var(--dv-muted)] xl:inline-flex">
					<span
						className="dv-checking-pulse h-1.5 w-1.5 rounded-full"
						style={{ backgroundColor: "var(--dv-green)", boxShadow: "0 0 6px var(--dv-green)" }}
					/>
					<span className="dv-mono">SYNC 8ms</span>
				</span>
			</div>

			{/* 中央双行激光扫光主标题 */}
			<div className="pointer-events-none absolute inset-x-0 top-1.5 flex flex-col items-center justify-center px-4 text-center">
				<h1 className="dv-laser-title truncate text-[17px] font-black tracking-[0.16em] sm:text-[20px] lg:text-[23px]">
					{headerCfg.title}
				</h1>
				<span className="dv-mono mt-0.5 hidden text-[8.5px] tracking-[0.3em] text-[var(--dv-accent)]/80 uppercase sm:inline-block">
					{headerCfg.subtitle}
				</span>
			</div>

			{/* 右侧翼胶囊：顶部多大屏切换导航 + 巡检 + 全屏（无任何颜色切换按钮） */}
			<div className="relative z-10 flex items-center gap-2 pb-2">
				<nav aria-label="大屏切换菜单" className="flex items-center gap-1">
					{SCREEN_NAV_ITEMS.map((item) => {
						const Icon = item.icon;
						const active = activeScreen === item.id;
						return (
							<button
								key={item.id}
								type="button"
								title={`${item.label} (${item.hint})`}
								aria-current={active ? "page" : undefined}
								onClick={() => onSelectScreen(item.id)}
								className="dv-chamfer-sm relative flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-all"
								style={{
									borderColor: active ? "var(--dv-accent)" : "rgba(var(--dv-accent-rgb), 0.24)",
									color: active ? "#02111F" : "var(--dv-muted)",
									backgroundColor: active ? "var(--dv-accent)" : "rgba(var(--dv-accent-rgb), 0.06)",
									boxShadow: active ? "0 0 14px rgba(var(--dv-accent-rgb), 0.45)" : "none",
								}}
							>
								<Icon className="h-3 w-3" />
								<span className="whitespace-nowrap">{item.label}</span>
							</button>
						);
					})}
				</nav>

				<span className="hidden h-3.5 w-px bg-[var(--dv-line-strong)]/40 md:inline-block" />

				<button
					type="button"
					onClick={onTogglePatrol}
					title="开启 / 暂停自动轮播巡检"
					className="hidden cursor-pointer items-center gap-1 border px-2 py-1 text-[10.5px] transition-colors md:inline-flex"
					style={{
						borderColor: autoPatrol ? "var(--dv-green)" : "rgba(var(--dv-accent-rgb), 0.26)",
						color: autoPatrol ? "var(--dv-green)" : "var(--dv-muted)",
						backgroundColor: autoPatrol ? "rgba(16, 229, 160, 0.1)" : "rgba(var(--dv-accent-rgb), 0.05)",
					}}
				>
					<Radio className={`h-3 w-3 ${autoPatrol ? "dv-checking-pulse" : ""}`} />
					<span>{autoPatrol ? "巡检中" : "已暂停"}</span>
				</button>

				<button
					type="button"
					onClick={onToggleFullscreen}
					title="全屏 (f)"
					aria-label="切换全屏"
					className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line)] bg-[rgba(var(--dv-accent-rgb),0.05)] px-2 py-1 text-[10.5px] text-[var(--dv-muted)] transition-colors hover:border-[var(--dv-line-strong)] hover:text-[var(--dv-text)]"
				>
					{isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
					<span className="hidden xl:inline">{isFullscreen ? "退出" : "全屏"}</span>
				</button>
			</div>
		</header>
	);
}
