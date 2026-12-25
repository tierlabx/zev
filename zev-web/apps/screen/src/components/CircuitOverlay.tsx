import type { PanelId } from "../data/useTelemetry";

interface TraceDef {
	id: PanelId;
	d: string;
	start: [number, number];
	end: [number, number];
}

/**
 * 13 条复刻截图的 PCB 折线电路网络（viewBox 0 0 1000 600）：
 * 上排 6 路 + 左 2 路 + 右 2 路 + 下排 3 路，全部汇入中央机械之眼。
 */
const TRACES: readonly TraceDef[] = [
	// 上排 6 条巡检卡导线
	{ id: "pending", d: "M 88 86 L 88 106 L 348 106 L 392 162", start: [88, 86], end: [392, 162] },
	{ id: "problems-kpi", d: "M 254 86 L 254 114 L 384 114 L 424 150", start: [254, 86], end: [424, 150] },
	{ id: "since-upgrade", d: "M 418 86 L 418 118 L 460 144", start: [418, 86], end: [460, 144] },
	{ id: "owner-update", d: "M 582 86 L 582 118 L 540 144", start: [582, 86], end: [540, 144] },
	{ id: "disk-usage", d: "M 746 86 L 746 114 L 616 114 L 576 150", start: [746, 86], end: [576, 150] },
	{ id: "before-update", d: "M 912 86 L 912 106 L 652 106 L 608 162", start: [912, 86], end: [608, 162] },
	// 左右 4 条核心指标导线
	{ id: "cpu", d: "M 222 224 L 288 224 L 320 264", start: [222, 224], end: [320, 264] },
	{ id: "ram", d: "M 222 390 L 288 390 L 322 338", start: [222, 390], end: [322, 338] },
	{ id: "gpu", d: "M 778 224 L 712 224 L 680 264", start: [778, 224], end: [680, 264] },
	{ id: "net", d: "M 778 390 L 712 390 L 678 338", start: [778, 390], end: [678, 338] },
	// 下排 3 条列表终端导线
	{ id: "updates", d: "M 218 474 L 218 456 L 372 456 L 420 404", start: [218, 474], end: [420, 404] },
	{ id: "problems", d: "M 500 474 L 500 416", start: [500, 474], end: [500, 416] },
	{ id: "events", d: "M 782 474 L 782 456 L 628 456 L 580 404", start: [782, 474], end: [580, 404] },
];

interface CircuitOverlayProps {
	activePanel: PanelId | null;
	scanning: boolean;
}

export function CircuitOverlay({ activePanel, scanning }: CircuitOverlayProps) {
	return (
		<svg
			viewBox="0 0 1000 600"
			preserveAspectRatio="none"
			className="pointer-events-none fixed inset-0 z-[1] hidden h-full w-full lg:block"
			aria-hidden="true"
		>
			{TRACES.map((trace) => {
				const isActive = activePanel === trace.id || scanning;
				return (
					<g key={trace.id}>
						{/* 基础静态导线 */}
						<path
							d={trace.d}
							fill="none"
							stroke="var(--dv-accent)"
							strokeOpacity={isActive ? 0.65 : 0.22}
							strokeWidth={isActive ? 1.4 : 0.9}
							vectorEffect="non-scaling-stroke"
						/>
						{/* 流动能量光包 */}
						<path
							d={trace.d}
							fill="none"
							stroke="var(--dv-accent)"
							strokeOpacity={isActive ? 0.95 : 0.38}
							strokeWidth={isActive ? 2 : 1.1}
							strokeDasharray={isActive ? "14 86" : "8 92"}
							pathLength={100}
							vectorEffect="non-scaling-stroke"
							className={isActive ? "dv-circuit-pulse-fast" : "dv-circuit-pulse"}
						/>
						{/* 端点微焊点 */}
						<circle
							cx={trace.start[0]}
							cy={trace.start[1]}
							r="2.2"
							fill="var(--dv-accent)"
							opacity={isActive ? 1 : 0.55}
						/>
						<circle cx={trace.end[0]} cy={trace.end[1]} r="2" fill="var(--dv-accent)" opacity={isActive ? 0.95 : 0.4} />
					</g>
				);
			})}
		</svg>
	);
}
