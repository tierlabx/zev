import type { Format } from "@number-flow/react";
import { cn } from "@zev/ui/lib/utils";
import { RotateCw } from "lucide-react";
import { useState } from "react";
import type { AgentDashboardSummaryRes } from "@/api/agent";
import type { DashboardRes } from "@/api/system/dashboard";
import { AnimatedNumber } from "@/components/animated-number";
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
	telemetryConnected: boolean;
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

/**
 * 看板左侧莫兰迪悬浮可观测面板（桌面端宽 348px）：
 * 1. AI 与网关核心摘要（2×2 发丝十字 KPI + SSE 实时态）
 * 2. 近 7 日 AI 运行趋势（完成 / 工具调用 / 失败三色堆叠柱 + 悬停 Token 明细）
 * 3. 流体链路图例筛选 + 模型厂商负载占比
 */
export function LeftMetricsPanel({
	systemData,
	agentData,
	isLoading,
	isZeroState,
	telemetryConnected,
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

	const health = systemData?.health;
	const dailyTrends = (agentData?.dailyTrends ?? []).slice(-7);
	const providerMetrics = agentData?.providerMetrics ?? [];

	const dbLatency = health?.dbLatency ?? 0;
	const runTotal7d = agentData?.runTotal7d ?? 0;
	const runningAgents = agentData?.runningCount ?? 0;
	const totalTokens7d = agentData?.totalTokens7d ?? 0;
	const avgDurationMs = agentData?.avgDurationMs7d ?? 0;
	const providerTotal = agentData?.providerTotal ?? 0;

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
			: telemetryConnected
				? t("dashboard.relief.sseLiveMeta")
				: isZeroState
					? t("dashboard.relief.zeroMeta")
					: t("dashboard.relief.liveMeta");

	const parsedAvailability = Number(availabilityRate);
	const latencyNum = avgDurationMs > 0 ? avgDurationMs : dbLatency > 0 ? dbLatency : null;
	const compactFormat: Format = { notation: "compact", maximumFractionDigits: 1 };

	const kpiItems: {
		key: string;
		label: string;
		numericValue: number | null;
		fallbackText: string;
		format?: Format;
		unit: string;
		badge: string;
		tone: MorandiTone;
	}[] = [
		{
			key: "runs",
			label: t("dashboard.relief.kpiAiRuns"),
			numericValue: hasAgentError && !agentData ? null : runTotal7d,
			fallbackText: "—",
			format: runTotal7d >= 1000 ? compactFormat : undefined,
			unit: hasAgentError && !agentData ? "" : t("dashboard.relief.unitRuns"),
			badge:
				runningAgents > 0
					? t("dashboard.relief.badgeRunning", { count: runningAgents })
					: runTotal7d > 0
						? t("dashboard.relief.badgeHealthy")
						: t("dashboard.relief.badgeStandby"),
			tone: "mist",
		},
		{
			key: "tokens",
			label: t("dashboard.relief.kpiTokens7d"),
			numericValue: hasAgentError && !agentData ? null : totalTokens7d,
			fallbackText: "—",
			format: totalTokens7d >= 1000 ? compactFormat : undefined,
			unit: hasAgentError && !agentData ? "" : "tok",
			badge: agentData?.evalSummary?.hasCompletedEval
				? `Eval ${Math.round(agentData.evalSummary.latestPassRate * 100)}%`
				: `${agentData?.agentTotal ?? 0} ${t("dashboard.relief.unitAgents")}`,
			tone: "sage",
		},
		{
			key: "latency",
			label: t("dashboard.relief.kpiAvgLatency"),
			numericValue: latencyNum,
			fallbackText: "—",
			format: latencyNum !== null && latencyNum >= 1000 ? compactFormat : undefined,
			unit: latencyNum !== null ? t("dashboard.relief.unitMs") : "",
			badge:
				avgDurationMs <= 0
					? dbLatency > 0
						? `DB ${dbLatency}ms`
						: t("dashboard.relief.badgeIdle")
					: avgDurationMs <= 4000
						? t("dashboard.relief.badgeExcellent")
						: t("dashboard.relief.badgeWarning"),
			tone: "sand",
		},
		{
			key: "providers",
			label: t("dashboard.relief.kpiGatewayHealth"),
			numericValue: Number.isFinite(parsedAvailability) ? parsedAvailability : null,
			fallbackText: availabilityRate,
			format: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
			unit: "%",
			badge: `${providerTotal} GW`,
			tone: "plum",
		},
	];

	const normalizedTrends =
		dailyTrends.length > 0
			? dailyTrends
			: Array.from({ length: 7 }, (_, i) => ({
					date: `D-${6 - i}`,
					completed: 0,
					toolSpans: 0,
					failed: 0,
					tokens: 0,
				}));

	const maxTrendTotal = Math.max(1, ...normalizedTrends.map((row) => row.completed + row.toolSpans + row.failed));
	const peakValue = Math.max(0, ...normalizedTrends.map((row) => row.completed + row.toolSpans + row.failed));
	const activeTrend = hoveredDayIdx !== null ? normalizedTrends[hoveredDayIdx] : undefined;

	const maxProviderRuns = Math.max(1, ...providerMetrics.map((p) => p.runCount));
	const visibleProviders = providerMetrics.slice(0, 3);

	return (
		<PointerGlowCard className="p-0 w-full h-full flex flex-col divide-y divide-border/65">
			{/* 区块 1：AI 运行与网关摘要（2×2 发丝十字栅格 KPI） */}
			<section className="px-4 py-3 shrink-0">
				<div className="flex items-center justify-between gap-2 mb-3">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.summaryTitle")}
					</h2>
					<span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
						<span
							aria-hidden="true"
							className={cn(
								"h-1.5 w-1.5 rounded-full shrink-0",
								telemetryConnected ? "bg-[var(--color-morandi-sage)] animate-pulse" : "bg-muted-foreground/50",
							)}
						/>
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
											{item.numericValue !== null ? (
												<AnimatedNumber value={item.numericValue} format={item.format} />
											) : (
												item.fallbackText
											)}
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

			{/* 区块 2：近 7 日 AI 执行趋势 */}
			<section className="px-4 py-3 shrink-0">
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
						{t("dashboard.relief.trendLegendCompleted")}
					</span>
					<span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap">
						<span className="h-2 w-2 rounded-[2px] bg-[var(--color-morandi-sand)] shrink-0" />
						{t("dashboard.relief.trendLegendTools")}
					</span>
					<span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap">
						<span className="h-2 w-2 rounded-[2px] bg-[var(--color-morandi-clay)] shrink-0" />
						{t("dashboard.relief.trendLegendFail")}
					</span>
				</div>

				<div className="grid grid-cols-7 gap-2 items-end h-[74px] pt-1">
					{normalizedTrends.map((row, idx) => {
						const hasVal = row.completed + row.toolSpans + row.failed > 0;
						const hCompleted = hasVal ? Math.max(3, Math.round((row.completed / maxTrendTotal) * 46)) : 3;
						const hTools = hasVal ? Math.max(3, Math.round((row.toolSpans / maxTrendTotal) * 46)) : 3;
						const hFail = row.failed > 0 ? Math.max(2, Math.round((row.failed / maxTrendTotal) * 46)) : 0;

						return (
							<button
								key={row.date}
								type="button"
								onMouseEnter={() => setHoveredDayIdx(idx)}
								onMouseLeave={() => setHoveredDayIdx((prev) => (prev === idx ? null : prev))}
								onFocus={() => setHoveredDayIdx(idx)}
								onBlur={() => setHoveredDayIdx((prev) => (prev === idx ? null : prev))}
								aria-label={t("dashboard.relief.trendDayDetail", {
									day: row.date,
									completed: row.completed,
									tools: row.toolSpans,
								})}
								className="flex flex-col items-center justify-end gap-1.5 h-full cursor-pointer group rounded-sm focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
							>
								<div className="w-full max-w-[18px] h-[50px] flex flex-col justify-end gap-[2px] pb-1 border-b border-border/65">
									{hFail > 0 ? (
										<span
											className="w-full rounded-[2px] bg-[var(--color-morandi-clay)] transition-transform duration-200 group-hover:scale-y-105"
											style={{ height: `${hFail}px` }}
										/>
									) : null}
									<span
										className="w-full rounded-[2px] bg-[var(--color-morandi-sand)] transition-transform duration-200 group-hover:scale-y-105"
										style={{ height: `${hTools}px`, opacity: hasVal ? 0.92 : 0.24 }}
									/>
									<span
										className="w-full rounded-[2px] bg-[var(--color-morandi-mist)] transition-transform duration-200 group-hover:scale-y-105"
										style={{ height: `${hCompleted}px`, opacity: hasVal ? 0.92 : 0.24 }}
									/>
								</div>
								<span className="font-[family-name:var(--font-data)] text-[10px] tabular-nums text-muted-foreground whitespace-nowrap">
									{row.date}
								</span>
							</button>
						);
					})}
				</div>

				<div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
					<span className="truncate">
						{activeTrend
							? t("dashboard.relief.trendDayDetail", {
									day: activeTrend.date,
									completed: activeTrend.completed,
									tools: activeTrend.toolSpans,
								})
							: peakValue === 0
								? t("dashboard.relief.trendEmptyHint")
								: t("dashboard.relief.trendHoverHint")}
					</span>
					<span className="font-[family-name:var(--font-data)] shrink-0 whitespace-nowrap">
						{activeTrend
							? `${formatCompactCount(activeTrend.tokens)} tok · ${t("dashboard.relief.trendDayFail", { failures: activeTrend.failed })}`
							: health
								? `CPU ${health.cpuUsage}% · MEM ${health.memoryUsage}%`
								: t("dashboard.relief.trendDbLatencyEmpty")}
					</span>
				</div>
			</section>

			{/* 区块 3：流体链路筛选 + 模型厂商负载（弹性填充剩余高度，保持与右侧面板底部齐平） */}
			<section className="px-4 py-3 flex-1 min-h-0 flex flex-col justify-between gap-2.5 overflow-y-auto">
				<div>
					<div className="flex items-center justify-between gap-2 mb-1.5">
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
										"flex items-center justify-between gap-1.5 rounded-[8px] px-2 py-1 text-[12px] font-medium whitespace-nowrap break-keep cursor-pointer transition-[opacity,background-color,color]",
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
				</div>

				{visibleProviders.length > 0 ? (
					<div className="pt-2.5 border-t border-border/60 space-y-1.5">
						<div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
							<span>{t("dashboard.relief.providerUsageTitle")}</span>
							<span className="font-[family-name:var(--font-data)] tabular-nums">
								{providerMetrics.length} {t("dashboard.relief.unitProviders")}
							</span>
						</div>
						{visibleProviders.map((prov) => {
							const pct = prov.runCount > 0 ? Math.max(8, Math.round((prov.runCount / maxProviderRuns) * 100)) : 4;
							return (
								<div key={prov.providerId} className="space-y-1">
									<div className="flex items-center justify-between gap-2 text-[11px]">
										<span className="truncate font-medium text-foreground">{prov.providerName}</span>
										<span className="font-[family-name:var(--font-data)] text-[10.5px] tabular-nums text-muted-foreground shrink-0">
											{prov.runCount} runs · {formatCompactCount(prov.totalTokens)} tok
										</span>
									</div>
									<div className="h-[2.5px] w-full rounded-full bg-border/70 overflow-hidden">
										<div
											className="h-full rounded-full"
											style={{
												width: `${pct}%`,
												backgroundColor:
													prov.failedCount > 0 && prov.failedCount >= prov.runCount * 0.3
														? "var(--color-morandi-clay)"
														: "var(--color-morandi-sage)",
											}}
										/>
									</div>
								</div>
							);
						})}
					</div>
				) : null}
			</section>
		</PointerGlowCard>
	);
}
