import { cn } from "@zev/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentType, ReactNode } from "react";

export interface TreeTableCellProps {
	/** 当前节点层级（0 为根节点） */
	level: number;
	/** 是否有子节点 */
	hasChildren: boolean;
	/** 是否处于展开状态 */
	isExpanded: boolean;
	/** 切换展开/折叠回调 */
	onToggle: () => void;
	/** 祖先层级连接线标记：true 表示该祖先列后续仍有兄弟节点，需要绘制贯穿竖线 */
	ancestorLines?: boolean[];
	/** 当前节点是否为同级最后一个子节点（决定 L 型还是 ├ 型分支线） */
	isLast?: boolean;
	/** 节点图标 */
	icon?: ComponentType<{ className?: string }>;
	/** 根节点图标使用主题强调色 */
	accentRoot?: boolean;
	/** 子节点数量角标（仅在 > 0 时展示） */
	childCount?: number;
	/** 主标题文本或自定义内容 */
	children: ReactNode;
	className?: string;
}

const INDENT_WIDTH = 22;

/**
 * 统一树形表格单元格组件：
 * - 带平滑旋转动画的展开/折叠箭头（-90° ↔ 0°）
 * - 精准的树形参考连接线（├ / └ / │），支持任意嵌套层级
 * - 清晰的根节点与子节点视觉层级与可选子节点计数徽标
 */
export function TreeTableCell({
	level,
	hasChildren,
	isExpanded,
	onToggle,
	ancestorLines = [],
	isLast = false,
	icon: Icon,
	accentRoot = true,
	childCount,
	children,
	className,
}: TreeTableCellProps) {
	const lineSlots = ancestorLines.map((showLine, depth) => ({
		key: `lvl-${level}-d-${depth}`,
		showLine,
	}));

	return (
		<div className={cn("relative flex items-center min-w-0 h-full", className)}>
			{/* 层级参考连接线 */}
			{level > 0 ? (
				<div aria-hidden="true" className="flex items-stretch self-stretch shrink-0 pointer-events-none select-none">
					{lineSlots.map((slot) => (
						<span key={slot.key} style={{ width: INDENT_WIDTH }} className="relative flex self-stretch">
							{slot.showLine ? (
								<span className="absolute left-1/2 -top-2.5 -bottom-2.5 w-px -translate-x-1/2 bg-border/80" />
							) : null}
						</span>
					))}
					<span style={{ width: INDENT_WIDTH }} className="relative flex self-stretch">
						{/* 上半段竖线 */}
						<span
							className={cn(
								"absolute left-1/2 -top-2.5 w-px -translate-x-1/2 bg-border/80",
								isLast ? "bottom-1/2" : "-bottom-2.5",
							)}
						/>
						{/* 横向分支线 */}
						<span className="absolute left-1/2 right-0 top-1/2 h-px -translate-y-1/2 bg-border/80" />
					</span>
				</div>
			) : null}

			{/* 展开/折叠按钮（平滑旋转动画） */}
			{hasChildren ? (
				<button
					type="button"
					aria-expanded={isExpanded}
					onClick={(e) => {
						e.stopPropagation();
						onToggle();
					}}
					className={cn(
						"mr-1.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors",
						"hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
					)}
				>
					<motion.span
						initial={false}
						animate={{ rotate: isExpanded ? 0 : -90 }}
						transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
						className="flex items-center justify-center"
					>
						<ChevronDown className="h-3.5 w-3.5" />
					</motion.span>
				</button>
			) : (
				<span className="mr-1.5 w-5 shrink-0" />
			)}

			{/* 节点图标 */}
			{Icon ? (
				<span
					className={cn(
						"mr-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors",
						level === 0 && accentRoot ? "bg-primary/10 text-primary" : "bg-muted/75 text-muted-foreground",
					)}
				>
					<Icon className="h-3.5 w-3.5" />
				</span>
			) : null}

			{/* 标题 */}
			<span className={cn("truncate", level === 0 ? "font-semibold text-foreground" : "font-medium text-foreground")}>
				{children}
			</span>

			{/* 子节点数量徽标 */}
			{childCount !== undefined && childCount > 0 ? (
				<span className="ml-2 rounded-full bg-muted px-1.5 py-0 font-mono text-[10px] leading-4 tabular-nums text-muted-foreground shrink-0">
					{childCount}
				</span>
			) : null}
		</div>
	);
}
