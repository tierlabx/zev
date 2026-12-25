import { Activity, ArrowLeft, Flame, Leaf, ShieldAlert, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BenchmarkBarList, Donut3DChart, GroupedColumnChart, SliderGaugeList } from "../components/CockpitCharts";
import { DvFrame } from "../components/DvFrame";
import { ThreeDigitalTwinCanvas } from "../components/ThreeDigitalTwinCanvas";
import type { TelemetrySnapshot } from "../data/useTelemetry";

interface IndustrialCockpitScreenProps {
	data: TelemetrySnapshot;
	autoPatrol: boolean;
	onTogglePatrol: () => void;
}

const PROCESS_PIPELINES = [
	{
		id: "poly",
		code: "01",
		name: "聚合",
		en: "POLY",
		power: "0.78",
		pct: 98.4,
		metric: "聚合效率 98.4%",
		status: "正常",
	},
	{
		id: "spin",
		code: "02",
		name: "纺丝",
		en: "SPIN",
		power: "1.12",
		pct: 97.2,
		metric: "满筒率 93.2%",
		status: "正常",
	},
	{
		id: "oxid",
		code: "03",
		name: "预氧",
		en: "OXID",
		power: "1.64",
		pct: 95.8,
		metric: "温控偏差 ±0.8%",
		status: "注意",
	},
	{
		id: "carb",
		code: "04",
		name: "碳化",
		en: "CARB",
		power: "2.28",
		pct: 94.6,
		metric: "炉温峰值 1380°C",
		status: "高温",
	},
	{
		id: "wind",
		code: "05",
		name: "后处理",
		en: "POST",
		power: "0.44",
		pct: 99.1,
		metric: "收卷张力 82.1N",
		status: "正常",
	},
] as const;

const PROCESS_TABLE_ROWS = [
	{ id: "poly", code: "01", name: "聚合车间", elec: "470.9", steam: "5,522.4", tce: "2,497.6", grade: "A级" },
	{ id: "spin", code: "02", name: "原丝纺丝", elec: "681.3", steam: "8,743.8", tce: "2,881.2", grade: "A级" },
	{ id: "oxid", code: "03", name: "梯度预氧", elec: "984.7", steam: "3,221.6", tce: "2,261.7", grade: "B级" },
	{ id: "carb", code: "04", name: "高温碳化", elec: "1,237.2", steam: "1,380.6", tce: "2,519.6", grade: "B级" },
	{ id: "wind", code: "05", name: "表面卷绕", elec: "428.1", steam: "1,840.8", tce: "681.0", grade: "A级" },
	{ id: "util", code: "06", name: "绿电公辅", elec: "285.2", steam: "2,301.0", tce: "919.5", grade: "绿电" },
] as const;

const RULER_TICKS = ["01", "02", "03", "04", "05", "06", "07"] as const;

/**
 * 01 工业能碳数字孪生总控驾驶舱（1:1 对标恒神智慧能碳平台）：
 * 100vh 三列无滚动高密度布局 + 左右工业标尺 + 真 Three.js 3D 厂区实体/线框双态沙盘 + 构成下钻 + 5 大工序联动管线。
 */
export function IndustrialCockpitScreen({ data, autoPatrol, onTogglePatrol }: IndustrialCockpitScreenProps) {
	const [focusedZoneId, setFocusedZoneId] = useState<string | null>(null);
	const [centerView, setCenterView] = useState<"3d" | "drill">("3d");
	const [selectedProductId, setSelectedProductId] = useState("hf40t");
	const [statPeriod, setStatPeriod] = useState<"year" | "month" | "day">("year");
	const [expanded3D, setExpanded3D] = useState(false);

	// 巡检模式下自动轮播聚焦 6 大车间/区域
	useEffect(() => {
		if (!autoPatrol || centerView !== "3d") return;
		const order = PROCESS_TABLE_ROWS.map((r) => r.id);
		const timer = window.setInterval(() => {
			setFocusedZoneId((prev) => {
				const idx = order.indexOf((prev ?? "poly") as (typeof order)[number]);
				return order[(idx + 1) % order.length];
			});
		}, 6500);
		return () => window.clearInterval(timer);
	}, [autoPatrol, centerView]);

	const activeRow = PROCESS_TABLE_ROWS.find((r) => r.id === focusedZoneId) ?? PROCESS_TABLE_ROWS[1];

	const donutSlices = useMemo(
		() => [
			{ label: "工业用电", value: 4281, unit: "tce", color: "#00D8FF" },
			{ label: "过热蒸汽", value: 2317, unit: "tce", color: "#A855F7" },
			{ label: "管输天然气", value: 2466, unit: "tce", color: "#10E5A0" },
			{ label: "柴油与水氮", value: 294, unit: "tce", color: "#F5B731" },
		],
		[],
	);

	const benchmarkItems = useMemo(
		() => [
			{ id: "hf20", name: "HF20-50K", actual: 5.35, benchmark: 5.6, max: 8 },
			{ id: "hf30", name: "HF30-50K", actual: 5.62, benchmark: 5.8, max: 8 },
			{ id: "hf20f", name: "HF20F-50K", actual: 5.48, benchmark: 5.75, max: 8 },
			{ id: "hf30t", name: "HF30T-24K", actual: 6.18, benchmark: 6.0, max: 8 },
			{ id: "hf40t", name: "HF40T-12K", actual: 5.85, benchmark: 6.2, max: 8 },
		],
		[],
	);

	const columnItems = useMemo(
		() => [
			{ label: "聚合", current: 185, previous: 172, deltaPct: 7.5 },
			{ label: "纺丝", current: 214, previous: 196, deltaPct: 9.2 },
			{ label: "预氧", current: 162, previous: 158, deltaPct: 2.5 },
			{ label: "碳化", current: 198, previous: 181, deltaPct: 9.4 },
			{ label: "卷绕", current: 78, previous: 84, deltaPct: -7.1 },
			{ label: "公辅", current: 64, previous: 69, deltaPct: -7.2 },
		],
		[],
	);

	const periodScale = statPeriod === "year" ? 1 : statPeriod === "month" ? 0.088 : 0.003;
	const kpiSummary = useMemo(
		() => [
			{
				label: "考核综合能耗",
				value: (11638.6 + data.cpu.load * 0.4).toLocaleString(undefined, { maximumFractionDigits: 1 }),
				unit: "tce",
				sub: "免核绿电 4,874 t",
				tone: "accent",
			},
			{
				label: "全厂净碳排放",
				value: "35,985.0",
				unit: "tCO₂e",
				sub: "强度 18.23",
				tone: "green",
			},
			{
				label: "碳配额盈余",
				value: "+12,515.0",
				unit: "tCO₂e",
				sub: "CCER 3.2% / 5%",
				tone: "green",
			},
			{
				label: "设备综合效率",
				value: (86.4 + (data.cpu.load % 5) * 0.2).toFixed(1),
				unit: "%",
				sub: "在运 1,284 台",
				tone: "accent",
			},
			{
				label: "告警 / 待办",
				value: "2",
				unit: "条",
				sub: "高温重点 1 条",
				tone: "danger",
			},
		],
		[data.cpu.load],
	);

	if (expanded3D) {
		return (
			<div className="relative z-10 flex min-h-0 flex-1 p-2.5">
				<ThreeDigitalTwinCanvas
					mode="industrial"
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
			{/* 左侧极细工业标尺刻度条 */}
			<aside
				aria-hidden="true"
				className="dv-mono hidden w-4 shrink-0 flex-col items-center justify-between py-6 text-[8.5px] text-[var(--dv-muted)]/45 xl:flex"
			>
				{RULER_TICKS.map((t) => (
					<span key={`lt-${t}`}>{t}</span>
				))}
			</aside>

			{/* 核心三列 100vh 无滚动驾驶舱网格 */}
			<div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[minmax(300px,24.5%)_1fr_minmax(300px,24.5%)]">
				{/* ==================== 左列：MOD-01 ~ MOD-03 ==================== */}
				<div className="grid min-h-0 grid-rows-[1.05fr_1fr_1fr] gap-2">
					<DvFrame title="能源介质折标结构" code="MOD-01" rightMeta="总折标 11,638.6 tce">
						<Donut3DChart slices={donutSlices} centerValue="11,638.6" centerLabel="总折标 tce" />
					</DvFrame>

					<DvFrame title="重点产品单耗标杆" code="MOD-02" rightMeta="单位 tce/t">
						<BenchmarkBarList items={benchmarkItems} selectedId={selectedProductId} onSelect={setSelectedProductId} />
					</DvFrame>

					<DvFrame title="工序综合能耗监测" code="MOD-03" rightMeta="本期 vs 同期">
						<GroupedColumnChart items={columnItems} />
					</DvFrame>
				</div>

				{/* ==================== 中区：KPI 条 + 3D 园区/构成下钻 + 底部 5 工序管线 ==================== */}
				<div className="flex min-h-0 flex-col gap-2">
					{/* 顶部 5 张横向 KPI 摘要卡 */}
					<div className="grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-5">
						{kpiSummary.map((kpi) => {
							const color =
								kpi.tone === "danger"
									? "var(--dv-danger)"
									: kpi.tone === "green"
										? "var(--dv-green)"
										: "var(--dv-accent)";
							return (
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
									<span className="dv-mono mt-0.5 truncate text-[8.5px]" style={{ color }}>
										{kpi.sub}
									</span>
								</div>
							);
						})}
					</div>

					{/* 综合能效分级进度条 + 主视图切换栏 */}
					<div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border border-[var(--dv-line)] bg-[var(--dv-panel)] px-2.5 py-1 text-[10px]">
						<div className="flex min-w-0 flex-1 items-center gap-2">
							<span className="shrink-0 text-[var(--dv-muted)]">能效分级 (15台)</span>
							<div className="hidden h-2 w-40 overflow-hidden sm:flex">
								<span className="h-full bg-[#10E5A0]" style={{ width: "66.7%" }} />
								<span className="h-full bg-[#00D8FF]" style={{ width: "20%" }} />
								<span className="h-full bg-[#F5B731]" style={{ width: "6.7%" }} />
								<span className="h-full bg-[#FF4D6D]" style={{ width: "6.6%" }} />
							</div>
							<span className="dv-mono hidden text-[9px] text-[var(--dv-muted)] xl:inline">
								A 66.7% · B 20% · C 6.7% · D 6.6%
							</span>
						</div>

						<div className="flex items-center gap-1.5">
							<span className="dv-mono hidden border border-[var(--dv-green)]/35 bg-[rgba(16,229,160,0.08)] px-1.5 py-0.5 text-[8.5px] text-[var(--dv-green)] md:inline">
								OT/IT 只读驾驶舱
							</span>
							<div className="flex border border-[var(--dv-line-strong)] bg-[#020d20]/80 p-0.5">
								<button
									type="button"
									onClick={() => setCenterView("3d")}
									className="cursor-pointer px-2 py-0.5 text-[10px] transition-colors"
									style={{
										backgroundColor: centerView === "3d" ? "var(--dv-accent)" : "transparent",
										color: centerView === "3d" ? "#02111F" : "var(--dv-muted)",
										fontWeight: centerView === "3d" ? 600 : 400,
									}}
								>
									3D 园区
								</button>
								<button
									type="button"
									onClick={() => setCenterView("drill")}
									className="cursor-pointer px-2 py-0.5 text-[10px] transition-colors"
									style={{
										backgroundColor: centerView === "drill" ? "var(--dv-accent)" : "transparent",
										color: centerView === "drill" ? "#02111F" : "var(--dv-muted)",
										fontWeight: centerView === "drill" ? 600 : 400,
									}}
								>
									构成下钻
								</button>
							</div>
						</div>
					</div>

					{/* 中央 Three.js 3D 数字孪生厂区 / 构成下钻详情 */}
					<div className="relative min-h-[280px] flex-1">
						{centerView === "3d" ? (
							<ThreeDigitalTwinCanvas
								mode="industrial"
								focusedZoneId={focusedZoneId}
								onSelectZone={setFocusedZoneId}
								autoPatrol={autoPatrol}
								onTogglePatrol={onTogglePatrol}
								expanded={false}
								onToggleExpand={() => setExpanded3D(true)}
							/>
						) : (
							<DvFrame
								title={`构成下钻 · ${activeRow.code}# ${activeRow.name}能耗明细`}
								code="DRILL-DOWN"
								className="h-full"
								headerExtra={
									<button
										type="button"
										onClick={() => setCenterView("3d")}
										className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line-strong)] bg-[rgba(var(--dv-accent-rgb),0.1)] px-2 py-0.5 text-[10px] text-[var(--dv-accent)] hover:bg-[rgba(var(--dv-accent-rgb),0.2)]"
									>
										<ArrowLeft className="h-3 w-3" />
										返回 3D 园区
									</button>
								}
							>
								<div className="grid h-full grid-cols-2 gap-3 p-2 sm:grid-cols-3">
									{[
										{ label: "工段累计用电", value: `${activeRow.elec} 万kWh`, icon: Zap, color: "var(--dv-accent)" },
										{ label: "蒸汽消耗总量", value: `${activeRow.steam} t`, icon: Flame, color: "var(--dv-warn)" },
										{ label: "折合标准煤", value: `${activeRow.tce} tce`, icon: Leaf, color: "var(--dv-green)" },
										{
											label: "实时负荷率",
											value: `${Math.round(74 + (data.cpu.load % 18))}%`,
											icon: Activity,
											color: "var(--dv-accent)",
										},
										{ label: "能效等级评定", value: activeRow.grade, icon: Leaf, color: "var(--dv-green)" },
										{
											label: "告警与偏差",
											value: activeRow.id === "carb" ? "1 条高温提醒" : "运行平稳",
											icon: ShieldAlert,
											color: activeRow.id === "carb" ? "var(--dv-danger)" : "var(--dv-green)",
										},
									].map((card) => {
										const Icon = card.icon;
										return (
											<div
												key={card.label}
												className="flex flex-col justify-between border border-[var(--dv-line)] bg-[var(--dv-panel-soft)] p-3"
											>
												<div className="flex items-center justify-between text-[10.5px] text-[var(--dv-muted)]">
													<span>{card.label}</span>
													<Icon className="h-4 w-4" style={{ color: card.color }} />
												</div>
												<p className="dv-num mt-2 text-[19px] font-bold" style={{ color: card.color }}>
													{card.value}
												</p>
											</div>
										);
									})}
								</div>
							</DvFrame>
						)}
					</div>

					{/* 底部 5 大碳纤维主工序能流管线联动卡片 */}
					<div className="dv-hud-panel shrink-0 border border-[var(--dv-line)] px-2.5 py-2">
						<div className="mb-1.5 flex items-center justify-between text-[10px]">
							<span className="font-semibold tracking-[0.08em] text-[var(--dv-text)]">
								五大主工序能流管线{" "}
								<span className="dv-mono ml-1 text-[9px] text-[var(--dv-accent)]/70">PROCESS PIPELINE</span>
							</span>
							<span className="dv-mono text-[9px] text-[var(--dv-muted)]">点击联动 3D 镜头与 MOD-05 明细</span>
						</div>
						<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
							{PROCESS_PIPELINES.map((pipe) => {
								const active = focusedZoneId === pipe.id;
								const accent =
									pipe.status === "高温"
										? "var(--dv-danger)"
										: pipe.status === "注意"
											? "var(--dv-warn)"
											: "var(--dv-accent)";
								return (
									<button
										key={pipe.id}
										type="button"
										onClick={() => setFocusedZoneId(pipe.id)}
										className="relative flex cursor-pointer flex-col gap-0.5 border px-2 py-1.5 text-left transition-all"
										style={{
											borderColor: active ? accent : "var(--dv-line)",
											backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "rgba(4,20,46,0.5)",
											boxShadow: active ? `0 0 12px ${accent}44` : "none",
										}}
									>
										<span
											aria-hidden="true"
											className="absolute inset-x-0 top-0 h-[2px]"
											style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }}
										/>
										<div className="flex items-center justify-between text-[9.5px]">
											<span className="font-medium text-[var(--dv-text)]">
												<span className="dv-mono mr-1 text-[var(--dv-muted)]">{pipe.code}</span>
												{pipe.name}
											</span>
											<span className="dv-num text-[9px]" style={{ color: accent }}>
												{pipe.pct}%
											</span>
										</div>
										<div className="flex items-baseline gap-1">
											<span className="dv-num text-[14px] font-bold text-[var(--dv-text)]">{pipe.power}</span>
											<span className="text-[8.5px] text-[var(--dv-muted)]">MW</span>
										</div>
										<span className="truncate text-[8.5px] text-[var(--dv-muted)]">{pipe.metric}</span>
									</button>
								);
							})}
						</div>
					</div>
				</div>

				{/* ==================== 右列：MOD-04 ~ MOD-06 ==================== */}
				<div className="grid min-h-0 grid-rows-[0.9fr_1.15fr_0.95fr] gap-2">
					<DvFrame
						title="能碳核心统计"
						code="MOD-04"
						headerExtra={
							<div className="flex border border-[var(--dv-line)] text-[9px]">
								{(
									[
										{ id: "year", label: "年" },
										{ id: "month", label: "月" },
										{ id: "day", label: "日" },
									] as const
								).map((p) => (
									<button
										key={p.id}
										type="button"
										onClick={() => setStatPeriod(p.id)}
										className="cursor-pointer px-1.5 py-0.5 transition-colors"
										style={{
											backgroundColor: statPeriod === p.id ? "var(--dv-accent)" : "transparent",
											color: statPeriod === p.id ? "#02111F" : "var(--dv-muted)",
											fontWeight: statPeriod === p.id ? 600 : 400,
										}}
									>
										{p.label}
									</button>
								))}
							</div>
						}
					>
						<div className="grid h-full grid-cols-3 gap-1.5">
							{[
								{
									icon: Zap,
									label: "年外购电力",
									value: (4281.2 * periodScale).toFixed(1),
									unit: "万kWh",
									badge: "光伏 22.1%",
									color: "var(--dv-accent)",
								},
								{
									icon: Flame,
									label: "年过热蒸汽",
									value: (23010 * periodScale).toFixed(1),
									unit: "t",
									badge: "占比 19.9%",
									color: "#A855F7",
								},
								{
									icon: Leaf,
									label: "年净碳排放",
									value: (35985 * periodScale).toFixed(1),
									unit: "tCO₂e",
									badge: "CCER 3.2%",
									color: "var(--dv-green)",
								},
							].map((card) => {
								const Icon = card.icon;
								return (
									<div
										key={card.label}
										className="relative flex flex-col justify-center gap-2 border border-[var(--dv-line)] bg-[var(--dv-panel-soft)] p-2.5"
									>
										<span
											aria-hidden="true"
											className="absolute inset-x-0 bottom-0 h-[2px]"
											style={{ background: `linear-gradient(90deg, transparent, ${card.color}, transparent)` }}
										/>
										<div className="flex items-center gap-1.5 text-[9.5px] text-[var(--dv-muted)]">
											<Icon className="h-3.5 w-3.5 shrink-0" style={{ color: card.color }} />
											<span className="truncate">{card.label}</span>
										</div>
										<div className="flex items-baseline gap-1">
											<p className="dv-num text-[16px] font-bold leading-none text-[var(--dv-text)] xl:text-[18px]">
												{Number(card.value).toLocaleString()}
											</p>
											<span className="text-[8.5px] text-[var(--dv-muted)]">{card.unit}</span>
										</div>
										<span
											className="dv-mono inline-flex w-fit border px-1.5 py-0.5 text-[8px]"
											style={{ borderColor: `${card.color}55`, color: card.color, backgroundColor: `${card.color}14` }}
										>
											{card.badge}
										</span>
									</div>
								);
							})}
						</div>
					</DvFrame>

					<DvFrame title="各工序能耗态势" code="MOD-05" rightMeta="2026 累计">
						<div className="flex h-full flex-col justify-between text-[10px]">
							<div className="grid grid-cols-[1.35fr_0.8fr_0.8fr_0.8fr_0.55fr] border-b border-[var(--dv-line)] pb-1 text-[9px] text-[var(--dv-muted)]">
								<span>工序工段</span>
								<span className="text-right">用电量</span>
								<span className="text-right">蒸汽(t)</span>
								<span className="text-right">折标(tce)</span>
								<span className="text-right">能效</span>
							</div>
							<div className="flex flex-1 flex-col justify-around py-0.5">
								{PROCESS_TABLE_ROWS.map((row) => {
									const active = focusedZoneId === row.id;
									const badgeColor = row.grade === "绿电" || row.grade === "A级" ? "var(--dv-green)" : "var(--dv-warn)";
									return (
										<button
											key={row.id}
											type="button"
											onClick={() => setFocusedZoneId(row.id)}
											className="grid w-full cursor-pointer grid-cols-[1.35fr_0.8fr_0.8fr_0.8fr_0.55fr] items-center px-1 py-1 text-left transition-colors"
											style={{
												backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.16)" : "transparent",
												borderLeft: active ? "2px solid var(--dv-accent)" : "2px solid transparent",
											}}
										>
											<span className="truncate font-medium text-[var(--dv-text)]">
												<span className="dv-mono mr-1 text-[9px] text-[var(--dv-accent)]/75">{row.code}</span>
												{row.name}
											</span>
											<span className="dv-num text-right text-[var(--dv-text)]">{row.elec}</span>
											<span className="dv-num text-right text-[var(--dv-muted)]">{row.steam}</span>
											<span className="dv-num text-right text-[var(--dv-accent)]">{row.tce}</span>
											<span className="dv-mono text-right text-[8.5px]" style={{ color: badgeColor }}>
												{row.grade}
											</span>
										</button>
									);
								})}
							</div>
							<div className="dv-num flex items-center justify-between border-t border-[var(--dv-line)] pt-1 text-[9px] text-[var(--dv-muted)]">
								<span>净电: 4,281.2 万kWh</span>
								<span style={{ color: "var(--dv-green)" }}>折标: 11,638.6 tce</span>
							</div>
						</div>
					</DvFrame>

					<DvFrame title="双控与 CCER 履约" code="MOD-06" rightMeta="进度 68%">
						<SliderGaugeList
							items={[
								{
									id: "c1",
									badge: "能耗",
									label: "考核综合能耗进度",
									valueText: "11,638 tce (68.7%)",
									pct: 68.7,
									tone: "accent",
								},
								{
									id: "c2",
									badge: "配额",
									label: "碳配额履约消耗率",
									valueText: "盈余 +12,515 t",
									pct: 54,
									tone: "green",
								},
								{
									id: "c3",
									badge: "CCER",
									label: "全国市场抵消比例(≤5%)",
									valueText: "3.2% / 5.0%",
									pct: 64,
									tone: "accent",
								},
								{
									id: "c4",
									badge: "达标",
									label: "重点设备 A 级达标",
									valueText: "13 / 15 台",
									pct: 86.7,
									tone: "warn",
								},
							]}
						/>
					</DvFrame>
				</div>
			</div>

			{/* 右侧极细工业标尺刻度条 */}
			<aside
				aria-hidden="true"
				className="dv-mono hidden w-4 shrink-0 flex-col items-center justify-between py-6 text-[8.5px] text-[var(--dv-muted)]/45 xl:flex"
			>
				{RULER_TICKS.map((t) => (
					<span key={`rt-${t}`}>{t}</span>
				))}
			</aside>
		</div>
	);
}
