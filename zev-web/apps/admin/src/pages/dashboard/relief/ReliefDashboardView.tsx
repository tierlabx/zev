import { Button } from "@zev/ui/components/button";
import { X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { LeftMetricsPanel } from "./panels/LeftMetricsPanel";
import { RightMetricsPanel } from "./panels/RightMetricsPanel";
import { StageControlRail } from "./panels/StageControlRail";
import { ReliefStage } from "./ReliefStage";
import { getFocusedNode } from "./showcase-data";
import type { ReliefLayerState, ReliefNodeId, ReliefStageHandle } from "./types";

interface ReliefDashboardViewProps {
	isImmersive: boolean;
	onToggleImmersive: () => void;
	onSwitchToClassic: () => void;
}

/**
 * ZEV 3D 白陶浮雕系统拓扑态势看板主视图（单态一体化）。
 * 宽屏采用全画幅 3D 沙盘 + 两侧悬浮磨砂面板；中小屏自动降级为上舞台 + 下网格，确保零遮挡。
 */
export function ReliefDashboardView({ isImmersive, onToggleImmersive, onSwitchToClassic }: ReliefDashboardViewProps) {
	const { locale, t } = useI18n();
	const numberFmt = new Intl.NumberFormat(locale);

	const [selectedNode, setSelectedNode] = useState<ReliefNodeId | null>(null);
	const [hoveredNode, setHoveredNode] = useState<ReliefNodeId | null>(null);
	const [layers, setLayers] = useState<ReliefLayerState>({
		showFlows: true,
		showClusters: true,
	});

	const stageControlsRef = useRef<ReliefStageHandle | null>(null);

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

	const handleToggleFlows = useCallback(() => {
		setLayers((prev) => ({ ...prev, showFlows: !prev.showFlows }));
	}, []);

	const handleToggleClusters = useCallback(() => {
		setLayers((prev) => ({ ...prev, showClusters: !prev.showClusters }));
	}, []);

	const focusedNode = getFocusedNode(selectedNode);

	return (
		<div
			className={[
				"relative flex flex-col overflow-hidden",
				"bg-[radial-gradient(circle_at_50%_45%,#ffffff_0%,#eef2f8_62%,#e5ebf4_100%)]",
				"dark:bg-[radial-gradient(circle_at_50%_45%,#1b263b_0%,#0f172a_72%,#090e1a_100%)]",
				isImmersive
					? "fixed inset-0 z-40 rounded-none border-0 p-4 sm:p-5 overflow-y-auto"
					: "flex-1 min-h-[660px] rounded-2xl border border-border/65 shadow-xs",
			].join(" ")}
		>
			{/* 宽屏桌面布局：全画幅 3D 沙盘背景 + 左右两侧悬浮磨砂卡片 + 右缘悬浮工具条 */}
			<div className="relative flex-1 min-h-[380px] xl:min-h-[640px]">
				<div className="absolute inset-0">
					<ReliefStage
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						layers={layers}
						onSelectNode={handleSelectNode}
						onHoverNode={setHoveredNode}
						onBindControls={handleBindControls}
					/>
				</div>

				{/* 右缘悬浮控制工具条：在所有屏幕尺寸均可见 */}
				<div className="absolute right-3.5 top-3.5 xl:top-1/2 xl:-translate-y-1/2 z-30 pointer-events-none">
					<StageControlRail
						layers={layers}
						isImmersive={isImmersive}
						onZoomIn={handleZoomIn}
						onZoomOut={handleZoomOut}
						onToggleFlows={handleToggleFlows}
						onToggleClusters={handleToggleClusters}
						onResetCamera={handleResetCamera}
						onToggleImmersive={onToggleImmersive}
						onSwitchToClassic={onSwitchToClassic}
					/>
				</div>

				{/* 选中节点时在画布底部居中的极简聚焦摘要胶囊 */}
				{focusedNode ? (
					<div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-full bg-card/88 dark:bg-card/85 backdrop-blur-md border border-border/70 px-3.5 py-1.5 shadow-sm text-xs">
						<span className="font-semibold text-foreground">{t(focusedNode.labelKey)}</span>
						<span className="text-muted-foreground tabular-nums">{focusedNode.throughput}</span>
						<span className="text-muted-foreground tabular-nums">{focusedNode.latencyMs}ms</span>
						<span className="font-medium text-primary tabular-nums">{numberFmt.format(focusedNode.metric)}</span>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-5 w-5 rounded-full"
							onClick={() => setSelectedNode(null)}
							aria-label={t("dashboard.relief.clearFocus")}
						>
							<X className="h-3 w-3" />
						</Button>
					</div>
				) : null}

				{/* 桌面端（xl+）左侧悬浮区 */}
				<div className="hidden xl:block pointer-events-none absolute left-5 top-5 z-20 w-[332px]">
					<LeftMetricsPanel />
				</div>

				{/* 桌面端（xl+）右侧悬浮区（为右缘控制条预留 right-14 间距） */}
				<div className="hidden xl:block pointer-events-none absolute right-14 top-5 z-20 w-[264px]">
					<RightMetricsPanel
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						onSelectNode={handleSelectNode}
						onHoverNode={setHoveredNode}
					/>
				</div>
			</div>

			{/* 平板与移动端（< xl）：下方流式网格呈现指标卡，避免遮挡 3D 沙盘 */}
			<div className="xl:hidden grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 border-t border-border/50 bg-background/55 backdrop-blur-sm">
				<LeftMetricsPanel />
				<RightMetricsPanel
					selectedNode={selectedNode}
					hoveredNode={hoveredNode}
					onSelectNode={handleSelectNode}
					onHoverNode={setHoveredNode}
				/>
			</div>
		</div>
	);
}
