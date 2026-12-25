import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { motion } from "motion/react";
import type { KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { useCallback, useRef } from "react";

interface DialPreset {
	label: string;
	value: number;
}

interface TactileDialProps {
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	label?: string;
	presets?: readonly DialPreset[];
	className?: string;
}

const TICK_SLOTS = Array.from({ length: 21 }, (_, idx) => ({
	id: `tick-${idx}`,
	ratio: idx / 20,
	major: idx % 5 === 0,
}));

function clampStep(raw: number, min: number, max: number, step: number): number {
	const clamped = Math.min(max, Math.max(min, raw));
	const snapped = Math.round((clamped - min) / step) * step + min;
	return Number(snapped.toFixed(2));
}

/**
 * UI Moments · 精密刻度拖拽调谐器（Tactile Dial）：
 * - 21 根精密刻度尺 + 弹簧阻尼指针 + 滚轮微调 + ARIA slider 完整键盘支持
 * - 内置语义档位快选（默认：精确 / 均衡 / 创意）
 */
export function TactileDial({
	value,
	onChange,
	min = 0,
	max = 2,
	step = 0.1,
	label = "Temperature",
	presets,
	className,
}: TactileDialProps) {
	const reduce = useShouldReduceMotion();
	const trackRef = useRef<HTMLDivElement | null>(null);
	const safeVal = clampStep(Number.isFinite(value) ? value : min, min, max, step);
	const pct = ((safeVal - min) / Math.max(0.0001, max - min)) * 100;

	const updateFromClientX = useCallback(
		(clientX: number) => {
			const el = trackRef.current;
			if (!el) return;
			const rect = el.getBoundingClientRect();
			if (rect.width <= 0) return;
			const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
			onChange(clampStep(min + ratio * (max - min), min, max, step));
		},
		[min, max, step, onChange],
	);

	const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
		e.currentTarget.setPointerCapture(e.pointerId);
		updateFromClientX(e.clientX);
	};

	const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
		if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
		updateFromClientX(e.clientX);
	};

	const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
		e.preventDefault();
		const delta = e.deltaY < 0 ? step : -step;
		onChange(clampStep(safeVal + delta, min, max, step));
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
		if (e.key === "ArrowRight" || e.key === "ArrowUp") {
			e.preventDefault();
			onChange(clampStep(safeVal + step, min, max, step));
		} else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
			e.preventDefault();
			onChange(clampStep(safeVal - step, min, max, step));
		} else if (e.key === "Home") {
			e.preventDefault();
			onChange(min);
		} else if (e.key === "End") {
			e.preventDefault();
			onChange(max);
		}
	};

	return (
		<div className={cn("space-y-2 rounded-[var(--ui-radius-control)] border border-border bg-muted/30 p-3", className)}>
			<div className="flex items-center justify-between gap-2">
				<span className="font-mono text-sm font-semibold text-foreground tabular-nums">{safeVal.toFixed(1)}</span>
				{presets && presets.length > 0 ? (
					<div className="flex items-center gap-1">
						{presets.map((preset) => {
							const active = Math.abs(safeVal - preset.value) < step * 0.5;
							return (
								<button
									key={preset.label}
									type="button"
									onClick={() => onChange(preset.value)}
									className={cn(
										"cursor-pointer rounded-[6px] px-2 py-0.5 text-[11px] font-medium transition-colors",
										active
											? "bg-primary text-primary-foreground"
											: "bg-background/80 text-muted-foreground hover:bg-accent hover:text-foreground",
									)}
								>
									{preset.label}
								</button>
							);
						})}
					</div>
				) : null}
			</div>

			<div
				ref={trackRef}
				role="slider"
				tabIndex={0}
				aria-label={label}
				aria-valuemin={min}
				aria-valuemax={max}
				aria-valuenow={safeVal}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onWheel={handleWheel}
				onKeyDown={handleKeyDown}
				className="relative flex h-8 cursor-ew-resize touch-none select-none items-end rounded-[6px] px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				{/* 21 根精密刻度尺 */}
				<div className="flex h-full w-full items-end justify-between pb-1">
					{TICK_SLOTS.map((tick) => {
						const lit = tick.ratio * 100 <= pct + 0.5;
						return (
							<span
								key={tick.id}
								className={cn(
									"w-px rounded-full transition-colors",
									tick.major ? "h-4" : "h-2.5",
									lit ? "bg-primary" : "bg-border",
								)}
							/>
						);
					})}
				</div>

				{/* 弹簧阻尼游标指针 */}
				<motion.span
					aria-hidden="true"
					initial={false}
					animate={{ left: `${pct}%` }}
					transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 32 }}
					className="pointer-events-none absolute top-0.5 -ml-[5px] flex flex-col items-center"
				>
					<span className="h-2.5 w-2.5 rounded-full border-2 border-background bg-primary shadow-xs" />
					<span className="h-4 w-[2px] rounded-full bg-primary/85" />
				</motion.span>
			</div>
		</div>
	);
}

const PEBBLE_SLOTS = [
	{ id: "pb-1", threshold: 0.2 },
	{ id: "pb-2", threshold: 0.4 },
	{ id: "pb-3", threshold: 0.6 },
	{ id: "pb-4", threshold: 0.8 },
	{ id: "pb-5", threshold: 1.0 },
] as const;

/**
 * UI Moments · 石子评分可视化（Pebble Score）：
 * 将 0–1 连续评测分值转译为 5 颗温润椭圆石子的呼吸点亮状态
 */
export function PebbleScore({ score, className }: { score: number; className?: string }) {
	const reduce = useShouldReduceMotion();
	const safeScore = Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0));

	return (
		<span className={cn("inline-flex items-center gap-1.5", className)} title={`Score ${safeScore.toFixed(2)} / 1.00`}>
			<span className="inline-flex items-center gap-1" aria-hidden="true">
				{PEBBLE_SLOTS.map((slot, pos) => {
					const fill = Math.max(0, Math.min(1, (safeScore - (slot.threshold - 0.2)) / 0.2));
					return (
						<motion.span
							key={slot.id}
							whileHover={reduce ? undefined : { y: -1.5, scale: 1.15 }}
							transition={{ type: "spring", stiffness: 450, damping: 24 }}
							className="relative h-2.5 w-3.5 overflow-hidden rounded-full border border-border/80 bg-muted/60"
							style={{
								borderRadius: pos % 2 === 0 ? "58% 42% 52% 48%" : "44% 56% 46% 54%",
							}}
						>
							{fill > 0 ? (
								<span
									className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300"
									style={{ width: `${Math.round(fill * 100)}%`, opacity: 0.55 + fill * 0.45 }}
								/>
							) : null}
						</motion.span>
					);
				})}
			</span>
			<span className="font-mono text-[11px] font-medium text-foreground tabular-nums">{safeScore.toFixed(2)}</span>
		</span>
	);
}
