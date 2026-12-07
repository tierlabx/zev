import { useQuery } from "@tanstack/react-query";
import { Button } from "@zev/ui/components/button";
import { cn } from "@zev/ui/lib/utils";
import { useCallback, useMemo, useRef, useState } from "react";
import { getAgentDashboardSummary } from "@/api/agent";
import { getDashboardStats } from "@/api/system/dashboard";
import { useI18n } from "@/i18n";
import { LeftMetricsPanel } from "./panels/LeftMetricsPanel";
import { RightMetricsPanel } from "./panels/RightMetricsPanel";
import { StageControlRail } from "./panels/StageControlRail";
import { ReliefStage } from "./ReliefStage";
import { buildReliefTopologyModel } from "./topology-data";
import type { FlowChannel, ReliefLayerState, ReliefNodeId, ReliefStageHandle } from "./types";

interface ReliefDashboardViewProps {
	isImmersive: boolean;
	onToggleImmersive: () => void;
	onSwitchToClassic: () => void;
}

/**
 * Zev v2.1「月雾霜瓷 × 墨曜丝绒」3D 实时交互拓扑沙盘仪表盘主视图：
 * 并行拉取 /api/system/dashboard/stats 与 /api/agent/dashboard/summary 真实聚合数据，
 * 具备完整加载态、局部降级错误态、真实零态展示与宽窄屏零遮挡自适应布局。
 */
export function ReliefDashboardView({ isImmersive, onToggleImmersive, onSwitchToClassic }: ReliefDashboardViewProps) {
	const { t } = useI18n();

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
		showClusters: true,
		visibleFlows: {
			agent: true,
			tool: true,
			event: true,
			error: true,
		},
	});

	const stageControlsRef = useRef<ReliefStageHandle | null>(null);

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

	const handleToggleClusters = useCallback(() => {
		setLayers((prev) => ({ ...prev, showClusters: !prev.showClusters }));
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

	const handleRefreshAll = useCallback(() => {
		void systemQuery.refetch();
		void agentQuery.refetch();
	}, [systemQuery, agentQuery]);

	const isLoading = systemQuery.isLoading && agentQuery.isLoading;
	const isInitialSettled = !systemQuery.isLoading && !agentQuery.isLoading;
	const hasAnyError = systemQuery.isError || agentQuery.isError;
	const focusedNode = selectedNode ? (model.nodes.find((n) => n.id === selectedNode) ?? null) : null;

	return (
		<div
			className={cn(
				"relative flex flex-col overflow-hidden",
				isImmersive
					? "fixed inset-0 z-40 rounded-none border-0 p-4 sm:p-5 overflow-y-auto"
					: "flex-1 min-h-[680px] rounded-[22px] border border-border shadow-[var(--shadow-soft)]",
			)}
			style={{ background: "var(--zev-stage-bg)" }}
		>
			{/* 全画幅 3D 莫兰迪丝绸沙盘舞台 + 桌面端左右悬浮磨砂面板 + 最右独立工具轨 */}
			<div className="relative flex-1 min-h-[420px] xl:min-h-[660px]">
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

				{/* 真实零态柔和引导浮层（仅双端无异常且真实零流量时呈现，与局部异常降级条互斥） */}
				{model.isZeroState && !hasAnyError && isInitialSettled ? (
					<div className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 max-w-[336px] rounded-[18px] bg-[var(--color-surface-glass-strong)] backdrop-blur-xl border border-[var(--color-line-strong)] px-5 py-4 text-center shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-panel)]">
						<h3 className="text-[14.5px] font-semibold text-foreground">{t("dashboard.relief.zeroTitle")}</h3>
						<p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">{t("dashboard.relief.zeroDesc")}</p>
						<Button type="button" size="sm" onClick={handleRefreshAll} className="mt-3 h-8 rounded-[10px] text-xs">
							{t("dashboard.relief.zeroCta")}
						</Button>
					</div>
				) : null}

				{/* 最右侧独立悬浮控制工具轨（right-4，宽 ~46px） */}
				<div className="absolute right-4 top-4 xl:top-1/2 xl:-translate-y-1/2 z-30 pointer-events-none">
					<StageControlRail
						layers={layers}
						isImmersive={isImmersive}
						onZoomIn={handleZoomIn}
						onZoomOut={handleZoomOut}
						onToggleContours={handleToggleContours}
						onToggleOrbit={handleToggleOrbit}
						onToggleClusters={handleToggleClusters}
						onResetCamera={handleResetCamera}
						onToggleImmersive={onToggleImmersive}
						onSwitchToClassic={onSwitchToClassic}
					/>
				</div>

				{/* 舞台底部居中交互与聚焦状态胶囊 */}
				<div className="hidden xl:inline-flex pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 z-30 items-center gap-2.5 rounded-full bg-[var(--color-surface-glass-strong)] backdrop-blur-lg border border-border px-3.5 py-1.5 shadow-[var(--shadow-soft)] text-[12px] text-[var(--color-ink-secondary)] whitespace-nowrap">
					<span>
						{focusedNode
							? t("dashboard.relief.stageFocused", {
									name: t(focusedNode.nameKey),
									role: t(focusedNode.roleKey),
									metric: model.isZeroState ? t("dashboard.relief.nodeStandby") : focusedNode.metricText,
								})
							: t("dashboard.relief.stageHint")}
					</span>
					{focusedNode ? (
						<button
							type="button"
							onClick={() => setSelectedNode(null)}
							className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-accent/80 cursor-pointer transition-colors"
						>
							{t("dashboard.relief.clearFocus")}
						</button>
					) : null}
				</div>

				{/* 桌面端（xl+）左侧悬浮指标列（宽 348px，所有中文指标单行零折行） */}
				<div className="hidden xl:block pointer-events-none absolute left-4 top-4 z-20 w-[348px]">
					<LeftMetricsPanel
						systemData={systemQuery.data}
						agentData={agentQuery.data}
						isLoading={isLoading}
						isZeroState={model.isZeroState}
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

				{/* 桌面端（xl+）右侧悬浮实时态势列（宽 326px，right-[82px] 与最右工具轨保持 20px >= 18px 安全间距） */}
				<div className="hidden xl:block pointer-events-none absolute right-[82px] top-4 z-20 w-[326px]">
					<RightMetricsPanel
						nodes={model.nodes}
						activities={systemQuery.data?.activities ?? []}
						heartbeats={systemQuery.data?.heartbeats ?? []}
						agentData={agentQuery.data}
						isLoading={isLoading}
						isZeroState={model.isZeroState}
						availabilityRate={model.availabilityRate}
						heartbeatFailedTotal={model.heartbeatFailedTotal}
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						onSelectNode={handleSelectNode}
						onHoverNode={setHoveredNode}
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
					activities={systemQuery.data?.activities ?? []}
					heartbeats={systemQuery.data?.heartbeats ?? []}
					agentData={agentQuery.data}
					isLoading={isLoading}
					isZeroState={model.isZeroState}
					availabilityRate={model.availabilityRate}
					heartbeatFailedTotal={model.heartbeatFailedTotal}
					selectedNode={selectedNode}
					hoveredNode={hoveredNode}
					onSelectNode={handleSelectNode}
					onHoverNode={setHoveredNode}
				/>
			</div>
		</div>
	);
}
