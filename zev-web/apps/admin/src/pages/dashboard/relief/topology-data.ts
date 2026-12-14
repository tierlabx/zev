import type { AgentDashboardSummaryRes } from "@/api/agent";
import type { DashboardRes } from "@/api/system/dashboard";
import type { FlowChannel, MorandiTone, ReliefFlowEdge, ReliefNodeId, ReliefNodeItem } from "./types";

export interface FlowChannelMeta {
	key: FlowChannel;
	labelKey:
		| "dashboard.relief.flows.agent"
		| "dashboard.relief.flows.tool"
		| "dashboard.relief.flows.event"
		| "dashboard.relief.flows.error";
	tone: MorandiTone;
	count: number;
}

export interface ReliefTopologyModel {
	nodes: ReliefNodeItem[];
	edges: ReliefFlowEdge[];
	flowChannels: FlowChannelMeta[];
	isZeroState: boolean;
	availabilityRate: string;
	heartbeatFailedTotal: number;
}

/** 固定 5 枢纽空间拓扑骨架（严格保持中央构图与两侧悬浮面板安全间距） */
export const BASE_TOPOLOGY_LAYOUT: Record<
	ReliefNodeId,
	{
		pos: [number, number];
		peak: number;
		tone: MorandiTone;
		clusterCount: number;
		nameKey: ReliefNodeItem["nameKey"];
		roleKey: ReliefNodeItem["roleKey"];
	}
> = {
	core: {
		pos: [0.0, -0.06],
		peak: 1.04,
		tone: "sage",
		clusterCount: 72,
		nameKey: "dashboard.relief.nodes.core",
		roleKey: "dashboard.relief.nodes.coreRole",
	},
	agent: {
		pos: [-1.88, -1.02],
		peak: 0.78,
		tone: "mist",
		clusterCount: 62,
		nameKey: "dashboard.relief.nodes.agent",
		roleKey: "dashboard.relief.nodes.agentRole",
	},
	tools: {
		pos: [1.92, -0.84],
		peak: 0.82,
		tone: "sand",
		clusterCount: 58,
		nameKey: "dashboard.relief.nodes.tools",
		roleKey: "dashboard.relief.nodes.toolsRole",
	},
	audit: {
		pos: [-1.48, 1.3],
		peak: 0.66,
		tone: "plum",
		clusterCount: 50,
		nameKey: "dashboard.relief.nodes.audit",
		roleKey: "dashboard.relief.nodes.auditRole",
	},
	guard: {
		pos: [1.58, 1.22],
		peak: 0.6,
		tone: "clay",
		clusterCount: 44,
		nameKey: "dashboard.relief.nodes.guard",
		roleKey: "dashboard.relief.nodes.guardRole",
	},
};

export const RELIEF_FLOW_EDGES: readonly ReliefFlowEdge[] = [
	{ id: "core-agent", from: "core", to: "agent", channel: "agent", tone: "mist", weight: 1.0, arcHeight: 0.94 },
	{ id: "agent-tools", from: "agent", to: "tools", channel: "tool", tone: "sand", weight: 0.9, arcHeight: 1.02 },
	{ id: "core-tools", from: "core", to: "tools", channel: "tool", tone: "sand", weight: 0.84, arcHeight: 0.84 },
	{ id: "core-audit", from: "core", to: "audit", channel: "event", tone: "plum", weight: 0.78, arcHeight: 0.76 },
	{ id: "tools-audit", from: "tools", to: "audit", channel: "event", tone: "plum", weight: 0.66, arcHeight: 0.96 },
	{ id: "tools-guard", from: "tools", to: "guard", channel: "error", tone: "clay", weight: 0.7, arcHeight: 0.72 },
	{ id: "guard-core", from: "guard", to: "core", channel: "agent", tone: "mist", weight: 0.74, arcHeight: 0.8 },
];

export const RELIEF_STATIC_NODES: readonly ReliefNodeItem[] = (Object.keys(BASE_TOPOLOGY_LAYOUT) as ReliefNodeId[]).map(
	(id) => {
		const base = BASE_TOPOLOGY_LAYOUT[id];
		return {
			id,
			nameKey: base.nameKey,
			roleKey: base.roleKey,
			tone: base.tone,
			pos: base.pos,
			peak: base.peak,
			clusterCount: base.clusterCount,
			loadPercent: 0,
			metricText: "—",
			latencyText: "—",
			volume: 0,
			summaryMeta: {},
		};
	},
);

export function formatCompactCount(value: number): string {
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
	if (value >= 10_000) return `${(value / 1_000).toFixed(1)}k`;
	return value.toLocaleString();
}

function clampPercent(val: number): number {
	return Math.max(0, Math.min(100, Math.round(val)));
}

export interface BuildReliefTopologyOptions {
	hasSystemError?: boolean;
	hasAgentError?: boolean;
}

/**
 * 将 /api/agent/dashboard/summary（AI 可观测核心数据）与 /api/system/dashboard/stats（基础设施健康与心跳）
 * 映射为 3D 莫兰迪拓扑沙盘节点、链路计数与真实零态模型。
 */
export function buildReliefTopologyModel(
	systemData?: DashboardRes,
	agentData?: AgentDashboardSummaryRes,
	options?: BuildReliefTopologyOptions,
): ReliefTopologyModel {
	const sysHeartbeats = systemData?.heartbeats ?? [];
	const health = systemData?.health;

	const aiHeartbeats = agentData?.hourlyHeartbeats ?? [];
	const aiHbTotal = aiHeartbeats.reduce((sum, item) => sum + item.total, 0);
	const aiHbFailed = aiHeartbeats.reduce((sum, item) => sum + item.failed, 0);

	const sysHbTotal = sysHeartbeats.reduce((sum, item) => sum + item.total, 0);
	const sysHbFailed = sysHeartbeats.reduce((sum, item) => sum + item.failed, 0);

	const hbTotal = aiHbTotal > 0 ? aiHbTotal : sysHbTotal;
	const hbFailed = aiHbTotal > 0 ? aiHbFailed : sysHbFailed;
	const availabilityRate = hbTotal > 0 ? (((hbTotal - hbFailed) / hbTotal) * 100).toFixed(1) : "100.0";

	const agentRuns7d = agentData?.runTotal7d ?? 0;
	const agentCompleted7d = agentData?.completedCount7d ?? 0;
	const agentFailed7d = agentData?.failedCount7d ?? 0;
	const agentToolSpans7d = agentData?.toolSpanCount7d ?? 0;
	const agentSpans7d = agentData?.spanTotal7d ?? 0;
	const pendingApprovals = agentData?.pendingApprovals ?? 0;
	const agentTotal = agentData?.agentTotal ?? 0;
	const providerTotal = agentData?.providerTotal ?? 0;
	const totalTokens7d = agentData?.totalTokens7d ?? 0;
	const avgDurationMs = agentData?.avgDurationMs7d ?? 0;
	const evalPassRate = agentData?.evalSummary?.hasCompletedEval
		? `${Math.round(agentData.evalSummary.latestPassRate * 100)}%`
		: "—";

	const hasAnyError = Boolean(options?.hasSystemError || options?.hasAgentError);
	const totalSignals =
		agentRuns7d +
		agentSpans7d +
		agentToolSpans7d +
		providerTotal +
		agentTotal +
		Math.max(0, aiHbTotal) +
		Math.max(0, sysHbTotal);
	const isZeroState = !hasAnyError && Boolean(systemData || agentData) && totalSignals === 0;

	const dbLatencyMs = health?.dbLatency ?? 0;
	const cpuUsage = health?.cpuUsage ?? 0;
	const memUsage = health?.memoryUsage ?? 0;

	const coreVolume = providerTotal + agentRuns7d + sysHbTotal;
	const agentVolume = agentRuns7d;
	const toolsVolume = agentToolSpans7d;
	const auditVolume = agentSpans7d + (agentData?.evalSummary?.datasetTotal ?? 0);
	const guardVolume = agentFailed7d + pendingApprovals;

	const maxVol = Math.max(1, coreVolume, agentVolume, toolsVolume, auditVolume, guardVolume);

	const agentSuccessRate = agentRuns7d > 0 ? `${Math.round((agentCompleted7d / agentRuns7d) * 100)}%` : `${agentTotal}`;

	const nodes: ReliefNodeItem[] = [
		{
			id: "core",
			nameKey: BASE_TOPOLOGY_LAYOUT.core.nameKey,
			roleKey: BASE_TOPOLOGY_LAYOUT.core.roleKey,
			tone: BASE_TOPOLOGY_LAYOUT.core.tone,
			pos: BASE_TOPOLOGY_LAYOUT.core.pos,
			peak: BASE_TOPOLOGY_LAYOUT.core.peak,
			clusterCount: BASE_TOPOLOGY_LAYOUT.core.clusterCount,
			loadPercent: isZeroState ? 0 : clampPercent(Math.max(cpuUsage, (coreVolume / maxVol) * 100)),
			metricText: providerTotal > 0 ? `${providerTotal} GW · ${formatCompactCount(totalTokens7d)}` : "0 GW",
			latencyText: dbLatencyMs > 0 ? `${dbLatencyMs} ms` : "—",
			volume: coreVolume,
			summaryMeta: {
				providers: providerTotal,
				cpu: cpuUsage,
				mem: memUsage,
			},
		},
		{
			id: "agent",
			nameKey: BASE_TOPOLOGY_LAYOUT.agent.nameKey,
			roleKey: BASE_TOPOLOGY_LAYOUT.agent.roleKey,
			tone: BASE_TOPOLOGY_LAYOUT.agent.tone,
			pos: BASE_TOPOLOGY_LAYOUT.agent.pos,
			peak: BASE_TOPOLOGY_LAYOUT.agent.peak,
			clusterCount: BASE_TOPOLOGY_LAYOUT.agent.clusterCount,
			loadPercent: isZeroState ? 0 : clampPercent(agentRuns7d > 0 ? Math.max(16, (agentVolume / maxVol) * 100) : 0),
			metricText: agentRuns7d > 0 ? `${formatCompactCount(agentRuns7d)} · ${agentSuccessRate}` : `${agentTotal} 个`,
			latencyText: avgDurationMs > 0 ? `${avgDurationMs} ms` : "—",
			volume: agentVolume,
			summaryMeta: {
				agents: agentTotal,
				runs: agentRuns7d,
				completed: agentCompleted7d,
			},
		},
		{
			id: "tools",
			nameKey: BASE_TOPOLOGY_LAYOUT.tools.nameKey,
			roleKey: BASE_TOPOLOGY_LAYOUT.tools.roleKey,
			tone: BASE_TOPOLOGY_LAYOUT.tools.tone,
			pos: BASE_TOPOLOGY_LAYOUT.tools.pos,
			peak: BASE_TOPOLOGY_LAYOUT.tools.peak,
			clusterCount: BASE_TOPOLOGY_LAYOUT.tools.clusterCount,
			loadPercent: isZeroState
				? 0
				: clampPercent(agentToolSpans7d > 0 ? Math.max(14, (toolsVolume / maxVol) * 100) : 0),
			metricText: agentToolSpans7d > 0 ? `${formatCompactCount(agentToolSpans7d)} calls` : "0 calls",
			latencyText: avgDurationMs > 0 ? `${Math.max(8, Math.round(avgDurationMs * 0.45))} ms` : "—",
			volume: toolsVolume,
			summaryMeta: {
				providers: providerTotal,
				tools: agentToolSpans7d,
			},
		},
		{
			id: "audit",
			nameKey: BASE_TOPOLOGY_LAYOUT.audit.nameKey,
			roleKey: BASE_TOPOLOGY_LAYOUT.audit.roleKey,
			tone: BASE_TOPOLOGY_LAYOUT.audit.tone,
			pos: BASE_TOPOLOGY_LAYOUT.audit.pos,
			peak: BASE_TOPOLOGY_LAYOUT.audit.peak,
			clusterCount: BASE_TOPOLOGY_LAYOUT.audit.clusterCount,
			loadPercent: isZeroState ? 0 : clampPercent(auditVolume > 0 ? Math.max(14, (auditVolume / maxVol) * 100) : 0),
			metricText: agentSpans7d > 0 ? `${formatCompactCount(agentSpans7d)} spans` : "0 spans",
			latencyText: evalPassRate,
			volume: auditVolume,
			summaryMeta: {
				spans: agentSpans7d,
				passRate: evalPassRate,
			},
		},
		{
			id: "guard",
			nameKey: BASE_TOPOLOGY_LAYOUT.guard.nameKey,
			roleKey: BASE_TOPOLOGY_LAYOUT.guard.roleKey,
			tone: BASE_TOPOLOGY_LAYOUT.guard.tone,
			pos: BASE_TOPOLOGY_LAYOUT.guard.pos,
			peak: BASE_TOPOLOGY_LAYOUT.guard.peak,
			clusterCount: BASE_TOPOLOGY_LAYOUT.guard.clusterCount,
			loadPercent: isZeroState ? 0 : clampPercent(guardVolume > 0 ? Math.max(12, (guardVolume / maxVol) * 100) : 0),
			metricText: guardVolume > 0 ? `${formatCompactCount(guardVolume)} alert` : "0",
			latencyText: pendingApprovals > 0 ? `${pendingApprovals} 待批` : dbLatencyMs > 0 ? `${dbLatencyMs} ms` : "—",
			volume: guardVolume,
			summaryMeta: {
				failed: agentFailed7d,
				approvals: pendingApprovals,
			},
		},
	];

	const flowChannels: FlowChannelMeta[] = [
		{ key: "agent", labelKey: "dashboard.relief.flows.agent", tone: "mist", count: agentRuns7d },
		{ key: "tool", labelKey: "dashboard.relief.flows.tool", tone: "sand", count: agentToolSpans7d },
		{ key: "event", labelKey: "dashboard.relief.flows.event", tone: "plum", count: agentSpans7d },
		{ key: "error", labelKey: "dashboard.relief.flows.error", tone: "clay", count: guardVolume },
	];

	return {
		nodes,
		edges: [...RELIEF_FLOW_EDGES],
		flowChannels,
		isZeroState,
		availabilityRate,
		heartbeatFailedTotal: hbFailed,
	};
}
