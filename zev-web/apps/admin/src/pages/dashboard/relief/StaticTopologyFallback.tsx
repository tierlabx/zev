import { RELIEF_FLOW_EDGES } from "./topology-data";
import type { MorandiTone, ReliefLayerState, ReliefNodeItem } from "./types";

interface StaticTopologyFallbackProps {
	nodes: readonly ReliefNodeItem[];
	layers: ReliefLayerState;
	isZeroState: boolean;
}

function getToneVar(tone: MorandiTone): string {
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

/** 将沙盘坐标映射到 SVG 1000x640 画布坐标 */
function toSvgPoint(pos: [number, number]): [number, number] {
	const x = 500 + pos[0] * 92;
	const y = 320 + pos[1] * 78;
	return [x, y];
}

/**
 * WebGL 加载期间、不可用或减弱动效时的莫兰迪静态水墨等高线降级层。
 */
export function StaticTopologyFallback({ nodes, layers, isZeroState }: StaticTopologyFallbackProps) {
	const nodeMap = new Map(nodes.map((node) => [node.id, node]));

	return (
		<div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none">
			<svg
				viewBox="0 0 1000 640"
				className="w-full h-full max-w-[1060px] opacity-85 dark:opacity-80"
				aria-hidden="true"
			>
				<defs>
					<radialGradient id="morandiFallbackGlow" cx="50%" cy="50%" r="48%">
						<stop offset="0%" stopColor="var(--color-morandi-mist)" stopOpacity="0.14" />
						<stop offset="58%" stopColor="var(--color-morandi-sand)" stopOpacity="0.06" />
						<stop offset="100%" stopColor="transparent" stopOpacity="0" />
					</radialGradient>
				</defs>

				<circle cx="500" cy="320" r="300" fill="url(#morandiFallbackGlow)" />

				{/* 6 阶水墨波浪等高线剪影 */}
				{layers.showContours
					? [105, 160, 215, 270, 325, 380].map((rx, idx) => (
							<ellipse
								key={rx}
								cx="500"
								cy="325"
								rx={rx}
								ry={rx * 0.62}
								fill="none"
								stroke="var(--color-morandi-sand)"
								strokeOpacity={0.14 + idx * 0.025}
								strokeWidth={idx >= 3 ? "1.1" : "0.85"}
								strokeDasharray={idx % 2 === 0 ? "none" : "4 6"}
							/>
						))
					: null}

				{/* 莫兰迪五色空间弧线 */}
				{!isZeroState
					? RELIEF_FLOW_EDGES.map((edge) => {
							if (!layers.visibleFlows[edge.channel]) return null;
							const fromNode = nodeMap.get(edge.from);
							const toNode = nodeMap.get(edge.to);
							if (!fromNode || !toNode) return null;
							const [x1, y1] = toSvgPoint(fromNode.pos);
							const [x2, y2] = toSvgPoint(toNode.pos);
							const cx = (x1 + x2) / 2;
							const cy = Math.min(y1, y2) - 46;
							return (
								<path
									key={edge.id}
									d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
									fill="none"
									stroke={getToneVar(edge.tone)}
									strokeOpacity="0.46"
									strokeWidth="1.6"
								/>
							);
						})
					: null}

				{/* 立体节点光环剪影 */}
				{nodes.map((node) => {
					const [cx, cy] = toSvgPoint(node.pos);
					const color = getToneVar(node.tone);
					return (
						<g key={node.id}>
							{layers.showClusters ? <circle cx={cx} cy={cy} r="28" fill={color} fillOpacity="0.09" /> : null}
							<circle cx={cx} cy={cy} r="14" fill="none" stroke={color} strokeOpacity="0.42" strokeWidth="1.2" />
							<circle cx={cx} cy={cy} r="5.5" fill={color} fillOpacity="0.88" />
						</g>
					);
				})}
			</svg>
		</div>
	);
}
