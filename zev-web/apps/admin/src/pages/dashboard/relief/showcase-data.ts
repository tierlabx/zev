import type {
	ReliefFlowEdge,
	ReliefLoadComparisonPoint,
	ReliefMatrixColumn,
	ReliefMonthlyPoint,
	ReliefNodeId,
	ReliefNodeItem,
	ReliefQuotaItem,
} from "./types";

/** ZEV 核心业务枢纽节点（对应 3D 浮雕沙盘上的 6 座高地） */
export const RELIEF_NODES: readonly ReliefNodeItem[] = [
	{
		id: "gateway",
		labelKey: "dashboard.relief.nodes.gateway",
		metric: 1842310,
		throughput: "4.2k req/s",
		latencyMs: 18,
		delta: 12.4,
		tone: "primary",
		pos: [-2.3, -1.1],
		clusterCount: 82,
		activeShare: 24,
	},
	{
		id: "agent",
		labelKey: "dashboard.relief.nodes.agent",
		metric: 2145680,
		throughput: "3.1k runs/m",
		latencyMs: 64,
		delta: 18.7,
		tone: "primary",
		pos: [-0.4, -0.3],
		clusterCount: 90,
		activeShare: 28,
	},
	{
		id: "provider",
		labelKey: "dashboard.relief.nodes.provider",
		metric: 1492840,
		throughput: "88.4k tok/s",
		latencyMs: 142,
		delta: 9.2,
		tone: "info",
		pos: [1.9, -1.35],
		clusterCount: 74,
		activeShare: 20,
	},
	{
		id: "traces",
		labelKey: "dashboard.relief.nodes.traces",
		metric: 984510,
		throughput: "2.8k spans/s",
		latencyMs: 26,
		delta: 6.5,
		tone: "success",
		pos: [1.75, 1.05],
		clusterCount: 68,
		activeShare: 13,
	},
	{
		id: "notice",
		labelKey: "dashboard.relief.nodes.notice",
		metric: 618290,
		throughput: "1.4k msg/s",
		latencyMs: 14,
		delta: -3.1,
		tone: "warning",
		pos: [-1.55, 1.35],
		clusterCount: 56,
		activeShare: 8,
	},
	{
		id: "audit",
		labelKey: "dashboard.relief.nodes.audit",
		metric: 457760,
		throughput: "920 ops/s",
		latencyMs: 21,
		delta: 4.8,
		tone: "info",
		pos: [0.15, 1.55],
		clusterCount: 52,
		activeShare: 7,
	},
];

/** 节点间 8 条核心链路流向飞线 */
export const RELIEF_FLOW_EDGES: readonly ReliefFlowEdge[] = [
	{ id: "gw-ag", from: "gateway", to: "agent", weight: 0.95, arcHeight: 0.92, tone: "primary" },
	{ id: "ag-pv", from: "agent", to: "provider", weight: 0.9, arcHeight: 1.05, tone: "info" },
	{ id: "pv-tr", from: "provider", to: "traces", weight: 0.8, arcHeight: 0.78, tone: "success" },
	{ id: "ag-tr", from: "agent", to: "traces", weight: 0.85, arcHeight: 0.88, tone: "primary" },
	{ id: "ag-nt", from: "agent", to: "notice", weight: 0.68, arcHeight: 0.72, tone: "warning" },
	{ id: "gw-au", from: "gateway", to: "audit", weight: 0.62, arcHeight: 0.96, tone: "info" },
	{ id: "tr-au", from: "traces", to: "audit", weight: 0.58, arcHeight: 0.64, tone: "success" },
	{ id: "nt-gw", from: "notice", to: "gateway", weight: 0.52, arcHeight: 0.68, tone: "primary" },
];

export const RELIEF_OVERVIEW_METRICS = {
	totalDispatches: 7541390,
	agentRuns: 540549,
	activeSessions: 1205677,
	monthlyThroughput: 34280,
	monthlyDelta: 14.6,
	totalActivityCount: 3412875,
	totalActivityDelta: 11.2,
	systemLoadIndex: 64.3,
	slaRate: 87,
	autoCloseRate: 74,
} as const;

export const RELIEF_MONTHLY_SERIES: readonly ReliefMonthlyPoint[] = [
	{ label: "01", value: 18400 },
	{ label: "02", value: 21200 },
	{ label: "03", value: 19800 },
	{ label: "04", value: 24900 },
	{ label: "05", value: 23100 },
	{ label: "06", value: 27600 },
	{ label: "07", value: 26400 },
	{ label: "08", value: 29800 },
	{ label: "09", value: 28900 },
	{ label: "10", value: 31700 },
	{ label: "11", value: 32500 },
	{ label: "12", value: 34280 },
];

export const RELIEF_QUOTA_ITEMS: readonly ReliefQuotaItem[] = [
	{
		id: "llmInference",
		total: 12875,
		delta: 8.4,
		segments: [
			{ tone: "primary", percent: 52 },
			{ tone: "info", percent: 26 },
			{ tone: "warning", percent: 12 },
		],
	},
	{
		id: "toolRuntime",
		total: 8420,
		delta: 11.2,
		segments: [
			{ tone: "success", percent: 48 },
			{ tone: "primary", percent: 28 },
			{ tone: "info", percent: 14 },
		],
	},
	{
		id: "auditPipeline",
		total: 4930,
		delta: 4.1,
		segments: [
			{ tone: "info", percent: 44 },
			{ tone: "success", percent: 32 },
			{ tone: "warning", percent: 10 },
		],
	},
];

export const RELIEF_ACTIVITY_MATRIX: readonly ReliefMatrixColumn[] = [
	{ day: "Mon", levels: [1, 2, 2, 1, 3, 2, 1, 1] },
	{ day: "Tue", levels: [2, 3, 2, 2, 3, 1, 2, 1] },
	{ day: "Wed", levels: [1, 2, 3, 3, 2, 2, 1, 2] },
	{ day: "Thu", levels: [2, 3, 3, 2, 3, 3, 2, 1] },
	{ day: "Fri", levels: [3, 2, 3, 3, 2, 2, 2, 1] },
	{ day: "Sat", levels: [1, 2, 1, 2, 2, 1, 1, 1] },
	{ day: "Sun", levels: [2, 1, 2, 2, 3, 2, 1, 1] },
];

export const RELIEF_LOAD_COMPARISON: readonly ReliefLoadComparisonPoint[] = [
	{ step: "00:00", current: 48, baseline: 42 },
	{ step: "02:00", current: 44, baseline: 40 },
	{ step: "04:00", current: 41, baseline: 39 },
	{ step: "06:00", current: 52, baseline: 44 },
	{ step: "08:00", current: 61, baseline: 49 },
	{ step: "10:00", current: 68, baseline: 54 },
	{ step: "12:00", current: 63, baseline: 52 },
	{ step: "14:00", current: 71, baseline: 56 },
	{ step: "16:00", current: 66, baseline: 55 },
	{ step: "18:00", current: 62, baseline: 51 },
	{ step: "20:00", current: 59, baseline: 48 },
	{ step: "22:00", current: 64, baseline: 50 },
];

/** 获取当前聚焦节点的简要信息；未聚焦时返回 null */
export function getFocusedNode(selectedNodeId: ReliefNodeId | null): ReliefNodeItem | null {
	if (!selectedNodeId) return null;
	return RELIEF_NODES.find((node) => node.id === selectedNodeId) ?? null;
}
