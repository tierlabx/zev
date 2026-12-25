import {
	closestCenter,
	DndContext,
	type DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
	type ColumnDef,
	flexRender,
	getCoreRowModel,
	getSortedRowModel,
	type RowSelectionState,
	type SortingState,
	useReactTable,
	type VisibilityState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zev/ui/components/table";
import { cn } from "@zev/ui/lib/utils";
import { ChevronDown, ChevronsUpDown, ChevronUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useI18n } from "@/i18n";

import { BulkActionsBar } from "./bulk-actions-bar";
import { Pagination } from "./pagination";
import { SortableTableRow } from "./sortable-row";
import { ZevTableSkeleton } from "./table-skeleton";
import { TableToolbar } from "./table-toolbar";
import type { ZevTableProps } from "./types";
import { getPinningStyles } from "./utils";

export { BulkActionsBar, type BulkActionsBarProps } from "./bulk-actions-bar";
export { type FacetedFilterOption, TableFacetedFilter, type TableFacetedFilterProps } from "./faceted-filter";
export { RowDragHandle, type RowDragHandleProps } from "./sortable-row";
export { TreeTableCell, type TreeTableCellProps } from "./tree-cell";

export function ZevTable<TData, TValue>({
	columns,
	data,
	isLoading,
	pagination = true,
	page = 1,
	pageSize = 10,
	total = 0,
	onPageChange,
	onPageSizeChange,
	enableRowSelection = false,
	onSelectionChange,
	bulkEntityName,
	renderBulkActions,
	toolbarLeft,
	toolbarRight,
	className,
	containerHeight,
	showToolbar = true,
	onRowClick,
	onRowReorder,
}: ZevTableProps<TData, TValue>) {
	const { t } = useI18n();
	const [sorting, setSorting] = useState<SortingState>([]);
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

	const pinnedLeft = useMemo(
		() =>
			columns
				// biome-ignore lint/suspicious/noExplicitAny: Accessor key is only available on AccessorColumnDef
				.filter((c: ColumnDef<TData, TValue>) => (c.meta as any)?.fixed === "left")
				// biome-ignore lint/suspicious/noExplicitAny: Accessor key is only available on AccessorColumnDef
				.map((c: any) => c.accessorKey || c.id) as string[],
		[columns],
	);
	const pinnedRight = useMemo(
		() =>
			columns
				// biome-ignore lint/suspicious/noExplicitAny: Accessor key is only available on AccessorColumnDef
				.filter((c: ColumnDef<TData, TValue>) => (c.meta as any)?.fixed === "right")
				// biome-ignore lint/suspicious/noExplicitAny: Accessor key is only available on AccessorColumnDef
				.map((c: any) => c.accessorKey || c.id) as string[],
		[columns],
	);

	const table = useReactTable({
		data,
		columns,
		state: {
			sorting,
			columnVisibility,
			rowSelection,
			columnPinning: { left: pinnedLeft, right: pinnedRight },
		},
		enableRowSelection,
		enablePinning: true,
		enableColumnResizing: true,
		columnResizeMode: "onChange",
		onRowSelectionChange: setRowSelection,
		onSortingChange: setSorting,
		onColumnVisibilityChange: setColumnVisibility,
		getCoreRowModel: getCoreRowModel(),
		getSortedRowModel: getSortedRowModel(),
	});

	const selectedRows = useMemo(() => {
		void rowSelection;
		return table.getSelectedRowModel().rows.map((row) => row.original);
	}, [rowSelection, table]);

	const clearSelection = useCallback(() => {
		setRowSelection({});
	}, []);

	// Trigger onSelectionChange when rowSelection changes
	useEffect(() => {
		if (onSelectionChange) {
			onSelectionChange(selectedRows);
		}
	}, [selectedRows, onSelectionChange]);

	const { rows } = table.getRowModel();
	const tableContainerRef = useRef<HTMLDivElement>(null);

	const dndSensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	const sortableRowIds = useMemo(
		() =>
			rows.map((row) => {
				// biome-ignore lint/suspicious/noExplicitAny: Generic row mapping fallback
				const original = row.original as any;
				return (original.ID || original.id || row.id) as string | number;
			}),
		[rows],
	);

	const handleDragEnd = useCallback(
		(event: DragEndEvent) => {
			if (!onRowReorder) return;
			const { active, over } = event;
			if (!over || active.id === over.id) return;
			onRowReorder(active.id, over.id);
		},
		[onRowReorder],
	);

	// 遵循 300ms 防闪烁阈值：快请求不闪烁骨架屏，慢请求显示 Skeleton 或顶部进度条
	const showLoading = useDelayedLoading(Boolean(isLoading));

	// 统一保留虚拟化支持，在不分页（加载大量数据）时提升性能
	const rowVirtualizer = useVirtualizer({
		count: rows.length,
		getScrollElement: () => tableContainerRef.current,
		estimateSize: () => 48,
		overscan: 5,
	});

	const virtualItems = rowVirtualizer.getVirtualItems();
	const totalSize = rowVirtualizer.getTotalSize();

	const paddingTop = virtualItems.length > 0 ? virtualItems?.[0]?.start || 0 : 0;
	const paddingBottom = virtualItems.length > 0 ? totalSize - (virtualItems?.[virtualItems.length - 1]?.end || 0) : 0;

	return (
		<div
			data-zev-surface="shell"
			className={cn(
				// 一体化 E1 连续圆角表面壳：将工具栏、表格主体与分页栏融为一体，彻底消除上下裸浮割裂感
				"zev-squircle flex flex-col w-full min-w-0 rounded-[var(--ui-radius-shell)] border-[length:var(--ui-border-width)] border-border bg-card text-card-foreground shadow-[var(--ui-surface-shadow)] overflow-hidden",
				className,
			)}
			style={containerHeight ? { height: containerHeight } : undefined}
		>
			<div className="shrink-0 border-b border-border/70 bg-card px-4 py-3 empty:hidden">
				<TableToolbar table={table} showColumnToggle={showToolbar} left={toolbarLeft} right={toolbarRight} />
			</div>

			<div className="relative flex-1 min-h-0 w-full flex flex-col overflow-hidden">
				{showLoading && data.length > 0 ? (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute top-0 left-0 right-0 z-30 h-[2px] overflow-hidden bg-transparent"
					>
						<div className="h-full w-1/3 animate-pulse rounded-full bg-[var(--color-morandi-mist)]" />
					</div>
				) : null}
				<div ref={tableContainerRef} className="w-full overflow-auto relative flex-1 min-h-0">
					{showLoading && data.length === 0 ? (
						<ZevTableSkeleton table={table} columns={columns} pageSize={pageSize} />
					) : (
						<DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
							<SortableContext items={sortableRowIds} strategy={verticalListSortingStrategy}>
								<table
									className="min-w-full caption-bottom text-sm relative"
									style={{ tableLayout: "fixed", width: table.getTotalSize() }}
								>
									<TableHeader className="sticky top-0 z-20">
										{table.getHeaderGroups().map((headerGroup) => (
											<TableRow key={headerGroup.id} className="bg-card border-b border-border hover:bg-card">
												{headerGroup.headers.map((header) => {
													const canSort = header.column.getCanSort();
													const sorted = header.column.getIsSorted();
													return (
														<TableHead
															key={header.id}
															colSpan={header.colSpan}
															style={{ ...getPinningStyles(header.column) }}
															className={cn(
																// 与数据行保持同色纯白/卡片底，滚动吸顶不透字
																"h-11 px-3 text-xs font-semibold text-foreground/85 transition-colors group bg-card",
															)}
														>
															{/* biome-ignore lint/a11y/useKeyWithClickEvents: Click is bound to column sorting */}
															{/* biome-ignore lint/a11y/noStaticElementInteractions: Click is bound to column sorting */}
															<div
																className={cn(
																	"flex items-center gap-1.5 h-full w-full",
																	canSort ? "cursor-pointer select-none hover:text-foreground" : "",
																)}
																onClick={header.column.getToggleSortingHandler()}
															>
																{header.isPlaceholder ? null : (
																	<>
																		{flexRender(header.column.columnDef.header, header.getContext())}
																		{canSort ? (
																			sorted === "asc" ? (
																				<ChevronUp className="h-3.5 w-3.5 text-foreground shrink-0" />
																			) : sorted === "desc" ? (
																				<ChevronDown className="h-3.5 w-3.5 text-foreground shrink-0" />
																			) : (
																				<ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
																			)
																		) : null}
																	</>
																)}
															</div>
															{header.column.getCanResize() && (
																// biome-ignore lint/a11y/noStaticElementInteractions: Resizer is handled by table library
																<div
																	onMouseDown={header.getResizeHandler()}
																	onTouchStart={header.getResizeHandler()}
																	className={cn(
																		"absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none hover:bg-muted-foreground/40 opacity-0 group-hover:opacity-100 transition-opacity",
																		header.column.getIsResizing() ? "bg-primary opacity-100" : "",
																	)}
																/>
															)}
														</TableHead>
													);
												})}
											</TableRow>
										))}
									</TableHeader>
									<TableBody>
										{paddingTop > 0 && (
											<tr>
												<td style={{ height: `${paddingTop}px` }} />
											</tr>
										)}

										{virtualItems.map((virtualRow) => {
											const row = rows[virtualRow.index];
											// biome-ignore lint/suspicious/noExplicitAny: Generic row mapping fallback
											const original = row.original as any;
											const rowKey = original.ID || original.id || row.id;
											const treeLevel = typeof original.level === "number" ? original.level : 0;
											const rowClassName = cn(
												onRowClick && "cursor-pointer",
												"group/row bg-card transition-colors hover:bg-muted/50 border-border",
												treeLevel > 0 && "animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out",
												row.getIsSelected() && "bg-muted/70",
											);
											const cells = row.getVisibleCells().map((cell) => (
												<TableCell
													key={cell.id}
													style={{ ...getPinningStyles(cell.column) }}
													className={cn(
														"px-3 py-2.5 text-card-foreground transition-colors",
														// 固定列使用不透明背景，避免横向滚动时底层单元格穿透
														cell.column.getIsPinned() &&
															(row.getIsSelected() ? "bg-muted" : "bg-card group-hover/row:bg-muted"),
													)}
												>
													{flexRender(cell.column.columnDef.cell, cell.getContext())}
												</TableCell>
											));

											if (onRowReorder) {
												return (
													<SortableTableRow
														key={rowKey}
														id={rowKey}
														dataIndex={virtualRow.index}
														measureElement={rowVirtualizer.measureElement}
														onClick={() => onRowClick?.(row.original)}
														selected={row.getIsSelected()}
														className={rowClassName}
													>
														{cells}
													</SortableTableRow>
												);
											}

											return (
												<TableRow
													key={rowKey}
													data-index={virtualRow.index}
													ref={rowVirtualizer.measureElement}
													onClick={() => onRowClick?.(row.original)}
													data-state={row.getIsSelected() && "selected"}
													className={rowClassName}
												>
													{cells}
												</TableRow>
											);
										})}

										{paddingBottom > 0 && (
											<tr>
												<td style={{ height: `${paddingBottom}px` }} />
											</tr>
										)}

										{!isLoading && rows.length === 0 && (
											<TableRow>
												<TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
													{t("table.noData")}
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</table>
							</SortableContext>
						</DndContext>
					)}
				</div>
			</div>

			{pagination && onPageChange && onPageSizeChange && (
				<div className="shrink-0 border-t border-border/70 bg-card px-4 py-2.5">
					<Pagination
						page={page}
						pageSize={pageSize}
						total={total}
						onPageChange={onPageChange}
						onPageSizeChange={onPageSizeChange}
					/>
				</div>
			)}

			{enableRowSelection && renderBulkActions ? (
				<BulkActionsBar
					selectedCount={selectedRows.length}
					entityName={bulkEntityName}
					onClearSelection={clearSelection}
				>
					{renderBulkActions({ selectedRows, clearSelection })}
				</BulkActionsBar>
			) : null}
		</div>
	);
}
