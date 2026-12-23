import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { cn } from "@zev/ui/lib/utils";
import {
	Building2,
	CheckCircle2,
	ChevronDown,
	ChevronRight,
	Edit,
	FolderTree,
	Phone,
	Plus,
	Search,
	Trash2,
	UserRound,
	Users,
	X,
	XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { type Dept, type DeptTreeNode, deleteDept, getDeptTree } from "@/api/system/dept";
import { Auth } from "@/components/auth";
import { TableFacetedFilter, ZevTable } from "@/components/zev-table";
import { useConfirm } from "@/hooks/use-confirm";
import { useI18n } from "@/i18n";
import { collectAllNodeIds, type FlattenedTreeNode, filterTreeByKeyword, flattenTreeWithLevel } from "@/utils/tree";
import { DeptFormDialog } from "./components/DeptFormDialog";

type FlattenedDept = FlattenedTreeNode<DeptTreeNode>;

export default function DeptManagement() {
	const { locale, t } = useI18n();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();

	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebounce(search, 300);
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
	const [initialized, setInitialized] = useState(false);

	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editingDept, setEditingDept] = useState<Dept | null>(null);
	const [currentParentId, setCurrentParentId] = useState(0);

	const { data: deptTree = [], isLoading } = useQuery({
		queryKey: ["depts", debouncedSearch],
		queryFn: () => getDeptTree(debouncedSearch ? { keyword: debouncedSearch } : undefined),
	});

	useEffect(() => {
		if (deptTree.length > 0 && !initialized) {
			setExpandedIds(new Set(collectAllNodeIds(deptTree)));
			setInitialized(true);
		}
	}, [deptTree, initialized]);

	const toggleExpand = useCallback((id: number) => {
		setExpandedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const allDeptIds = useMemo(() => collectAllNodeIds(deptTree), [deptTree]);
	const allExpanded = allDeptIds.length > 0 && allDeptIds.every((id) => expandedIds.has(id));

	const toggleExpandAll = useCallback(() => {
		if (allExpanded) {
			setExpandedIds(new Set());
		} else {
			setExpandedIds(new Set(allDeptIds));
		}
	}, [allExpanded, allDeptIds]);

	const deleteMutation = useMutation({
		mutationFn: deleteDept,
		onSuccess: () => {
			toast.success(t("dept.deleteSuccess"));
			queryClient.invalidateQueries({ queryKey: ["depts"] });
			queryClient.invalidateQueries({ queryKey: ["deptOptions"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("dept.deleteFailed"));
		},
	});

	const handleAdd = useCallback(
		(parentId?: number) => {
			const fallbackRoot = deptTree[0]?.ID ?? 0;
			setEditingDept(null);
			setCurrentParentId(parentId ?? fallbackRoot);
			setIsDialogOpen(true);
		},
		[deptTree],
	);

	const handleEdit = useCallback((dept: Dept) => {
		setEditingDept(dept);
		setIsDialogOpen(true);
	}, []);

	const handleDelete = useCallback(
		(id: number) => {
			confirm(t("dept.deleteConfirm"), () => {
				deleteMutation.mutate(id);
			});
		},
		[confirm, deleteMutation, t],
	);

	const filteredDeptTree = useMemo(() => {
		if (statusFilter === "all") return deptTree;
		const targetStatus = Number(statusFilter);
		return filterTreeByKeyword(deptTree, "__status__", (node) => node.status === targetStatus);
	}, [deptTree, statusFilter]);

	const hasActiveFilter = debouncedSearch !== "" || statusFilter !== "all";

	const flattenedDepts = useMemo(
		() => flattenTreeWithLevel(filteredDeptTree, hasActiveFilter ? undefined : expandedIds),
		[filteredDeptTree, hasActiveFilter, expandedIds],
	);

	const statusFilterOptions = useMemo(
		() => [
			{ label: t("common.normal"), value: "0", icon: CheckCircle2 },
			{ label: t("common.stopped"), value: "1", icon: XCircle },
		],
		[t],
	);

	const columns = useMemo<ColumnDef<FlattenedDept>[]>(
		() => [
			{
				accessorKey: "name",
				header: t("dept.name"),
				size: 260,
				cell: ({ row }) => {
					const isExpanded = hasActiveFilter || expandedIds.has(row.original.ID);
					const childCount = row.original.children?.length ?? 0;
					const NodeIcon = row.original.level === 0 ? Building2 : row.original.hasChildren ? FolderTree : Users;
					return (
						<div style={{ paddingLeft: `${row.original.level * 20}px` }} className="flex items-center gap-1.5 min-w-0">
							{row.original.hasChildren ? (
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										toggleExpand(row.original.ID);
									}}
									className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors shrink-0"
								>
									{isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
								</button>
							) : (
								<span className="w-5 shrink-0" />
							)}
							<span
								className={cn(
									"flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
									row.original.level === 0
										? "bg-primary/10 text-primary"
										: "bg-muted/70 text-muted-foreground",
								)}
							>
								<NodeIcon className="h-3.5 w-3.5" />
							</span>
							<span className={cn("truncate", row.original.level === 0 ? "font-semibold" : "font-medium")}>
								{row.original.name}
							</span>
							{childCount > 0 ? (
								<span className="rounded-full bg-muted px-1.5 py-0 font-mono text-[10px] tabular-nums text-muted-foreground shrink-0">
									{childCount}
								</span>
							) : null}
						</div>
					);
				},
			},
			{
				accessorKey: "code",
				header: t("dept.code"),
				size: 140,
				cell: ({ row }) => (
					<Badge variant="outline" className="font-mono text-[11px] font-normal">
						{row.original.code}
					</Badge>
				),
			},
			{
				accessorKey: "leader",
				header: t("dept.leader"),
				size: 130,
				cell: ({ row }) =>
					row.original.leader ? (
						<span className="inline-flex items-center gap-1.5 text-sm text-foreground">
							<UserRound className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
							<span className="truncate">{row.original.leader}</span>
						</span>
					) : (
						<span className="text-muted-foreground">-</span>
					),
			},
			{
				accessorKey: "phone",
				header: t("dept.phone"),
				size: 145,
				cell: ({ row }) =>
					row.original.phone ? (
						<span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
							<Phone className="h-3 w-3 shrink-0" />
							<span>{row.original.phone}</span>
						</span>
					) : (
						<span className="text-muted-foreground">-</span>
					),
			},
			{
				accessorKey: "sort",
				header: t("common.sort"),
				size: 72,
				cell: ({ row }) => <span className="font-mono text-xs tabular-nums text-muted-foreground">{row.original.sort}</span>,
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				size: 96,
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
			{
				accessorKey: "CreatedAt",
				header: t("common.createdAt"),
				size: 160,
				cell: ({ row }) => (
					<span className="text-xs text-muted-foreground tabular-nums">
						{new Date(row.original.CreatedAt).toLocaleString(locale)}
					</span>
				),
			},
			{
				id: "actions",
				header: () => <div className="text-right">{t("common.actions")}</div>,
				size: 140,
				meta: { fixed: "right" },
				cell: ({ row }) => (
					<div className="flex justify-end space-x-2">
						<Auth permission="system:dept:create">
							<Button
								variant="outline"
								size="icon"
								onClick={() => handleAdd(row.original.ID)}
								title={t("dept.addChildDept")}
							>
								<Plus className="h-4 w-4" />
							</Button>
						</Auth>
						<Auth permission="system:dept:update">
							<Button variant="outline" size="icon" onClick={() => handleEdit(row.original)} title={t("common.edit")}>
								<Edit className="h-4 w-4" />
							</Button>
						</Auth>
						<Auth permission="system:dept:delete">
							<Button
								variant="destructive"
								size="icon"
								onClick={() => handleDelete(row.original.ID)}
								title={t("common.delete")}
							>
								<Trash2 className="h-4 w-4" />
							</Button>
						</Auth>
					</div>
				),
			},
		],
		[t, locale, hasActiveFilter, expandedIds, toggleExpand, handleAdd, handleEdit, handleDelete],
	);

	return (
		<div className="flex-1 flex flex-col space-y-4 min-h-0">
			<ZevTable
				columns={columns}
				data={flattenedDepts}
				isLoading={isLoading}
				className="flex-1 min-h-0"
				pagination={false}
				toolbarLeft={
					<div className="flex flex-wrap items-center gap-2">
						<div className="relative w-[220px]">
							<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
							<Input
								placeholder={t("dept.searchPlaceholder")}
								className="h-8 pl-8 text-xs"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
							/>
						</div>
						<TableFacetedFilter
							title={t("common.status")}
							options={statusFilterOptions}
							value={statusFilter}
							onChange={setStatusFilter}
						/>
						<Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={toggleExpandAll}>
							{allExpanded ? t("common.collapseAll") : t("common.expandAll")}
						</Button>
						{statusFilter !== "all" ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-8 px-2 text-xs text-muted-foreground"
								onClick={() => setStatusFilter("all")}
							>
								{t("common.reset")}
								<X className="ml-1 h-3.5 w-3.5" />
							</Button>
						) : null}
					</div>
				}
				toolbarRight={
					<Auth permission="system:dept:create">
						<Button size="sm" className="h-8" onClick={() => handleAdd()}>
							<Plus className="mr-1.5 h-3.5 w-3.5" />
							{t("dept.addDept")}
						</Button>
					</Auth>
				}
			/>

			<DeptFormDialog
				open={isDialogOpen}
				onOpenChange={setIsDialogOpen}
				editingDept={editingDept}
				parentId={currentParentId}
				onSuccess={() => {
					queryClient.invalidateQueries({ queryKey: ["depts"] });
					queryClient.invalidateQueries({ queryKey: ["deptOptions"] });
				}}
			/>
			<ConfirmDialog />
		</div>
	);
}
