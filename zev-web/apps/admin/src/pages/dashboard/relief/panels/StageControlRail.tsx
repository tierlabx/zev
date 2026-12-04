import { Button } from "@zev/ui/components/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@zev/ui/components/tooltip";
import { LayoutGrid, Maximize2, Minimize2, Minus, Plus, RotateCcw, Sparkles, Waypoints } from "lucide-react";
import { useI18n } from "@/i18n";
import type { ReliefLayerState } from "../types";

interface StageControlRailProps {
	layers: ReliefLayerState;
	isImmersive: boolean;
	onZoomIn: () => void;
	onZoomOut: () => void;
	onToggleFlows: () => void;
	onToggleClusters: () => void;
	onResetCamera: () => void;
	onToggleImmersive: () => void;
	onSwitchToClassic: () => void;
}

/**
 * 复刻参考图二右缘的极简磨砂垂直控制工具条。
 * 严格遵循 TooltipTrigger asChild + Button 单层嵌套，不传入 forceMount。
 */
export function StageControlRail({
	layers,
	isImmersive,
	onZoomIn,
	onZoomOut,
	onToggleFlows,
	onToggleClusters,
	onResetCamera,
	onToggleImmersive,
	onSwitchToClassic,
}: StageControlRailProps) {
	const { t } = useI18n();

	return (
		<TooltipProvider delayDuration={200}>
			<div className="pointer-events-auto flex flex-col items-center gap-1 rounded-xl bg-card/85 dark:bg-card/80 backdrop-blur-md border border-border/65 p-1 shadow-sm">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button type="button" variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={onZoomIn}>
							<Plus className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.zoomIn")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.zoomIn")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button type="button" variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={onZoomOut}>
							<Minus className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.zoomOut")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.zoomOut")}</TooltipContent>
				</Tooltip>

				<div className="my-0.5 h-px w-4 bg-border/70" />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant={layers.showFlows ? "secondary" : "ghost"}
							size="icon"
							className="h-7 w-7 rounded-lg"
							onClick={onToggleFlows}
						>
							<Waypoints className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.toggleFlows")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.toggleFlows")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant={layers.showClusters ? "secondary" : "ghost"}
							size="icon"
							className="h-7 w-7 rounded-lg"
							onClick={onToggleClusters}
						>
							<Sparkles className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.toggleClusters")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.toggleClusters")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button type="button" variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={onResetCamera}>
							<RotateCcw className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.resetView")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.resetView")}</TooltipContent>
				</Tooltip>

				<div className="my-0.5 h-px w-4 bg-border/70" />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-7 w-7 rounded-lg"
							onClick={onToggleImmersive}
						>
							{isImmersive ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
							<span className="sr-only">
								{isImmersive ? t("dashboard.relief.controls.exitImmersive") : t("dashboard.relief.controls.immersive")}
							</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">
						{isImmersive ? t("dashboard.relief.controls.exitImmersive") : t("dashboard.relief.controls.immersive")}
					</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-7 w-7 rounded-lg"
							onClick={onSwitchToClassic}
						>
							<LayoutGrid className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.switchToClassic")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.switchToClassic")}</TooltipContent>
				</Tooltip>
			</div>
		</TooltipProvider>
	);
}
