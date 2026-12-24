import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";

declare module "@tanstack/react-table" {
	interface ColumnMeta<TData extends RowData, TValue> {
		fixed?: "left" | "right";
	}
}

export interface ZevTableProps<TData, TValue> {
	columns: ColumnDef<TData, TValue>[];
	data: TData[];
	isLoading?: boolean;

	// 分页相关
	pagination?: boolean;
	page?: number;
	pageSize?: number;
	total?: number;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;

	// 行选择相关
	enableRowSelection?: boolean;
	onSelectionChange?: (selectedRows: TData[]) => void;
	/** 批量操作悬浮卡展示的实体名（例如「用户」「角色」） */
	bulkEntityName?: string;
	/** 勾选行后在底部悬浮批量操作卡中渲染的操作按钮 */
	renderBulkActions?: (context: { selectedRows: TData[]; clearSelection: () => void }) => ReactNode;

	// 工具栏插槽（与内置视图列显隐按钮合并为同一行）
	toolbarLeft?: ReactNode;
	toolbarRight?: ReactNode;

	// 样式与配置
	className?: string;
	containerHeight?: string | number;
	showToolbar?: boolean;
	onRowClick?: (row: TData) => void;
	/** 传入后启用 @dnd-kit 行拖拽排序，回调返回被拖行与目标行的主键 ID */
	onRowReorder?: (activeId: string | number, overId: string | number) => void;
}
