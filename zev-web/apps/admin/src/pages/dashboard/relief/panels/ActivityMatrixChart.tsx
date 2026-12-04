import { useState } from "react";
import type { ReliefMatrixColumn, SemanticTone } from "../types";

interface ActivityMatrixChartProps {
	columns: readonly ReliefMatrixColumn[];
}

const MATRIX_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

function getLevelStyle(level: number): string {
	switch (level) {
		case 3:
			return "bg-primary/90";
		case 2:
			return "bg-info/65";
		default:
			return "bg-border/60";
	}
}

/**
 * 复刻参考图一的 7×8 活跃时段矩阵堆叠微块图（语义化列按钮 + 微块，悬停或聚焦高亮对应列）。
 */
export function ActivityMatrixChart({ columns }: ActivityMatrixChartProps) {
	const [activeCol, setActiveCol] = useState<string | null>(null);

	return (
		<div className="grid grid-cols-7 gap-1.5 w-full pt-1">
			{columns.map((col) => {
				const isActive = activeCol === col.day;
				const isDimmed = activeCol !== null && !isActive;

				return (
					<button
						key={col.day}
						type="button"
						onMouseEnter={() => setActiveCol(col.day)}
						onMouseLeave={() => setActiveCol(null)}
						onFocus={() => setActiveCol(col.day)}
						onBlur={() => setActiveCol(null)}
						className={[
							"flex flex-col items-center gap-1.5 cursor-pointer transition-opacity duration-150 focus:outline-none",
							isDimmed ? "opacity-45" : "opacity-100",
						].join(" ")}
					>
						<span className="flex flex-col-reverse gap-[3px] w-full">
							{MATRIX_SLOTS.map((slot) => {
								const level = col.levels[slot] ?? 1;
								return (
									<span
										key={`${col.day}-slot-${slot}`}
										className={["block h-[6px] w-full rounded-[2px]", getLevelStyle(level)].join(" ")}
									/>
								);
							})}
						</span>
						<span className="text-[9px] font-medium text-muted-foreground select-none">{col.day}</span>
					</button>
				);
			})}
		</div>
	);
}

interface RadialRingStatProps {
	percent: number;
	label: string;
	subLabel: string;
	tone: SemanticTone;
}

function getRingStroke(tone: SemanticTone): string {
	switch (tone) {
		case "primary":
			return "var(--color-primary)";
		case "info":
			return "var(--color-info)";
		case "success":
			return "var(--color-success)";
		case "warning":
			return "var(--color-warning)";
	}
}

/**
 * 精致 SVG 环形进度统计环（参考图一右下角双环形指标）。
 */
export function RadialRingStat({ percent, label, subLabel, tone }: RadialRingStatProps) {
	const radius = 19;
	const circumference = 2 * Math.PI * radius;
	const clamped = Math.max(0, Math.min(100, percent));
	const dashOffset = circumference * (1 - clamped / 100);

	return (
		<div className="flex items-center gap-3">
			<div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
				<svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90" aria-hidden="true">
					<circle
						cx="24"
						cy="24"
						r={radius}
						fill="none"
						stroke="var(--color-border)"
						strokeOpacity="0.65"
						strokeWidth="4"
					/>
					<circle
						cx="24"
						cy="24"
						r={radius}
						fill="none"
						stroke={getRingStroke(tone)}
						strokeWidth="4"
						strokeLinecap="round"
						strokeDasharray={circumference}
						strokeDashoffset={dashOffset}
					/>
				</svg>
				<span className="absolute text-[11px] font-bold tabular-nums text-foreground">{clamped}%</span>
			</div>
			<div className="min-w-0 leading-tight">
				<div className="text-xs font-semibold text-foreground tabular-nums truncate">{label}</div>
				<div className="text-[11px] text-muted-foreground truncate mt-0.5">{subLabel}</div>
			</div>
		</div>
	);
}
