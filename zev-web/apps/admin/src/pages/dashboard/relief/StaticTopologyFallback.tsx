import { RELIEF_FLOW_EDGES, RELIEF_NODES } from "./showcase-data";
import type { ReliefLayerState } from "./types";

interface StaticTopologyFallbackProps {
	layers: ReliefLayerState;
}

/** 将沙盘坐标 [-5.3..5.3, -3.9..3.9] 映射为 SVG 1000x640 画布坐标 */
function toSvgPoint(pos: [number, number]): [number, number] {
	const x = 500 + pos[0] * 82;
	const y = 320 + pos[1] * 68;
	return [x, y];
}

/**
 * WebGL 不可用或开启“减弱动态效果”时的精致 SVG 等高线拓扑静态降级层。
 */
export function StaticTopologyFallback({ layers }: StaticTopologyFallbackProps) {
	const nodeMap = new Map(RELIEF_NODES.map((node) => [node.id, node]));

	return (
		<div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none">
			<svg
				viewBox="0 0 1000 640"
				className="w-full h-full max-w-[1060px] opacity-80 dark:opacity-75"
				aria-hidden="true"
			>
				<defs>
					<radialGradient id="reliefFallbackGlow" cx="50%" cy="50%" r="48%">
						<stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.14" />
						<stop offset="65%" stopColor="var(--color-info)" stopOpacity="0.05" />
						<stop offset="100%" stopColor="transparent" stopOpacity="0" />
					</radialGradient>
				</defs>

				<circle cx="500" cy="320" r="300" fill="url(#reliefFallbackGlow)" />

				{/* 等高线同心浮雕纹理 */}
				{[110, 175, 240, 305, 370].map((rx, idx) => (
					<ellipse
						key={rx}
						cx="500"
						cy="325"
						rx={rx}
						ry={rx * 0.62}
						fill="none"
						stroke="currentColor"
						strokeWidth="1"
						strokeDasharray={idx % 2 === 0 ? "none" : "4 6"}
						className="text-border"
					/>
				))}

				{/* 链路弧线 */}
				{layers.showFlows
					? RELIEF_FLOW_EDGES.map((edge) => {
							const fromNode = nodeMap.get(edge.from);
							const toNode = nodeMap.get(edge.to);
							if (!fromNode || !toNode) return null;
							const [x1, y1] = toSvgPoint(fromNode.pos);
							const [x2, y2] = toSvgPoint(toNode.pos);
							const cx = (x1 + x2) / 2;
							const cy = Math.min(y1, y2) - 48;
							return (
								<path
									key={edge.id}
									d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
									fill="none"
									stroke="var(--color-primary)"
									strokeOpacity="0.35"
									strokeWidth="1.5"
								/>
							);
						})
					: null}

				{/* 节点微光高地圆点 */}
				{RELIEF_NODES.map((node) => {
					const [cx, cy] = toSvgPoint(node.pos);
					return (
						<g key={node.id}>
							{layers.showClusters ? (
								<circle cx={cx} cy={cy} r="28" fill="var(--color-primary)" fillOpacity="0.08" />
							) : null}
							<circle cx={cx} cy={cy} r="5" fill="var(--color-primary)" fillOpacity="0.6" />
						</g>
					);
				})}
			</svg>
		</div>
	);
}
