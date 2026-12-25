import { useMemo, useState } from "react";
import { DvFrame } from "../components/DvFrame";
import { HolographicSandboxCanvas, type SandboxSceneId } from "../components/HolographicSandboxCanvas";
import {
	ClusterHeatmapGrid,
	EnergyAreaChart,
	HorizontalLoadBars,
	RingGaugeMatrix,
	StackedBarMixChart,
} from "../components/IndustrialCharts";
import type { TelemetrySnapshot } from "../data/useTelemetry";
import type { ScreenFrameMode, ScreenThemeMeta } from "../themes";

interface AiClusterScreenProps {
	data: TelemetrySnapshot;
	theme: ScreenThemeMeta;
	frameMode: ScreenFrameMode;
	paused: boolean;
}

/**
 * 03 智算中枢大屏（ZEV AI 算力、模型网关与智能体调度总控）
 */
export function AiClusterScreen({ data, theme, frameMode, paused }: AiClusterScreenProps) {
	const [sceneId, setSceneId] = useState<SandboxSceneId>("ai-compute");

	const throughputSeries = useMemo(() => {
		const base = [6.4, 7.8, 9.2, 11.5, 10.8, 12.6, 13.4, 14.1, 12.9, 15.2, 14.8, 16.3];
		const boost = (data.gpu.load - 45) * 0.05;
		return base.map((v, i) => Number((v + (i % 2 === 0 ? boost : -boost * 0.4)).toFixed(1)));
	}, [data.gpu.load]);

	const heatmapLoads = useMemo(() => {
		return Array.from({ length: 32 }, (_, idx) => {
			const wave = Math.sin(idx * 0.65 + data.cpu.load * 0.08) * 18;
			return Math.max(12, Math.min(98, data.gpu.load * 0.9 + 22 + wave));
		});
	}, [data.cpu.load, data.gpu.load]);

	const kpiItems = [
		{ label: "在线算力卡", value: "32", unit: "× H200", delta: "100% 就绪" },
		{
			label: "集群吞吐",
			value: (14.2 + data.gpu.load * 0.04).toFixed(1),
			unit: "k tok/s",
			delta: "+18.4%",
		},
		{
			label: "平均首字延迟",
			value: `${Math.round(186 + data.cpu.load * 1.1)}`,
			unit: "ms",
			delta: "-11.2%",
		},
		{ label: "今日调用量", value: "2.84", unit: "M req", delta: "+24.7%" },
	];

	const modelBars = [
		{ id: "m-1", name: "DeepSeek-V3.2", value: Math.round(74 + (data.gpu.load % 16)), max: 100, unit: "负载" },
		{ id: "m-2", name: "Gemini-2.5-Pro", value: Math.round(62 + (data.cpu.load % 18)), max: 100, unit: "负载" },
		{ id: "m-3", name: "Qwen-Max-Agent", value: Math.round(58 + (data.ram.percent % 20)), max: 100, unit: "负载" },
		{ id: "m-4", name: "Embedding-v2", value: Math.round(44 + data.net.rx * 6), max: 100, unit: "负载" },
	];

	const mixData = [
		{ label: "Chat", primary: 82, secondary: 40 },
		{ label: "Agent", primary: 68, secondary: 56 },
		{ label: "RAG", primary: 52, secondary: 34 },
		{ label: "Eval", primary: 38, secondary: 26 },
		{ label: "Code", primary: 64, secondary: 48 },
		{ label: "Vision", primary: 42, secondary: 22 },
	];

	const traceRows = [
		{ id: "tr-1", span: "agent.plan", model: "gemini-2.5", latency: "312ms", status: "OK" },
		{ id: "tr-2", span: "tool.search", model: "rag-v2", latency: "84ms", status: "OK" },
		{ id: "tr-3", span: "guardrail.pii", model: "rule-engine", latency: "12ms", status: "PASS" },
		{ id: "tr-4", span: "llm.stream", model: "deepseek-v3", latency: "194ms", status: "OK" },
		{ id: "tr-5", span: "eval.rubric", model: "judge-pro", latency: "620ms", status: "RUN" },
	];

	return (
		<div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto px-3 py-2.5 lg:grid-cols-[minmax(280px,24%)_1fr_minmax(280px,24%)] lg:overflow-hidden">
			{/* 左栏：模型网关吞吐 + 节点延迟负荷 + Agent 队列 */}
			<div className="grid min-h-0 grid-rows-[1.1fr_1fr_0.9fr] gap-2.5">
				<DvFrame title="模型网关吞吐" subtitle="TOKEN THROUGHPUT" liveBadge frameMode={frameMode}>
					<EnergyAreaChart
						value={(14.2 + data.gpu.load * 0.04).toFixed(1)}
						unit="k tok/s"
						delta="+18.4%"
						points={throughputSeries}
						peakNote={`峰值 ${Math.max(...throughputSeries)}k`}
					/>
				</DvFrame>

				<DvFrame title="模型节点负载" subtitle="GATEWAY ROUTING" frameMode={frameMode}>
					<HorizontalLoadBars items={modelBars} />
				</DvFrame>

				<DvFrame title="智能体任务队列" subtitle="AGENT HARNESS QUEUE" rightMeta="运行中 18" frameMode={frameMode}>
					<div className="dv-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1 text-[10px]">
						{[
							{ id: "q1", name: "文档知识库自动切片入库", state: "RUN · 78%" },
							{ id: "q2", name: "每周经营报表 SQL 汇总 Agent", state: "RUN · 42%" },
							{ id: "q3", name: "回归评测套件 nightly-v4", state: "WAIT · 02s" },
							{ id: "q4", name: "工单意图分类与自动分派", state: "OK · 1.2s" },
						].map((item) => (
							<div
								key={item.id}
								className="flex items-center justify-between gap-2 border-b border-[var(--dv-line)]/60 pb-1 last:border-0"
							>
								<span className="truncate text-[var(--dv-text)]">{item.name}</span>
								<span className="shrink-0 text-[9px] text-[var(--dv-accent)] tabular-nums">{item.state}</span>
							</div>
						))}
					</div>
				</DvFrame>
			</div>

			{/* 中栏：4 算力 KPI + 3D 液冷算力沙盘 + 32 卡 GPU 热力矩阵 */}
			<div className="flex min-h-0 flex-col gap-2.5">
				<div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4">
					{kpiItems.map((kpi) => (
						<div
							key={kpi.label}
							className={`relative flex flex-col gap-0.5 border border-[var(--dv-line-strong)] bg-[var(--dv-panel)] px-3 py-2 ${
								frameMode === "showroom" ? "dv-chamfer" : ""
							}`}
							style={{ boxShadow: "inset 0 1px 0 rgba(var(--dv-accent-rgb), 0.35)" }}
						>
							<span className="text-[9.5px] tracking-[0.06em] text-[var(--dv-muted)]">{kpi.label}</span>
							<div className="flex items-baseline gap-1">
								<span className="text-[19px] font-bold leading-tight text-[var(--dv-text)] tabular-nums">
									{kpi.value}
								</span>
								<span className="text-[9.5px] text-[var(--dv-muted)]">{kpi.unit}</span>
							</div>
							<span className="text-[9px] font-semibold text-[var(--dv-accent)] tabular-nums">{kpi.delta}</span>
						</div>
					))}
				</div>

				<div className="min-h-[280px] flex-1">
					<HolographicSandboxCanvas sceneId={sceneId} onSelectScene={setSceneId} theme={theme} paused={paused} />
				</div>

				<DvFrame
					title="GPU 集群热力矩阵"
					subtitle="32-NODE NVLINK HEATMAP"
					rightMeta={`均温 ${Math.round(52 + data.gpu.load * 0.25)}℃`}
					frameMode={frameMode}
					className="h-[168px] shrink-0"
				>
					<ClusterHeatmapGrid loads={heatmapLoads} />
				</DvFrame>
			</div>

			{/* 右栏：推理引擎健康环 + 模型渠道流量 + 实时 Trace 流 */}
			<div className="grid min-h-0 grid-rows-[0.95fr_1.1fr_0.95fr] gap-2.5">
				<DvFrame title="推理引擎可靠性" subtitle="SLA & CACHE HIT" frameMode={frameMode}>
					<RingGaugeMatrix
						items={[
							{ id: "sla", label: "请求成功率", value: 99, sub: "SLA 99.9%" },
							{ id: "kv", label: "KV 命中率", value: 82, sub: "Prefix Cache" },
							{ id: "guard", label: "护栏拦截率", value: 96, sub: "合规审查" },
						]}
					/>
				</DvFrame>

				<DvFrame title="业务场景 Token 分布" subtitle="INPUT / OUTPUT MIX" frameMode={frameMode}>
					<StackedBarMixChart data={mixData} primaryLabel="输入 Token" secondaryLabel="输出 Token" />
				</DvFrame>

				<DvFrame title="实时链路追踪" subtitle="AGENT TRACE STREAM" liveBadge frameMode={frameMode}>
					<div className="dv-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1 text-[10px]">
						{traceRows.map((tr) => (
							<div
								key={tr.id}
								className="flex items-center justify-between gap-2 border-b border-[var(--dv-line)]/60 pb-1 last:border-0"
							>
								<div className="flex min-w-0 items-center gap-2">
									<span className="shrink-0 font-semibold text-[var(--dv-accent)]">{tr.status}</span>
									<span className="truncate text-[var(--dv-text)]">{tr.span}</span>
								</div>
								<span className="shrink-0 text-[9px] text-[var(--dv-muted)] tabular-nums">
									{tr.model} · {tr.latency}
								</span>
							</div>
						))}
					</div>
				</DvFrame>
			</div>
		</div>
	);
}
