export type ReliefNodeId = "gateway" | "agent" | "provider" | "traces" | "notice" | "audit";

export type SemanticTone = "primary" | "info" | "success" | "warning";

export type ReliefNodeLabelKey =
	| "dashboard.relief.nodes.gateway"
	| "dashboard.relief.nodes.agent"
	| "dashboard.relief.nodes.provider"
	| "dashboard.relief.nodes.traces"
	| "dashboard.relief.nodes.notice"
	| "dashboard.relief.nodes.audit";

export interface ReliefNodeItem {
	id: ReliefNodeId;
	labelKey: ReliefNodeLabelKey;
	metric: number;
	throughput: string;
	latencyMs: number;
	delta: number;
	tone: SemanticTone;
	pos: [number, number];
	clusterCount: number;
	activeShare: number;
}

export interface ReliefFlowEdge {
	id: string;
	from: ReliefNodeId;
	to: ReliefNodeId;
	weight: number;
	arcHeight: number;
	tone: SemanticTone;
}

export interface ReliefLayerState {
	showFlows: boolean;
	showClusters: boolean;
}

export interface ProjectedNodePin {
	id: ReliefNodeId;
	x: number;
	y: number;
	visible: boolean;
	depth: number;
}

export interface ReliefMonthlyPoint {
	label: string;
	value: number;
}

export interface ReliefQuotaSegment {
	tone: SemanticTone;
	percent: number;
}

export interface ReliefQuotaItem {
	id: "llmInference" | "toolRuntime" | "auditPipeline";
	total: number;
	delta: number;
	segments: ReliefQuotaSegment[];
}

export interface ReliefMatrixColumn {
	day: string;
	levels: number[];
}

export interface ReliefLoadComparisonPoint {
	step: string;
	current: number;
	baseline: number;
}

export interface ReliefStageHandle {
	zoomBy: (delta: number) => void;
	resetCamera: () => void;
}

export interface ReliefSceneController {
	setTheme: (isDark: boolean) => void;
	setSelectedNode: (id: ReliefNodeId | null) => void;
	setHoveredNode: (id: ReliefNodeId | null) => void;
	setLayers: (layers: ReliefLayerState) => void;
	orbitBy: (dx: number, dy: number) => void;
	zoomBy: (delta: number) => void;
	resetCamera: () => void;
	resize: (width: number, height: number) => void;
	step: (dt: number) => void;
	render: () => void;
	dispose: () => void;
}
