import { Activity, Bot, Cpu, Radio, ShieldCheck, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { RELIEF_NODES } from "../showcase-data";
import type { ReliefNodeId, SemanticTone } from "../types";

interface StageOverlayPinsProps {
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	useProjectedPosition: boolean;
	registerPinRef: (id: ReliefNodeId, el: HTMLButtonElement | null) => void;
	onSelectNode: (id: ReliefNodeId) => void;
	onHoverNode: (id: ReliefNodeId | null) => void;
}

const NODE_ICONS: Record<ReliefNodeId, ReactNode> = {
	gateway: <ShieldCheck className="h-3.5 w-3.5" />,
	agent: <Bot className="h-3.5 w-3.5" />,
	provider: <Cpu className="h-3.5 w-3.5" />,
	traces: <Activity className="h-3.5 w-3.5" />,
	notice: <Radio className="h-3.5 w-3.5" />,
	audit: <Waypoints className="h-3.5 w-3.5" />,
};

function getToneBadgeClass(tone: SemanticTone): string {
	switch (tone) {
		case "primary":
			return "bg-primary/14 text-primary";
		case "info":
			return "bg-info/15 text-info";
		case "success":
			return "bg-success/15 text-success";
		case "warning":
			return "bg-warning/15 text-warning";
	}
}

/**
 * 悬浮于 3D 白陶沙盘之上的锐利磨砂数据铭牌层。
 * 3D 渲染就绪时通过 Ref 直接接收投影像素坐标（零重渲染），降级时回退至百分比坐标。
 */
export function StageOverlayPins({
	selectedNode,
	hoveredNode,
	useProjectedPosition,
	registerPinRef,
	onSelectNode,
	onHoverNode,
}: StageOverlayPinsProps) {
	const { locale, t } = useI18n();
	const numberFmt = new Intl.NumberFormat(locale);

	return (
		<div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-10">
			{RELIEF_NODES.map((node) => {
				const isSelected = selectedNode === node.id;
				const isHovered = hoveredNode === node.id;
				const isDimmed = (selectedNode !== null || hoveredNode !== null) && !isSelected && !isHovered;

				const fallbackLeft = `${50 + node.pos[0] * 8.2}%`;
				const fallbackTop = `${50 + node.pos[1] * 10.6}%`;

				return (
					<button
						key={node.id}
						ref={(el) => registerPinRef(node.id, el)}
						type="button"
						onClick={() => onSelectNode(node.id)}
						onMouseEnter={() => onHoverNode(node.id)}
						onMouseLeave={() => onHoverNode(null)}
						style={
							useProjectedPosition
								? { left: 0, top: 0 }
								: { left: fallbackLeft, top: fallbackTop, transform: "translate(-50%, -100%)" }
						}
						className={[
							"pointer-events-auto absolute flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left",
							"bg-card/88 dark:bg-card/85 backdrop-blur-md border shadow-sm",
							"transition-[opacity,border-color,box-shadow] duration-200 cursor-pointer",
							isSelected
								? "border-primary ring-2 ring-primary/25 shadow-md z-20"
								: isHovered
									? "border-primary/60 shadow-md z-20"
									: "border-border/75 hover:border-primary/50",
							isDimmed ? "opacity-55" : "opacity-100",
						].join(" ")}
					>
						<span
							className={[
								"flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
								getToneBadgeClass(node.tone),
							].join(" ")}
						>
							{NODE_ICONS[node.id]}
						</span>
						<span className="flex flex-col leading-tight pr-0.5">
							<span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
								{t(node.labelKey)}
							</span>
							<span className="text-xs font-bold text-foreground tabular-nums whitespace-nowrap">
								{numberFmt.format(node.metric)}
							</span>
						</span>
						{/* 底部连接高地锚点的微指示尖点 */}
						<span
							aria-hidden="true"
							className={[
								"absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rotate-45 border-r border-b",
								"bg-card/90 dark:bg-card/90",
								isSelected ? "border-primary" : "border-border/75",
							].join(" ")}
						/>
					</button>
				);
			})}
		</div>
	);
}
