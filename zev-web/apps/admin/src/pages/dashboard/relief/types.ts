export type ReliefNodeId = "core" | "agent" | "tools" | "audit" | "guard";

export type MorandiTone = "mist" | "sand" | "sage" | "plum" | "clay";

export type FlowChannel = "agent" | "tool" | "event" | "error";

export type VisibleFlowsMap = Record<FlowChannel, boolean>;

export interface ReliefNodeItem {
	id: ReliefNodeId;
	nameKey:
		| "dashboard.relief.nodes.core"
		| "dashboard.relief.nodes.agent"
		| "dashboard.relief.nodes.tools"
		| "dashboard.relief.nodes.audit"
		| "dashboard.relief.nodes.guard";
	roleKey:
		| "dashboard.relief.nodes.coreRole"
		| "dashboard.relief.nodes.agentRole"
		| "dashboard.relief.nodes.toolsRole"
		| "dashboard.relief.nodes.auditRole"
		| "dashboard.relief.nodes.guardRole";
	tone: MorandiTone;
	pos: [number, number];
	peak: number;
	clusterCount: number;
	/** 归一化负载百分比 0..100 */
	loadPercent: number;
	/** 展示在铭牌与聚焦条上的主指标短文本 */
	metricText: string;
	/** 响应延迟展示文本（无数据时为 "—"） */
	latencyText: string;
	/** 排序权重 */
	volume: number;
	/** 节点摘要插值参数 */
	summaryMeta: Record<string, string | number>;
}

export interface ReliefFlowEdge {
	id: string;
	from: ReliefNodeId;
	to: ReliefNodeId;
	channel: FlowChannel;
	tone: MorandiTone;
	weight: number;
	arcHeight: number;
}

export interface ReliefLayerState {
	showContours: boolean;
	autoOrbit: boolean;
	visibleFlows: VisibleFlowsMap;
}

export interface ProjectedNodePin {
	id: ReliefNodeId;
	x: number;
	y: number;
	visible: boolean;
	depth: number;
}

export interface ReliefStageHandle {
	zoomBy: (delta: number) => void;
	resetCamera: () => void;
	triggerPulse: (nodeId: ReliefNodeId, channel: FlowChannel) => void;
}

export interface ReliefSceneController {
	setTheme: (isDark: boolean) => void;
	setSelectedNode: (id: ReliefNodeId | null) => void;
	setHoveredNode: (id: ReliefNodeId | null) => void;
	setLayers: (layers: ReliefLayerState) => void;
	setZeroState: (isZero: boolean) => void;
	triggerPulse: (nodeId: ReliefNodeId, channel: FlowChannel) => void;
	orbitBy: (dx: number, dy: number) => void;
	setParallax: (nx: number, ny: number) => void;
	zoomBy: (delta: number) => void;
	resetCamera: () => void;
	resize: (width: number, height: number) => void;
	step: (dt: number) => void;
	render: () => void;
	dispose: () => void;
}
