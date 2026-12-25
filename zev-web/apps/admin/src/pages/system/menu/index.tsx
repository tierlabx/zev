import { arrayMove } from "@dnd-kit/sortable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { cn } from "@zev/ui/lib/utils";
import { Edit, FileCode2, Folder, MousePointerClick, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { getUserInfoApi } from "@/api/system/auth";
import { deleteMenu, getMenuTree, type Menu, updateMenu } from "@/api/system/menu";
import { RowDragHandle, TableFacetedFilter, TreeTableCell, ZevTable } from "@/components/zev-table";
import { useConfirm } from "@/hooks/use-confirm";
import { usePermission } from "@/hooks/use-permission";
import { useI18n } from "@/i18n";
import { syncRouterRoutes } from "@/router/session";
import { useUserStore } from "@/store";
import { getMenuIcon } from "@/utils/menu-icons";
import { collectAllNodeIds, type FlattenedTreeNode, filterTreeByKeyword, flattenTreeWithLevel } from "@/utils/tree";
import { MenuFormDialog } from "./components/MenuFormDialog";
import { splitPermKeys } from "./components/MenuPermCascader";

type FlattenedMenu = FlattenedTreeNode<Menu>;

function getMenuTypeMeta(type?: string) {
	switch (type) {
		case "M":
			return {
				labelKey: "menuPage.typeDir" as const,
				icon: Folder,
				badgeClass: "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20",
			};
		case "F":
			return {
				labelKey: "menuPage.typeButton" as const,
				icon: MousePointerClick,
				badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/20",
			};
		default:
			return {
				labelKey: "menuPage.typeMenu" as const,
				icon: FileCode2,
				badgeClass: "bg-sky-500/12 text-sky-700 dark:text-sky-400 border-sky-500/20",
			};
	}
}

export default function MenuManagement() {
	const { t } = useI18n();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();
	const { hasPermission, hasAnyPermission } = usePermission();
	const canDoRowActions = hasAnyPermission(["system:menu:create", "system:menu:update", "system:menu:delete"]);

	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebounce(search, 250);
	const [typeFilter, setTypeFilter] = useState<string>("all");

	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
	const [currentParentId, setCurrentParentId] = useState(0);

	const [expandedRowKeys, setExpandedRowKeys] = useState<Set<number>>(new Set());
	const [isInitialized, setIsInitialized] = useState(false);

	const { data: menuTree = [], isLoading } = useQuery({
		queryKey: ["menus"],
		queryFn: getMenuTree,
	});

	useEffect(() => {
		if (menuTree.length > 0 && !isInitialized) {
			const topLevelIds = new Set(menuTree.map((m) => m.ID));
			setExpandedRowKeys(topLevelIds);
			setIsInitialized(true);
		}
	}, [menuTree, isInitialized]);

	const allMenuIds = useMemo(() => collectAllNodeIds(menuTree), [menuTree]);
	const allExpanded = allMenuIds.length > 0 && allMenuIds.every((id) => expandedRowKeys.has(id));

	const toggleExpandAll = useCallback(() => {
		if (allExpanded) {
			setExpandedRowKeys(new Set());
		} else {
			setExpandedRowKeys(new Set(allMenuIds));
		}
	}, [allExpanded, allMenuIds]);

	const toggleExpand = useCallback((id: number) => {
		setExpandedRowKeys((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const syncMenuChanges = useCallback(async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: ["menus"] }),
			queryClient.invalidateQueries({ queryKey: ["menuPermOptions"] }),
		]);
		try {
			const info = await getUserInfoApi();
			useUserStore.getState().setUserInfo(info);
			syncRouterRoutes(info.menus ?? []);
		} catch {
			// 菜单同步失败不影响当前配置页的主流程提示
		}
	}, [queryClient]);

	const deleteMutation = useMutation({
		mutationFn: deleteMenu,
		onSuccess: () => {
			toast.success(t("menuPage.deleteSuccess"));
			void syncMenuChanges();
		},
		onError: (error: Error) => {
			toast.error(error.message || t("menuPage.deleteFailed"));
		},
	});

	const handleAdd = useCallback((parentId = 0) => {
		setEditingMenu(null);
		setCurrentParentId(parentId);
		setIsDialogOpen(true);
	}, []);

	const handleEdit = useCallback((menu: Menu) => {
		setEditingMenu(menu);
		setIsDialogOpen(true);
	}, []);

	const handleDelete = useCallback(
		(id: number) => {
			confirm(t("menuPage.deleteConfirm"), () => {
				deleteMutation.mutate(id);
			});
		},
		[deleteMutation, confirm, t],
	);

	const filteredTree = useMemo(() => {
		const kw = debouncedSearch.trim().toLowerCase();
		if (!kw && typeFilter === "all") return menuTree;
		return filterTreeByKeyword(menuTree, kw || "__type__", (node) => {
			const matchType = typeFilter === "all" || (node.type || "M") === typeFilter;
			if (!kw) return matchType;
			const matchKw =
				node.name.toLowerCase().includes(kw) ||
				(node.path || "").toLowerCase().includes(kw) ||
				(node.component || "").toLowerCase().includes(kw) ||
				(node.perms || "").toLowerCase().includes(kw);
			return matchType && matchKw;
		});
	}, [menuTree, debouncedSearch, typeFilter]);

	const hasActiveFilter = debouncedSearch.trim() !== "" || typeFilter !== "all";
	const canReorder = hasPermission("system:menu:update") && !hasActiveFilter;

	const flattenedMenus = useMemo(() => {
		return flattenTreeWithLevel(filteredTree, hasActiveFilter ? undefined : expandedRowKeys);
	}, [filteredTree, hasActiveFilter, expandedRowKeys]);

	const reorderMutation = useMutation({
		mutationFn: async (updates: Menu[]) => {
			await Promise.all(updates.map((item) => updateMenu(item)));
		},
		onSuccess: () => {
			toast.success(t("menuPage.updateSuccess"));
			void syncMenuChanges();
		},
		onError: (error: Error) => {
			toast.error(error.message || t("menuPage.updateFailed"));
		},
	});

	const handleRowReorder = useCallback(
		(activeId: string | number, overId: string | number) => {
			const activeItem = flattenedMenus.find((m) => m.ID === Number(activeId));
			const overItem = flattenedMenus.find((m) => m.ID === Number(overId));
			if (!activeItem || !overItem) return;
			if (activeItem.parent_id !== overItem.parent_id) {
				toast.info("仅支持同级菜单拖拽排序");
				return;
			}
			const siblings = flattenedMenus.filter((m) => m.parent_id === activeItem.parent_id);
			const oldIndex = siblings.findIndex((m) => m.ID === activeItem.ID);
			const newIndex = siblings.findIndex((m) => m.ID === overItem.ID);
			if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
			const reordered = arrayMove(siblings, oldIndex, newIndex);
			const updates: Menu[] = reordered
				.map((item, idx) => ({ ...item, sort: idx + 1 }))
				.filter((item, idx) => siblings[idx]?.sort !== item.sort || siblings[idx]?.ID !== item.ID);
			if (updates.length > 0) {
				reorderMutation.mutate(updates);
			}
		},
		[flattenedMenus, reorderMutation],
	);

	const typeFilterOptions = useMemo(
		() => [
			{ label: t("menuPage.typeDir"), value: "M", icon: Folder },
			{ label: t("menuPage.typeMenu"), value: "C", icon: FileCode2 },
			{ label: t("menuPage.typeButton"), value: "F", icon: MousePointerClick },
		],
		[t],
	);

	const columns = useMemo<ColumnDef<FlattenedMenu>[]>(
		() => [
			...(canReorder
				? [
						{
							id: "drag",
							header: "",
							size: 40,
							enableSorting: false,
							enableHiding: false,
							cell: () => <RowDragHandle disabled={reorderMutation.isPending} />,
						} as ColumnDef<FlattenedMenu>,
					]
				: []),
			{
				accessorKey: "name",
				header: t("menuPage.name"),
				size: 260,
				cell: ({ row }) => {
					const isExpanded = hasActiveFilter || expandedRowKeys.has(row.original.ID);
					const MenuIcon = row.original.icon ? getMenuIcon(row.original.icon) : undefined;
					return (
						<TreeTableCell
							level={row.original.level}
							hasChildren={row.original.hasChildren}
							isExpanded={isExpanded}
							ancestorLines={row.original.ancestorLines}
							isLast={row.original.isLast}
							onToggle={() => toggleExpand(row.original.ID)}
							icon={MenuIcon}
							childCount={row.original.children?.length}
						>
							{row.original.name}
						</TreeTableCell>
					);
				},
			},
			{
				accessorKey: "type",
				header: t("menuPage.type"),
				size: 90,
				cell: ({ row }) => {
					const meta = getMenuTypeMeta(row.original.type);
					return (
						<Badge variant="outline" className={cn("font-normal shadow-none", meta.badgeClass)}>
							{t(meta.labelKey)}
						</Badge>
					);
				},
			},
			{
				accessorKey: "path",
				header: t("menuPage.path"),
				size: 165,
				cell: ({ row }) =>
					row.original.path ? (
						<span className="font-mono text-xs text-muted-foreground truncate block" title={row.original.path}>
							{row.original.path}
						</span>
					) : (
						<span className="text-muted-foreground">-</span>
					),
			},
			{
				accessorKey: "component",
				header: t("menuPage.component"),
				size: 185,
				cell: ({ row }) =>
					row.original.component ? (
						<span className="font-mono text-xs text-muted-foreground truncate block" title={row.original.component}>
							{row.original.component}
						</span>
					) : (
						<span className="text-muted-foreground">-</span>
					),
			},
			{
				accessorKey: "perms",
				header: t("menuPage.perms"),
				size: 220,
				cell: ({ row }) => {
					const perms = splitPermKeys(row.original.perms);
					if (perms.length === 0) {
						return <span className="text-muted-foreground">-</span>;
					}
					const visible = perms.slice(0, 2);
					const rest = perms.length - visible.length;
					return (
						<div className="flex flex-wrap items-center gap-1" title={perms.join(", ")}>
							{visible.map((permKey) => (
								<Badge key={permKey} variant="secondary" className="px-1.5 py-0 font-mono text-[11px] font-normal">
									{permKey}
								</Badge>
							))}
							{rest > 0 ? (
								<Badge
									variant="outline"
									className="px-1.5 py-0 font-mono text-[11px] font-normal text-muted-foreground"
								>
									+{rest}
								</Badge>
							) : null}
						</div>
					);
				},
			},
			{
				accessorKey: "sort",
				header: t("common.sort"),
				size: 72,
				cell: ({ row }) => (
					<span className="font-mono text-xs tabular-nums text-muted-foreground">{row.original.sort}</span>
				),
			},
			...(canDoRowActions
				? [
						{
							id: "actions",
							header: () => <div className="text-right">{t("common.actions")}</div>,
							size: 140,
							meta: { fixed: "right" as const },
							cell: ({ row }: { row: { original: Menu } }) => (
								<div className="flex justify-end space-x-2">
									{hasPermission("system:menu:create") && (
										<Button
											variant="outline"
											size="icon"
											onClick={() => handleAdd(row.original.ID)}
											title={t("menuPage.addChildMenu")}
										>
											<Plus className="h-4 w-4" />
										</Button>
									)}
									{hasPermission("system:menu:update") && (
										<Button
											variant="outline"
											size="icon"
											onClick={() => handleEdit(row.original)}
											title={t("common.edit")}
										>
											<Edit className="h-4 w-4" />
										</Button>
									)}
									{hasPermission("system:menu:delete") && (
										<Button
											variant="destructive"
											size="icon"
											onClick={() => handleDelete(row.original.ID)}
											title={t("common.delete")}
										>
											<Trash2 className="h-4 w-4" />
										</Button>
									)}
								</div>
							),
						},
					]
				: []),
		],
		[
			canReorder,
			reorderMutation.isPending,
			handleAdd,
			handleEdit,
			handleDelete,
			hasPermission,
			canDoRowActions,
			expandedRowKeys,
			hasActiveFilter,
			toggleExpand,
			t,
		],
	);

	return (
		<div className="flex-1 flex flex-col space-y-4 min-h-0">
			<ZevTable
				columns={columns}
				data={flattenedMenus}
				isLoading={isLoading}
				className="flex-1 min-h-0"
				pagination={false}
				onRowReorder={canReorder ? handleRowReorder : undefined}
				toolbarLeft={
					<div className="flex flex-wrap items-center gap-2">
						<div className="relative w-[220px]">
							<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
							<Input
								placeholder={t("menuPage.searchPlaceholder")}
								className="h-8 pl-8 text-xs"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
							/>
						</div>
						<TableFacetedFilter
							title={t("menuPage.type")}
							options={typeFilterOptions}
							value={typeFilter}
							onChange={setTypeFilter}
						/>
						<Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={toggleExpandAll}>
							{allExpanded ? t("common.collapseAll") : t("common.expandAll")}
						</Button>
						{typeFilter !== "all" ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-8 px-2 text-xs text-muted-foreground"
								onClick={() => setTypeFilter("all")}
							>
								{t("common.reset")}
								<X className="ml-1 h-3.5 w-3.5" />
							</Button>
						) : null}
					</div>
				}
				toolbarRight={
					hasPermission("system:menu:create") ? (
						<Button size="sm" className="h-8" onClick={() => handleAdd(0)}>
							<Plus className="mr-1.5 h-3.5 w-3.5" />
							{t("menuPage.addMenu")}
						</Button>
					) : null
				}
			/>

			<MenuFormDialog
				open={isDialogOpen}
				onOpenChange={setIsDialogOpen}
				editingMenu={editingMenu}
				parentId={currentParentId}
				menus={menuTree}
				onSuccess={() => void syncMenuChanges()}
			/>
			<ConfirmDialog />
		</div>
	);
}
