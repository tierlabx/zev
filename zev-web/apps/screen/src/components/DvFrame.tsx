import type { ReactNode } from "react";
import type { ScreenFrameMode } from "../themes";

interface DvFrameProps {
	title: string;
	subtitle?: string;
	rightMeta?: string;
	shortcutIndex?: number;
	liveBadge?: boolean;
	stateMode?: "data" | "loading" | "empty";
	headerExtra?: ReactNode;
	focused?: boolean;
	frameMode: ScreenFrameMode;
	onHoverChange?: (hovering: boolean) => void;
	onClick?: () => void;
	className?: string;
	children: ReactNode;
}

/** 工业双环轨道加载态（呼应 aether-dv-ui 圆形加载组件） */
function DvOrbitLoader() {
	return (
		<div className="my-auto flex flex-col items-center justify-center gap-2.5 py-4 text-[10px] text-[var(--dv-muted)]">
			<div className="relative h-11 w-11">
				<svg viewBox="0 0 48 48" className="dv-spin h-full w-full" fill="none" aria-hidden="true">
					<circle cx="24" cy="24" r="20" stroke="rgba(var(--dv-accent-rgb), 0.16)" strokeWidth="2" />
					<path d="M24 4 A20 20 0 0 1 44 24" stroke="var(--dv-accent)" strokeWidth="2.4" strokeLinecap="round" />
				</svg>
				<svg
					viewBox="0 0 48 48"
					className="dv-spin-reverse absolute inset-0 h-full w-full"
					fill="none"
					aria-hidden="true"
				>
					<path d="M24 38 A14 14 0 0 1 10 24" stroke="var(--dv-accent-2)" strokeWidth="1.8" strokeLinecap="round" />
				</svg>
				<span
					className="dv-checking-pulse absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
					style={{ backgroundColor: "var(--dv-accent)" }}
				/>
			</div>
			<span className="tracking-[0.12em] uppercase">等待接口返回…</span>
		</div>
	);
}

/** 全息线框空状态（呼应 aether-dv-ui 空图表插槽缺省态） */
function DvEmptySlot() {
	return (
		<div className="my-auto flex flex-col items-center justify-center gap-2 py-4 text-[10px] text-[var(--dv-muted)]">
			<svg viewBox="0 0 64 56" className="h-12 w-14 opacity-90" fill="none" aria-hidden="true">
				<polygon
					points="32,8 54,19 32,30 10,19"
					fill="rgba(var(--dv-accent-rgb), 0.18)"
					stroke="var(--dv-accent)"
					strokeWidth="1.2"
				/>
				<polygon
					points="10,19 32,30 32,48 10,37"
					fill="rgba(var(--dv-accent-rgb), 0.08)"
					stroke="var(--dv-line-strong)"
					strokeWidth="1.1"
				/>
				<polygon
					points="54,19 32,30 32,48 54,37"
					fill="rgba(var(--dv-accent-rgb), 0.14)"
					stroke="var(--dv-accent-2)"
					strokeWidth="1.1"
				/>
				<path d="M10 19 L4 12 L26 2 L32 8" stroke="var(--dv-accent)" strokeWidth="1" opacity="0.7" />
				<path d="M54 19 L60 12 L38 2 L32 8" stroke="var(--dv-accent-2)" strokeWidth="1" opacity="0.7" />
			</svg>
			<span className="tracking-[0.1em]">暂无遥测数据</span>
		</div>
	);
}

/**
 * 外框与内容解耦的工业大屏容器（遵循 aether-dv-ui 规范）：
 * - duty（值班模式）：极细线条 + 四角 L 型精雕刻度，将亮度留给核心数据
 * - showroom（展厅模式）：切角几何外框 + 高亮强描边，远距离聚拢指标组
 */
export function DvFrame({
	title,
	subtitle,
	rightMeta,
	shortcutIndex,
	liveBadge = false,
	stateMode = "data",
	headerExtra,
	focused = false,
	frameMode,
	onHoverChange,
	onClick,
	className = "",
	children,
}: DvFrameProps) {
	const isShowroom = frameMode === "showroom";

	return (
		<section
			role={onClick ? "button" : undefined}
			tabIndex={onClick ? 0 : undefined}
			aria-label={onClick ? title : undefined}
			onPointerEnter={() => onHoverChange?.(true)}
			onPointerLeave={() => onHoverChange?.(false)}
			onClick={onClick}
			onKeyDown={(e) => {
				if (onClick && (e.key === "Enter" || e.key === " ")) {
					e.preventDefault();
					onClick();
				}
			}}
			className={`group relative flex flex-col overflow-hidden transition-[border-color,box-shadow,background-color] duration-200 ${
				isShowroom ? "dv-chamfer" : ""
			} ${className}`}
			style={{
				backgroundColor: "var(--dv-panel)",
				border: isShowroom
					? `1.5px solid ${focused ? "var(--dv-accent)" : "var(--dv-line-strong)"}`
					: `1px solid ${focused ? "var(--dv-line-strong)" : "var(--dv-line)"}`,
				boxShadow: focused
					? "inset 0 0 18px rgba(var(--dv-accent-rgb), 0.1), 0 0 16px rgba(var(--dv-accent-rgb), 0.16)"
					: isShowroom
						? "inset 0 1px 0 rgba(var(--dv-accent-rgb), 0.35)"
						: "none",
				cursor: onClick ? "pointer" : "default",
			}}
		>
			{/* 四角精密 L 型校准角标（duty 模式） */}
			{!isShowroom ? (
				<>
					<span className="pointer-events-none absolute top-0 left-0 h-2 w-2 border-t border-l border-[var(--dv-line-strong)]" />
					<span className="pointer-events-none absolute top-0 right-0 h-2 w-2 border-t border-r border-[var(--dv-line-strong)]" />
					<span className="pointer-events-none absolute bottom-0 left-0 h-2 w-2 border-b border-l border-[var(--dv-line-strong)]" />
					<span className="pointer-events-none absolute bottom-0 right-0 h-2 w-2 border-b border-r border-[var(--dv-line-strong)]" />
				</>
			) : null}

			{/* 展厅模式顶部发光能量细条 */}
			{isShowroom ? (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px]"
					style={{
						background:
							"linear-gradient(90deg, transparent 0%, var(--dv-accent) 40%, var(--dv-accent-2) 65%, transparent 100%)",
					}}
				/>
			) : null}

			{/* 顶部标题栏 */}
			<header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--dv-line)] px-3 py-1.5">
				<div className="flex min-w-0 items-center gap-1.5">
					{shortcutIndex !== undefined ? (
						<span className="text-[9px] text-[var(--dv-muted)]">{shortcutIndex}</span>
					) : null}
					<div className="flex min-w-0 flex-col">
						<h2 className="truncate text-[10.5px] font-semibold tracking-[0.14em] text-[var(--dv-text)] uppercase">
							{title}
						</h2>
						{subtitle ? (
							<span className="truncate text-[8.5px] tracking-[0.08em] text-[var(--dv-muted)] uppercase">
								{subtitle}
							</span>
						) : null}
					</div>
				</div>
				<div className="flex shrink-0 items-center gap-2">
					{headerExtra}
					{liveBadge ? (
						<span
							className="inline-flex items-center gap-1 border px-1.5 py-0.5 text-[8.5px] font-semibold tracking-[0.1em]"
							style={{
								borderColor: "var(--dv-line-strong)",
								color: "var(--dv-accent)",
								backgroundColor: "rgba(var(--dv-accent-rgb), 0.1)",
							}}
						>
							<span
								className="dv-checking-pulse h-1.5 w-1.5 rounded-full"
								style={{ backgroundColor: "var(--dv-accent)" }}
							/>
							LIVE
						</span>
					) : null}
					{rightMeta ? (
						<span className="shrink-0 text-[9.5px] tracking-[0.04em] text-[var(--dv-muted)] tabular-nums">
							{rightMeta}
						</span>
					) : null}
				</div>
			</header>

			{/* 业务图表/内容插槽 */}
			<div className="relative flex min-h-0 flex-1 flex-col p-3">
				{stateMode === "loading" ? <DvOrbitLoader /> : stateMode === "empty" ? <DvEmptySlot /> : children}
			</div>
		</section>
	);
}
