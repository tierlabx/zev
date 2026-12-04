import { ChevronDown, ChevronUp } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip } from "recharts";
import { useI18n } from "@/i18n";
import { RELIEF_LOAD_COMPARISON, RELIEF_NODES, RELIEF_OVERVIEW_METRICS } from "../showcase-data";
import type { ReliefNodeId, SemanticTone } from "../types";
import { RadialRingStat } from "./ActivityMatrixChart";

interface RightMetricsPanelProps {
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	onSelectNode: (id: ReliefNodeId) => void;
	onHoverNode: (id: ReliefNodeId | null) => void;
}

function getToneDotClass(tone: SemanticTone): string {
	switch (tone) {
		case "primary":
			return "bg-primary";
		case "info":
			return "bg-info";
		case "success":
			return "bg-success";
		case "warning":
			return "bg-warning";
	}
}

/**
 * 看板右侧悬浮磨砂面板：
 * 顶层系统负载双对比折线 + 中层可联动 3D 沙盘的业务域排行明细 + 底层双 SVG 环形率。
 */
export function RightMetricsPanel({ selectedNode, hoveredNode, onSelectNode, onHoverNode }: RightMetricsPanelProps) {
	const { locale, t } = useI18n();
	const numberFmt = new Intl.NumberFormat(locale);
	const sortedNodes = [...RELIEF_NODES].sort((a, b) => b.metric - a.metric);

	return (
		<div className="pointer-events-auto rounded-2xl bg-card/80 dark:bg-card/74 backdrop-blur-md border border-border/65 p-3.5 shadow-xs flex flex-col gap-3.5 w-full">
			{/* 顶层：系统负载指数 + 双对比曲线 */}
			<div>
				<div className="flex items-center justify-between text-[11px] text-muted-foreground">
					<span>{t("dashboard.relief.systemLoad")}</span>
					<span className="tabular-nums">{t("dashboard.relief.realtimeWindow")}</span>
				</div>
				<div className="mt-1 flex items-baseline gap-2">
					<span className="text-2xl font-bold tabular-nums text-foreground">
						{RELIEF_OVERVIEW_METRICS.systemLoadIndex}%
					</span>
					<span className="text-[11px] text-success font-medium">+2.4%</span>
				</div>

				<div className="mt-2 h-16 w-full">
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={[...RELIEF_LOAD_COMPARISON]} margin={{ top: 4, right: 4, left: 4, bottom: 2 }}>
							<Tooltip
								contentStyle={{
									fontSize: "11px",
									borderRadius: "8px",
									borderColor: "var(--color-border)",
									backgroundColor: "var(--color-popover)",
									color: "var(--color-popover-foreground)",
								}}
							/>
							<Line
								type="monotone"
								dataKey="baseline"
								stroke="var(--color-muted-foreground)"
								strokeOpacity={0.45}
								strokeWidth={1.5}
								strokeDasharray="3 3"
								dot={false}
								isAnimationActive={false}
							/>
							<Line
								type="monotone"
								dataKey="current"
								stroke="var(--color-primary)"
								strokeWidth={2}
								dot={false}
								isAnimationActive={false}
							/>
						</LineChart>
					</ResponsiveContainer>
				</div>
			</div>

			{/* 中层：业务枢纽排行（悬停/点击与 3D 沙盘飞线双向联动） */}
			<div className="border-t border-border/50 pt-3">
				<div className="mb-2 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
					<span>{t("dashboard.relief.nodeRanking")}</span>
					<span>{t("dashboard.relief.nodeVolumeLatency")}</span>
				</div>
				<div className="space-y-1">
					{sortedNodes.map((node) => {
						const isSelected = selectedNode === node.id;
						const isHovered = hoveredNode === node.id;
						const isPositive = node.delta >= 0;

						return (
							<button
								key={node.id}
								type="button"
								onClick={() => onSelectNode(node.id)}
								onMouseEnter={() => onHoverNode(node.id)}
								onMouseLeave={() => onHoverNode(null)}
								className={[
									"w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
									isSelected
										? "bg-primary/12 text-foreground font-medium"
										: isHovered
											? "bg-muted/80 text-foreground"
											: "hover:bg-muted/55 text-foreground/90",
								].join(" ")}
							>
								<span className="flex items-center gap-2 min-w-0">
									<span className={["h-2 w-2 rounded-full shrink-0", getToneDotClass(node.tone)].join(" ")} />
									<span className="truncate">{t(node.labelKey)}</span>
								</span>

								<span className="flex items-center gap-2 shrink-0 tabular-nums">
									<span className="text-[11px] text-muted-foreground">{node.latencyMs}ms</span>
									<span className="font-semibold text-[11px]">{numberFmt.format(node.metric)}</span>
									{isPositive ? (
										<ChevronUp className="h-3.5 w-3.5 text-success" />
									) : (
										<ChevronDown className="h-3.5 w-3.5 text-destructive" />
									)}
								</span>
							</button>
						);
					})}
				</div>
			</div>

			{/* 底层：双 SVG 环形达标率 */}
			<div className="border-t border-border/50 pt-3 flex flex-col gap-3">
				<RadialRingStat
					percent={RELIEF_OVERVIEW_METRICS.slaRate}
					label={t("dashboard.relief.slaRate")}
					subLabel={t("dashboard.relief.slaRateDesc")}
					tone="primary"
				/>
				<RadialRingStat
					percent={RELIEF_OVERVIEW_METRICS.autoCloseRate}
					label={t("dashboard.relief.autoCloseRate")}
					subLabel={t("dashboard.relief.autoCloseRateDesc")}
					tone="success"
				/>
			</div>
		</div>
	);
}
