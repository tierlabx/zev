import { cn } from "@zev/ui/lib/utils";
import { RotateCw } from "lucide-react";
import { useState } from "react";
import type { AgentDashboardSummaryRes } from "@/api/agent";
import type { DashboardRes } from "@/api/system/dashboard";
import { useI18n } from "@/i18n";
import type { FlowChannelMeta } from "../topology-data";
import { formatCompactCount } from "../topology-data";
import type { FlowChannel, MorandiTone, VisibleFlowsMap } from "../types";
import { PointerGlowCard } from "./PointerGlowCard";

interface LeftMetricsPanelProps {
	systemData?: DashboardRes;
	agentData?: AgentDashboardSummaryRes;
	isLoading: boolean;
	isZeroState: boolean;
	availabilityRate: string;
	flowChannels: readonly FlowChannelMeta[];
	visibleFlows: VisibleFlowsMap;
	onToggleFlow: (channel: FlowChannel) => void;
	hasSystemError: boolean;
	hasAgentError: boolean;
	onRetrySystem: () => void;
	onRetryAgent: () => void;
}

const TONE_COLOR: Record<MorandiTone, string> = {
	mist: "var(--color-morandi-mist)",
	sand: "var(--color-morandi-sand)",
	sage: "var(--color-morandi-sage)",
	plum: "var(--color-morandi-plum)",
	clay: "var(--color-morandi-clay)",
};

function formatShortDay(dateStr: string): string {
	if (!dateStr) return "—";
	const parts = dateStr.split("-");
	if (parts.length >= 3) {
		return `${parts[1]}/${parts[2]}`;
	}
	return dateStr.slice(-5);
}

/**
 * 看板左侧莫兰迪悬浮指标面板（桌面端宽 348px）：
 * 1. 系统与编排摘要（2×2 KPI 格，硬性单行零中文折行 + 局部降级错误提示）
 * 2. 近 7 日运行趋势（登录/操作/失败三色堆叠柱 + 完整语义图例 + 悬停明细读数）
 * 3. 流体链路图例与筛选（双向控制 3D 沙盘游鱼流线显隐）
 */
export function LeftMetricsPanel({
	systemData,
	agentData,
	isLoading,
	isZeroState,
	availabilityRate,
	flowChannels,
	visibleFlows,
	onToggleFlow,
	hasSystemError,
	hasAgentError,
	onRetrySystem,
	onRetryAgent,
}: LeftMetricsPanelProps) {
	const { t } = useI18n();
	const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

	const stats = systemData?.stats;
	const health = systemData?.health;
	const trends = (systemData?.trends ?? []).slice(-7);

	const dbLatency = health?.dbLatency ?? 0;
	const userTotal = stats?.userTotal ?? 0;
	const agentTotal = agentData?.agentTotal ?? 0;
	const runningAgents = agentData?.runningCount ?? 0;

	const errorBannerText =
		hasSystemError && hasAgentError
			? t("dashboard.relief.partialErrorBoth")
			: hasSystemError
				? t("dashboard.relief.partialErrorSystem")
				: t("dashboard.relief.partialErrorAgent");

	const syncMeta = isLoading
		? t("dashboard.relief.syncingMeta")
		: hasSystemError || hasAgentError
			? t("dashboard.relief.degradedMeta")
			: isZeroState
				? t("dashboard.relief.zeroMeta")
				: t("dashboard.relief.liveMeta");

	const kpiItems: {
		key: string;
		label: string;
		value: string;
		unit: string;
		badge: string;
		tone: MorandiTone;
	}[] = [
		{
			key: "users",
			label: t("dashboard.relief.kpiActiveUsers"),
			value: formatCompactCount(userTotal),
			unit: t("dashboard.relief.unitUsers"),
			badge: userTotal > 0 ? t("dashboard.relief.badgeStable") : t("dashboard.relief.badgeNoRecord"),
			tone: "sage",
		},
		{
			key: "agents",
			label: t("dashboard.relief.kpiOnlineAgents"),
			value: hasAgentError && !agentData ? "—" : formatCompactCount(agentTotal),
			unit: hasAgentError && !agentData ? "" : t("dashboard.relief.unitAgents"),
			badge:
				hasAgentError && !agentData
					? t("dashboard.relief.degradedMeta")
					: runningAgents > 0
						? t("dashboard.relief.badgeRunning", { count: runningAgents })
						: agentTotal > 0
							? t("dashboard.relief.badgeHealthy")
							: t("dashboard.relief.badgePendingDeploy"),
			tone: "mist",
		},
		{
			key: "latency",
			label: t("dashboard.relief.kpiDbLatency"),
			value: dbLatency > 0 ? String(dbLatency) : "—",
			unit: dbLatency > 0 ? t("dashboard.relief.unitMs") : "",
			badge:
				dbLatency <= 0
					? t("dashboard.relief.badgeIdle")
					: dbLatency <= 80
						? t("dashboard.relief.badgeExcellent")
						: t("dashboard.relief.badgeWarning"),
			tone: "sand",
		},
		{
			key: "health",
			label: t("dashboard.relief.kpiSystemHealth"),
			value: availabilityRate,
			unit: "%",
			badge: isZeroState ? t("dashboard.relief.badgeReady") : t("dashboard.relief.badgeStable"),
			tone: "plum",
		},
	];

	const normalizedTrends =
		trends.length > 0
			? trends
			: Array.from({ length: 7 }, (_, i) => ({
					date: `D-${6 - i}`,
					count: 0,
					logins: 0,
					operations: 0,
					failures: 0,
				}));

	const maxTrendTotal = Math.max(1, ...normalizedTrends.map((row) => row.logins + row.operations + row.failures));
	const peakValue = Math.max(0, ...normalizedTrends.map((row) => row.logins + row.operations + row.failures));
	const activeTrend = hoveredDayIdx !== null ? normalizedTrends[hoveredDayIdx] : undefined;

	return (
		<PointerGlowCard className="p-0 w-full divide-y divide-border/65">
			{/* 区块 1：系统与编排摘要（2×2 发丝十字栅格 KPI，严禁套娃边框盒） */}
			<section className="px-4 py-3.5">
				<div className="flex items-center justify-between gap-2 mb-3">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.summaryTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
						{syncMeta}
					</span>
				</div>

				{hasSystemError || hasAgentError ? (
					<div className="mb-3 flex items-center justify-between gap-2 rounded-[8px] bg-[var(--color-morandi-clay-soft)] px-2.5 py-1.5 text-[11px] text-[var(--color-morandi-clay)]">
						<span className="truncate" title={errorBannerText}>
							{errorBannerText}
						</span>
						<button
							type="button"
							onClick={() => {
								if (hasSystemError) onRetrySystem();
								if (hasAgentError) onRetryAgent();
							}}
							className="inline-flex items-center gap-1 shrink-0 rounded-md px-1.5 py-0.5 font-medium hover:bg-[var(--color-morandi-clay)]/12 cursor-pointer whitespace-nowrap"
						>
							<RotateCw className="h-3 w-3" />
							<span>{t("dashboard.relief.retryAction")}</span>
						</button>
					</div>
				) : null}

				<div className="grid grid-cols-2">
					{kpiItems.map((item, idx) => {
						const toneColor = TONE_COLOR[item.tone];
						return (
							<div
								key={item.key}
								className={cn(
									"min-w-0 flex flex-col gap-1.5",
									idx % 2 === 0 ? "pr-3.5 border-r border-border/65" : "pl-3.5",
									idx < 2 ? "pb-3 border-b border-border/65" : "pt-3",
								)}
							>
								<div className="flex items-center justify-between gap-1.5">
									<div className="flex items-center gap-1.5 min-w-0 text-[12px] font-medium text-[var(--color-ink-secondary)] whitespace-nowrap break-keep">
										<span
											aria-hidden="true"
											className="h-1.5 w-1.5 rounded-full shrink-0"
											style={{ backgroundColor: toneColor }}
										/>
										<span className="whitespace-nowrap break-keep">{item.label}</span>
									</div>
								</div>
								<div className="flex items-baseline justify-between gap-1.5">
									{isLoading ? (
										<span className="h-6 w-14 rounded bg-muted animate-pulse" />
									) : (
										<div className="font-[family-name:var(--font-data)] text-[21px] font-semibold tracking-[-0.02em] leading-[1.1] text-foreground tabular-nums whitespace-nowrap">
											{item.value}
											{item.unit ? (
												<span className="ml-0.5 font-sans text-[11px] font-normal text-muted-foreground">
													{item.unit}
												</span>
											) : null}
										</div>
									)}
									<span
										className="font-[family-name:var(--font-data)] text-[10.5px] font-medium whitespace-nowrap break-keep shrink-0"
										style={{ color: toneColor }}
									>
										{item.badge}
									</span>
								</div>
							</div>
						);
					})}
				</div>
			</section>

			{/* 区块 2：近 7 日运行趋势（直接锚定发丝基线，去嵌套边框盒） */}
			<section className="px-4 py-3.5">
				<div className="flex items-center justify-between gap-2 mb-2">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.trendTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
						{t("dashboard.relief.trendPeak", { count: peakValue.toLocaleString() })}
					</span>
				</div>

				<div className="flex items-center gap-3 flex-wrap mb-2.5">
					<span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap">
						<span className="h-2 w-2 rounded-[2px] bg-[var(--color-morandi-mist)] shrink-0" />
						{t("dashboard.relief.trendLegendLogin")}
					</span>
					<span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap">
						<span className="h-2 w-2 rounded-[2px] bg-[var(--color-morandi-sand)] shrink-0" />
						{t("dashboard.relief.trendLegendOps")}
					</span>
					<span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap">
						<span className="h-2 w-2 rounded-[2px] bg-[var(--color-morandi-clay)] shrink-0" />
						{t("dashboard.relief.trendLegendFail")}
					</span>
				</div>

				<div className="grid grid-cols-7 gap-2 items-end h-[76px] pt-1">
					{normalizedTrends.map((row, idx) => {
						const hasVal = row.logins + row.operations + row.failures > 0;
						const hLogin = hasVal ? Math.max(3, Math.round((row.logins / maxTrendTotal) * 48)) : 3;
						const hOps = hasVal ? Math.max(3, Math.round((row.operations / maxTrendTotal) * 48)) : 3;
						const hFail = row.failures > 0 ? Math.max(2, Math.round((row.failures / maxTrendTotal) * 48)) : 0;

						return (
							<button
								key={row.date}
								type="button"
								onMouseEnter={() => setHoveredDayIdx(idx)}
								onMouseLeave={() => setHoveredDayIdx((prev) => (prev === idx ? null : prev))}
								onFocus={() => setHoveredDayIdx(idx)}
								onBlur={() => setHoveredDayIdx((prev) => (prev === idx ? null : prev))}
								aria-label={t("dashboard.relief.trendDayDetail", {
									day: formatShortDay(row.date),
									logins: row.logins,
									ops: row.operations,
								})}
								className="flex flex-col items-center justify-end gap-1.5 h-full cursor-pointer group rounded-sm focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
							>
								<div className="w-full max-w-[18px] h-[52px] flex flex-col justify-end gap-[2px] pb-1 border-b border-border/65">
									{hFail > 0 ? (
										<span
											className="w-full rounded-[2px] bg-[var(--color-morandi-clay)] transition-transform duration-200 group-hover:scale-y-105"
											style={{ height: `${hFail}px` }}
										/>
									) : null}
									<span
										className="w-full rounded-[2px] bg-[var(--color-morandi-sand)] transition-transform duration-200 group-hover:scale-y-105"
										style={{ height: `${hOps}px`, opacity: hasVal ? 0.92 : 0.24 }}
									/>
									<span
										className="w-full rounded-[2px] bg-[var(--color-morandi-mist)] transition-transform duration-200 group-hover:scale-y-105"
										style={{ height: `${hLogin}px`, opacity: hasVal ? 0.92 : 0.24 }}
									/>
								</div>
								<span className="font-[family-name:var(--font-data)] text-[10px] tabular-nums text-muted-foreground whitespace-nowrap">
									{formatShortDay(row.date)}
								</span>
							</button>
						);
					})}
				</div>

				<div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
					<span className="truncate">
						{activeTrend
							? t("dashboard.relief.trendDayDetail", {
									day: formatShortDay(activeTrend.date),
									logins: activeTrend.logins,
									ops: activeTrend.operations,
								})
							: peakValue === 0
								? t("dashboard.relief.trendEmptyHint")
								: t("dashboard.relief.trendHoverHint")}
					</span>
					<span className="font-[family-name:var(--font-data)] shrink-0 whitespace-nowrap">
						{activeTrend
							? t("dashboard.relief.trendDayFail", { failures: activeTrend.failures })
							: dbLatency > 0
								? t("dashboard.relief.trendDbLatency", { ms: dbLatency })
								: t("dashboard.relief.trendDbLatencyEmpty")}
					</span>
				</div>
			</section>

			{/* 区块 3：流体链路图例与筛选（轻量扁平切换项，去嵌套边框盒） */}
			<section className="px-4 py-3.5">
				<div className="flex items-center justify-between gap-2 mb-2">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.flowLegendTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] text-muted-foreground whitespace-nowrap">
						{t("dashboard.relief.flowLegendHint")}
					</span>
				</div>

				<div className="grid grid-cols-2 gap-x-2 gap-y-1">
					{flowChannels.map((channel) => {
						const active = visibleFlows[channel.key];
						const toneColor = TONE_COLOR[channel.tone];
						return (
							<button
								key={channel.key}
								type="button"
								aria-pressed={active}
								onClick={() => onToggleFlow(channel.key)}
								className={cn(
									"flex items-center justify-between gap-1.5 rounded-[8px] px-2 py-1.5 text-[12px] font-medium whitespace-nowrap break-keep cursor-pointer transition-[opacity,background-color,color]",
									"hover:bg-accent/55 focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]",
									active ? "opacity-100 text-foreground" : "opacity-45 text-muted-foreground",
								)}
							>
								<span className="inline-flex items-center gap-1.5 whitespace-nowrap break-keep">
									<span
										aria-hidden="true"
										className="h-[3px] w-3.5 rounded-full shrink-0"
										style={{ backgroundColor: toneColor }}
									/>
									<span>{t(channel.labelKey)}</span>
								</span>
								<span className="font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground">
									{formatCompactCount(channel.count)}
								</span>
							</button>
						);
					})}
				</div>
			</section>
		</PointerGlowCard>
	);
}
