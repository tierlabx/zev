import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { cn } from "@zev/ui/lib/utils";
import { BookOpen, Edit, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
	type DictData,
	type DictType,
	deleteDictData,
	deleteDictType,
	getDictDataList,
	getDictTypeList,
} from "@/api/system/dict";
import { ZevTable } from "@/components/zev-table";
import { useConfirm } from "@/hooks/use-confirm";
import { usePermission } from "@/hooks/use-permission";
import { useI18n } from "@/i18n";
import { DictDataFormDialog } from "./components/DictDataFormDialog";
import { DictTypeFormDialog } from "./components/DictTypeFormDialog";

export default function DictManagement() {
	const { t } = useI18n();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();
	const { hasPermission, hasAnyPermission } = usePermission();

	const [searchKeyword, setSearchKeyword] = useState("");
	const [debouncedKeyword] = useDebounce(searchKeyword, 300);
	const [dataSearch, setDataSearch] = useState("");

	const [selectedDictType, setSelectedDictType] = useState<DictType | null>(null);

	const [isTypeDialogOpen, setIsTypeDialogOpen] = useState(false);
	const [editingDictType, setEditingDictType] = useState<DictType | null>(null);

	const [isDataDialogOpen, setIsDataDialogOpen] = useState(false);
	const [editingDictData, setEditingDictData] = useState<DictData | null>(null);

	const { data: typeData, isLoading: isTypeLoading } = useQuery({
		queryKey: ["dictTypes", debouncedKeyword],
		queryFn: () => getDictTypeList({ page: 1, pageSize: 1000, keyword: debouncedKeyword }),
	});

	const { data: dataData, isLoading: isDataLoading } = useQuery({
		queryKey: ["dictData"],
		queryFn: () => getDictDataList({ page: 1, pageSize: 1000 }),
	});

	const dictTypes = useMemo(() => typeData?.list || [], [typeData]);

	// 默认自动选中第一个字典类型，避免右侧长时间空白
	useEffect(() => {
		if (dictTypes.length === 0) {
			setSelectedDictType(null);
			return;
		}
		setSelectedDictType((prev) => {
			if (prev && dictTypes.some((item) => item.ID === prev.ID)) {
				return dictTypes.find((item) => item.ID === prev.ID) ?? prev;
			}
			return dictTypes[0];
		});
	}, [dictTypes]);

	const deleteTypeMutation = useMutation({
		mutationFn: deleteDictType,
		onSuccess: () => {
			toast.success(t("dict.deleteTypeSuccess"));
			queryClient.invalidateQueries({ queryKey: ["dictTypes"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("dict.deleteTypeFailed"));
		},
	});

	const deleteDataMutation = useMutation({
		mutationFn: deleteDictData,
		onSuccess: () => {
			toast.success(t("dict.deleteDataSuccess"));
			queryClient.invalidateQueries({ queryKey: ["dictData"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("dict.deleteDataFailed"));
		},
	});

	const handleAddType = useCallback(() => {
		setEditingDictType(null);
		setIsTypeDialogOpen(true);
	}, []);

	const handleEditType = useCallback((e: React.MouseEvent, type: DictType) => {
		e.stopPropagation();
		setEditingDictType(type);
		setIsTypeDialogOpen(true);
	}, []);

	const handleDeleteType = useCallback(
		(e: React.MouseEvent, id: number) => {
			e.stopPropagation();
			confirm(t("dict.deleteTypeConfirm"), () => {
				deleteTypeMutation.mutate(id);
			});
		},
		[deleteTypeMutation, confirm, t],
	);

	const handleAddData = useCallback(() => {
		if (!selectedDictType) {
			toast.error(t("dict.selectTypeFirst"));
			return;
		}
		setEditingDictData(null);
		setIsDataDialogOpen(true);
	}, [selectedDictType, t]);

	const handleEditData = useCallback((data: DictData) => {
		setEditingDictData(data);
		setIsDataDialogOpen(true);
	}, []);

	const handleDeleteData = useCallback(
		(id: number) => {
			confirm(t("dict.deleteDataConfirm"), () => {
				deleteDataMutation.mutate(id);
			});
		},
		[deleteDataMutation, confirm, t],
	);

	const dictDataCountMap = useMemo(() => {
		const map = new Map<string, number>();
		for (const item of dataData?.list ?? []) {
			map.set(item.dict_type, (map.get(item.dict_type) ?? 0) + 1);
		}
		return map;
	}, [dataData]);

	const dictDataList = useMemo(() => {
		if (!selectedDictType || !dataData?.list) return [];
		const kw = dataSearch.trim().toLowerCase();
		return dataData.list.filter((d) => {
			if (d.dict_type !== selectedDictType.type) return false;
			if (!kw) return true;
			return d.label.toLowerCase().includes(kw) || d.value.toLowerCase().includes(kw);
		});
	}, [selectedDictType, dataData, dataSearch]);

	const canEditOrDeleteDict = hasAnyPermission(["system:dict:update", "system:dict:delete"]);

	const typeColumns = useMemo<ColumnDef<DictType>[]>(() => {
		const cols: ColumnDef<DictType>[] = [
			{
				accessorKey: "name",
				header: t("dict.name"),
				size: 160,
				cell: ({ row }) => {
					const isSelected = selectedDictType?.ID === row.original.ID;
					const count = dictDataCountMap.get(row.original.type) ?? 0;
					return (
						<div className="flex items-center gap-2 min-w-0">
							<span
								className={cn(
									"h-2 w-2 rounded-full shrink-0 transition-colors",
									isSelected ? "bg-primary" : "bg-border",
								)}
							/>
							<span className={cn("truncate", isSelected ? "font-semibold text-foreground" : "font-medium")}>
								{row.original.name}
							</span>
							<span className="ml-auto font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
								{count}
							</span>
						</div>
					);
				},
			},
			{
				accessorKey: "type",
				header: t("dict.type"),
				size: 150,
				cell: ({ row }) => (
					<Badge variant="outline" className="font-mono text-[11px] font-normal max-w-full truncate">
						{row.original.type}
					</Badge>
				),
			},
		];

		if (canEditOrDeleteDict) {
			cols.push({
				id: "actions",
				header: () => <div className="text-right">{t("common.actions")}</div>,
				size: 96,
				meta: { fixed: "right" },
				cell: ({ row }) => (
					<div className="flex justify-end space-x-1.5">
						{hasPermission("system:dict:update") && (
							<Button
								variant="outline"
								size="icon"
								className="h-7 w-7"
								onClick={(e) => handleEditType(e, row.original)}
								title={t("common.edit")}
							>
								<Edit className="h-3.5 w-3.5" />
							</Button>
						)}
						{hasPermission("system:dict:delete") && (
							<Button
								variant="destructive"
								size="icon"
								className="h-7 w-7"
								onClick={(e) => handleDeleteType(e, row.original.ID)}
								title={t("common.delete")}
							>
								<Trash2 className="h-3.5 w-3.5" />
							</Button>
						)}
					</div>
				),
			});
		}

		return cols;
	}, [handleEditType, handleDeleteType, hasPermission, canEditOrDeleteDict, selectedDictType, dictDataCountMap, t]);

	const dataColumns = useMemo<ColumnDef<DictData>[]>(() => {
		const cols: ColumnDef<DictData>[] = [
			{
				accessorKey: "label",
				header: t("dict.label"),
				cell: ({ row }) => <span className="font-medium text-foreground">{row.original.label}</span>,
			},
			{
				accessorKey: "value",
				header: t("dict.value"),
				cell: ({ row }) => (
					<code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
						{row.original.value}
					</code>
				),
			},
			{
				accessorKey: "sort",
				header: t("common.sort"),
				size: 80,
				cell: ({ row }) => <span className="font-mono text-xs tabular-nums text-muted-foreground">{row.original.sort}</span>,
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				size: 100,
				cell: ({ row }) =>
					row.original.status === 1 ? (
						<Badge variant="destructive">{t("common.stopped")}</Badge>
					) : (
						<Badge
							variant="default"
							className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400 border-emerald-500/20 shadow-none"
						>
							{t("common.normal")}
						</Badge>
					),
			},
		];

		if (canEditOrDeleteDict) {
			cols.push({
				id: "actions",
				header: () => <div className="text-right">{t("common.actions")}</div>,
				size: 104,
				meta: { fixed: "right" },
				cell: ({ row }) => (
					<div className="flex justify-end space-x-2">
						{hasPermission("system:dict:update") && (
							<Button
								variant="outline"
								size="icon"
								onClick={() => handleEditData(row.original)}
								title={t("common.edit")}
							>
								<Edit className="h-4 w-4" />
							</Button>
						)}
						{hasPermission("system:dict:delete") && (
							<Button
								variant="destructive"
								size="icon"
								onClick={() => handleDeleteData(row.original.ID)}
								title={t("common.delete")}
							>
								<Trash2 className="h-4 w-4" />
							</Button>
						)}
					</div>
				),
			});
		}

		return cols;
	}, [handleEditData, handleDeleteData, hasPermission, canEditOrDeleteDict, t]);

	return (
		<div className="flex-1 flex flex-col min-h-0">
			<div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
				{/* 左侧：字典类型（一体化白色卡片壳） */}
				<div className="lg:col-span-5 flex flex-col min-h-0">
					<ZevTable
						columns={typeColumns}
						data={dictTypes}
						isLoading={isTypeLoading}
						className="flex-1 min-h-0"
						onRowClick={(row) => {
							setSelectedDictType(row);
							setDataSearch("");
						}}
						pagination={false}
						showToolbar={false}
						toolbarLeft={
							<div className="flex items-center gap-2 min-w-0 flex-1">
								<div className="relative flex-1 max-w-[220px]">
									<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
									<Input
										placeholder={t("dict.searchTypePlaceholder")}
										className="h-8 pl-8 text-xs"
										value={searchKeyword}
										onChange={(e) => setSearchKeyword(e.target.value)}
									/>
								</div>
							</div>
						}
						toolbarRight={
							hasPermission("system:dict:create") ? (
								<Button onClick={handleAddType} size="sm" className="h-8">
									<Plus className="mr-1.5 h-3.5 w-3.5" />
									{t("dict.addType")}
								</Button>
							) : null
						}
					/>
				</div>

				{/* 右侧：字典数据（一体化白色卡片壳） */}
				<div className="lg:col-span-7 flex flex-col min-h-0">
					<ZevTable
						columns={dataColumns}
						data={dictDataList}
						isLoading={isDataLoading}
						className="flex-1 min-h-0"
						pagination={false}
						showToolbar={false}
						toolbarLeft={
							<div className="flex flex-wrap items-center gap-2.5 min-w-0">
								<div className="flex items-center gap-2 min-w-0">
									<BookOpen className="h-4 w-4 text-muted-foreground shrink-0" />
									<span className="text-sm font-semibold text-foreground truncate">
										{selectedDictType ? selectedDictType.name : t("dict.dataTitle")}
									</span>
									{selectedDictType ? (
										<Badge variant="secondary" className="font-mono text-[11px] font-normal">
											{selectedDictType.type}
										</Badge>
									) : null}
								</div>
								{selectedDictType ? (
									<div className="relative w-44">
										<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
										<Input
											placeholder={t("dict.searchDataPlaceholder")}
											className="h-8 pl-8 text-xs"
											value={dataSearch}
											onChange={(e) => setDataSearch(e.target.value)}
										/>
									</div>
								) : null}
							</div>
						}
						toolbarRight={
							hasPermission("system:dict:create") ? (
								<Button onClick={handleAddData} size="sm" className="h-8" disabled={!selectedDictType}>
									<Plus className="mr-1.5 h-3.5 w-3.5" />
									{t("dict.addData")}
								</Button>
							) : null
						}
					/>
				</div>
			</div>

			<DictTypeFormDialog
				open={isTypeDialogOpen}
				onOpenChange={setIsTypeDialogOpen}
				editingDictType={editingDictType}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["dictTypes"] })}
			/>

			{selectedDictType && (
				<DictDataFormDialog
					open={isDataDialogOpen}
					onOpenChange={setIsDataDialogOpen}
					editingDictData={editingDictData}
					dictType={selectedDictType.type}
					onSuccess={() => queryClient.invalidateQueries({ queryKey: ["dictData"] })}
				/>
			)}
			<ConfirmDialog />
		</div>
	);
}
