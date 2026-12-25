import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { Database, Edit, MenuIcon, Plus, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { deleteRole, getRoleList, type Role } from "@/api/system/role";
import { Auth } from "@/components/auth";
import { DangerConfirmDialog } from "@/components/danger-confirm-dialog";
import { ZevTable } from "@/components/zev-table";
import { Checkbox } from "@/components/zev-table/checkbox";
import { usePermission } from "@/hooks/use-permission";
import { useI18n } from "@/i18n";
import { getDataScopeMeta } from "@/utils/data-scope";
import { AssignDataScopeDialog } from "./components/AssignDataScopeDialog";
import { AssignMenuDialog } from "./components/AssignMenuDialog";
import { RoleFormDialog } from "./components/RoleFormDialog";

export default function RoleManagement() {
	const { locale, t } = useI18n();
	const queryClient = useQueryClient();
	const { hasAnyPermission } = usePermission();
	const canDoRowActions = hasAnyPermission([
		"system:role:assign",
		"system:role:datascope",
		"system:role:update",
		"system:role:delete",
	]);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [searchKeyword, setSearchKeyword] = useState("");
	const [debouncedKeyword] = useDebounce(searchKeyword, 300);

	const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
	const [editingRole, setEditingRole] = useState<Role | null>(null);
	const [deletingRole, setDeletingRole] = useState<Role | null>(null);

	const [isMenuDialogOpen, setIsMenuDialogOpen] = useState(false);
	const [assigningRoleId, setAssigningRoleId] = useState<number | null>(null);

	const [isDataScopeDialogOpen, setIsDataScopeDialogOpen] = useState(false);
	const [dataScopeRole, setDataScopeRole] = useState<Role | null>(null);

	const { data, isLoading } = useQuery({
		queryKey: ["roles", page, pageSize, debouncedKeyword],
		queryFn: () => getRoleList({ page, pageSize, keyword: debouncedKeyword }),
	});

	const deleteMutation = useMutation({
		mutationFn: deleteRole,
		onSuccess: () => {
			toast.success(t("role.deleteSuccess"));
			setDeletingRole(null);
			queryClient.invalidateQueries({ queryKey: ["roles"] });
		},
		onError: (error: Error) => {
			toast.error(error.message || t("role.deleteFailed"));
		},
	});

	const handleAdd = useCallback(() => {
		setEditingRole(null);
		setIsRoleDialogOpen(true);
	}, []);

	const handleEdit = useCallback((role: Role) => {
		setEditingRole(role);
		setIsRoleDialogOpen(true);
	}, []);

	const handleDelete = useCallback((role: Role) => {
		setDeletingRole(role);
	}, []);

	const handleAssignMenu = useCallback((id: number) => {
		setAssigningRoleId(id);
		setIsMenuDialogOpen(true);
	}, []);

	const handleAssignDataScope = useCallback((role: Role) => {
		setDataScopeRole(role);
		setIsDataScopeDialogOpen(true);
	}, []);

	const roles = data?.list || [];
	const total = data?.total || 0;

	const columns = useMemo<ColumnDef<Role>[]>(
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
				accessorKey: "name",
				header: t("role.name"),
			},
			{
				accessorKey: "code",
				header: t("role.code"),
			},
			{
				accessorKey: "data_scope",
				header: t("dataScope.title"),
				cell: ({ row }) => {
					const isSuper = row.original.ID === 1 || row.original.code === "admin";
					const meta = getDataScopeMeta(isSuper ? 1 : row.original.data_scope);
					return (
						<Badge variant="outline" className={meta.badgeClassName}>
							{t(meta.labelKey)}
						</Badge>
					);
				},
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				cell: ({ row }) => (
					<span
						className={
							row.original.status === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
						}
					>
						{row.original.status === 0 ? t("common.normal") : t("common.stopped")}
					</span>
				),
			},
			{
				accessorKey: "sort",
				header: t("common.sort"),
				size: 80,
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
							size: 190,
							meta: { fixed: "right" as const },
							cell: ({ row }: { row: { original: Role } }) => {
								const isSuper = row.original.ID === 1 || row.original.code === "admin";
								return (
									<div className="flex justify-end space-x-2">
										<Auth permission="system:role:assign">
											<Button
												variant="outline"
												size="icon"
												onClick={() => handleAssignMenu(row.original.ID)}
												title={t("role.assignMenu")}
											>
												<MenuIcon className="h-4 w-4" />
											</Button>
										</Auth>
										<Auth permission="system:role:datascope">
											<Button
												variant="outline"
												size="icon"
												disabled={isSuper}
												onClick={() => handleAssignDataScope(row.original)}
												title={isSuper ? t("role.superAdminScopeLocked") : t("role.assignDataScope")}
											>
												<Database className="h-4 w-4" />
											</Button>
										</Auth>
										<Auth permission="system:role:update">
											<Button
												variant="outline"
												size="icon"
												onClick={() => handleEdit(row.original)}
												title={t("common.edit")}
											>
												<Edit className="h-4 w-4" />
											</Button>
										</Auth>
										<Auth permission="system:role:delete">
											<Button
												variant="destructive"
												size="icon"
												disabled={isSuper}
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
		[handleEdit, handleDelete, handleAssignMenu, handleAssignDataScope, canDoRowActions, t, locale],
	);

	return (
		<div className="flex-1 flex flex-col space-y-4 min-h-0">
			<ZevTable
				columns={columns}
				data={roles}
				isLoading={isLoading}
				className="flex-1 min-h-0"
				pagination={true}
				page={page}
				pageSize={pageSize}
				total={total}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				enableRowSelection={true}
				toolbarLeft={
					<Input
						placeholder={t("role.searchPlaceholder")}
						className="h-8 w-[260px]"
						value={searchKeyword}
						onChange={(e) => {
							setSearchKeyword(e.target.value);
							setPage(1);
						}}
					/>
				}
				toolbarRight={
					<Auth permission="system:role:create">
						<Button size="sm" className="h-8" onClick={handleAdd}>
							<Plus className="mr-1.5 h-3.5 w-3.5" />
							{t("role.addRole")}
						</Button>
					</Auth>
				}
			/>

			<RoleFormDialog
				open={isRoleDialogOpen}
				onOpenChange={setIsRoleDialogOpen}
				editingRole={editingRole}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["roles"] })}
			/>

			<AssignMenuDialog
				open={isMenuDialogOpen}
				onOpenChange={setIsMenuDialogOpen}
				roleId={assigningRoleId}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["roleMenus"] })}
			/>

			<AssignDataScopeDialog
				open={isDataScopeDialogOpen}
				onOpenChange={setIsDataScopeDialogOpen}
				role={dataScopeRole}
				onSuccess={() => {
					queryClient.invalidateQueries({ queryKey: ["roles"] });
					if (dataScopeRole) {
						queryClient.invalidateQueries({ queryKey: ["roleDataScope", dataScopeRole.ID] });
					}
				}}
			/>

			<DangerConfirmDialog
				open={Boolean(deletingRole)}
				onOpenChange={(open) => {
					if (!open) setDeletingRole(null);
				}}
				title={t("role.deleteTitle")}
				description={
					deletingRole ? (
						<>
							<p>
								{t("role.deleteQuestionPrefix")}{" "}
								<span className="font-semibold text-foreground">{deletingRole.name}</span>{" "}
								{t("role.deleteQuestionSuffix")}
							</p>
							<p>
								{t("role.deleteDetailPrefix")}{" "}
								<span className="font-semibold text-foreground uppercase">{deletingRole.code}</span>{" "}
								{t("role.deleteDetailSuffix")}
							</p>
						</>
					) : null
				}
				confirmLabel={t("role.name")}
				confirmValue={deletingRole?.name ?? ""}
				confirmPlaceholder={t("role.deleteInputPlaceholder")}
				isPending={deleteMutation.isPending}
				onConfirm={() => {
					if (deletingRole) deleteMutation.mutate(deletingRole.ID);
				}}
			/>
		</div>
	);
}
