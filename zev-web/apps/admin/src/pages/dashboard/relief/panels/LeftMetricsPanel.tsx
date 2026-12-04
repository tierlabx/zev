import { CountingNumber } from "@animate-ui/react/primitives/texts/counting-number";
import { DeltaBadge } from "@zev/ui/components/delta-badge";
import { Activity, Bot } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { useI18n } from "@/i18n";
import {
	RELIEF_ACTIVITY_MATRIX,
	RELIEF_MONTHLY_SERIES,
	RELIEF_OVERVIEW_METRICS,
	RELIEF_QUOTA_ITEMS,
} from "../showcase-data";
import type { SemanticTone } from "../types";
import { ActivityMatrixChart } from "./ActivityMatrixChart";

function getGroupSeparator(locale: string): string | undefined {
	return new Intl.NumberFormat(locale).formatToParts(1000).find((part) => part.type === "group")?.value;
}

function getSegmentClass(tone: SemanticTone): string {
	switch (tone) {
		case "primary":
			return "bg-primary";
		case "info":
			return "bg-info";
		case "success":
			return "bg-success";
		case "warning":
			return "bg-warning";
	}
}

/**
 * 看板左侧悬浮磨砂指标面板：
 * 顶层超大号核心调度总量 + 2 个主题图标二级指标，下方双列微图磨砂玻璃卡片。
 */
export function LeftMetricsPanel() {
	const { locale, t } = useI18n();
	const thousandSeparator = getGroupSeparator(locale);
	const numberFmt = new Intl.NumberFormat(locale);

	return (
		<div className="flex flex-col gap-3.5 w-full">
			{/* 顶层无框悬浮总量 KPI（禁止装饰性页面大标题，直接呈现核心数字） */}
			<div className="pointer-events-auto px-1">
				<div className="text-xs font-medium text-muted-foreground">{t("dashboard.relief.totalDispatches")}</div>
				<div className="mt-1 text-3xl xl:text-[34px] font-bold tracking-tight tabular-nums text-foreground leading-none">
					<CountingNumber number={RELIEF_OVERVIEW_METRICS.totalDispatches} thousandSeparator={thousandSeparator} />
				</div>

				<div className="mt-4 grid grid-cols-2 gap-3">
					<div className="flex items-center gap-2.5">
						<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/14 text-primary">
							<Bot className="h-4 w-4" />
						</span>
						<div className="min-w-0">
							<div className="text-[11px] text-muted-foreground truncate">{t("dashboard.relief.agentRuns")}</div>
							<div className="text-sm font-bold tabular-nums text-foreground">
								{numberFmt.format(RELIEF_OVERVIEW_METRICS.agentRuns)}
							</div>
						</div>
					</div>

					<div className="flex items-center gap-2.5">
						<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-info/14 text-info">
							<Activity className="h-4 w-4" />
						</span>
						<div className="min-w-0">
							<div className="text-[11px] text-muted-foreground truncate">{t("dashboard.relief.activeSessions")}</div>
							<div className="text-sm font-bold tabular-nums text-foreground">
								{numberFmt.format(RELIEF_OVERVIEW_METRICS.activeSessions)}
							</div>
						</div>
					</div>
				</div>
			</div>

			{/* 下方双列磨砂玻璃卡片组合 */}
			<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pointer-events-auto">
				{/* 左列上下双卡：月度折线 + 算力配额多段条 */}
				<div className="flex flex-col gap-2.5">
					<div className="rounded-2xl bg-card/80 dark:bg-card/74 backdrop-blur-md border border-border/65 p-3 shadow-xs">
						<div className="flex items-center justify-between gap-2">
							<span className="text-[11px] font-medium text-muted-foreground">
								{t("dashboard.relief.monthlyThroughput")}
							</span>
							<DeltaBadge value={RELIEF_OVERVIEW_METRICS.monthlyDelta} />
						</div>
						<div className="mt-1 text-lg font-bold tabular-nums text-foreground">
							{numberFmt.format(RELIEF_OVERVIEW_METRICS.monthlyThroughput)}
						</div>
						<div className="mt-2 h-12 w-full">
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart data={[...RELIEF_MONTHLY_SERIES]} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
									<defs>
										<linearGradient id="reliefMonthlyFill" x1="0" y1="0" x2="0" y2="1">
											<stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.28} />
											<stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
										</linearGradient>
									</defs>
									<Area
										type="monotone"
										dataKey="value"
										stroke="var(--color-primary)"
										strokeWidth={1.8}
										fill="url(#reliefMonthlyFill)"
										isAnimationActive={false}
									/>
								</AreaChart>
							</ResponsiveContainer>
						</div>
					</div>

					<div className="rounded-2xl bg-card/80 dark:bg-card/74 backdrop-blur-md border border-border/65 p-3 shadow-xs">
						<div className="text-[11px] font-medium text-muted-foreground">{t("dashboard.relief.computeQuota")}</div>
						<div className="mt-2.5 space-y-2.5">
							{RELIEF_QUOTA_ITEMS.map((item) => (
								<div key={item.id}>
									<div className="flex items-center justify-between text-[11px]">
										<span className="text-foreground/90 font-medium truncate">
											{t(`dashboard.relief.quota.${item.id}`)}
										</span>
										<span className="text-muted-foreground tabular-nums">{numberFmt.format(item.total)}</span>
									</div>
									<div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-muted/70 gap-0.5">
										{item.segments.map((seg) => (
											<span
												key={`${item.id}-${seg.tone}`}
												style={{ width: `${seg.percent}%` }}
												className={["h-full rounded-full", getSegmentClass(seg.tone)].join(" ")}
											/>
										))}
									</div>
								</div>
							))}
						</div>
					</div>
				</div>

				{/* 右列高卡：7×8 活跃时段矩阵堆叠微块图 */}
				<div className="rounded-2xl bg-card/80 dark:bg-card/74 backdrop-blur-md border border-border/65 p-3 shadow-xs flex flex-col justify-between">
					<div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-[11px] font-medium text-muted-foreground">
								{t("dashboard.relief.totalActivity")}
							</span>
							<DeltaBadge value={RELIEF_OVERVIEW_METRICS.totalActivityDelta} />
						</div>
						<div className="mt-1 text-lg font-bold tabular-nums text-foreground">
							{numberFmt.format(RELIEF_OVERVIEW_METRICS.totalActivityCount)}
						</div>
						<div className="text-[11px] text-muted-foreground mt-0.5">{t("dashboard.relief.totalActivityDesc")}</div>
					</div>

					<div className="mt-3">
						<ActivityMatrixChart columns={RELIEF_ACTIVITY_MATRIX} />
					</div>
				</div>
			</div>
		</div>
	);
}
