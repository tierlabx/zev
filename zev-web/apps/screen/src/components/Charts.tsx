import type { TelemetrySnapshot } from "../data/useTelemetry";

const SEG_SLOTS = Array.from({ length: 32 }, (_, i) => ({ id: `seg-${i}`, idx: i }));
const GPU_SLOTS = Array.from({ length: 28 }, (_, i) => ({ id: `gpu-${i}`, idx: i }));
const GAUGE_SLOTS = Array.from({ length: 10 }, (_, i) => ({ id: `g-${i}`, pct: (i + 1) * 10 }));
const CPU_LAYER_IDS = ["l3", "l2", "l1", "l0"] as const;
const NET_LAYER_IDS = ["n2", "n1", "n0"] as const;

function pointsToPath(values: number[], width: number, height: number): string {
	if (values.length === 0) return "";
	const step = width / Math.max(1, values.length - 1);
	return values
		.map((val, idx) => {
			const x = idx * step;
			const y = height - (Math.max(0, Math.min(100, val)) / 100) * (height - 8) - 4;
			return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(" ");
}

/** CPU 多层等高线波形（复刻原图 contours · load 0-100%） */
export function CpuContoursChart({ cpu }: { cpu: TelemetrySnapshot["cpu"] }) {
	const w = 260;
	const h = 86;
	const latest = cpu.layers[0]?.at(-1) ?? cpu.load;
	const lastY = h - (Math.max(0, Math.min(100, latest)) / 100) * (h - 8) - 4;
	const orderedLayers = cpu.layers.slice().reverse();

	return (
		<div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
			<div className="flex items-baseline justify-between gap-2">
				<div className="flex items-baseline gap-2">
					<span className="text-[22px] font-semibold leading-none text-[var(--dv-text)] tabular-nums">{cpu.load}%</span>
					<span className="text-[10px] text-[var(--dv-muted)]">load</span>
				</div>
				<div className="text-[11px] text-[var(--dv-muted)] tabular-nums">
					temp <span className="font-medium text-[var(--dv-text)]">{cpu.temp} °C</span>
				</div>
			</div>

			<div className="relative flex min-h-0 flex-1 items-center gap-1.5">
				<svg
					viewBox={`0 0 ${w} ${h}`}
					className="h-full min-h-[70px] w-full overflow-visible"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					{[0, 0.5, 1].map((r) => (
						<line
							key={`grid-${r}`}
							x1="0"
							y1={r * (h - 8) + 4}
							x2={w}
							y2={r * (h - 8) + 4}
							stroke="var(--dv-accent)"
							strokeOpacity="0.1"
							strokeDasharray="2 3"
						/>
					))}
					{CPU_LAYER_IDS.map((layerId, pos) => {
						const layer = orderedLayers[pos];
						if (!layer) return null;
						const isTop = pos === orderedLayers.length - 1;
						return (
							<path
								key={layerId}
								d={pointsToPath(layer, w, h)}
								fill="none"
								stroke="var(--dv-accent)"
								strokeWidth={isTop ? 1.5 : 0.85}
								strokeOpacity={isTop ? 0.96 : 0.14 + pos * 0.12}
							/>
						);
					})}
					<circle cx={w} cy={lastY} r="3" fill="var(--dv-accent)" />
					<circle cx={w} cy={lastY} r="6.5" fill="var(--dv-accent)" opacity="0.22" />
				</svg>
				<div className="flex h-full flex-col justify-between py-0.5 text-[8.5px] text-[var(--dv-muted)] tabular-nums">
					<span>100%</span>
					<span>50%</span>
					<span>0%</span>
				</div>
			</div>

			<div className="flex items-center justify-between border-t border-[var(--dv-line)] pt-1 text-[9px] text-[var(--dv-muted)] tabular-nums">
				<span>-45s · -30s · -15s · now</span>
				<span>
					avg <b className="font-medium text-[var(--dv-text)]">{cpu.avg}%</b> · peak{" "}
					<b className="font-medium text-[var(--dv-text)]">{cpu.peak}%</b>
				</span>
			</div>
		</div>
	);
}

/** RAM 储备环 + 64 格 Memory Bank 矩阵 + SWAP 条（复刻原图 reserve ring · memory bank） */
export function RamBankGauge({ ram }: { ram: TelemetrySnapshot["ram"] }) {
	const segments = SEG_SLOTS.length;
	const activeSegments = Math.round((ram.percent / 100) * segments);
	const cx = 42;
	const cy = 42;
	const r = 31;

	return (
		<div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
			<div className="flex items-baseline justify-between gap-2">
				<span className="text-[20px] font-semibold leading-none text-[var(--dv-text)] tabular-nums">
					{ram.usedGib.toFixed(1)} GiB
				</span>
				<span className="text-[11px] text-[var(--dv-muted)] tabular-nums">{ram.freeGib.toFixed(1)} GiB free</span>
			</div>

			<div className="flex items-center gap-3">
				{/* 左侧分段环形仪表 */}
				<div className="relative h-[84px] w-[84px] shrink-0">
					<svg viewBox="0 0 84 84" className="h-full w-full" aria-hidden="true">
						{SEG_SLOTS.map((slot) => {
							const a = (slot.idx / segments) * Math.PI * 2 - Math.PI / 2;
							const x1 = cx + Math.cos(a) * (r - 5);
							const y1 = cy + Math.sin(a) * (r - 5);
							const x2 = cx + Math.cos(a) * (r + 5);
							const y2 = cy + Math.sin(a) * (r + 5);
							const lit = slot.idx < activeSegments;
							return (
								<line
									key={slot.id}
									x1={x1}
									y1={y1}
									x2={x2}
									y2={y2}
									stroke="var(--dv-accent)"
									strokeOpacity={lit ? 0.92 : 0.16}
									strokeWidth="2.4"
								/>
							);
						})}
					</svg>
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
						<span className="text-[14px] font-semibold leading-none text-[var(--dv-text)] tabular-nums">
							{ram.percent}%
						</span>
						<span className="mt-0.5 text-[8px] tracking-[0.08em] text-[var(--dv-muted)] uppercase">used</span>
					</div>
				</div>

				{/* 右侧 64 格 Memory Bank 块矩阵 */}
				<div className="flex min-w-0 flex-1 flex-col gap-1.5">
					<div className="flex items-center justify-between text-[8.5px] tracking-[0.08em] text-[var(--dv-muted)] uppercase">
						<span>MEMORY BANK</span>
						<span className="tabular-nums">64 × 512 MiB</span>
					</div>
					<div className="grid grid-cols-16 gap-[2px]">
						{ram.blocks.map((block) => (
							<span
								key={block.id}
								className="h-[8px] w-full rounded-[1px]"
								style={{
									backgroundColor:
										block.state === "active"
											? "var(--dv-accent)"
											: block.state === "cache"
												? "rgba(var(--dv-accent-rgb), 0.36)"
												: "rgba(var(--dv-accent-rgb), 0.1)",
								}}
							/>
						))}
					</div>
					<div className="flex items-center justify-between text-[8.5px] text-[var(--dv-muted)] tabular-nums">
						<span>active {ram.activeGib.toFixed(1)}G</span>
						<span>cache {ram.cacheGib.toFixed(1)}G</span>
					</div>
					{/* SWAP 微型进度条 */}
					<div className="flex items-center gap-2 text-[8.5px] text-[var(--dv-muted)] tabular-nums">
						<span>SWAP</span>
						<div className="h-[4px] flex-1 bg-[rgba(var(--dv-accent-rgb),0.12)]">
							<div
								className="h-full bg-[var(--dv-accent)]"
								style={{ width: `${Math.min(100, (ram.swapUsed / ram.swapTotal) * 100)}%` }}
							/>
						</div>
						<span>
							{ram.swapUsed.toFixed(1)}/{ram.swapTotal}G
						</span>
					</div>
				</div>
			</div>

			<div className="flex items-center justify-between border-t border-[var(--dv-line)] pt-1 text-[9px] text-[var(--dv-muted)] tabular-nums">
				<span>reserve ring · memory bank</span>
				<span>buffers {ram.buffersGib.toFixed(1)} GiB</span>
			</div>
		</div>
	);
}

/** GPU 28 列柱状 + Peak-Hold 峰值衰减横线 + VRAM/POWER 微计量（复刻原图 peak-hold · gauges） */
export function GpuPeakHoldChart({ gpu }: { gpu: TelemetrySnapshot["gpu"] }) {
	const vramPct = Math.min(100, (gpu.vramUsed / gpu.vramTotal) * 100);
	const powerPct = Math.min(100, (gpu.powerUsed / gpu.powerCap) * 100);

	return (
		<div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
			<div className="flex items-baseline justify-between gap-2">
				<div className="flex items-baseline gap-2">
					<span className="text-[22px] font-semibold leading-none text-[var(--dv-text)] tabular-nums">{gpu.load}%</span>
					<span className="text-[10px] text-[var(--dv-muted)]">load</span>
				</div>
				<div className="text-[11px] text-[var(--dv-muted)] tabular-nums">
					temp <span className="font-medium text-[var(--dv-text)]">{gpu.temp} °C</span>
				</div>
			</div>

			<div className="flex min-h-[70px] flex-1 items-stretch gap-3">
				{/* 28 列带 Peak-Hold 的核心负载柱图 */}
				<div className="flex min-w-0 flex-1 items-end gap-[2px] border-b border-[var(--dv-line)] pb-0.5">
					{GPU_SLOTS.map((slot) => {
						const val = gpu.bars[slot.idx] ?? 0;
						const peak = gpu.peaks[slot.idx] ?? val;
						return (
							<div key={slot.id} className="relative h-full flex-1">
								<span
									className="absolute inset-x-0 h-[1.5px] bg-[var(--dv-text)] transition-[bottom] duration-300"
									style={{ bottom: `${peak}%`, opacity: 0.9 }}
								/>
								<span
									className="absolute inset-x-0 bottom-0 bg-[var(--dv-accent)] transition-[height] duration-300"
									style={{ height: `${val}%`, opacity: 0.42 + (val / 100) * 0.48 }}
								/>
							</div>
						);
					})}
				</div>

				{/* 右侧 VRAM / POWER 水平网格条 */}
				<div className="flex w-[88px] shrink-0 flex-col justify-center gap-2 text-[8.5px] text-[var(--dv-muted)] tabular-nums">
					<div className="space-y-1">
						<div className="flex justify-between">
							<span>VRAM</span>
							<span className="text-[var(--dv-text)]">
								{gpu.vramUsed}/{gpu.vramTotal}G
							</span>
						</div>
						<div className="grid grid-cols-10 gap-[2px]">
							{GAUGE_SLOTS.map((slot) => (
								<span
									key={`v-${slot.id}`}
									className="h-[6px]"
									style={{
										backgroundColor: slot.pct <= vramPct ? "var(--dv-accent)" : "rgba(var(--dv-accent-rgb), 0.14)",
									}}
								/>
							))}
						</div>
					</div>

					<div className="space-y-1">
						<div className="flex justify-between">
							<span>POWER</span>
							<span className="text-[var(--dv-text)]">{gpu.powerUsed}W</span>
						</div>
						<div className="grid grid-cols-10 gap-[2px]">
							{GAUGE_SLOTS.map((slot) => (
								<span
									key={`p-${slot.id}`}
									className="h-[6px]"
									style={{
										backgroundColor: slot.pct <= powerPct ? "var(--dv-accent)" : "rgba(var(--dv-accent-rgb), 0.14)",
									}}
								/>
							))}
						</div>
					</div>

					<div className="flex justify-between pt-0.5">
						<span>avg 45s</span>
						<span className="text-[var(--dv-text)]">{gpu.avg45}%</span>
					</div>
				</div>
			</div>

			<div className="flex items-center justify-between border-t border-[var(--dv-line)] pt-1 text-[9px] text-[var(--dv-muted)] tabular-nums">
				<span>peak-hold · gauges</span>
				<span>
					peak 45s <b className="font-medium text-[var(--dv-text)]">{gpu.peak45}%</b>
				</span>
			</div>
		</div>
	);
}

/** NET 多层历史回波衰减波形（复刻原图 each line 45 s older） */
export function NetEchoWaveChart({ net }: { net: TelemetrySnapshot["net"] }) {
	const w = 260;
	const h = 84;
	const latestRx = net.rxLayers[0]?.at(-1) ?? 20;
	const latestTx = net.txLayers[0]?.at(-1) ?? 15;
	const rxY = h - (Math.max(0, Math.min(100, latestRx)) / 100) * (h - 8) - 4;
	const txY = h - (Math.max(0, Math.min(100, latestTx)) / 100) * (h - 8) - 4;
	const rxOrdered = net.rxLayers.slice().reverse();
	const txOrdered = net.txLayers.slice().reverse();

	return (
		<div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
			<div className="flex items-baseline justify-between gap-2 tabular-nums">
				<span className="text-[17px] font-semibold leading-none text-[var(--dv-text)]">
					↓ {net.rx.toFixed(1)} MiB/s
				</span>
				<span className="text-[13px] font-medium leading-none text-[var(--dv-muted)]">↑ {net.tx.toFixed(1)} MiB/s</span>
			</div>

			<div className="relative flex min-h-0 flex-1 items-center gap-1.5">
				<svg
					viewBox={`0 0 ${w} ${h}`}
					className="h-full min-h-[70px] w-full overflow-visible"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					{[0.25, 0.5, 0.75].map((r) => (
						<line
							key={`ng-${r}`}
							x1="0"
							y1={r * h}
							x2={w}
							y2={r * h}
							stroke="var(--dv-accent)"
							strokeOpacity="0.09"
							strokeDasharray="2 3"
						/>
					))}
					{NET_LAYER_IDS.map((layerId, pos) => {
						const layer = rxOrdered[pos];
						if (!layer) return null;
						const isTop = pos === rxOrdered.length - 1;
						return (
							<path
								key={`rx-${layerId}`}
								d={pointsToPath(layer, w, h)}
								fill="none"
								stroke="var(--dv-accent)"
								strokeWidth={isTop ? 1.55 : 0.8}
								strokeOpacity={isTop ? 0.96 : 0.14 + pos * 0.14}
							/>
						);
					})}
					{NET_LAYER_IDS.map((layerId, pos) => {
						const layer = txOrdered[pos];
						if (!layer) return null;
						const isTop = pos === txOrdered.length - 1;
						return (
							<path
								key={`tx-${layerId}`}
								d={pointsToPath(layer, w, h)}
								fill="none"
								stroke="var(--dv-text)"
								strokeWidth={isTop ? 1.25 : 0.7}
								strokeOpacity={isTop ? 0.78 : 0.1 + pos * 0.1}
							/>
						);
					})}
					<circle cx={w} cy={rxY} r="2.8" fill="var(--dv-accent)" />
					<circle cx={w} cy={txY} r="2.4" fill="var(--dv-text)" />
				</svg>
				<div className="flex h-full flex-col justify-between py-0.5 text-[8.5px] text-[var(--dv-muted)] tabular-nums">
					<span>50M</span>
					<span>↓RX</span>
					<span>↑TX</span>
				</div>
			</div>

			<div className="flex items-center justify-between border-t border-[var(--dv-line)] pt-1 text-[9px] text-[var(--dv-muted)] tabular-nums">
				<span>each line 45 s older</span>
				<span>
					peak ↓{net.peakRx.toFixed(1)} · ↑{net.peakTx.toFixed(1)}
				</span>
			</div>
		</div>
	);
}
