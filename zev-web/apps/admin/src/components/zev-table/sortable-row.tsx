import type { DraggableAttributes, UniqueIdentifier } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TableRow } from "@zev/ui/components/table";
import { cn } from "@zev/ui/lib/utils";
import { GripVertical } from "lucide-react";
import { type CSSProperties, createContext, type ReactNode, useCallback, useContext, useMemo } from "react";

type SortableListeners = ReturnType<typeof useSortable>["listeners"];

interface RowDragHandleContextValue {
	attributes: DraggableAttributes;
	listeners: SortableListeners;
	isDragging: boolean;
}

const RowDragHandleContext = createContext<RowDragHandleContextValue | null>(null);

export interface SortableTableRowProps {
	id: UniqueIdentifier;
	dataIndex: number;
	measureElement: (node: HTMLTableRowElement | null) => void;
	onClick?: () => void;
	selected?: boolean;
	className?: string;
	children: ReactNode;
}

/**
 * 可拖拽排序表格行（基于 @dnd-kit/sortable），仅在 ZevTable 开启 onRowReorder 时挂载。
 */
export function SortableTableRow({
	id,
	dataIndex,
	measureElement,
	onClick,
	selected,
	className,
	children,
}: SortableTableRowProps) {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

	const mergedRef = useCallback(
		(node: HTMLTableRowElement | null) => {
			setNodeRef(node);
			measureElement(node);
		},
		[setNodeRef, measureElement],
	);

	const style: CSSProperties = {
		transform: CSS.Transform.toString(transform),
		transition,
	};

	const contextValue = useMemo<RowDragHandleContextValue>(
		() => ({ attributes, listeners, isDragging }),
		[attributes, listeners, isDragging],
	);

	return (
		<RowDragHandleContext.Provider value={contextValue}>
			<TableRow
				ref={mergedRef}
				data-index={dataIndex}
				onClick={onClick}
				data-state={selected ? "selected" : undefined}
				style={style}
				className={cn(className, isDragging && "relative z-20 opacity-90 shadow-md ring-1 ring-border")}
			>
				{children}
			</TableRow>
		</RowDragHandleContext.Provider>
	);
}

export interface RowDragHandleProps {
	disabled?: boolean;
	title?: string;
	className?: string;
}

/**
 * 表格行拖拽把手：自动绑定当前 SortableTableRow 的指针与键盘拖拽事件。
 */
export function RowDragHandle({ disabled, title = "拖拽调整同级顺序", className }: RowDragHandleProps) {
	const ctx = useContext(RowDragHandleContext);
	if (!ctx || disabled) {
		return (
			<span className={cn("inline-flex h-6 w-6 items-center justify-center text-muted-foreground/30", className)}>
				<GripVertical className="h-3.5 w-3.5" />
			</span>
		);
	}

	return (
		<button
			type="button"
			title={title}
			aria-label={title}
			onClick={(e) => e.stopPropagation()}
			className={cn(
				"inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground/60 hover:bg-muted hover:text-foreground cursor-grab active:cursor-grabbing touch-none",
				ctx.isDragging && "text-foreground",
				className,
			)}
			{...ctx.attributes}
			{...ctx.listeners}
		>
			<GripVertical className="h-3.5 w-3.5" />
		</button>
	);
}
