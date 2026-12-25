import { useMemo, useState } from "react";
import { DvFrame } from "../components/DvFrame";
import { HolographicSandboxCanvas, type SandboxSceneId } from "../components/HolographicSandboxCanvas";
import {
	EnergyAreaChart,
	HorizontalLoadBars,
	RingGaugeMatrix,
	StackedBarMixChart,
} from "../components/IndustrialCharts";
import type { TelemetrySnapshot } from "../data/useTelemetry";
import type { ScreenFrameMode, ScreenThemeMeta } from "../themes";

interface IndustrialParkScreenProps {
	data: TelemetrySnapshot;
	theme: ScreenThemeMeta;
	frameMode: ScreenFrameMode;
	paused: boolean;
}

type FrameDemoState = "data" | "loading" | "empty";

/**
 * 01 工业总控大屏（复刻 aether-dv-ui 智慧园区/能源工业大屏结构）：
 * 外框与内容解耦 + 三态插槽切换（有数据 / 加载中 / 空状态）+ 中央 6 场景 3D 全息沙盘。
 */
export function IndustrialParkScreen({ data, theme, frameMode, paused }: IndustrialParkScreenProps) {
	const [sceneId, setSceneId] = useState<SandboxSceneId>("smart-park");
	const [energyState, setEnergyState] = useState<FrameDemoState>("data");

	const energySeries = useMemo(() => {
		const base = [16, 22, 19, 28, 35, 31, 44, 52, 48, 61, 58, 72];
		const offset = (data.cpu.load - 35) * 0.16;
		return base.map((v, i) => Math.max(8, Math.round(v + (i % 2 === 0 ? offset : -offset * 0.45))));
	}, [data.cpu.load]);

	const trafficSeries = useMemo(() => {
		const base = [18, 26, 42, 68, 74, 62, 58, 71, 86, 69, 44, 28];
		const delta = (data.net.rx - 2.5) * 2.2;
		return base.map((v, i) => Math.max(8, Math.round(v + Math.sin(i * 0.9) * delta)));
	}, [data.net.rx]);

	const kpiItems = useMemo(
		() => [
			{
				label: "实时总功率",
				value: `${(1180 + data.cpu.load * 2.8 + data.gpu.powerUsed * 0.6).toFixed(0)}`,
				unit: "kW",
				delta: "+4.2%",
			},
			{
				label: "今日累计用能",
				value: `${(28420 + Math.round(data.cpu.load * 9.5)).toLocaleString()}`,
				unit: "kWh",
				delta: "+12.6%",
			},
			{
				label: "在线孪生设备",
				value: "1,284",
				unit: "/ 1,290",
				delta: "99.5%",
			},
			{
				label: "单位碳排强度",
				value: (0.412 - Math.min(0.08, data.cpu.load * 0.0005)).toFixed(3),
				unit: "kg/kWh",
				delta: "-8.4%",
			},
		],
		[data.cpu.load, data.gpu.powerUsed],
	);

	const loadBars = useMemo(
		() => [
			{ id: "line-a", name: "A 栋洁净车间", value: Math.round(310 + data.cpu.load * 1.4), max: 520, unit: "kW" },
			{
				id: "line-b",
				name: "B 栋精密装配",
				value: Math.round(280 + data.gpu.load * 2.1),
				max: 500,
				unit: "kW",
				warn: data.gpu.load > 72,
			},
			{ id: "line-c", name: "C 栋液冷机房", value: Math.round(240 + data.ram.percent * 1.5), max: 420, unit: "kW" },
			{ id: "line-d", name: "D 栋储能调峰", value: Math.round(140 + data.net.rx * 12), max: 320, unit: "kW" },
		],
		[data.cpu.load, data.gpu.load, data.ram.percent, data.net.rx],
	);

	const mixData = useMemo(
		() => [
			{ label: "00h", primary: 42, secondary: 28 },
			{ label: "04h", primary: 38, secondary: 24 },
			{ label: "08h", primary: 68, secondary: 44 },
			{ label: "12h", primary: 88, secondary: 62 },
			{ label: "16h", primary: 82, secondary: 55 },
			{ label: "20h", primary: 64, secondary: 36 },
		],
		[],
	);

	const workOrders = [
		{ id: "wo-1", time: "14:32", tag: "INFO", title: "B2 光伏阵列功率自动切入微电网", meta: "正常" },
		{ id: "wo-2", time: "14:28", tag: "WARN", title: "C1 储能站电芯温度偏高 (34.2℃)", meta: "待复核" },
		{ id: "wo-3", time: "14:21", tag: "SYNC", title: "Modbus 网关 #04 采集周期已校准", meta: "已完成" },
		{ id: "wo-4", time: "14:15", tag: "INFO", title: "A 栋空调机组进入节能变频模式", meta: "运行中" },
		{ id: "wo-5", time: "14:04", tag: "SYNC", title: "数字孪生模型快照已归档", meta: "已完成" },
	];

	return (
		<div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto px-3 py-2.5 lg:grid-cols-[minmax(280px,24%)_1fr_minmax(280px,24%)] lg:overflow-hidden">
			{/* 左栏：能源趋势（支持三态插槽演示） + 产线负荷 + 告警工单流 */}
			<div className="grid min-h-0 grid-rows-[1.1fr_1fr_0.9fr] gap-2.5">
				<DvFrame
					title="园区用电趋势"
					subtitle="ENERGY / 24H"
					liveBadge
					stateMode={energyState}
					frameMode={frameMode}
					headerExtra={
						<div className="flex items-center border border-[var(--dv-line)] text-[8.5px]">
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
									onClick={() => setEnergyState(opt.id)}
									className="cursor-pointer px-1.5 py-0.5 transition-colors"
									style={{
										color: energyState === opt.id ? "var(--dv-accent)" : "var(--dv-muted)",
										backgroundColor: energyState === opt.id ? "rgba(var(--dv-accent-rgb), 0.16)" : "transparent",
									}}
								>
									{opt.label}
								</button>
							))}
						</div>
					}
				>
					<EnergyAreaChart
						value={(28420 + Math.round(data.cpu.load * 9.5)).toLocaleString()}
						unit="kWh"
						delta="+12.6%"
						points={energySeries}
						peakNote={`峰值 ${Math.max(...energySeries)} MWh/h`}
					/>
				</DvFrame>

				<DvFrame title="产线电力负荷" subtitle="POWER LOAD BY ZONE" frameMode={frameMode}>
					<HorizontalLoadBars items={loadBars} />
				</DvFrame>

				<DvFrame title="实时告警工单" subtitle="ALARM & WORK ORDERS" rightMeta="5 条" frameMode={frameMode}>
					<div className="dv-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1 text-[10px]">
						{workOrders.map((item) => (
							<div
								key={item.id}
								className="flex items-center justify-between gap-2 border-b border-[var(--dv-line)]/60 pb-1 last:border-0"
							>
								<div className="flex min-w-0 items-center gap-1.5">
									<span
										className="shrink-0 text-[8.5px] font-semibold"
										style={{ color: item.tag === "WARN" ? "var(--dv-warn)" : "var(--dv-accent)" }}
									>
										{item.tag}
									</span>
									<span className="truncate text-[var(--dv-text)]">{item.title}</span>
								</div>
								<span className="shrink-0 text-[9px] text-[var(--dv-muted)] tabular-nums">{item.time}</span>
							</div>
						))}
					</div>
				</DvFrame>
			</div>

			{/* 中栏：顶部 4 核心 KPI + 6 场景交互 3D 沙盘 + 底部全天人流/负荷曲线 */}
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
							<span
								className="text-[9px] font-semibold tabular-nums"
								style={{ color: kpi.delta.startsWith("-") ? "var(--dv-accent-2)" : "var(--dv-accent)" }}
							>
								{kpi.delta} 同比昨日
							</span>
						</div>
					))}
				</div>

				<div className="min-h-[280px] flex-1">
					<HolographicSandboxCanvas sceneId={sceneId} onSelectScene={setSceneId} theme={theme} paused={paused} />
				</div>

				<DvFrame
					title="全天人流与园区负荷联动"
					subtitle="TRAFFIC & LOAD CORRELATION"
					rightMeta="每 2h 采样"
					frameMode={frameMode}
					className="h-[158px] shrink-0"
				>
					<EnergyAreaChart
						value={(4820 + Math.round(data.net.rx * 65)).toLocaleString()}
						unit="人次/h"
						delta="+6.8%"
						points={trafficSeries}
						labels={["02:00", "06:00", "10:00", "14:00", "18:00", "22:00"]}
					/>
				</DvFrame>
			</div>

			{/* 右栏：设备健康环 + 多源能源占比柱图 + 工业总线调度事件 */}
			<div className="grid min-h-0 grid-rows-[0.95fr_1.1fr_0.95fr] gap-2.5">
				<DvFrame title="设备健康与能效" subtitle="OEE & RELIABILITY" frameMode={frameMode}>
					<RingGaugeMatrix
						items={[
							{ id: "oee", label: "综合 OEE", value: Math.min(99, 86 + (data.cpu.load % 8)), sub: "产线稼动" },
							{ id: "health", label: "设备健康", value: 94, sub: "无严重故障" },
							{ id: "green", label: "绿电占比", value: 68, sub: "光伏+储能", warn: false },
						]}
					/>
				</DvFrame>

				<DvFrame title="多源能源结构分布" subtitle="SOLAR / GRID MIX" frameMode={frameMode}>
					<StackedBarMixChart data={mixData} primaryLabel="绿电直供" secondaryLabel="市电补峰" />
				</DvFrame>

				<DvFrame title="工业总线实时事件" subtitle="SCADA / LIVE STREAM" liveBadge frameMode={frameMode}>
					<div className="dv-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1 text-[10px]">
						{data.events.slice(0, 6).map((evt) => (
							<div
								key={evt.id}
								className="flex items-center justify-between gap-2 border-b border-[var(--dv-line)]/60 pb-1 last:border-0"
							>
								<span className="truncate text-[var(--dv-text)]">{evt.title}</span>
								<span className="shrink-0 text-[9px] text-[var(--dv-muted)] tabular-nums">{evt.meta}</span>
							</div>
						))}
					</div>
				</DvFrame>
			</div>
		</div>
	);
}
