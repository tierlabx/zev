import { Button } from "@zev/ui/components/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@zev/ui/components/tooltip";
import { cn } from "@zev/ui/lib/utils";
import { Compass, LayoutGrid, Maximize2, Minimize2, Minus, Plus, RotateCcw, Sparkles, Waves } from "lucide-react";
import { useI18n } from "@/i18n";
import type { ReliefLayerState } from "../types";

interface StageControlRailProps {
	layers: ReliefLayerState;
	isImmersive: boolean;
	onZoomIn: () => void;
	onZoomOut: () => void;
	onToggleContours: () => void;
	onToggleOrbit: () => void;
	onToggleClusters: () => void;
	onResetCamera: () => void;
	onToggleImmersive: () => void;
	onSwitchToClassic: () => void;
}

/**
 * 独立莫兰迪悬浮控制工具轨（固定于舞台最右侧，与右侧信息面板保持 >= 18px 优雅安全间距）。
 * 严格遵循 TooltipTrigger asChild + Button 单层嵌套，绝不传入 forceMount。
 */
export function StageControlRail({
	layers,
	isImmersive,
	onZoomIn,
	onZoomOut,
	onToggleContours,
	onToggleOrbit,
	onToggleClusters,
	onResetCamera,
	onToggleImmersive,
	onSwitchToClassic,
}: StageControlRailProps) {
	const { t } = useI18n();

	const getToggleBtnClass = (active: boolean) =>
		cn(
			"h-8 w-8 rounded-[10px] transition-colors",
			active
				? "bg-primary text-primary-foreground hover:bg-[var(--color-primary-hover)] hover:text-primary-foreground"
				: "text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground",
		);

	return (
		<TooltipProvider delayDuration={180}>
			<div
				role="toolbar"
				aria-label={t("dashboard.relief.controls.resetView")}
				className="pointer-events-auto flex flex-col items-center gap-1.5 rounded-[16px] bg-[var(--color-surface-glass)] backdrop-blur-xl border border-border p-1.5 shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-soft)]"
			>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground"
							onClick={onZoomIn}
						>
							<Plus className="h-4 w-4" />
							<span className="sr-only">{t("dashboard.relief.controls.zoomIn")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.zoomIn")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground"
							onClick={onZoomOut}
						>
							<Minus className="h-4 w-4" />
							<span className="sr-only">{t("dashboard.relief.controls.zoomOut")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.zoomOut")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground"
							onClick={onResetCamera}
						>
							<RotateCcw className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.resetView")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.resetView")}</TooltipContent>
				</Tooltip>

				<div className="my-0.5 h-px w-5 bg-border" />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-pressed={layers.showContours}
							className={getToggleBtnClass(layers.showContours)}
							onClick={onToggleContours}
						>
							<Waves className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.toggleContours")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.toggleContours")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-pressed={layers.autoOrbit}
							className={getToggleBtnClass(layers.autoOrbit)}
							onClick={onToggleOrbit}
						>
							<Compass className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.toggleOrbit")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.toggleOrbit")}</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-pressed={layers.showClusters}
							className={getToggleBtnClass(layers.showClusters)}
							onClick={onToggleClusters}
						>
							<Sparkles className="h-3.5 w-3.5" />
							<span className="sr-only">{t("dashboard.relief.controls.toggleClusters")}</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent side="left">{t("dashboard.relief.controls.toggleClusters")}</TooltipContent>
				</Tooltip>

				<div className="my-0.5 h-px w-5 bg-border" />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground"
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
							className="h-8 w-8 rounded-[10px] text-muted-foreground hover:bg-[var(--color-surface-inset)] hover:text-foreground"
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
