import { useId, useState } from "react";

const GPU_SLOT_IDS = Array.from({ length: 32 }, (_, i) => `gpu-slot-${String(i).padStart(2, "0")}`);

interface EnergyAreaChartProps {
	value: string;
	unit: string;
	delta: string;
	points: readonly number[];
	labels?: readonly string[];
	peakNote?: string;
}

/**
 * 复刻 aether-dv-ui 经典「园区用电趋势」双色发光面积曲线图：
 * 顶部大号 tabular-nums 指标 + 涨跌胶囊 + 渐变面积发光折线。
 */
export function EnergyAreaChart({ value, unit, delta, points, labels, peakNote }: EnergyAreaChartProps) {
	const gradId = useId().replace(/:/g, "");
	const lineId = useId().replace(/:/g, "");
	const width = 320;
	const height = 108;
	const padL = 24;
	const padR = 8;
	const padT = 10;
	const padB = 20;
	const plotW = width - padL - padR;
	const plotH = height - padT - padB;
	const maxVal = Math.max(100, ...points) * 1.12;
	const minVal = 0;

	const coords = points.map((v, i) => {
		const x = padL + (i / Math.max(1, points.length - 1)) * plotW;
		const y = padT + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
		return { x, y, v };
	});

	const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
	const lastPt = coords[coords.length - 1] ?? { x: padL, y: padT + plotH };
	const firstPt = coords[0] ?? { x: padL, y: padT + plotH };
	const areaPath = `${linePath} L${lastPt.x.toFixed(1)},${(padT + plotH).toFixed(1)} L${firstPt.x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

	const tickLabels = labels ?? ["01", "04", "07", "10", "12"];

	return (
		<div className="flex h-full min-h-0 flex-col justify-between gap-2">
			<div className="flex items-baseline justify-between gap-2">
				<div className="flex items-baseline gap-1.5">
					<span className="text-[22px] font-bold leading-none tracking-[0.02em] text-[var(--dv-text)] tabular-nums">
						{value}
					</span>
					<span className="text-[10px] text-[var(--dv-muted)]">{unit}</span>
				</div>
				<span
					className="inline-flex items-center border px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums"
					style={{
						borderColor: "var(--dv-line-strong)",
						color: delta.startsWith("-") ? "var(--dv-warn)" : "var(--dv-accent)",
						backgroundColor: "rgba(var(--dv-accent-rgb), 0.1)",
					}}
				>
					{delta}
				</span>
			</div>

			<svg
				viewBox={`0 0 ${width} ${height}`}
				className="min-h-[92px] w-full flex-1"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<defs>
					<linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="var(--dv-accent)" stopOpacity="0.45" />
						<stop offset="65%" stopColor="var(--dv-accent-2)" stopOpacity="0.16" />
						<stop offset="100%" stopColor="var(--dv-accent-2)" stopOpacity="0.01" />
					</linearGradient>
					<linearGradient id={lineId} x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor="var(--dv-accent-2)" />
						<stop offset="100%" stopColor="var(--dv-accent)" />
					</linearGradient>
				</defs>

				{/* 水平基线参考格 */}
				{[0, 0.5, 1].map((ratio) => {
					const y = padT + plotH * ratio;
					const tickVal = Math.round(maxVal * (1 - ratio));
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
								{tickVal}
							</text>
						</g>
					);
				})}

				<path d={areaPath} fill={`url(#${gradId})`} />
				<path d={linePath} fill="none" stroke={`url(#${lineId})`} strokeWidth="2.1" strokeLinejoin="round" />

				<circle cx={lastPt.x} cy={lastPt.y} r="3.4" fill="var(--dv-accent)" />
				<circle cx={lastPt.x} cy={lastPt.y} r="7" fill="rgba(var(--dv-accent-rgb), 0.24)" />

				{/* X 轴刻度 */}
				{tickLabels.map((lbl, idx) => {
					const x = padL + (idx / Math.max(1, tickLabels.length - 1)) * plotW;
					return (
						<text key={lbl} x={x} y={height - 4} textAnchor="middle" fontSize="8" fill="var(--dv-muted)">
							{lbl}
						</text>
					);
				})}
			</svg>

			{peakNote ? (
				<div className="flex items-center justify-between text-[9.5px] text-[var(--dv-muted)]">
					<span>双色发光趋势</span>
					<span className="tabular-nums">{peakNote}</span>
				</div>
			) : null}
		</div>
	);
}

export interface LoadBarItem {
	id: string;
	name: string;
	value: number;
	max: number;
	unit: string;
	warn?: boolean;
}

/** 横向发光负荷条 */
export function HorizontalLoadBars({ items }: { items: readonly LoadBarItem[] }) {
	return (
		<div className="flex h-full flex-col justify-center gap-2.5">
			{items.map((item) => {
				const pct = Math.max(2, Math.min(100, (item.value / Math.max(1, item.max)) * 100));
				return (
					<div key={item.id} className="space-y-1">
						<div className="flex items-center justify-between text-[10px]">
							<span className="truncate text-[var(--dv-text)]">{item.name}</span>
							<span
								className="shrink-0 tabular-nums"
								style={{ color: item.warn ? "var(--dv-warn)" : "var(--dv-accent)" }}
							>
								{item.value} {item.unit} ({Math.round(pct)}%)
							</span>
						</div>
						<div className="h-2 w-full overflow-hidden bg-[rgba(var(--dv-accent-rgb),0.1)]">
							<div
								className="h-full transition-[width] duration-500"
								style={{
									width: `${pct}%`,
									background: item.warn
										? "linear-gradient(90deg, var(--dv-warn), var(--dv-danger))"
										: "linear-gradient(90deg, var(--dv-accent-2), var(--dv-accent))",
									boxShadow: item.warn ? "none" : "0 0 10px rgba(var(--dv-accent-rgb), 0.35)",
								}}
							/>
						</div>
					</div>
				);
			})}
		</div>
	);
}

export interface RingGaugeItem {
	id: string;
	label: string;
	value: number;
	sub?: string;
	warn?: boolean;
}

/** 3 枚并排发光环形仪表矩阵 */
export function RingGaugeMatrix({ items }: { items: readonly RingGaugeItem[] }) {
	const r = 24;
	const c = 2 * Math.PI * r;
	return (
		<div className="grid h-full grid-cols-3 items-center gap-2">
			{items.map((item) => {
				const pct = Math.max(0, Math.min(100, item.value));
				const offset = c * (1 - pct / 100);
				const color = item.warn ? "var(--dv-warn)" : "var(--dv-accent)";
				return (
					<div key={item.id} className="flex flex-col items-center gap-1 text-center">
						<div className="relative h-16 w-16">
							<svg viewBox="0 0 60 60" className="h-full w-full -rotate-90" aria-hidden="true">
								<circle cx="30" cy="30" r={r} fill="none" stroke="rgba(var(--dv-accent-rgb), 0.14)" strokeWidth="4.5" />
								<circle
									cx="30"
									cy="30"
									r={r}
									fill="none"
									stroke={color}
									strokeWidth="4.5"
									strokeLinecap="round"
									strokeDasharray={c}
									strokeDashoffset={offset}
									style={{ transition: "stroke-dashoffset 0.55s ease" }}
								/>
							</svg>
							<span className="absolute inset-0 flex items-center justify-center text-[12px] font-bold text-[var(--dv-text)] tabular-nums">
								{Math.round(pct)}%
							</span>
						</div>
						<span className="text-[10px] text-[var(--dv-text)]">{item.label}</span>
						{item.sub ? <span className="text-[8.5px] text-[var(--dv-muted)]">{item.sub}</span> : null}
					</div>
				);
			})}
		</div>
	);
}

export interface MixBarDatum {
	label: string;
	primary: number;
	secondary: number;
}

/** 双色能源 / Token 分布发光柱图 */
export function StackedBarMixChart({
	data,
	primaryLabel,
	secondaryLabel,
}: {
	data: readonly MixBarDatum[];
	primaryLabel: string;
	secondaryLabel: string;
}) {
	const maxSum = Math.max(10, ...data.map((d) => d.primary + d.secondary));
	return (
		<div className="flex h-full flex-col justify-between gap-2">
			<div className="flex items-center justify-end gap-3 text-[9px] text-[var(--dv-muted)]">
				<span className="inline-flex items-center gap-1">
					<span className="h-2 w-2" style={{ backgroundColor: "var(--dv-accent)" }} />
					{primaryLabel}
				</span>
				<span className="inline-flex items-center gap-1">
					<span className="h-2 w-2" style={{ backgroundColor: "var(--dv-accent-2)" }} />
					{secondaryLabel}
				</span>
			</div>
			<div className="grid min-h-[96px] flex-1 grid-cols-6 items-end gap-2 pt-1">
				{data.map((d) => {
					const h1 = Math.max(4, (d.primary / maxSum) * 100);
					const h2 = Math.max(4, (d.secondary / maxSum) * 100);
					return (
						<div key={d.label} className="flex h-full flex-col items-center justify-end gap-1">
							<div className="flex w-full max-w-[26px] flex-1 flex-col justify-end gap-0.5">
								<div
									className="w-full transition-[height] duration-500"
									style={{ height: `${h2}%`, backgroundColor: "var(--dv-accent-2)", opacity: 0.72 }}
								/>
								<div
									className="w-full transition-[height] duration-500"
									style={{ height: `${h1}%`, backgroundColor: "var(--dv-accent)" }}
								/>
							</div>
							<span className="text-[9px] text-[var(--dv-muted)] tabular-nums">{d.label}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

/** 32 节点 GPU 算力热力块矩阵（支持悬停读取单卡利用率和温度） */
export function ClusterHeatmapGrid({ loads }: { loads: readonly number[] }) {
	const [hoverIdx, setHoverIdx] = useState<number | null>(null);
	const activeLoad = hoverIdx !== null ? (loads[hoverIdx] ?? 0) : null;

	return (
		<div className="flex h-full flex-col justify-between gap-2">
			<div className="grid flex-1 grid-cols-8 gap-1.5">
				{GPU_SLOT_IDS.map((slotId, idx) => {
					const val = loads[idx] ?? 0;
					const pct = Math.max(0, Math.min(100, val));
					const hot = pct >= 85;
					const bg = hot ? "var(--dv-warn)" : `rgba(var(--dv-accent-rgb), ${(0.14 + (pct / 100) * 0.78).toFixed(2)})`;
					return (
						<button
							key={slotId}
							type="button"
							onPointerEnter={() => setHoverIdx(idx)}
							onPointerLeave={() => setHoverIdx(null)}
							title={`GPU-${String(idx).padStart(2, "0")} · ${Math.round(pct)}%`}
							aria-label={`GPU ${idx} 利用率 ${Math.round(pct)}%`}
							className="h-full min-h-[22px] w-full cursor-pointer border transition-transform hover:scale-105"
							style={{
								backgroundColor: bg,
								borderColor: hoverIdx === idx ? "var(--dv-text)" : "rgba(var(--dv-accent-rgb), 0.25)",
							}}
						/>
					);
				})}
			</div>
			<div className="flex items-center justify-between text-[9.5px] text-[var(--dv-muted)] tabular-nums">
				<span>32×H200 NVLink 热力阵列</span>
				<span>
					{hoverIdx !== null && activeLoad !== null
						? `GPU-${String(hoverIdx).padStart(2, "0")} · ${Math.round(activeLoad)}% · ${Math.round(46 + activeLoad * 0.36)}℃`
						: "悬停单元格查看单卡温度"}
				</span>
			</div>
		</div>
	);
}
