import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Card } from "@zev/ui/components/card";
import { Input } from "@zev/ui/components/input";
import { Activity, Edit, Globe, Plus, Star, Trash2, X } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
	configureStorageCORS,
	deleteStorageConfig,
	getStorageConfigList,
	pingStorageConfig,
	type StorageConfig,
	setDefaultStorageConfig,
} from "@/api/storage";
import { Auth } from "@/components/auth";
import { formatBytes } from "@/components/storage";
import { TableFacetedFilter, ZevTable } from "@/components/zev-table";
import { useConfirm } from "@/hooks/use-confirm";
import { useI18n } from "@/i18n";
import { ConfigFormDialog } from "./components/ConfigFormDialog";

export default function StorageConfigPage() {
	const { t } = useI18n();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();

	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [keyword, setKeyword] = useState("");
	const [driver, setDriver] = useState("all");
	const [debouncedKeyword] = useDebounce(keyword, 300);

	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<StorageConfig | null>(null);
	const [pingingId, setPingingId] = useState<number | null>(null);
	const [corsingId, setCorsingId] = useState<number | null>(null);

	const { data, isLoading } = useQuery({
		queryKey: ["storageConfigs", page, pageSize, debouncedKeyword, driver],
		queryFn: () =>
			getStorageConfigList({
				page,
				pageSize,
				keyword: debouncedKeyword || undefined,
				driver: driver === "all" ? undefined : driver,
			}),
	});

	const refreshAll = useCallback(() => {
		void queryClient.invalidateQueries({ queryKey: ["storageConfigs"] });
		void queryClient.invalidateQueries({ queryKey: ["storageConfigOptions"] });
	}, [queryClient]);

	const deleteMutation = useMutation({
		mutationFn: deleteStorageConfig,
		onSuccess: () => {
			toast.success(t("storage.common.deleteSuccess"));
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const setDefaultMutation = useMutation({
		mutationFn: setDefaultStorageConfig,
		onSuccess: () => {
			toast.success(t("storage.config.setDefaultSuccess"));
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const handlePing = useCallback(
		async (item: StorageConfig) => {
			setPingingId(item.id);
			try {
				const res = await pingStorageConfig(item.id);
				if (res.reachable) {
					toast.success(`${item.name}: ${res.message} (${res.latency_ms}ms)`);
				} else {
					toast.error(`${item.name}: ${res.message}`);
				}
			} catch (err) {
				toast.error(err instanceof Error ? err.message : t("storage.config.pingFailed"));
			} finally {
				setPingingId(null);
			}
		},
		[t],
	);

	const handleConfigureCORS = useCallback(
		async (item: StorageConfig) => {
			setCorsingId(item.id);
			try {
				await configureStorageCORS(item.id, [window.location.origin, "*"]);
				toast.success(t("storage.config.corsSuccess"));
			} catch (err) {
				toast.error(err instanceof Error ? err.message : t("request.errorFallback"));
			} finally {
				setCorsingId(null);
			}
		},
		[t],
	);

	const handleDelete = useCallback(
		(item: StorageConfig) => {
			confirm(t("storage.config.deleteConfirm", { name: item.name }), () => {
				deleteMutation.mutate(item.id);
			});
		},
		[confirm, deleteMutation, t],
	);

	const columns = useMemo<ColumnDef<StorageConfig>[]>(
		() => [
			{
				accessorKey: "name",
				header: t("storage.config.name"),
				size: 180,
				cell: ({ row }) => (
					<div className="flex items-center gap-1.5 min-w-0">
						<span className="font-medium text-foreground truncate" title={row.original.name}>
							{row.original.name}
						</span>
						{row.original.is_default ? (
							<Badge variant="default" className="text-[10px] px-1.5 py-0 shrink-0">
								{t("storage.config.defaultBadge")}
							</Badge>
						) : null}
					</div>
				),
			},
			{
				accessorKey: "preset",
				header: t("storage.config.driver"),
				size: 120,
				cell: ({ row }) => (
					<div className="flex items-center gap-1">
						<Badge variant="outline" className="uppercase font-mono text-[11px]">
							{row.original.preset || row.original.driver}
						</Badge>
					</div>
				),
			},
			{
				accessorKey: "endpoint",
				header: `${t("storage.config.endpoint")} / ${t("storage.config.bucket")}`,
				size: 250,
				cell: ({ row }) => {
					const item = row.original;
					if (item.driver === "local") {
						return (
							<span className="font-mono text-xs text-muted-foreground truncate block" title={item.base_path}>
								{item.base_path}
							</span>
						);
					}
					return (
						<div
							className="text-xs font-mono text-muted-foreground truncate"
							title={`${item.endpoint} / ${item.bucket}`}
						>
							<span>{item.bucket}</span>
							<span className="mx-1 opacity-50">@</span>
							<span>{item.public_endpoint || item.endpoint}</span>
						</div>
					);
				},
			},
			{
				accessorKey: "used_bytes",
				header: t("storage.config.usage"),
				size: 150,
				cell: ({ row }) => (
					<div className="text-xs tabular-nums">
						<span className="font-medium text-foreground">{formatBytes(row.original.used_bytes)}</span>
						<span className="text-muted-foreground ml-1.5">
							({t("storage.config.filesCount", { count: row.original.file_count })})
						</span>
					</div>
				),
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				size: 85,
				cell: ({ row }) =>
					row.original.status === 0 ? (
						<Badge variant="secondary">{t("common.normal")}</Badge>
					) : (
						<Badge variant="outline" className="text-muted-foreground">
							{t("common.disabled")}
						</Badge>
					),
			},
			{
				id: "actions",
				header: t("common.actions"),
				size: 210,
				meta: { fixed: "right" },
				cell: ({ row }) => {
					const item = row.original;
					return (
						<div className="flex items-center gap-1">
							{!item.is_default && item.status === 0 ? (
								<Auth permission="storage:config:default">
									<Button
										variant="ghost"
										size="icon"
										className="h-8 w-8"
										title={t("storage.config.setDefault")}
										onClick={() => setDefaultMutation.mutate(item.id)}
									>
										<Star className="h-4 w-4" />
									</Button>
								</Auth>
							) : null}
							<Auth permission="storage:config:ping">
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8"
									title={t("storage.config.ping")}
									disabled={pingingId === item.id}
									onClick={() => void handlePing(item)}
								>
									<Activity className="h-4 w-4" />
								</Button>
							</Auth>
							{item.driver === "s3" ? (
								<Auth permission="storage:config:ping">
									<Button
										variant="ghost"
										size="icon"
										className="h-8 w-8"
										title={t("storage.config.configCors")}
										disabled={corsingId === item.id}
										onClick={() => void handleConfigureCORS(item)}
									>
										<Globe className="h-4 w-4" />
									</Button>
								</Auth>
							) : null}
							<Auth permission="storage:config:update">
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8"
									title={t("common.edit")}
									onClick={() => {
										setEditing(item);
										setDialogOpen(true);
									}}
								>
									<Edit className="h-4 w-4" />
								</Button>
							</Auth>
							<Auth permission="storage:config:delete">
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8 text-destructive hover:text-destructive"
									title={t("common.delete")}
									disabled={item.is_default}
									onClick={() => handleDelete(item)}
								>
									<Trash2 className="h-4 w-4" />
								</Button>
							</Auth>
						</div>
					);
				},
			},
		],
		[corsingId, handleConfigureCORS, handleDelete, handlePing, pingingId, setDefaultMutation, t],
	);

	return (
		<div className="flex-1 flex flex-col space-y-4 min-h-0">
			<Card className="flex-1 flex flex-col p-4 min-h-0">
				<ZevTable
					className="flex-1 min-h-0"
					columns={columns}
					data={data?.list || []}
					isLoading={isLoading}
					pagination={true}
					page={page}
					pageSize={pageSize}
					total={data?.total || 0}
					onPageChange={setPage}
					onPageSizeChange={setPageSize}
					toolbarLeft={
						<>
							<Input
								value={keyword}
								onChange={(e) => {
									setKeyword(e.target.value);
									setPage(1);
								}}
								placeholder={t("storage.config.searchPlaceholder")}
								className="h-8 w-64"
							/>
							<TableFacetedFilter
								title={t("storage.config.allDrivers")}
								value={driver}
								onChange={(val) => {
									setDriver(val);
									setPage(1);
								}}
								options={[
									{ label: t("storage.config.driverLocal"), value: "local" },
									{ label: t("storage.config.driverS3"), value: "s3" },
								]}
							/>
							{keyword || driver !== "all" ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-8 px-2 text-xs"
									onClick={() => {
										setKeyword("");
										setDriver("all");
										setPage(1);
									}}
								>
									{t("table.resetFilters")}
									<X className="ml-1.5 h-3.5 w-3.5" />
								</Button>
							) : null}
						</>
					}
					toolbarRight={
						<Auth permission="storage:config:create">
							<Button
								size="sm"
								className="h-8"
								onClick={() => {
									setEditing(null);
									setDialogOpen(true);
								}}
							>
								<Plus className="mr-1.5 h-3.5 w-3.5" />
								{t("storage.config.addTitle")}
							</Button>
						</Auth>
					}
				/>
			</Card>

			<ConfigFormDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSuccess={refreshAll} />
			<ConfirmDialog />
		</div>
	);
}
