import { useEffect, useMemo, useState } from "react";
import { Donut3DChart, GlowingWaveAreaChart, RadialTickGauge, SegmentedLedBars } from "../components/CockpitCharts";
import { DvFrame } from "../components/DvFrame";
import { ThreeDigitalTwinCanvas } from "../components/ThreeDigitalTwinCanvas";
import type { TelemetrySnapshot } from "../data/useTelemetry";

interface AiClusterScreenProps {
	data: TelemetrySnapshot;
	autoPatrol: boolean;
	onTogglePatrol: () => void;
}

const POD_PIPELINES = [
	{ id: "pod-a", code: "A1", name: "推理 A1", metric: "14.8k tok/s", pct: 84, tone: "green" },
	{ id: "pod-b", code: "A2", name: "预训练 B2", metric: "94% · 78°C", pct: 94, tone: "warn" },
	{ id: "pod-c", code: "A3", name: "RAG 检索", metric: "22ms P95", pct: 68, tone: "accent" },
	{ id: "pod-d", code: "B1", name: "Agent 核", metric: "18 Active", pct: 72, tone: "accent" },
	{ id: "pod-e", code: "B2", name: "液冷 CDU", metric: "PUE 1.12", pct: 61, tone: "green" },
] as const;

const GPU_SLOT_IDS = Array.from({ length: 32 }, (_, i) => `h200-${String(i).padStart(2, "0")}`);
const RULER_TICKS = ["01", "02", "03", "04", "05", "06", "07"] as const;

/**
 * 02 全域智算集群指挥中枢（融合柳杉「园区青碧 × 放射刻度环 × LED 分段排行」与 Three.js 48 机柜液冷机房 3D 沙盘）
 */
export function AiClusterScreen({ data, autoPatrol, onTogglePatrol }: AiClusterScreenProps) {
	const [focusedZoneId, setFocusedZoneId] = useState<string | null>(null);
	const [expanded3D, setExpanded3D] = useState(false);
	const [throughputMode, setThroughputMode] = useState<"data" | "loading" | "empty">("data");
	const [hoverGpu, setHoverGpu] = useState<number | null>(null);

	useEffect(() => {
		if (!autoPatrol) return;
		const order = POD_PIPELINES.map((p) => p.id);
		const timer = window.setInterval(() => {
			setFocusedZoneId((prev) => {
				const idx = order.indexOf((prev ?? "pod-a") as (typeof order)[number]);
				return order[(idx + 1) % order.length];
			});
		}, 6500);
		return () => window.clearInterval(timer);
	}, [autoPatrol]);

	const donutSlices = useMemo(
		() => [
			{ label: "大模型推理", value: 4820, unit: "M tok", color: "#00F5D4" },
			{ label: "微调与训练", value: 2640, unit: "M tok", color: "#3B82F6" },
			{ label: "RAG 向量检索", value: 1480, unit: "M tok", color: "#10E5A0" },
			{ label: "回归评测", value: 620, unit: "M tok", color: "#F59E0B" },
		],
		[],
	);

	const ledBars = useMemo(
		() => [
			{ id: "m1", code: "01", name: "DeepSeek-V3.2", pct: Math.min(99, 76 + (data.gpu.load % 16)) },
			{ id: "m2", code: "02", name: "Gemini-2.5-Pro", pct: Math.min(96, 68 + (data.cpu.load % 15)) },
			{ id: "m3", code: "03", name: "Qwen-Max-Agent", pct: Math.min(95, 62 + (data.ram.percent % 18)) },
			{ id: "m4", code: "04", name: "Claude-Sonnet", pct: 58, warn: false },
			{ id: "m5", code: "05", name: "Embedding-v2", pct: 46 },
		],
		[data.cpu.load, data.gpu.load, data.ram.percent],
	);

	const throughputPoints = useMemo(() => {
		const base = [7.4, 9.2, 8.8, 11.4, 12.8, 12.1, 14.2, 15.6, 14.8, 16.4, 15.9, 17.8];
		const offset = (data.gpu.load - 45) * 0.05;
		return base.map((v, i) => Number((v + (i % 2 === 0 ? offset : -offset * 0.4)).toFixed(1)));
	}, [data.gpu.load]);

	const gpuLoads = useMemo(
		() =>
			Array.from({ length: 32 }, (_, idx) => {
				const wave = Math.sin(idx * 0.72 + data.cpu.load * 0.08) * 18;
				return Math.max(14, Math.min(98, data.gpu.load * 0.92 + 24 + wave));
			}),
		[data.cpu.load, data.gpu.load],
	);

	const traces = [
		{ id: "tr1", status: "OK", span: "agent.planner", model: "gemini-2.5", latency: "312ms" },
		{ id: "tr2", status: "OK", span: "rag.rerank", model: "bge-v2", latency: "46ms" },
		{ id: "tr3", status: "PASS", span: "guardrail.pii", model: "rule-v4", latency: "12ms" },
		{ id: "tr4", status: "OK", span: "llm.stream", model: "deepseek-v3", latency: "184ms" },
		{ id: "tr5", status: "RUN", span: "eval.judge", model: "rubric-pro", latency: "540ms" },
		{ id: "tr6", status: "OK", span: "tool.sql_exec", model: "pg-ro", latency: "28ms" },
	];

	if (expanded3D) {
		return (
			<div className="relative z-10 flex min-h-0 flex-1 p-2.5">
				<ThreeDigitalTwinCanvas
					mode="ai-cluster"
					focusedZoneId={focusedZoneId}
					onSelectZone={setFocusedZoneId}
					autoPatrol={autoPatrol}
					onTogglePatrol={onTogglePatrol}
					expanded
					onToggleExpand={() => setExpanded3D(false)}
				/>
			</div>
		);
	}

	return (
		<div className="relative z-10 flex min-h-0 flex-1 gap-1.5 overflow-y-auto px-1.5 py-2 lg:overflow-hidden lg:px-2">
			<aside
				aria-hidden="true"
				className="dv-mono hidden w-4 shrink-0 flex-col items-center justify-between py-6 text-[8.5px] text-[var(--dv-muted)]/45 xl:flex"
			>
				{RULER_TICKS.map((t) => (
					<span key={`al-${t}`}>{t}</span>
				))}
			</aside>

			<div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[minmax(300px,24.5%)_1fr_minmax(300px,24.5%)]">
				{/* ==================== 左列：MOD-01 ~ MOD-03 ==================== */}
				<div className="grid min-h-0 grid-rows-[1.05fr_1fr_1fr] gap-2">
					<DvFrame title="算力任务结构" code="MOD-01" rightMeta="今日 9.56B tok">
						<Donut3DChart slices={donutSlices} centerValue="9.56B" centerLabel="总 Token 量" />
					</DvFrame>

					<DvFrame title="模型节点负载排行" code="MOD-02" rightMeta="GATEWAY LED">
						<SegmentedLedBars items={ledBars} />
					</DvFrame>

					<DvFrame
						title="网关实时吞吐趋势"
						code="MOD-03"
						liveBadge
						stateMode={throughputMode}
						headerExtra={
							<div className="flex border border-[var(--dv-line)] text-[8.5px]">
								{(
									[
										{ id: "data", label: "数据" },
										{ id: "loading", label: "加载" },
										{ id: "empty", label: "空态" },
									] as const
								).map((opt) => (
									<button
										key={opt.id}
										type="button"
										onClick={() => setThroughputMode(opt.id)}
										className="cursor-pointer px-1.5 py-0.5 transition-colors"
										style={{
											color: throughputMode === opt.id ? "#02111F" : "var(--dv-muted)",
											backgroundColor: throughputMode === opt.id ? "var(--dv-accent)" : "transparent",
											fontWeight: throughputMode === opt.id ? 600 : 400,
										}}
									>
										{opt.label}
									</button>
								))}
							</div>
						}
					>
						<GlowingWaveAreaChart
							value={(14.8 + data.gpu.load * 0.04).toFixed(1)}
							unit="k tok/s"
							delta="+18.4%"
							points={throughputPoints}
						/>
					</DvFrame>
				</div>

				{/* ==================== 中区：5 KPI + 3D 液冷机房沙盘 + 底部 5 POD ==================== */}
				<div className="flex min-h-0 flex-col gap-2">
					<div className="grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-5">
						{[
							{ label: "在线 GPU 卡数", value: "48", unit: "× H200", sub: "100% 就绪", color: "var(--dv-green)" },
							{
								label: "集群吞吐峰值",
								value: (14.8 + data.gpu.load * 0.04).toFixed(1),
								unit: "k tok/s",
								sub: "+18.4% 环比",
								color: "var(--dv-accent)",
							},
							{
								label: "平均首字延迟",
								value: `${Math.round(174 + data.cpu.load * 0.8)}`,
								unit: "ms",
								sub: "-11.2% 优化",
								color: "var(--dv-green)",
							},
							{ label: "RDMA 互联带宽", value: "386", unit: "Gbps", sub: "丢包 0.000%", color: "var(--dv-accent)" },
							{ label: "机房能效 PUE", value: "1.12", unit: "液冷", sub: "最优运行区间", color: "var(--dv-green)" },
						].map((kpi) => (
							<div
								key={kpi.label}
								className="dv-hud-panel dv-chamfer-sm relative flex flex-col justify-between border border-[var(--dv-line)] px-2.5 py-1.5"
							>
								<span className="truncate text-[9.5px] text-[var(--dv-muted)]">{kpi.label}</span>
								<div className="mt-0.5 flex items-baseline gap-1">
									<span className="dv-num truncate text-[16px] font-bold leading-tight text-[var(--dv-text)] xl:text-[18px]">
										{kpi.value}
									</span>
									<span className="text-[8.5px] text-[var(--dv-muted)]">{kpi.unit}</span>
								</div>
								<span className="dv-mono mt-0.5 truncate text-[8.5px]" style={{ color: kpi.color }}>
									{kpi.sub}
								</span>
							</div>
						))}
					</div>

					<div className="relative min-h-[280px] flex-1">
						<ThreeDigitalTwinCanvas
							mode="ai-cluster"
							focusedZoneId={focusedZoneId}
							onSelectZone={setFocusedZoneId}
							autoPatrol={autoPatrol}
							onTogglePatrol={onTogglePatrol}
							expanded={false}
							onToggleExpand={() => setExpanded3D(true)}
						/>
					</div>

					<div className="dv-hud-panel shrink-0 border border-[var(--dv-line)] px-2.5 py-2">
						<div className="mb-1.5 flex items-center justify-between text-[10px]">
							<span className="font-semibold tracking-[0.08em] text-[var(--dv-text)]">
								智算集群核心 POD 链路{" "}
								<span className="dv-mono ml-1 text-[9px] text-[var(--dv-accent)]/70">NVLINK FABRIC</span>
							</span>
							<span className="dv-mono text-[9px] text-[var(--dv-muted)]">点击联动 3D 机房飞镜视角</span>
						</div>
						<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
							{POD_PIPELINES.map((pod) => {
								const active = focusedZoneId === pod.id;
								const color =
									pod.tone === "warn"
										? "var(--dv-warn)"
										: pod.tone === "green"
											? "var(--dv-green)"
											: "var(--dv-accent)";
								return (
									<button
										key={pod.id}
										type="button"
										onClick={() => setFocusedZoneId(pod.id)}
										className="relative flex cursor-pointer flex-col gap-0.5 border px-2 py-1.5 text-left transition-all"
										style={{
											borderColor: active ? color : "var(--dv-line)",
											backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "rgba(5,24,38,0.55)",
											boxShadow: active ? `0 0 12px ${color}44` : "none",
										}}
									>
										<span
											aria-hidden="true"
											className="absolute inset-x-0 top-0 h-[2px]"
											style={{ background: `linear-gradient(90deg, ${color}, transparent)` }}
										/>
										<div className="flex items-center justify-between text-[9.5px]">
											<span className="font-medium text-[var(--dv-text)]">
												<span className="dv-mono mr-1 text-[var(--dv-muted)]">{pod.code}</span>
												{pod.name}
											</span>
											<span className="dv-num text-[9px]" style={{ color }}>
												{pod.pct}%
											</span>
										</div>
										<span className="dv-num text-[12px] font-bold text-[var(--dv-text)]">{pod.metric}</span>
									</button>
								);
							})}
						</div>
					</div>
				</div>

				{/* ==================== 右列：MOD-04 ~ MOD-06 ==================== */}
				<div className="grid min-h-0 grid-rows-[1fr_0.95fr_1.05fr] gap-2">
					<DvFrame title="枢纽承载率" code="MOD-04" rightMeta="CORE GAUGE">
						<RadialTickGauge
							value={76.4 + (data.gpu.load % 6) * 0.4}
							label="健康负载"
							delta="+2.1%"
							subLabel="优秀 · 裕量充足"
						/>
					</DvFrame>

					<DvFrame
						title="32×H200 算力热力矩阵"
						code="MOD-05"
						rightMeta={
							hoverGpu !== null
								? `GPU-${String(hoverGpu).padStart(2, "0")} · ${Math.round(gpuLoads[hoverGpu] ?? 0)}%`
								: "悬停查温"
						}
					>
						<div className="grid h-full grid-cols-8 gap-1.5">
							{GPU_SLOT_IDS.map((slotId, idx) => {
								const pct = gpuLoads[idx] ?? 0;
								const hot = pct >= 85;
								return (
									<button
										key={slotId}
										type="button"
										onPointerEnter={() => setHoverGpu(idx)}
										onPointerLeave={() => setHoverGpu(null)}
										aria-label={`GPU ${idx} 利用率 ${Math.round(pct)}%`}
										className="h-full min-h-[20px] w-full cursor-pointer border transition-transform hover:scale-105"
										style={{
											backgroundColor: hot
												? "var(--dv-warn)"
												: `rgba(var(--dv-accent-rgb), ${(0.14 + (pct / 100) * 0.78).toFixed(2)})`,
											borderColor: hoverGpu === idx ? "#fff" : "rgba(var(--dv-accent-rgb), 0.28)",
										}}
									/>
								);
							})}
						</div>
					</DvFrame>

					<DvFrame title="Agent Trace 实时链路" code="MOD-06" liveBadge>
						<div className="flex h-full flex-col justify-around text-[10px]">
							{traces.map((tr) => (
								<div
									key={tr.id}
									className="flex items-center justify-between gap-2 border-b border-[var(--dv-line)]/60 pb-1 last:border-0"
								>
									<div className="flex min-w-0 items-center gap-2">
										<span
											className="dv-mono w-9 shrink-0 text-[8.5px] font-semibold"
											style={{
												color:
													tr.status === "RUN"
														? "var(--dv-warn)"
														: tr.status === "PASS"
															? "var(--dv-green)"
															: "var(--dv-accent)",
											}}
										>
											{tr.status}
										</span>
										<span className="dv-mono truncate text-[var(--dv-text)]">{tr.span}</span>
									</div>
									<span className="dv-num shrink-0 text-[9px] text-[var(--dv-muted)]">
										{tr.model} · <span className="text-[var(--dv-accent)]">{tr.latency}</span>
									</span>
								</div>
							))}
						</div>
					</DvFrame>
				</div>
			</div>

			<aside
				aria-hidden="true"
				className="dv-mono hidden w-4 shrink-0 flex-col items-center justify-between py-6 text-[8.5px] text-[var(--dv-muted)]/45 xl:flex"
			>
				{RULER_TICKS.map((t) => (
					<span key={`ar-${t}`}>{t}</span>
				))}
			</aside>
		</div>
	);
}
