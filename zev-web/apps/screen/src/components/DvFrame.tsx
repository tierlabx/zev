import type { ReactNode } from "react";

interface DvFrameProps {
	title: string;
	code?: string;
	rightMeta?: string;
	shortcutIndex?: number;
	liveBadge?: boolean;
	stateMode?: "data" | "loading" | "empty";
	headerExtra?: ReactNode;
	focused?: boolean;
	onHoverChange?: (hovering: boolean) => void;
	onClick?: () => void;
	className?: string;
	bodyClassName?: string;
	children: ReactNode;
}

/** 工业双环轨道加载态 */
function DvOrbitLoader() {
	return (
		<div className="my-auto flex flex-col items-center justify-center gap-2 py-3 text-[10px] text-[var(--dv-muted)]">
			<div className="relative h-10 w-10">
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
			</div>
			<span className="tracking-[0.12em]">等待接口返回…</span>
		</div>
	);
}

/** 全息线框空状态 */
function DvEmptySlot() {
	return (
		<div className="my-auto flex flex-col items-center justify-center gap-1.5 py-3 text-[10px] text-[var(--dv-muted)]">
			<svg viewBox="0 0 64 52" className="h-11 w-13 opacity-90" fill="none" aria-hidden="true">
				<polygon
					points="32,8 54,19 32,30 10,19"
					fill="rgba(var(--dv-accent-rgb), 0.16)"
					stroke="var(--dv-accent)"
					strokeWidth="1.2"
				/>
				<polygon
					points="10,19 32,30 32,46 10,35"
					fill="rgba(var(--dv-accent-rgb), 0.06)"
					stroke="var(--dv-line-strong)"
					strokeWidth="1"
				/>
				<polygon
					points="54,19 32,30 32,46 54,35"
					fill="rgba(var(--dv-accent-rgb), 0.12)"
					stroke="var(--dv-accent-2)"
					strokeWidth="1"
				/>
			</svg>
			<span className="tracking-[0.1em]">暂无遥测数据</span>
		</div>
	);
}

/**
 * 9-Slice 精雕工业 HUD 玻璃态容器：
 * 汲取恒神智慧能碳驾驶舱（四角亮青加粗 L 角标 + 顶边巡航流光束 + 双环靶心标题 + MOD 编号）
 */
export function DvFrame({
	title,
	code,
	rightMeta,
	shortcutIndex,
	liveBadge = false,
	stateMode = "data",
	headerExtra,
	focused = false,
	onHoverChange,
	onClick,
	className = "",
	bodyClassName = "",
	children,
}: DvFrameProps) {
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
			className={`dv-hud-panel relative flex flex-col overflow-hidden border transition-[border-color,box-shadow] duration-200 ${className}`}
			style={{
				borderColor: focused ? "var(--dv-accent)" : "var(--dv-line)",
				boxShadow: focused
					? "inset 0 0 22px rgba(var(--dv-accent-rgb), 0.12), 0 0 18px rgba(var(--dv-accent-rgb), 0.2)"
					: undefined,
				cursor: onClick ? "pointer" : "default",
			}}
		>
			{/* 四角加粗亮青 L 型精密校准角标 */}
			<span
				aria-hidden="true"
				className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 border-[var(--dv-accent)]"
			/>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t-2 border-r-2 border-[var(--dv-accent)]"
			/>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-[var(--dv-accent)]/85"
			/>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 border-[var(--dv-accent)]/85"
			/>

			{/* 顶部巡航流光光束 */}
			<span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden">
				<span
					className="dv-ridge-cruise block h-full w-20"
					style={{
						background: "linear-gradient(90deg, transparent, var(--dv-accent), transparent)",
					}}
				/>
			</span>

			{/* 标题栏：双环靶心微光点 + 中文加粗标题 + 右侧汇总/MOD编码 */}
			<header className="relative flex shrink-0 items-center justify-between gap-2 border-b border-[var(--dv-line)] bg-[rgba(var(--dv-accent-rgb),0.04)] px-3 py-1.5">
				<div className="flex min-w-0 items-center gap-2">
					{shortcutIndex !== undefined ? (
						<span className="dv-mono text-[9.5px] text-[var(--dv-muted)]">{shortcutIndex}</span>
					) : (
						<span
							aria-hidden="true"
							className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center rounded-full border border-[var(--dv-accent)]/70"
						>
							<span
								className="h-1 w-1 rounded-full"
								style={{ backgroundColor: "var(--dv-accent)", boxShadow: "0 0 6px var(--dv-accent)" }}
							/>
						</span>
					)}
					<h2 className="truncate text-[12.5px] font-semibold tracking-[0.06em] text-[var(--dv-text)]">{title}</h2>
				</div>

				<div className="flex shrink-0 items-center gap-2">
					{headerExtra}
					{liveBadge ? (
						<span className="dv-mono inline-flex items-center gap-1 border border-[var(--dv-accent)]/40 bg-[rgba(var(--dv-accent-rgb),0.1)] px-1.5 py-0.5 text-[8.5px] font-semibold text-[var(--dv-accent)]">
							<span
								className="dv-checking-pulse h-1.5 w-1.5 rounded-full"
								style={{ backgroundColor: "var(--dv-accent)" }}
							/>
							LIVE
						</span>
					) : null}
					{rightMeta ? <span className="dv-num text-[10px] text-[var(--dv-muted)]">{rightMeta}</span> : null}
					{code ? (
						<span className="dv-mono text-[9.5px] tracking-[0.08em] text-[var(--dv-accent)]/75">{code}</span>
					) : null}
				</div>
			</header>

			{/* 业务内容插槽 */}
			<div className={`relative flex min-h-0 flex-1 flex-col p-2.5 ${bodyClassName}`}>
				{stateMode === "loading" ? <DvOrbitLoader /> : stateMode === "empty" ? <DvEmptySlot /> : children}
			</div>
		</section>
	);
}
