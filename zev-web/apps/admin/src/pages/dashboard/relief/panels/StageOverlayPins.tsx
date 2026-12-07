import { cn } from "@zev/ui/lib/utils";
import { useI18n } from "@/i18n";
import type { MorandiTone, ReliefNodeId, ReliefNodeItem } from "../types";

interface StageOverlayPinsProps {
	nodes: readonly ReliefNodeItem[];
	isZeroState: boolean;
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	useProjectedPosition: boolean;
	registerPinRef: (id: ReliefNodeId, el: HTMLButtonElement | null) => void;
	onSelectNode: (id: ReliefNodeId) => void;
	onHoverNode: (id: ReliefNodeId | null) => void;
}

function getToneDotStyle(tone: MorandiTone): string {
	switch (tone) {
		case "mist":
			return "var(--color-morandi-mist)";
		case "sand":
			return "var(--color-morandi-sand)";
		case "sage":
			return "var(--color-morandi-sage)";
		case "plum":
			return "var(--color-morandi-plum)";
		case "clay":
			return "var(--color-morandi-clay)";
	}
}

/**
 * 悬浮于 3D 莫兰迪丝绸沙盘之上的投影铭牌层：
 * 3D 就绪时由 ReliefStage 执行 3 轮轻量防碰撞避让与左右安全区裁剪后直接写 DOM transform（零 React 重渲染）。
 */
export function StageOverlayPins({
	nodes,
	isZeroState,
	selectedNode,
	hoveredNode,
	useProjectedPosition,
	registerPinRef,
	onSelectNode,
	onHoverNode,
}: StageOverlayPinsProps) {
	const { t } = useI18n();

	return (
		<div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-10">
			{nodes.map((node) => {
				const isSelected = selectedNode === node.id;
				const isHovered = hoveredNode === node.id;
				const isDimmed = (selectedNode !== null || hoveredNode !== null) && !isSelected && !isHovered;

				const fallbackLeft = `${50 + node.pos[0] * 9.2}%`;
				const fallbackTop = `${50 + node.pos[1] * 11.2}%`;

				return (
					<button
						key={node.id}
						ref={(el) => registerPinRef(node.id, el)}
						type="button"
						data-selected={isSelected ? "true" : "false"}
						onClick={() => onSelectNode(node.id)}
						onMouseEnter={() => onHoverNode(node.id)}
						onMouseLeave={() => onHoverNode(null)}
						style={
							useProjectedPosition
								? { left: 0, top: 0 }
								: { left: fallbackLeft, top: fallbackTop, transform: "translate(-50%, -100%)" }
						}
						className={cn(
							"pointer-events-auto absolute inline-flex items-center gap-2 rounded-[11px] px-2.5 py-1.5 text-left whitespace-nowrap break-keep",
							"bg-[var(--color-surface-glass-strong)] backdrop-blur-md border shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-soft)]",
							"transition-[opacity,border-color,background-color,box-shadow] duration-200 cursor-pointer will-change-transform",
							"focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]",
							isSelected
								? "border-primary bg-popover shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-focus)] z-20"
								: isHovered
									? "border-[var(--color-line-strong)] bg-popover z-20"
									: "border-[var(--color-line-strong)]/80 hover:border-primary",
							isDimmed ? "opacity-50" : "opacity-100",
						)}
					>
						<span
							aria-hidden="true"
							className="h-[7px] w-[7px] rounded-full shrink-0"
							style={{ backgroundColor: getToneDotStyle(node.tone) }}
						/>
						<span className="text-[11.5px] font-semibold tracking-[-0.01em] text-foreground whitespace-nowrap break-keep">
							{t(node.nameKey)}
						</span>
						<span className="pl-1.5 border-l border-border font-[family-name:var(--font-data)] text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
							{isZeroState ? t("dashboard.relief.nodeStandby") : node.metricText}
						</span>
					</button>
				);
			})}
		</div>
	);
}
