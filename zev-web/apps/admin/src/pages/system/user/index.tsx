import { AnimateIcon } from "@animate-ui/react/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { BotAvatar } from "@zev/bot-avatar";
import { Plus } from "@zev/ui/components/animate-ui/icons/plus";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Card } from "@zev/ui/components/card";
import { Input } from "@zev/ui/components/input";
import { cn } from "@zev/ui/lib/utils";
import {
	Building2,
	CheckCircle2,
	ChevronDown,
	ChevronRight,
	Edit,
	Search,
	Shield,
	ShieldCheck,
	Trash2,
	UserCheck,
	UserCog,
	UserRound,
	Users,
	UserX,
	X,
	XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { type DeptTreeNode, getDeptTree } from "@/api/system/dept";
import { getRoleList } from "@/api/system/role";
import { deleteUser, getUserList, type User, updateUser } from "@/api/system/user";
import { Auth } from "@/components/auth";
import { DangerConfirmDialog } from "@/components/danger-confirm-dialog";
import { TableFacetedFilter, ZevTable } from "@/components/zev-table";
import { Checkbox } from "@/components/zev-table/checkbox";
import { useConfirm } from "@/hooks/use-confirm";
import { usePermission } from "@/hooks/use-permission";
import { useI18n } from "@/i18n";
import { useUserStore } from "@/store";
import { collectAllNodeIds, filterTreeByKeyword } from "@/utils/tree";
import { AssignUserRoleDialog } from "./components/AssignUserRoleDialog";
import { UserFormDialog } from "./components/UserFormDialog";

function getRoleIcon(code?: string, name?: string) {
	const key = `${code || ""} ${name || ""}`.toLowerCase();
	if (key.includes("super") || key.includes("admin") || key.includes("超级") || key.includes("管理员")) {
		return Shield;
	}
	if (key.includes("manager") || key.includes("lead") || key.includes("主管") || key.includes("经理")) {
		return Users;
	}
	if (key.includes("operator") || key.includes("editor") || key.includes("运营") || key.includes("编辑")) {
		return UserCog;
	}
	return UserRound;
}

export default function UserManagement() {
	const { locale, t } = useI18n();
	const queryClient = useQueryClient();
	const currentUserId = useUserStore((state) => state.userInfo?.id ?? 0);

	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [selectedDeptId, setSelectedDeptId] = useState<number>(0);
	const [deptSearch, setDeptSearch] = useState("");
	const [expandedDeptIds, setExpandedDeptIds] = useState<Set<number>>(new Set());
	const [deptTreeInitialized, setDeptTreeInitialized] = useState(false);

	const { confirm, ConfirmDialog } = useConfirm();
	const { hasAnyPermission } = usePermission();
	const canDoRowActions = hasAnyPermission(["system:user:assign", "system:user:update", "system:user:delete"]);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebounce(search, 300);
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const [roleFilter, setRoleFilter] = useState<string>("all");

	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editingUser, setEditingUser] = useState<User | null>(null);
	const [deletingUser, setDeletingUser] = useState<User | null>(null);

	const [isAssignRoleDialogOpen, setIsAssignRoleDialogOpen] = useState(false);
	const [assigningUser, setAssigningUser] = useState<User | null>(null);

	const { data: deptTree = [] } = useQuery({
		queryKey: ["depts"],
		queryFn: () => getDeptTree(),
	});

	useEffect(() => {
		if (deptTree.length > 0 && !deptTreeInitialized) {
			setExpandedDeptIds(new Set(collectAllNodeIds(deptTree)));
			setDeptTreeInitialized(true);
		}
	}, [deptTree, deptTreeInitialized]);

	const filteredDeptTree = useMemo(
		() =>
			filterTreeByKeyword(
				deptTree,
				deptSearch,
				(node, kw) => node.name.toLowerCase().includes(kw) || node.code.toLowerCase().includes(kw),
			),
		[deptTree, deptSearch],
	);

	const { data, isLoading } = useQuery({
		queryKey: ["users", page, pageSize, debouncedSearch, selectedDeptId, statusFilter, roleFilter],
		queryFn: () =>
			getUserList({
				page,
				pageSize,
				keyword: debouncedSearch,
				deptId: selectedDeptId > 0 ? selectedDeptId : undefined,
				status: statusFilter !== "all" ? Number(statusFilter) : undefined,
				roleId: roleFilter !== "all" ? Number(roleFilter) : undefined,
			}),
	});

	const { data: roleData } = useQuery({
		queryKey: ["roles"],
		queryFn: () => getRoleList({ page: 1, pageSize: 1000 }),
	});
	const roles = roleData?.list || [];

	const deleteMutation = useMutation({
		mutationFn: deleteUser,
		onSuccess: () => {
			toast.success(t("user.deleteSuccess"));
			setDeletingUser(null);
			queryClient.invalidateQueries({ queryKey: ["users"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("user.deleteFailed"));
		},
	});

	const batchStatusMutation = useMutation({
		mutationFn: async ({ targets, status }: { targets: User[]; status: 0 | 1 }) => {
			await Promise.all(
				targets.map((u) =>
					updateUser({
						ID: u.ID,
						username: u.username,
						nickname: u.nickname,
						email: u.email,
						avatar: u.avatar,
						dept_id: u.dept_id,
						role_id: u.role_id,
						role_ids: u.role_ids ?? (u.role_id > 0 ? [u.role_id] : []),
						status,
					}),
				),
			);
			return { count: targets.length, status };
		},
		onSuccess: ({ count, status }) => {
			toast.success(t(status === 0 ? "user.batchEnableSuccess" : "user.batchDisableSuccess", { count }));
			queryClient.invalidateQueries({ queryKey: ["users"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("user.updateFailed"));
		},
	});

	const batchDeleteMutation = useMutation({
		mutationFn: async (targets: User[]) => {
			await Promise.all(targets.map((u) => deleteUser(u.ID)));
			return targets.length;
		},
		onSuccess: (count) => {
			toast.success(t("user.batchDeleteSuccess", { count }));
			queryClient.invalidateQueries({ queryKey: ["users"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("user.deleteFailed"));
		},
	});

	const handleAdd = useCallback(() => {
		setEditingUser(null);
		setIsDialogOpen(true);
	}, []);

	const handleEdit = useCallback((user: User) => {
		setEditingUser(user);
		setIsDialogOpen(true);
	}, []);

	const handleAssignRole = useCallback((user: User) => {
		setAssigningUser(user);
		setIsAssignRoleDialogOpen(true);
	}, []);

	const handleDelete = useCallback((user: User) => {
		setDeletingUser(user);
	}, []);

	const toggleDeptExpand = useCallback((id: number) => {
		setExpandedDeptIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const handleSelectDept = (id: number) => {
		setSelectedDeptId(id);
		setPage(1);
	};

	const users = data?.list || [];
	const total = data?.total || 0;

	const renderDeptTree = (nodes: DeptTreeNode[], level = 0) =>
		nodes.map((node) => {
			const hasChildren = Boolean(node.children && node.children.length > 0);
			const isExpanded = deptSearch.trim() !== "" || expandedDeptIds.has(node.ID);
			const isSelected = selectedDeptId === node.ID;

			return (
				<div key={node.ID} className="flex flex-col">
					<div
						className={cn(
							"flex items-center gap-1 rounded-md px-2 py-1.5 text-sm transition-colors",
							isSelected
								? "bg-accent text-accent-foreground font-medium"
								: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
						)}
						style={{ paddingLeft: `${level * 14 + 8}px` }}
					>
						{hasChildren ? (
							<button
								type="button"
								onClick={() => toggleDeptExpand(node.ID)}
								className="p-0.5 rounded hover:bg-background/60 shrink-0"
								aria-label={node.name}
							>
								{isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
							</button>
						) : (
							<span className="w-4.5 shrink-0" />
						)}
						<button
							type="button"
							onClick={() => handleSelectDept(node.ID)}
							className="flex-1 text-left truncate cursor-pointer"
						>
							{node.name}
						</button>
					</div>
					{hasChildren && isExpanded && renderDeptTree(node.children, level + 1)}
				</div>
			);
		});

	const columns = useMemo<ColumnDef<User>[]>(
		() => [
			{
				id: "select",
				size: 40,
				header: ({ table }) => (
					<Checkbox
						checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
						onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
						aria-label="Select all"
					/>
				),
				cell: ({ row }) => (
					<Checkbox
						checked={row.getIsSelected()}
						onCheckedChange={(value) => row.toggleSelected(!!value)}
						aria-label="Select row"
					/>
				),
				enableSorting: false,
				enableHiding: false,
			},
			{
				accessorKey: "username",
				header: t("user.username"),
				cell: ({ row }) => (
					<div className="flex items-center gap-2.5 min-w-0">
						<BotAvatar
							size={28}
							track="hover"
							breathing={false}
							blink="off"
							src={row.original.avatar || undefined}
							alt={row.original.nickname || row.original.username}
							className="ring-1 ring-border/70 shrink-0"
						/>
						<span className="truncate font-medium">{row.original.username}</span>
					</div>
				),
			},
			{
				accessorKey: "nickname",
				header: t("user.nickname"),
			},
			{
				accessorKey: "dept_name",
				header: t("user.dept"),
				cell: ({ row }) => row.original.dept_name || "-",
			},
			{
				accessorKey: "role_ids",
				header: t("user.role"),
				cell: ({ row }) => {
					const roleIds =
						row.original.role_ids && row.original.role_ids.length > 0
							? row.original.role_ids
							: row.original.role_id > 0
								? [row.original.role_id]
								: [];
					if (roleIds.length === 0) return "-";
					return (
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
							{roleIds.map((rid) => {
								const role = roles.find((r) => r.ID === rid);
								const RoleIcon = getRoleIcon(role?.code, role?.name);
								return (
									<span key={rid} className="inline-flex items-center gap-1.5 text-sm text-foreground">
										<RoleIcon className="h-4 w-4 text-muted-foreground shrink-0" />
										<span>{role ? role.name : `#${rid}`}</span>
									</span>
								);
							})}
						</div>
					);
				},
			},
			{
				accessorKey: "email",
				header: t("user.email"),
				cell: ({ row }) => row.original.email || "-",
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				cell: ({ row }) =>
					row.original.status === 1 ? (
						<Badge variant="destructive">{t("common.disabled")}</Badge>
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
				cell: ({ row }) => new Date(row.original.CreatedAt).toLocaleString(locale),
			},
			...(canDoRowActions
				? [
						{
							id: "actions",
							header: t("common.actions"),
							size: 140,
							meta: { fixed: "right" as const },
							cell: ({ row }: { row: { original: User } }) => {
								const isProtected = row.original.ID === 1 || row.original.ID === currentUserId;
								return (
									<div className="flex justify-end space-x-2">
										<Auth permission="system:user:assign">
											<Button
												variant="outline"
												size="icon"
												onClick={() => handleAssignRole(row.original)}
												title={t("user.assignRole")}
											>
												<ShieldCheck className="h-4 w-4" />
											</Button>
										</Auth>
										<Auth permission="system:user:update">
											<Button
												variant="outline"
												size="icon"
												onClick={() => handleEdit(row.original)}
												title={t("common.edit")}
											>
												<Edit className="h-4 w-4" />
											</Button>
										</Auth>
										<Auth permission="system:user:delete">
											<Button
												variant="destructive"
												size="icon"
												disabled={isProtected}
												onClick={() => handleDelete(row.original)}
												title={t("common.delete")}
											>
												<Trash2 className="h-4 w-4" />
											</Button>
										</Auth>
									</div>
								);
							},
						},
					]
				: []),
		],
		[handleEdit, handleDelete, roles, handleAssignRole, canDoRowActions, t, locale, currentUserId],
	);

	const assigningRoleIds = assigningUser
		? assigningUser.role_ids && assigningUser.role_ids.length > 0
			? assigningUser.role_ids
			: assigningUser.role_id > 0
				? [assigningUser.role_id]
				: []
		: [];

	const deletingUserRoleLabel = useMemo(() => {
		if (!deletingUser) return "";
		const rids =
			deletingUser.role_ids && deletingUser.role_ids.length > 0
				? deletingUser.role_ids
				: deletingUser.role_id > 0
					? [deletingUser.role_id]
					: [];
		const names = rids.map((rid) => roles.find((r) => r.ID === rid)?.name ?? `#${rid}`);
		return names.join(" / ") || "-";
	}, [deletingUser, roles]);

	const statusFilterOptions = useMemo(
		() => [
			{ label: t("common.normal"), value: "0", icon: CheckCircle2 },
			{ label: t("common.disabled"), value: "1", icon: XCircle },
		],
		[t],
	);

	const roleFilterOptions = useMemo(
		() =>
			roles.map((role) => ({
				label: role.name,
				value: String(role.ID),
				icon: getRoleIcon(role.code, role.name),
			})),
		[roles],
	);

	const hasActiveFilters = statusFilter !== "all" || roleFilter !== "all";

	return (
		<div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
			{/* 左侧：组织部门筛选树 */}
			<Card className="w-full lg:w-[250px] shrink-0 flex flex-col rounded-md shadow-sm border p-3 min-h-[220px] lg:min-h-0">
				<div className="relative mb-3 shrink-0">
					<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						value={deptSearch}
						onChange={(e) => setDeptSearch(e.target.value)}
						placeholder={t("dept.searchPlaceholder")}
						className="h-8 pl-8 text-xs"
					/>
				</div>

				<div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
					<button
						type="button"
						onClick={() => handleSelectDept(0)}
						className={cn(
							"w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors text-left",
							selectedDeptId === 0
								? "bg-accent text-accent-foreground font-medium"
								: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
						)}
					>
						<Building2 className="h-3.5 w-3.5 shrink-0" />
						<span className="truncate">{t("dept.allDepts")}</span>
					</button>

					{filteredDeptTree.length > 0 ? (
						renderDeptTree(filteredDeptTree)
					) : (
						<div className="py-6 text-center text-xs text-muted-foreground">{t("dept.noDepts")}</div>
					)}
				</div>
			</Card>

			{/* 右侧：用户列表 */}
			<div className="flex-1 flex flex-col min-h-0 min-w-0">
				<ZevTable
					columns={columns}
					data={users}
					isLoading={isLoading}
					className="flex-1 min-h-0"
					pagination={true}
					page={page}
					pageSize={pageSize}
					total={total}
					onPageChange={setPage}
					onPageSizeChange={setPageSize}
					enableRowSelection={true}
					bulkEntityName={t("user.entityName")}
					renderBulkActions={({ selectedRows, clearSelection }) => {
						const mutableRows = selectedRows.filter((u) => u.ID !== 1 && u.ID !== currentUserId);
						const busy = batchStatusMutation.isPending || batchDeleteMutation.isPending;
						return (
							<>
								<Auth permission="system:user:update">
									<Button
										type="button"
										variant="outline"
										size="icon"
										disabled={busy}
										title={t("user.batchEnable")}
										aria-label={t("user.batchEnable")}
										className="h-8 w-8 rounded-lg"
										onClick={() => {
											batchStatusMutation.mutate(
												{ targets: selectedRows, status: 0 },
												{ onSuccess: clearSelection },
											);
										}}
									>
										<UserCheck className="h-4 w-4" />
									</Button>
									<Button
										type="button"
										variant="outline"
										size="icon"
										disabled={busy || mutableRows.length === 0}
										title={mutableRows.length === 0 ? t("user.batchNoEligible") : t("user.batchDisable")}
										aria-label={t("user.batchDisable")}
										className="h-8 w-8 rounded-lg"
										onClick={() => {
											batchStatusMutation.mutate(
												{ targets: mutableRows, status: 1 },
												{ onSuccess: clearSelection },
											);
										}}
									>
										<UserX className="h-4 w-4" />
									</Button>
								</Auth>
								<Auth permission="system:user:delete">
									<Button
										type="button"
										variant="destructive"
										size="icon"
										disabled={busy || mutableRows.length === 0}
										title={mutableRows.length === 0 ? t("user.batchNoEligible") : t("user.batchDelete")}
										aria-label={t("user.batchDelete")}
										className="h-8 w-8 rounded-lg"
										onClick={() => {
											confirm(t("user.batchDeleteConfirm", { count: mutableRows.length }), () => {
												batchDeleteMutation.mutate(mutableRows, { onSuccess: clearSelection });
											});
										}}
									>
										<Trash2 className="h-4 w-4" />
									</Button>
								</Auth>
							</>
						);
					}}
					toolbarLeft={
						<div className="flex flex-wrap items-center gap-2">
							<Input
								placeholder={t("user.searchPlaceholder")}
								className="h-8 w-[220px]"
								value={search}
								onChange={(e) => {
									setSearch(e.target.value);
									setPage(1);
								}}
							/>
							<TableFacetedFilter
								title={t("user.status")}
								options={statusFilterOptions}
								value={statusFilter}
								onChange={(val) => {
									setStatusFilter(val);
									setPage(1);
								}}
							/>
							<TableFacetedFilter
								title={t("user.role")}
								options={roleFilterOptions}
								value={roleFilter}
								onChange={(val) => {
									setRoleFilter(val);
									setPage(1);
								}}
							/>
							{hasActiveFilters ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-8 px-2 text-xs text-muted-foreground"
									onClick={() => {
										setStatusFilter("all");
										setRoleFilter("all");
										setPage(1);
									}}
								>
									{t("common.reset")}
									<X className="ml-1 h-3.5 w-3.5" />
								</Button>
							) : null}
						</div>
					}
					toolbarRight={
						<Auth permission="system:user:create">
							<AnimateIcon animateOnHover asChild>
								<Button size="sm" className="h-8" onClick={handleAdd}>
									<Plus className="mr-1.5 h-3.5 w-3.5" />
									{t("user.addUser")}
								</Button>
							</AnimateIcon>
						</Auth>
					}
				/>
			</div>

			<UserFormDialog
				open={isDialogOpen}
				onOpenChange={setIsDialogOpen}
				editingUser={editingUser}
				defaultDeptId={selectedDeptId}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["users"] })}
			/>
			<AssignUserRoleDialog
				open={isAssignRoleDialogOpen}
				onOpenChange={setIsAssignRoleDialogOpen}
				userId={assigningUser?.ID || null}
				currentRoleIds={assigningRoleIds}
				roles={roles}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["users"] })}
			/>
			<DangerConfirmDialog
				open={Boolean(deletingUser)}
				onOpenChange={(open) => {
					if (!open) setDeletingUser(null);
				}}
				title={t("user.deleteTitle")}
				description={
					deletingUser ? (
						<>
							<p>
								{t("user.deleteQuestionPrefix")}{" "}
								<span className="font-semibold text-foreground">{deletingUser.username}</span>{" "}
								{t("user.deleteQuestionSuffix")}
							</p>
							<p>
								{t("user.deleteDetailPrefix")}{" "}
								<span className="font-semibold text-foreground uppercase">{deletingUserRoleLabel}</span>{" "}
								{t("user.deleteDetailSuffix")}
							</p>
						</>
					) : null
				}
				confirmLabel={t("user.username")}
				confirmValue={deletingUser?.username ?? ""}
				confirmPlaceholder={t("user.deleteInputPlaceholder")}
				isPending={deleteMutation.isPending}
				onConfirm={() => {
					if (deletingUser) deleteMutation.mutate(deletingUser.ID);
				}}
			/>
			<ConfirmDialog />
		</div>
	);
}
