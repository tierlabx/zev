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
	const y = 330 + pos[1] * 78;
	return [x, y];
}

const GRID_OFFSETS = [-180, -135, -90, -45, 0, 45, 90, 135, 180] as const;

/**
 * WebGL 加载期间、不可用或减弱动效时的静态无边羽化丝绸经纬山峦降级层。
 */
export function StaticTopologyFallback({ nodes, layers, isZeroState }: StaticTopologyFallbackProps) {
	const nodeMap = new Map(nodes.map((node) => [node.id, node]));

	return (
		<div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none">
			<svg
				viewBox="0 0 1000 640"
				className="w-full h-full max-w-[1060px] opacity-90 dark:opacity-85"
				aria-hidden="true"
			>
				<defs>
					<radialGradient id="morandiFallbackGlow" cx="50%" cy="52%" r="46%">
						<stop offset="0%" stopColor="var(--color-morandi-mist)" stopOpacity="0.11" />
						<stop offset="56%" stopColor="var(--color-morandi-sand)" stopOpacity="0.045" />
						<stop offset="100%" stopColor="transparent" stopOpacity="0" />
					</radialGradient>
					<radialGradient id="morandiSilkMaskGrad" cx="50%" cy="52%" r="44%">
						<stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
						<stop offset="62%" stopColor="#ffffff" stopOpacity="0.72" />
						<stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
					</radialGradient>
					<mask id="morandiSilkRadialMask">
						<rect x="0" y="0" width="1000" height="640" fill="url(#morandiSilkMaskGrad)" />
					</mask>
				</defs>

				<circle cx="500" cy="330" r="300" fill="url(#morandiFallbackGlow)" />

				{/* 径向羽化经纬丝绸细网格剪影 */}
				<g mask="url(#morandiSilkRadialMask)" stroke="currentColor" strokeOpacity="0.11" strokeWidth="0.85" fill="none">
					{GRID_OFFSETS.map((offset) => (
						<path
							key={`h-${offset}`}
							d={`M 180 ${330 + offset * 0.78} Q 500 ${304 + offset * 0.68} 820 ${330 + offset * 0.78}`}
						/>
					))}
					{GRID_OFFSETS.map((offset) => (
						<path
							key={`v-${offset}`}
							d={`M ${500 + offset * 1.48} 168 Q ${500 + offset * 1.24} 316 ${500 + offset * 1.56} 492`}
						/>
					))}
				</g>

				{/* 稀疏 6 阶柔墨等高线剪影 */}
				{layers.showContours
					? [96, 148, 200, 252, 304, 356].map((rx, idx) => (
							<ellipse
								key={rx}
								cx="500"
								cy="332"
								rx={rx}
								ry={rx * 0.58}
								fill="none"
								stroke="var(--color-morandi-sand)"
								strokeOpacity={0.13 + idx * 0.02}
								strokeWidth={idx >= 3 ? "1.05" : "0.8"}
								mask="url(#morandiSilkRadialMask)"
							/>
						))
					: null}

				{/* 莫兰迪五色高拱空间弧线 */}
				{!isZeroState
					? RELIEF_FLOW_EDGES.map((edge) => {
							if (!layers.visibleFlows[edge.channel]) return null;
							const fromNode = nodeMap.get(edge.from);
							const toNode = nodeMap.get(edge.to);
							if (!fromNode || !toNode) return null;
							const [x1, y1] = toSvgPoint(fromNode.pos);
							const [x2, y2] = toSvgPoint(toNode.pos);
							const lift = 22;
							const cx = (x1 + x2) / 2;
							const cy = Math.min(y1, y2) - lift - 72;
							return (
								<path
									key={edge.id}
									d={`M ${x1} ${y1 - lift} Q ${cx} ${cy} ${x2} ${y2 - lift}`}
									fill="none"
									stroke={getToneVar(edge.tone)}
									strokeOpacity="0.46"
									strokeWidth="1.45"
								/>
							);
						})
					: null}

				{/* 极细垂直锚线 + 精致釉面微珠剪影 */}
				{nodes.map((node) => {
					const [cx, cy] = toSvgPoint(node.pos);
					const color = getToneVar(node.tone);
					const beadY = cy - (isZeroState ? 14 : 22);
					const r = node.id === "core" ? 5.2 : 4.2;
					return (
						<g key={node.id}>
							<line x1={cx} y1={cy} x2={cx} y2={beadY} stroke={color} strokeOpacity="0.52" strokeWidth="1.15" />
							<circle cx={cx} cy={cy} r="2" fill={color} fillOpacity="0.34" />
							<circle cx={cx} cy={beadY} r={r} fill={color} fillOpacity="0.92" />
							<circle cx={cx - r * 0.3} cy={beadY - r * 0.3} r={r * 0.28} fill="#ffffff" fillOpacity="0.72" />
						</g>
					);
				})}
			</svg>
		</div>
	);
}
