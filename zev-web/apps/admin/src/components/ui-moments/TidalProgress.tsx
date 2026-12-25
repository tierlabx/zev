import { cn } from "@zev/ui/lib/utils";
import { useId } from "react";

interface TidalProgressProps {
	/** 已知进度 0–100 */
	value: number;
	/** 线性条或圆形液面徽章 */
	variant?: "bar" | "orb";
	/** 是否处于活跃流动状态 */
	active?: boolean;
	/** 圆形徽章直径（px） */
	size?: number;
	className?: string;
}

/**
 * UI Moments · 潮汐液面进度组件：
 * - 纯 CSS GPU translateX 双层错相波浪，零 JS rAF 开销
 * - 严格用于已知总量的进度场景；未知等待时长请搭配 SemanticOrbitSpinner
 */
export function TidalProgress({ value, variant = "bar", active = true, size = 24, className }: TidalProgressProps) {
	const clipId = useId().replace(/:/g, "");
	const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

	if (variant === "orb") {
		const waveTop = 100 - clamped;
		return (
			<span
				role="progressbar"
				aria-valuenow={Math.round(clamped)}
				aria-valuemin={0}
				aria-valuemax={100}
				style={{ width: size, height: size }}
				className={cn(
					"relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted/70",
					className,
				)}
			>
				<svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
					<defs>
						<clipPath id={`tidal-orb-${clipId}`}>
							<circle cx="50" cy="50" r="49" />
						</clipPath>
					</defs>
					<g clipPath={`url(#tidal-orb-${clipId})`}>
						<g
							style={{
								transform: `translateY(${waveTop}%)`,
								transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
							}}
						>
							<path
								d="M0 6 Q25 -2 50 6 T100 6 T150 6 T200 6 V120 H0 Z"
								fill="var(--color-primary)"
								opacity="0.34"
								className={active ? "zev-tidal-wave-slow" : undefined}
							/>
							<path
								d="M0 8 Q25 14 50 8 T100 8 T150 8 T200 8 V120 H0 Z"
								fill="var(--color-primary)"
								opacity="0.88"
								className={active ? "zev-tidal-wave-fast" : undefined}
							/>
						</g>
					</g>
				</svg>
			</span>
		);
	}

	return (
		<div
			role="progressbar"
			aria-valuenow={Math.round(clamped)}
			aria-valuemin={0}
			aria-valuemax={100}
			className={cn("relative h-2 w-full overflow-hidden rounded-full bg-muted/85", className)}
		>
			<div
				style={{
					width: `${clamped}%`,
					transition: "width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
				}}
				className="relative h-full overflow-hidden rounded-full bg-primary"
			>
				{active && clamped > 0 && clamped < 100 ? (
					<span
						aria-hidden="true"
						className="zev-tidal-sheen pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/35 to-transparent"
					/>
				) : null}
			</div>
		</div>
	);
}

/**
 * 语义化未知时长双环脉冲加载器（区别于已知百分比进度条）
 */
export function SemanticOrbitSpinner({ className, size = 14 }: { className?: string; size?: number }) {
	return (
		<svg
			viewBox="0 0 24 24"
			width={size}
			height={size}
			fill="none"
			aria-hidden="true"
			className={cn("shrink-0 text-primary zev-orbit-spin", className)}
		>
			<circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.2" />
			<path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
		</svg>
	);
}
