import type { ReactNode } from "react";
import type { ScreenFrameMode } from "../themes";

interface DvFrameProps {
	title: string;
	rightMeta?: string;
	shortcutIndex?: number;
	focused?: boolean;
	frameMode: ScreenFrameMode;
	onHoverChange?: (hovering: boolean) => void;
	onClick?: () => void;
	className?: string;
	children: ReactNode;
}

/**
 * 外框与内容解耦的工业大屏容器（遵循 aether-dv-ui 规范）：
 * - duty（值班模式）：极细线条 + 四角 L 型精雕刻度，将亮度留给核心数据
 * - showroom（展厅模式）：切角几何外框 + 高亮强描边，远距离聚拢指标组
 */
export function DvFrame({
	title,
	rightMeta,
	shortcutIndex,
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
					? "inset 0 0 18px rgba(var(--dv-accent-rgb), 0.08), 0 0 14px rgba(var(--dv-accent-rgb), 0.14)"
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

			{/* 顶部标题栏 */}
			<header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--dv-line)] px-3 py-1.5">
				<div className="flex min-w-0 items-center gap-1.5">
					{shortcutIndex !== undefined ? (
						<span className="text-[9px] text-[var(--dv-muted)]">{shortcutIndex}</span>
					) : null}
					<h2 className="truncate text-[10.5px] font-semibold tracking-[0.14em] text-[var(--dv-text)] uppercase">
						{title}
					</h2>
				</div>
				{rightMeta ? (
					<span className="shrink-0 text-[9.5px] tracking-[0.04em] text-[var(--dv-muted)] tabular-nums">
						{rightMeta}
					</span>
				) : null}
			</header>

			{/* 业务图表/内容插槽 */}
			<div className="relative flex min-h-0 flex-1 flex-col p-3">{children}</div>
		</section>
	);
}
