import { useId } from "react";

/* ======================== 1. 3D 立体厚壁环形饼图 ======================== */
export interface Donut3DSlice {
	label: string;
	value: number;
	unit: string;
	color: string;
}

interface Donut3DChartProps {
	slices: readonly Donut3DSlice[];
	centerValue: string;
	centerLabel: string;
}

/**
 * 1:1 复刻驾驶舱 MOD-01 的 3D 立体环形饼图：
 * 透视压扁 + 多层 3D 厚度裙边 + 底部径向全息光晕底座 + 精准引线外标注。
 */
export function Donut3DChart({ slices, centerValue, centerLabel }: Donut3DChartProps) {
	const glowId = useId().replace(/:/g, "");
	const total = Math.max(
		1,
		slices.reduce((acc, s) => acc + s.value, 0),
	);

	const cx = 164;
	const cy = 90;
	const rx = 56;
	const ry = 30;
	const innerR = 0.62;
	const depth = 13;

	const arcs: Array<{
		slice: Donut3DSlice;
		startA: number;
		endA: number;
		midA: number;
		pct: number;
		topPath: string;
		wallPath: string;
		side: "left" | "right";
		ly: number;
	}> = [];

	let cursor = -Math.PI / 2;
	for (const slice of slices) {
		const ratio = slice.value / total;
		const sweep = ratio * Math.PI * 2;
		const startA = cursor;
		const endA = cursor + sweep - 0.03;
		const midA = (startA + endA) * 0.5;
		cursor += sweep;

		const x1 = cx + rx * Math.cos(startA);
		const y1 = cy + ry * Math.sin(startA);
		const x2 = cx + rx * Math.cos(endA);
		const y2 = cy + ry * Math.sin(endA);
		const ix1 = cx + rx * innerR * Math.cos(startA);
		const iy1 = cy + ry * innerR * Math.sin(startA);
		const ix2 = cx + rx * innerR * Math.cos(endA);
		const iy2 = cy + ry * innerR * Math.sin(endA);
		const largeArc = sweep > Math.PI ? 1 : 0;

		const topPath = `M${x1.toFixed(1)},${y1.toFixed(1)} A${rx},${ry} 0 ${largeArc} 1 ${x2.toFixed(1)},${y2.toFixed(1)} L${ix2.toFixed(1)},${iy2.toFixed(1)} A${(rx * innerR).toFixed(1)},${(ry * innerR).toFixed(1)} 0 ${largeArc} 0 ${ix1.toFixed(1)},${iy1.toFixed(1)} Z`;
		const wallPath = `M${x1.toFixed(1)},${y1.toFixed(1)} A${rx},${ry} 0 ${largeArc} 1 ${x2.toFixed(1)},${y2.toFixed(1)} L${x2.toFixed(1)},${(y2 + depth).toFixed(1)} A${rx},${ry} 0 ${largeArc} 0 ${x1.toFixed(1)},${(y1 + depth).toFixed(1)} Z`;

		const side: "left" | "right" = Math.cos(midA) >= 0 ? "right" : "left";
		arcs.push({
			slice,
			startA,
			endA,
			midA,
			pct: Math.round(ratio * 1000) / 10,
			topPath,
			wallPath,
			side,
			ly: cy + (ry + 18) * Math.sin(midA),
		});
	}

	// 简单防重叠排布左右标签 Y 坐标
	const leftItems = arcs.filter((a) => a.side === "left").sort((a, b) => a.ly - b.ly);
	const rightItems = arcs.filter((a) => a.side === "right").sort((a, b) => a.ly - b.ly);
	const spreadY = (list: typeof leftItems) => {
		const minGap = 40;
		for (let i = 0; i < list.length; i++) {
			if (i === 0) list[i].ly = Math.max(46, Math.min(82, list[i].ly));
			else list[i].ly = Math.max(list[i - 1].ly + minGap, list[i].ly);
			if (list[i].ly > 142) list[i].ly = 142;
		}
	};
	spreadY(leftItems);
	spreadY(rightItems);

	return (
		<div className="relative flex h-full w-full items-center justify-center">
			<svg viewBox="0 0 328 176" className="h-full max-h-[190px] w-full" aria-hidden="true">
				<defs>
					<radialGradient id={glowId} cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="var(--dv-accent)" stopOpacity="0.34" />
						<stop offset="65%" stopColor="var(--dv-accent-2)" stopOpacity="0.08" />
						<stop offset="100%" stopColor="var(--dv-accent)" stopOpacity="0" />
					</radialGradient>
				</defs>

				{/* 全息光晕底座 */}
				<ellipse cx={cx} cy={cy + depth + 10} rx="78" ry="26" fill={`url(#${glowId})`} />
				<ellipse
					cx={cx}
					cy={cy + depth + 4}
					rx="68"
					ry="36"
					fill="none"
					stroke="rgba(var(--dv-accent-rgb), 0.25)"
					strokeWidth="1"
					strokeDasharray="4 4"
				/>

				{/* 3D 厚壁裙边层 */}
				{arcs.map((a) => (
					<path key={`w-${a.slice.label}`} d={a.wallPath} fill={a.slice.color} fillOpacity="0.48" />
				))}

				{/* 顶面切片层 */}
				{arcs.map((a) => (
					<path
						key={`t-${a.slice.label}`}
						d={a.topPath}
						fill={a.slice.color}
						fillOpacity="0.92"
						stroke="rgba(2, 11, 28, 0.72)"
						strokeWidth="1"
					/>
				))}

				{/* 内环高光与中心数字 */}
				<ellipse cx={cx} cy={cy} rx={rx * innerR} ry={ry * innerR} fill="rgba(2, 12, 30, 0.94)" />
				<text
					x={cx}
					y={cy - 1}
					textAnchor="middle"
					fontSize="11.5"
					fontWeight="700"
					fill="var(--dv-text)"
					className="dv-num"
				>
					{centerValue}
				</text>
				<text x={cx} y={cy + 11} textAnchor="middle" fontSize="7.4" fill="var(--dv-muted)">
					{centerLabel}
				</text>

				{/* 左右引导标牌 */}
				{arcs.map((a) => {
					const sx = cx + (rx - 4) * Math.cos(a.midA);
					const sy = cy + (ry - 2) * Math.sin(a.midA);
					const ex = a.side === "right" ? 236 : 92;
					const tx = a.side === "right" ? 241 : 87;
					const anchor = a.side === "right" ? "start" : "end";
					return (
						<g key={`lbl-${a.slice.label}`}>
							<polyline
								points={`${sx.toFixed(1)},${sy.toFixed(1)} ${(sx + (a.side === "right" ? 12 : -12)).toFixed(1)},${a.ly.toFixed(1)} ${ex},${a.ly.toFixed(1)}`}
								fill="none"
								stroke={a.slice.color}
								strokeWidth="1"
								opacity="0.82"
							/>
							<circle cx={sx} cy={sy} r="2.2" fill={a.slice.color} />
							<text x={tx} y={a.ly - 5} textAnchor={anchor} fontSize="9.2" fill="var(--dv-text)">
								{a.slice.label}
							</text>
							<text
								x={tx}
								y={a.ly + 8}
								textAnchor={anchor}
								fontSize="9.5"
								fontWeight="700"
								fill={a.slice.color}
								className="dv-num"
							>
								{a.pct}%
							</text>
							<text x={tx} y={a.ly + 19} textAnchor={anchor} fontSize="7.5" fill="var(--dv-muted)" className="dv-num">
								{a.slice.value.toLocaleString()} {a.slice.unit}
							</text>
						</g>
					);
				})}
			</svg>
		</div>
	);
}

/* ======================== 2. 重点产品单耗标杆（带绿色准入竖线） ======================== */
export interface BenchmarkBarItem {
	id: string;
	name: string;
	actual: number;
	benchmark: number;
	max: number;
}

export function BenchmarkBarList({
	items,
	selectedId,
	onSelect,
}: {
	items: readonly BenchmarkBarItem[];
	selectedId?: string;
	onSelect?: (id: string) => void;
}) {
	return (
		<div className="flex h-full flex-col justify-between gap-1.5">
			<div className="flex items-center justify-end gap-3 text-[9px] text-[var(--dv-muted)]">
				<span className="inline-flex items-center gap-1">
					<span className="h-2 w-2 rounded-xs" style={{ backgroundColor: "var(--dv-accent)" }} />
					实测
				</span>
				<span className="inline-flex items-center gap-1">
					<span className="h-2.5 w-0.5" style={{ backgroundColor: "var(--dv-green)" }} />
					准入标杆
				</span>
			</div>
			<div className="flex flex-1 flex-col justify-around gap-1">
				{items.map((item) => {
					const pct = Math.min(100, (item.actual / item.max) * 100);
					const bmPct = Math.min(100, (item.benchmark / item.max) * 100);
					const over = item.actual > item.benchmark;
					const active = selectedId === item.id;
					return (
						<button
							key={item.id}
							type="button"
							onClick={() => onSelect?.(item.id)}
							className="flex w-full cursor-pointer items-center gap-2 px-1.5 py-1 text-left transition-colors"
							style={{
								backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "transparent",
								borderLeft: active ? "2px solid var(--dv-accent)" : "2px solid transparent",
							}}
						>
							<span className="dv-mono w-[68px] shrink-0 truncate text-[9.5px] text-[var(--dv-text)]">{item.name}</span>
							<div className="relative h-2.5 flex-1 bg-[rgba(var(--dv-accent-rgb),0.1)]">
								<div
									className="h-full transition-[width] duration-500"
									style={{
										width: `${pct}%`,
										background: over
											? "linear-gradient(90deg, var(--dv-accent-2), var(--dv-warn))"
											: "linear-gradient(90deg, #0ea5e9, var(--dv-accent))",
										boxShadow: "0 0 8px rgba(var(--dv-accent-rgb), 0.3)",
									}}
								/>
								<span
									aria-hidden="true"
									className="absolute -top-0.5 -bottom-0.5 w-[2px]"
									style={{
										left: `${bmPct}%`,
										backgroundColor: "var(--dv-green)",
										boxShadow: "0 0 6px var(--dv-green)",
									}}
								/>
							</div>
							<span className="dv-num w-[34px] shrink-0 text-right text-[10px] font-semibold text-[var(--dv-text)]">
								{item.actual.toFixed(2)}
							</span>
						</button>
					);
				})}
			</div>
			<div className="dv-mono flex justify-between pl-[76px] pr-[40px] text-[8.5px] text-[var(--dv-muted)]">
				<span>0</span>
				<span>2.0</span>
				<span>4.0</span>
				<span>6.0</span>
				<span>8.0 tce/t</span>
			</div>
		</div>
	);
}

/* ======================== 3. 双柱对比柱状图（本期 vs 同期 + 同比箭头） ======================== */
export interface GroupedColumnItem {
	label: string;
	current: number;
	previous: number;
	deltaPct: number;
}

export function GroupedColumnChart({ items }: { items: readonly GroupedColumnItem[] }) {
	const maxVal = Math.max(10, ...items.flatMap((i) => [i.current, i.previous])) * 1.18;
	return (
		<div className="flex h-full flex-col justify-between gap-1.5">
			<div className="flex items-center justify-end gap-3 text-[9px] text-[var(--dv-muted)]">
				<span className="inline-flex items-center gap-1">
					<span className="h-2 w-2" style={{ backgroundColor: "var(--dv-accent)" }} />
					本期
				</span>
				<span className="inline-flex items-center gap-1">
					<span className="h-2 w-2" style={{ backgroundColor: "rgba(var(--dv-accent-rgb), 0.34)" }} />
					同期
				</span>
			</div>
			<div className="grid min-h-[108px] flex-1 grid-cols-6 items-end gap-2 border-b border-[var(--dv-line)] px-1 pb-1">
				{items.map((item) => {
					const hCur = Math.max(6, (item.current / maxVal) * 100);
					const hPrev = Math.max(6, (item.previous / maxVal) * 100);
					const isDrop = item.deltaPct < 0;
					return (
						<div key={item.label} className="flex h-full flex-col items-center justify-end gap-1">
							<span
								className="dv-num text-[8.5px] font-semibold"
								style={{ color: isDrop ? "var(--dv-green)" : "var(--dv-accent)" }}
							>
								{item.deltaPct > 0 ? `+${item.deltaPct}%` : `${item.deltaPct}%`}
							</span>
							<div className="flex h-full w-full items-end justify-center gap-1">
								<div
									className="w-[42%] max-w-[14px] transition-[height] duration-500"
									style={{
										height: `${hPrev}%`,
										background: "linear-gradient(180deg, rgba(142,188,232,0.55) 0%, rgba(56,178,255,0.14) 100%)",
									}}
								/>
								<div
									className="relative w-[42%] max-w-[14px] transition-[height] duration-500"
									style={{
										height: `${hCur}%`,
										background: isDrop
											? "linear-gradient(180deg, var(--dv-green) 0%, rgba(16,229,160,0.18) 100%)"
											: "linear-gradient(180deg, var(--dv-accent) 0%, rgba(0,216,255,0.18) 100%)",
										borderTop: `2px solid ${isDrop ? "var(--dv-green)" : "#a8f3ff"}`,
									}}
								/>
							</div>
						</div>
					);
				})}
			</div>
			<div className="grid grid-cols-6 gap-2 px-1 text-center text-[9.5px] text-[var(--dv-muted)]">
				{items.map((item) => (
					<span key={`lbl-${item.label}`}>{item.label}</span>
				))}
			</div>
		</div>
	);
}

/* ======================== 4. 柳杉风格 22 格 LED 分段颗粒条 ======================== */
export interface SegmentedBarItem {
	id: string;
	code: string;
	name: string;
	pct: number;
	warn?: boolean;
}

const LED_SLOTS = Array.from({ length: 20 }, (_, i) => `led-${i}`);

export function SegmentedLedBars({ items }: { items: readonly SegmentedBarItem[] }) {
	return (
		<div className="flex h-full flex-col justify-around gap-1.5">
			{items.map((item) => {
				const litCount = Math.round((Math.max(0, Math.min(100, item.pct)) / 100) * LED_SLOTS.length);
				const color = item.warn ? "var(--dv-warn)" : "var(--dv-accent)";
				return (
					<div key={item.id} className="flex items-center gap-2">
						<span className="dv-mono w-4 shrink-0 text-[9px] text-[var(--dv-accent)]/70">{item.code}</span>
						<span className="w-[82px] shrink-0 truncate text-[10px] text-[var(--dv-text)]">{item.name}</span>
						<div className="flex flex-1 items-center gap-[2.5px]">
							{LED_SLOTS.map((slot, idx) => {
								const lit = idx < litCount;
								return (
									<span
										key={slot}
										className="h-2.5 flex-1 transition-colors duration-300"
										style={{
											backgroundColor: lit ? color : "rgba(var(--dv-accent-rgb), 0.12)",
											opacity: lit ? 0.55 + (idx / LED_SLOTS.length) * 0.45 : 1,
											boxShadow: lit && idx >= litCount - 2 ? `0 0 6px ${color}` : "none",
										}}
									/>
								);
							})}
						</div>
						<span className="dv-num w-8 shrink-0 text-right text-[10px] font-semibold" style={{ color }}>
							{Math.round(item.pct)}%
						</span>
					</div>
				);
			})}
		</div>
	);
}

/* ======================== 5. 游标标尺履约进度条（MOD-06） ======================== */
export interface SliderGaugeItem {
	id: string;
	badge: string;
	label: string;
	valueText: string;
	pct: number;
	tone: "accent" | "green" | "warn";
}

export function SliderGaugeList({ items }: { items: readonly SliderGaugeItem[] }) {
	return (
		<div className="flex h-full flex-col justify-around gap-2">
			{items.map((item) => {
				const color =
					item.tone === "green" ? "var(--dv-green)" : item.tone === "warn" ? "var(--dv-warn)" : "var(--dv-accent)";
				const clamped = Math.max(4, Math.min(98, item.pct));
				return (
					<div key={item.id} className="space-y-1">
						<div className="flex items-center justify-between gap-2 text-[10px]">
							<div className="flex min-w-0 items-center gap-1.5">
								<span
									className="dv-mono shrink-0 border px-1 py-0 text-[8px]"
									style={{ borderColor: `${color}66`, color }}
								>
									{item.badge}
								</span>
								<span className="truncate text-[var(--dv-text)]">{item.label}</span>
							</div>
							<span className="dv-num shrink-0 font-semibold" style={{ color }}>
								{item.valueText}
							</span>
						</div>
						<div className="relative h-1.5 w-full bg-[rgba(var(--dv-accent-rgb),0.12)]">
							<div
								className="h-full transition-[width] duration-500"
								style={{ width: `${clamped}%`, backgroundColor: color, boxShadow: `0 0 8px ${color}66` }}
							/>
							<span
								aria-hidden="true"
								className="absolute top-1/2 h-3 w-1 -translate-x-1/2 -translate-y-1/2 bg-white"
								style={{ left: `${clamped}%`, boxShadow: `0 0 6px ${color}` }}
							/>
						</div>
					</div>
				);
			})}
		</div>
	);
}

/* ======================== 6. 柳杉风格 60 格放射刻度发光大圆环 ======================== */
const RADIAL_TICKS = Array.from({ length: 48 }, (_, i) => i);

export function RadialTickGauge({
	value,
	label,
	delta,
	subLabel,
}: {
	value: number;
	label: string;
	delta: string;
	subLabel: string;
}) {
	const clamped = Math.max(0, Math.min(100, value));
	const litCount = Math.round((clamped / 100) * RADIAL_TICKS.length);

	return (
		<div className="flex h-full items-center justify-center gap-5">
			<div className="relative h-[148px] w-[148px] shrink-0">
				<svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
					<circle
						cx="80"
						cy="80"
						r="72"
						fill="none"
						stroke="rgba(var(--dv-accent-rgb), 0.16)"
						strokeWidth="1"
						strokeDasharray="3 5"
					/>
					{RADIAL_TICKS.map((idx) => {
						const deg = (idx / RADIAL_TICKS.length) * 360 - 90;
						const rad = (deg * Math.PI) / 180;
						const x1 = 80 + Math.cos(rad) * 56;
						const y1 = 80 + Math.sin(rad) * 56;
						const x2 = 80 + Math.cos(rad) * 65;
						const y2 = 80 + Math.sin(rad) * 65;
						const lit = idx < litCount;
						return (
							<line
								key={`rt-${idx}`}
								x1={x1}
								y1={y1}
								x2={x2}
								y2={y2}
								stroke={lit ? "var(--dv-accent)" : "rgba(var(--dv-accent-rgb), 0.18)"}
								strokeWidth={lit ? "2.6" : "1.8"}
								strokeLinecap="round"
							/>
						);
					})}
					<circle
						cx="80"
						cy="80"
						r="46"
						fill="rgba(var(--dv-accent-rgb), 0.06)"
						stroke="rgba(var(--dv-accent-rgb), 0.34)"
						strokeWidth="1"
					/>
				</svg>
				<div className="absolute inset-0 flex flex-col items-center justify-center">
					<span className="dv-num text-[26px] font-bold leading-none text-[var(--dv-text)]">{clamped.toFixed(1)}%</span>
					<span className="mt-1 text-[9.5px] text-[var(--dv-muted)]">{label}</span>
					<span className="dv-num mt-1 border border-[var(--dv-accent)]/35 bg-[rgba(var(--dv-accent-rgb),0.12)] px-1.5 py-0 text-[8.5px] font-semibold text-[var(--dv-accent)]">
						{delta}
					</span>
				</div>
			</div>
			<div className="hidden flex-col gap-2 text-[10.5px] sm:flex">
				<div className="border-l-2 border-[var(--dv-accent)] pl-2.5">
					<p className="text-[9.5px] text-[var(--dv-muted)]">集群健康评估</p>
					<p className="dv-num mt-0.5 text-[14px] font-bold text-[var(--dv-green)]">{subLabel}</p>
				</div>
				<div className="border-l-2 border-[var(--dv-accent-2)] pl-2.5">
					<p className="text-[9.5px] text-[var(--dv-muted)]">KV 缓存命中率</p>
					<p className="dv-num mt-0.5 text-[14px] font-bold text-[var(--dv-text)]">86.4%</p>
				</div>
				<div className="border-l-2 border-[var(--dv-warn)] pl-2.5">
					<p className="text-[9.5px] text-[var(--dv-muted)]">待调度推理请求</p>
					<p className="dv-num mt-0.5 text-[14px] font-bold text-[var(--dv-warn)]">12</p>
				</div>
			</div>
		</div>
	);
}

/* ======================== 7. 双色发光面积趋势曲线 ======================== */
export function GlowingWaveAreaChart({
	value,
	unit,
	delta,
	points,
	labels,
}: {
	value: string;
	unit: string;
	delta: string;
	points: readonly number[];
	labels?: readonly string[];
}) {
	const gradId = useId().replace(/:/g, "");
	const lineId = useId().replace(/:/g, "");
	const width = 320;
	const height = 104;
	const padL = 24;
	const padR = 8;
	const padT = 10;
	const padB = 18;
	const plotW = width - padL - padR;
	const plotH = height - padT - padB;
	const maxVal = Math.max(10, ...points) * 1.18;

	const coords = points.map((v, i) => ({
		x: padL + (i / Math.max(1, points.length - 1)) * plotW,
		y: padT + plotH - (v / maxVal) * plotH,
	}));
	const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
	const lastPt = coords[coords.length - 1] ?? { x: padL, y: padT + plotH };
	const firstPt = coords[0] ?? { x: padL, y: padT + plotH };
	const areaPath = `${linePath} L${lastPt.x.toFixed(1)},${(padT + plotH).toFixed(1)} L${firstPt.x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
	const tickLabels = labels ?? ["01", "04", "07", "10", "12"];

	return (
		<div className="flex h-full min-h-0 flex-col justify-between gap-1.5">
			<div className="flex items-baseline justify-between gap-2">
				<div className="flex items-baseline gap-1.5">
					<span className="dv-num text-[22px] font-bold leading-none text-[var(--dv-text)]">{value}</span>
					<span className="text-[10px] text-[var(--dv-muted)]">{unit}</span>
				</div>
				<span className="dv-num border border-[var(--dv-accent)]/40 bg-[rgba(var(--dv-accent-rgb),0.12)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--dv-accent)]">
					{delta}
				</span>
			</div>
			<svg
				viewBox={`0 0 ${width} ${height}`}
				className="min-h-[84px] w-full flex-1"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<defs>
					<linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="var(--dv-accent)" stopOpacity="0.46" />
						<stop offset="70%" stopColor="var(--dv-accent-2)" stopOpacity="0.14" />
						<stop offset="100%" stopColor="var(--dv-accent-2)" stopOpacity="0.01" />
					</linearGradient>
					<linearGradient id={lineId} x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor="var(--dv-accent-2)" />
						<stop offset="100%" stopColor="var(--dv-accent)" />
					</linearGradient>
				</defs>
				{[0, 0.5, 1].map((ratio) => {
					const y = padT + plotH * ratio;
					return (
						<g key={ratio}>
							<line
								x1={padL}
								y1={y}
								x2={width - padR}
								y2={y}
								stroke="rgba(var(--dv-accent-rgb), 0.14)"
								strokeDasharray={ratio === 1 ? undefined : "3 3"}
							/>
							<text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8" fill="var(--dv-muted)">
								{Math.round(maxVal * (1 - ratio))}
							</text>
						</g>
					);
				})}
				<path d={areaPath} fill={`url(#${gradId})`} />
				<path d={linePath} fill="none" stroke={`url(#${lineId})`} strokeWidth="2.1" strokeLinejoin="round" />
				{coords.map((p, i) => (
					<circle
						key={`pt-${tickLabels[i % tickLabels.length]}-${Math.round(p.x)}`}
						cx={p.x}
						cy={p.y}
						r="1.8"
						fill="var(--dv-accent)"
						opacity="0.68"
					/>
				))}
				<circle cx={lastPt.x} cy={lastPt.y} r="3.6" fill="#fff" />
				<circle cx={lastPt.x} cy={lastPt.y} r="7.5" fill="rgba(var(--dv-accent-rgb), 0.34)" />
				{tickLabels.map((lbl, idx) => (
					<text
						key={lbl}
						x={padL + (idx / Math.max(1, tickLabels.length - 1)) * plotW}
						y={height - 3}
						textAnchor="middle"
						fontSize="8"
						fill="var(--dv-muted)"
					>
						{lbl}
					</text>
				))}
			</svg>
		</div>
	);
}
