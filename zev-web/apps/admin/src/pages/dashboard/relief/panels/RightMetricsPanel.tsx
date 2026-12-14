import { useNavigate } from "@tanstack/react-router";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@zev/ui/components/tooltip";
import { cn } from "@zev/ui/lib/utils";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import type { AgentDashboardRunItem, AgentDashboardSummaryRes } from "@/api/agent";
import type { DashboardHeartbeatRes } from "@/api/system/dashboard";
import { useI18n } from "@/i18n";
import { formatCompactCount, RELIEF_FLOW_EDGES } from "../topology-data";
import type { MorandiTone, ReliefNodeId, ReliefNodeItem } from "../types";
import { PointerGlowCard } from "./PointerGlowCard";

interface RightMetricsPanelProps {
	nodes: readonly ReliefNodeItem[];
	systemHeartbeats: readonly DashboardHeartbeatRes[];
	agentData?: AgentDashboardSummaryRes;
	isLoading: boolean;
	isZeroState: boolean;
	availabilityRate: string;
	heartbeatFailedTotal: number;
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	pulsingNode: ReliefNodeId | null;
	onSelectNode: (id: ReliefNodeId) => void;
	onHoverNode: (id: ReliefNodeId | null) => void;
	onOpenTrace: (runId: number) => void;
	onOpenApprovals: () => void;
}

const TONE_CSS: Record<MorandiTone, string> = {
	mist: "var(--color-morandi-mist)",
	sand: "var(--color-morandi-sand)",
	sage: "var(--color-morandi-sage)",
	plum: "var(--color-morandi-plum)",
	clay: "var(--color-morandi-clay)",
};

function formatRunTime(raw: string): string {
	if (!raw) return "—";
	const d = new Date(raw);
	if (Number.isNaN(d.getTime())) return raw.slice(11, 16) || "—";
	return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function getRunDotTone(status: AgentDashboardRunItem["status"]): MorandiTone {
	switch (status) {
		case "completed":
			return "sage";
		case "failed":
			return "clay";
		case "running":
		case "waiting_approval":
			return "sand";
		default:
			return "plum";
	}
}

/**
 * 看板右侧莫兰迪悬浮实时可观测面板（桌面端宽 326px，与最右工具轨留 20px 安全间距）：
 * 1. 核心拓扑枢纽排行（支持脉冲实时点亮 & 与 3D 沙盘双向联动）
 * 2. 近期 AI 执行轨迹（点击单行滑出 Trace 瀑布流）/ 待审批提醒 / 选中节点深度透视
 * 3. 24h AI 与服务心跳脉冲条
 */
export function RightMetricsPanel({
	nodes,
	systemHeartbeats,
	agentData,
	isLoading,
	isZeroState,
	availabilityRate,
	heartbeatFailedTotal,
	selectedNode,
	hoveredNode,
	pulsingNode,
	onSelectNode,
	onHoverNode,
	onOpenTrace,
	onOpenApprovals,
}: RightMetricsPanelProps) {
	const { t } = useI18n();
	const navigate = useNavigate();

	const sortedNodes = [...nodes].sort((a, b) => b.volume - a.volume);
	const focusedNode = selectedNode ? (nodes.find((n) => n.id === selectedNode) ?? null) : null;
	const linkedEdgeCount = focusedNode
		? RELIEF_FLOW_EDGES.filter((e) => e.from === focusedNode.id || e.to === focusedNode.id).length
		: 0;

	const recentRuns = agentData?.recentRuns ?? [];
	const pendingApprovals = agentData?.pendingApprovals ?? 0;

	const aiHeartbeats = agentData?.hourlyHeartbeats ?? [];
	const hasAiHbTraffic = aiHeartbeats.some((b) => b.total > 0);
	const normalizedHeartbeats = hasAiHbTraffic
		? aiHeartbeats.slice(-24).map((b) => ({ hour: b.hour, total: b.total, failed: b.failed, tokens: b.tokens }))
		: (systemHeartbeats.length > 0
				? systemHeartbeats.slice(-24)
				: Array.from({ length: 24 }, (_, idx) => ({
						hour: `${String(idx).padStart(2, "0")}:00`,
						total: 0,
						failed: 0,
					}))
			).map((b) => ({ ...b, tokens: 0 }));

	const maxHbTotal = Math.max(1, ...normalizedHeartbeats.map((item) => item.total));
	const totalHbCount = normalizedHeartbeats.reduce((sum, item) => sum + item.total, 0);
	const firstHour = normalizedHeartbeats[0]?.hour ?? "00:00";
	const lastHour = normalizedHeartbeats[normalizedHeartbeats.length - 1]?.hour ?? "23:00";

	const focusedSummaryKey = focusedNode ? (`dashboard.relief.nodeSummary.${focusedNode.id}` as const) : null;

	const getNodeQuickRoute = (nodeId: ReliefNodeId): { path: string; label: string } => {
		switch (nodeId) {
			case "core":
				return { path: "/agent/provider", label: t("dashboard.relief.gotoProvider") };
			case "agent":
				return { path: "/agent/workspace", label: t("dashboard.relief.gotoWorkspace") };
			case "tools":
				return { path: "/agent/workspace", label: t("dashboard.relief.gotoWorkspace") };
			case "audit":
				return { path: "/agent/traces", label: t("dashboard.relief.gotoTraces") };
			case "guard":
				return { path: "/agent/traces", label: t("dashboard.relief.gotoTraces") };
		}
	};

	return (
		<PointerGlowCard className="p-0 w-full h-full flex flex-col divide-y divide-border/65">
			{/* 区块 1：核心拓扑枢纽排行 */}
			<section className="px-4 py-3 shrink-0">
				<div className="flex items-center justify-between gap-2 mb-2">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.nodeRankingTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] text-muted-foreground whitespace-nowrap">
						{t("dashboard.relief.nodeRankingHint")}
					</span>
				</div>

				<div className="divide-y divide-border/55">
					{sortedNodes.map((node) => {
						const isSelected = selectedNode === node.id;
						const isHovered = hoveredNode === node.id;
						const isPulsing = pulsingNode === node.id;
						const toneColor = TONE_CSS[node.tone];

						return (
							<div key={node.id} className="py-1 first:pt-0 last:pb-0">
								<button
									type="button"
									data-active={isSelected ? "true" : "false"}
									onClick={() => onSelectNode(node.id)}
									onMouseEnter={() => onHoverNode(node.id)}
									onMouseLeave={() => onHoverNode(null)}
									className={cn(
										"w-full text-left rounded-[8px] px-2 py-1.5 flex flex-col gap-1.5 cursor-pointer",
										"transition-colors duration-150",
										"focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]",
										isSelected ? "bg-accent" : isHovered ? "bg-accent/55" : "hover:bg-accent/55",
									)}
								>
									<div className="flex items-center justify-between gap-2">
										<span className="inline-flex items-center gap-1.5 min-w-0">
											<span
												aria-hidden="true"
												className={cn("h-1.5 w-1.5 rounded-full shrink-0", isPulsing && "animate-ping")}
												style={{ backgroundColor: toneColor }}
											/>
											<span className="text-[12.5px] font-semibold text-foreground whitespace-nowrap break-keep">
												{t(node.nameKey)}
											</span>
											<span className="text-[11px] text-muted-foreground whitespace-nowrap truncate">
												{t(node.roleKey)}
											</span>
										</span>
										<span className="font-[family-name:var(--font-data)] text-[11px] font-medium tabular-nums text-[var(--color-ink-secondary)] whitespace-nowrap shrink-0">
											{isZeroState ? t("dashboard.relief.nodeStandby") : node.latencyText}
										</span>
									</div>
									<div className="h-[3px] w-full rounded-full bg-border/75 overflow-hidden">
										<div
											className="h-full rounded-full transition-[width] duration-300"
											style={{ width: `${node.loadPercent}%`, backgroundColor: toneColor }}
										/>
									</div>
								</button>
							</div>
						);
					})}
				</div>
			</section>

			{/* 区块 2：实时 AI 执行轨迹（点击看 Trace 瀑布） / 选中节点透视（弹性填充中间高度） */}
			<section className="px-4 py-3 flex-1 min-h-0 flex flex-col">
				<div className="flex items-center justify-between gap-2 mb-2.5">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep truncate">
						{focusedNode
							? t("dashboard.relief.nodeInspectorTitle", { name: t(focusedNode.nameKey) })
							: t("dashboard.relief.recentRunsTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
						{focusedNode
							? isZeroState
								? t("dashboard.relief.nodeStandby")
								: focusedNode.metricText
							: recentRuns.length > 0
								? t("dashboard.relief.recentRunsHint")
								: t("dashboard.relief.recentActivityEmptyCount")}
					</span>
				</div>

				{!focusedNode && pendingApprovals > 0 ? (
					<button
						type="button"
						onClick={onOpenApprovals}
						className="mb-2.5 flex w-full items-center justify-between gap-2 rounded-[8px] bg-[var(--color-morandi-clay-soft)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--color-morandi-clay)] hover:opacity-90 cursor-pointer transition-opacity"
					>
						<span className="inline-flex items-center gap-1.5 truncate">
							<ShieldAlert className="h-3.5 w-3.5 shrink-0" />
							<span className="truncate">
								{t("dashboard.relief.pendingApprovalsBanner", { count: pendingApprovals })}
							</span>
						</span>
						<span className="shrink-0 font-semibold">{t("dashboard.relief.handleNow")}</span>
					</button>
				) : null}

				{focusedNode && focusedSummaryKey ? (
					<div className="flex flex-col">
						<div className="pb-2.5 flex flex-col gap-1">
							<div className="flex items-center justify-between gap-2">
								<span className="text-[12px] font-medium text-foreground">
									{t("dashboard.relief.nodeLoadLabel", {
										role: t(focusedNode.roleKey),
										load: focusedNode.loadPercent,
									})}
								</span>
								<button
									type="button"
									onClick={() => navigate({ to: getNodeQuickRoute(focusedNode.id).path as never })}
									className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
								>
									<span>{getNodeQuickRoute(focusedNode.id).label}</span>
									<ArrowUpRight className="h-3 w-3" />
								</button>
							</div>
							<p className="text-[11.5px] leading-relaxed text-[var(--color-ink-secondary)]">
								{isZeroState ? t("dashboard.relief.nodeZeroSummary") : t(focusedSummaryKey, focusedNode.summaryMeta)}
							</p>
						</div>

						<div className="divide-y divide-border/60 border-t border-border/60">
							<div className="flex items-center justify-between gap-2 py-2 text-[12px]">
								<span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-ink-secondary)] whitespace-nowrap">
									<span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TONE_CSS[focusedNode.tone] }} />
									{focusedNode.id === "audit"
										? t("dashboard.relief.evalPassLabel")
										: t("dashboard.relief.nodeLatencyLabel")}
								</span>
								<span className="font-[family-name:var(--font-data)] text-[11.5px] font-medium tabular-nums text-foreground">
									{focusedNode.latencyText}
								</span>
							</div>

							<div className="flex items-center justify-between gap-2 py-2 text-[12px]">
								<span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-ink-secondary)] whitespace-nowrap">
									<span className="h-1.5 w-1.5 rounded-full bg-[var(--color-morandi-sand)]" />
									{focusedNode.id === "tools" && agentData
										? t("dashboard.relief.nodeTokensLabel")
										: focusedNode.id === "guard" && agentData
											? t("dashboard.relief.nodeApprovalsLabel")
											: t("dashboard.relief.nodeEdgesLabel")}
								</span>
								{focusedNode.id === "guard" && pendingApprovals > 0 ? (
									<button
										type="button"
										onClick={onOpenApprovals}
										className="font-[family-name:var(--font-data)] text-[11.5px] font-semibold tabular-nums text-[var(--color-morandi-clay)] hover:underline cursor-pointer"
									>
										{pendingApprovals} ({t("dashboard.relief.handleNow")})
									</button>
								) : (
									<span className="font-[family-name:var(--font-data)] text-[11.5px] font-medium tabular-nums text-foreground">
										{focusedNode.id === "tools" && agentData
											? formatCompactCount(agentData.totalTokens7d)
											: focusedNode.id === "guard" && agentData
												? String(agentData.pendingApprovals)
												: t("dashboard.relief.nodeEdgesCount", { count: linkedEdgeCount })}
									</span>
								)}
							</div>

							{focusedNode.id === "agent" && agentData && agentData.topAgents.length > 0
								? agentData.topAgents.slice(0, 2).map((item) => (
										<div key={item.agentId} className="flex items-center justify-between gap-2 py-2 text-[11.5px]">
											<span className="truncate font-medium text-foreground">{item.agentName}</span>
											<span className="font-[family-name:var(--font-data)] text-[10.5px] tabular-nums text-muted-foreground shrink-0">
												{item.runCount} runs · {item.avgDurationMs}ms
											</span>
										</div>
									))
								: null}
						</div>
					</div>
				) : isLoading ? (
					<div className="flex flex-col gap-2">
						{[1, 2, 3].map((idx) => (
							<div key={idx} className="h-6 rounded bg-muted animate-pulse" />
						))}
					</div>
				) : recentRuns.length > 0 ? (
					<div className="divide-y divide-border/55 flex-1 min-h-0 overflow-y-auto pr-0.5">
						{recentRuns.slice(0, 5).map((run) => {
							const dotTone = getRunDotTone(run.status);
							return (
								<button
									key={run.id}
									type="button"
									onClick={() => onOpenTrace(run.id)}
									title={run.inputSummary || run.agentName}
									className="flex w-full items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-left text-[12px] rounded-md px-1 -mx-1 hover:bg-accent/55 cursor-pointer transition-colors"
								>
									<span className="flex items-center gap-1.5 min-w-0">
										<span
											aria-hidden="true"
											className={cn("h-1.5 w-1.5 rounded-full shrink-0", run.status === "running" && "animate-pulse")}
											style={{ backgroundColor: TONE_CSS[dotTone] }}
										/>
										<span className="font-semibold text-foreground shrink-0 max-w-[92px] truncate">
											{run.agentName}
										</span>
										<span className="text-[var(--color-ink-secondary)] truncate text-[11px]">
											{run.inputSummary || run.model}
										</span>
									</span>
									<span className="font-[family-name:var(--font-data)] text-[10.5px] tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
										{run.durationMs > 0 ? `${run.durationMs}ms` : formatRunTime(run.createdAt)}
									</span>
								</button>
							);
						})}
					</div>
				) : (
					<div className="py-4 text-center text-[12px] text-muted-foreground">
						{t("dashboard.relief.recentRunsEmpty")}
					</div>
				)}
			</section>

			{/* 区块 3：24h AI 与服务心跳脉冲（锚定面板底部，与左侧面板底部齐平） */}
			<section className="px-4 py-3 shrink-0">
				<div className="flex items-center justify-between gap-2 mb-2.5">
					<h2 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
						{t("dashboard.relief.heartbeatTitle")}
					</h2>
					<span className="font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
						{totalHbCount > 0
							? t("dashboard.relief.heartbeatMeta", { rate: availabilityRate })
							: t("dashboard.relief.heartbeatZeroMeta")}
					</span>
				</div>

				<TooltipProvider delayDuration={120}>
					<div className="grid grid-cols-24 gap-[3px] h-7 items-end">
						{normalizedHeartbeats.map((beat) => {
							const isIdle = beat.total <= 0;
							const isAnomaly = !isIdle && beat.failed > 0;
							const isSevere = isAnomaly && beat.failed / beat.total >= 0.2;
							const barH = isIdle ? 5 : Math.max(7, Math.round((beat.total / maxHbTotal) * 26));
							const color = isIdle
								? "var(--color-line-strong)"
								: isSevere
									? "var(--color-morandi-clay)"
									: isAnomaly
										? "var(--color-morandi-sand)"
										: "var(--color-morandi-sage)";
							const tooltipText = isIdle
								? t("dashboard.relief.heartbeatIdleTooltip", { hour: beat.hour })
								: beat.tokens > 0
									? `${beat.hour} · ${beat.total} runs (${beat.failed} fail) · ${formatCompactCount(beat.tokens)} tok`
									: t("dashboard.relief.heartbeatTooltip", {
											hour: beat.hour,
											total: beat.total,
											failed: beat.failed,
										});

							return (
								<Tooltip key={beat.hour}>
									<TooltipTrigger asChild>
										<span
											className="block w-full rounded-[2px] transition-[opacity,transform] duration-150 hover:scale-y-110 cursor-default"
											style={{
												height: `${barH}px`,
												backgroundColor: color,
												opacity: isIdle ? 0.45 : isAnomaly ? 0.94 : 0.78,
											}}
										/>
									</TooltipTrigger>
									<TooltipContent className="text-[11px] font-[family-name:var(--font-data)] tabular-nums">
										{tooltipText}
									</TooltipContent>
								</Tooltip>
							);
						})}
					</div>
				</TooltipProvider>

				<div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
					<span className="font-[family-name:var(--font-data)]">{firstHour}</span>
					<span className="truncate">
						{totalHbCount === 0
							? t("dashboard.relief.heartbeatZeroSummary")
							: heartbeatFailedTotal > 0
								? t("dashboard.relief.heartbeatAnomalySummary", { count: heartbeatFailedTotal })
								: t("dashboard.relief.heartbeatHealthySummary")}
					</span>
					<span className="font-[family-name:var(--font-data)]">{lastHour}</span>
				</div>
			</section>
		</PointerGlowCard>
	);
}
