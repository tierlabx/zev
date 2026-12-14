import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@zev/ui/components/sheet";
import { useCallback, useMemo, useRef, useState } from "react";
import { getAgentDashboardSummary, getApprovalList } from "@/api/agent";
import { getDashboardStats } from "@/api/system/dashboard";
import { ApprovalActionCard } from "@/components/agent/ApprovalActionCard";
import { useI18n } from "@/i18n";
import { TraceWaterfallSheet } from "@/pages/agent/traces/components/TraceWaterfallSheet";
import { LeftMetricsPanel } from "./panels/LeftMetricsPanel";
import { RightMetricsPanel } from "./panels/RightMetricsPanel";
import { StageChatDock } from "./panels/StageChatDock";
import { StageControlRail } from "./panels/StageControlRail";
import { ReliefStage } from "./ReliefStage";
import { buildReliefTopologyModel } from "./topology-data";
import type { FlowChannel, ReliefLayerState, ReliefNodeId, ReliefStageHandle } from "./types";
import { useDashboardTelemetry } from "./useDashboardTelemetry";

interface ReliefDashboardViewProps {
	isImmersive: boolean;
	onToggleImmersive: () => void;
}

/**
 * Zev「月雾霜瓷 × 墨曜丝绒」3D 实时 AI 可观测与智能对话沙盘主视图：
 * - 并行拉取 /api/agent/dashboard/summary 与 /api/system/dashboard/stats 真实聚合数据
 * - 订阅 /api/agent/dashboard/stream 实时 SSE 遥测流联动 3D 节点光环与游鱼光束
 * - 集成底部悬浮 AI 对话胶囊、一键 Trace Span 瀑布流钻取与高危工具审批抽屉
 */
export function ReliefDashboardView({ isImmersive, onToggleImmersive }: ReliefDashboardViewProps) {
	const { t } = useI18n();
	const queryClient = useQueryClient();

	const systemQuery = useQuery({
		queryKey: ["dashboardStats"],
		queryFn: getDashboardStats,
		staleTime: 30_000,
		retry: 1,
	});

	const agentQuery = useQuery({
		queryKey: ["agentDashboardSummary"],
		queryFn: getAgentDashboardSummary,
		staleTime: 30_000,
		retry: 1,
	});

	const [selectedNode, setSelectedNode] = useState<ReliefNodeId | null>(null);
	const [hoveredNode, setHoveredNode] = useState<ReliefNodeId | null>(null);
	const [layers, setLayers] = useState<ReliefLayerState>({
		showContours: true,
		autoOrbit: true,
		visibleFlows: {
			agent: true,
			tool: true,
			event: true,
			error: true,
		},
	});

	const [traceRunId, setTraceRunId] = useState<number | null>(null);
	const [traceOpen, setTraceOpen] = useState(false);
	const [approvalSheetOpen, setApprovalSheetOpen] = useState(false);

	const { data: pendingApprovalsData } = useQuery({
		queryKey: ["agentPendingApprovals"],
		queryFn: () => getApprovalList({ page: 1, pageSize: 20, status: "pending" }),
		enabled: approvalSheetOpen,
	});

	const stageControlsRef = useRef<ReliefStageHandle | null>(null);

	const handleTriggerPulse = useCallback((nodeId: ReliefNodeId, channel: FlowChannel) => {
		stageControlsRef.current?.triggerPulse(nodeId, channel);
	}, []);

	const { connected: telemetryConnected, pulsingNode } = useDashboardTelemetry({
		onPulse: (nodeId, channel) => {
			handleTriggerPulse(nodeId, channel);
		},
	});

	const model = useMemo(
		() =>
			buildReliefTopologyModel(systemQuery.data, agentQuery.data, {
				hasSystemError: systemQuery.isError,
				hasAgentError: agentQuery.isError,
			}),
		[systemQuery.data, agentQuery.data, systemQuery.isError, agentQuery.isError],
	);

	const handleBindControls = useCallback((controls: ReliefStageHandle | null) => {
		stageControlsRef.current = controls;
	}, []);

	const handleSelectNode = useCallback((id: ReliefNodeId) => {
		setSelectedNode((prev) => (prev === id ? null : id));
	}, []);

	const handleZoomIn = useCallback(() => {
		stageControlsRef.current?.zoomBy(-0.9);
	}, []);

	const handleZoomOut = useCallback(() => {
		stageControlsRef.current?.zoomBy(0.9);
	}, []);

	const handleResetCamera = useCallback(() => {
		setSelectedNode(null);
		stageControlsRef.current?.resetCamera();
	}, []);

	const handleToggleContours = useCallback(() => {
		setLayers((prev) => ({ ...prev, showContours: !prev.showContours }));
	}, []);

	const handleToggleOrbit = useCallback(() => {
		setLayers((prev) => ({ ...prev, autoOrbit: !prev.autoOrbit }));
	}, []);

	const handleToggleFlow = useCallback((channel: FlowChannel) => {
		setLayers((prev) => ({
			...prev,
			visibleFlows: {
				...prev.visibleFlows,
				[channel]: !prev.visibleFlows[channel],
			},
		}));
	}, []);

	const handleOpenTrace = useCallback((runId: number) => {
		setTraceRunId(runId);
		setTraceOpen(true);
	}, []);

	const isLoading = systemQuery.isLoading && agentQuery.isLoading;
	const focusedNode = selectedNode ? (model.nodes.find((n) => n.id === selectedNode) ?? null) : null;
	const pendingApprovalCount = agentQuery.data?.pendingApprovals ?? 0;

	return (
		<div
			className="relative flex-1 flex flex-col min-h-0 overflow-hidden"
			style={{ background: "var(--zev-stage-bg)" }}
		>
			{/* 全画幅 3D 莫兰迪丝绸沙盘舞台（直接融入 Main） + 左右对称悬浮面板 + 工具轨 + 底部悬浮 AI 对话 */}
			<div className="relative flex-1 min-h-[440px] xl:min-h-0">
				<div className="absolute inset-0">
					<ReliefStage
						nodes={model.nodes}
						isZeroState={model.isZeroState}
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						layers={layers}
						onSelectNode={handleSelectNode}
						onHoverNode={setHoveredNode}
						onBindControls={handleBindControls}
					/>
				</div>

				{/* 最右侧独立悬浮控制工具轨 */}
				<div className="absolute right-4 top-4 xl:top-1/2 xl:-translate-y-1/2 z-30 pointer-events-none">
					<StageControlRail
						layers={layers}
						isImmersive={isImmersive}
						onZoomIn={handleZoomIn}
						onZoomOut={handleZoomOut}
						onToggleContours={handleToggleContours}
						onToggleOrbit={handleToggleOrbit}
						onResetCamera={handleResetCamera}
						onToggleImmersive={onToggleImmersive}
					/>
				</div>

				{/* 舞台底部居中悬浮 AI 对话胶囊与可展开对话面板 */}
				<div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex justify-center w-[min(460px,calc(100%-24px))]">
					<StageChatDock
						focusedNode={focusedNode}
						isZeroState={model.isZeroState}
						telemetryConnected={telemetryConnected}
						pendingApprovals={pendingApprovalCount}
						onClearFocus={() => setSelectedNode(null)}
						onPulse={handleTriggerPulse}
						onOpenTrace={handleOpenTrace}
						onOpenApprovals={() => setApprovalSheetOpen(true)}
					/>
				</div>

				{/* 桌面端（xl+）左侧悬浮指标列（宽 316px，上下与右侧面板像素级齐平） */}
				<div className="hidden xl:flex pointer-events-none absolute left-4 top-4 bottom-4 z-20 w-[316px]">
					<LeftMetricsPanel
						systemData={systemQuery.data}
						agentData={agentQuery.data}
						isLoading={isLoading}
						isZeroState={model.isZeroState}
						telemetryConnected={telemetryConnected}
						availabilityRate={model.availabilityRate}
						flowChannels={model.flowChannels}
						visibleFlows={layers.visibleFlows}
						onToggleFlow={handleToggleFlow}
						hasSystemError={systemQuery.isError}
						hasAgentError={agentQuery.isError}
						onRetrySystem={() => void systemQuery.refetch()}
						onRetryAgent={() => void agentQuery.refetch()}
					/>
				</div>

				{/* 桌面端（xl+）右侧悬浮实时态势列（宽 316px，right-[72px] 与最右工具轨留安全间距，上下与左侧齐平） */}
				<div className="hidden xl:flex pointer-events-none absolute right-[72px] top-4 bottom-4 z-20 w-[316px]">
					<RightMetricsPanel
						nodes={model.nodes}
						systemHeartbeats={systemQuery.data?.heartbeats ?? []}
						agentData={agentQuery.data}
						isLoading={isLoading}
						isZeroState={model.isZeroState}
						availabilityRate={model.availabilityRate}
						heartbeatFailedTotal={model.heartbeatFailedTotal}
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						pulsingNode={pulsingNode}
						onSelectNode={handleSelectNode}
						onHoverNode={setHoveredNode}
						onOpenTrace={handleOpenTrace}
						onOpenApprovals={() => setApprovalSheetOpen(true)}
					/>
				</div>
			</div>

			{/* 平板与移动端（< xl）：下方流式网格呈现指标卡，绝不叠压 3D 沙盘 */}
			<div className="xl:hidden grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 border-t border-border bg-background/75 backdrop-blur-sm">
				<LeftMetricsPanel
					systemData={systemQuery.data}
					agentData={agentQuery.data}
					isLoading={isLoading}
					isZeroState={model.isZeroState}
					telemetryConnected={telemetryConnected}
					availabilityRate={model.availabilityRate}
					flowChannels={model.flowChannels}
					visibleFlows={layers.visibleFlows}
					onToggleFlow={handleToggleFlow}
					hasSystemError={systemQuery.isError}
					hasAgentError={agentQuery.isError}
					onRetrySystem={() => void systemQuery.refetch()}
					onRetryAgent={() => void agentQuery.refetch()}
				/>
				<RightMetricsPanel
					nodes={model.nodes}
					systemHeartbeats={systemQuery.data?.heartbeats ?? []}
					agentData={agentQuery.data}
					isLoading={isLoading}
					isZeroState={model.isZeroState}
					availabilityRate={model.availabilityRate}
					heartbeatFailedTotal={model.heartbeatFailedTotal}
					selectedNode={selectedNode}
					hoveredNode={hoveredNode}
					pulsingNode={pulsingNode}
					onSelectNode={handleSelectNode}
					onHoverNode={setHoveredNode}
					onOpenTrace={handleOpenTrace}
					onOpenApprovals={() => setApprovalSheetOpen(true)}
				/>
			</div>

			{/* 执行轨迹 Span 瀑布流抽屉（右侧轨迹点击 & 底部 AI 对话共享） */}
			<TraceWaterfallSheet open={traceOpen} onOpenChange={setTraceOpen} runId={traceRunId} />

			{/* 高危工具待审批快捷处理抽屉 */}
			<Sheet open={approvalSheetOpen} onOpenChange={setApprovalSheetOpen}>
				<SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0 gap-0">
					<SheetHeader className="border-b px-6 py-4 text-left">
						<SheetTitle className="text-base">{t("aiChat.approvalDrawerTitle")}</SheetTitle>
						<SheetDescription className="text-xs">{t("aiChat.approvalDrawerDesc")}</SheetDescription>
					</SheetHeader>
					<div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
						{(pendingApprovalsData?.list ?? []).length === 0 ? (
							<div className="py-12 text-center text-xs text-muted-foreground">{t("aiChat.noPendingApprovals")}</div>
						) : (
							(pendingApprovalsData?.list ?? []).map((ap) => (
								<ApprovalActionCard
									key={ap.id}
									approval={ap}
									onDecided={() => {
										void queryClient.invalidateQueries({ queryKey: ["agentPendingApprovals"] });
										void queryClient.invalidateQueries({ queryKey: ["agentDashboardSummary"] });
									}}
								/>
							))
						)}
					</div>
				</SheetContent>
			</Sheet>
		</div>
	);
}
