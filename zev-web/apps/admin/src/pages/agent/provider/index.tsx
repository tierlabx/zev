import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { Shine } from "@animate-ui/react/primitives/effects/shine";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { Switch } from "@zev/ui/components/switch";
import { cn } from "@zev/ui/lib/utils";
import { Activity, CheckCircle2, ChevronDown, Edit, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
	type AgentProvider,
	type AgentProviderPreset,
	deleteProvider,
	getProviderList,
	getProviderPresets,
	type ProviderListResponse,
	pingProvider,
	updateProvider,
} from "@/api/agent";
import { Auth } from "@/components/auth";
import { TableFacetedFilter, ZevTable } from "@/components/zev-table";
import { useConfirm } from "@/hooks/use-confirm";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useI18n } from "@/i18n";
import { ProviderFormDialog } from "./components/ProviderFormDialog";

type RegionFilter = "all" | "cn" | "intl";

function PingButton({
	provider,
	isPinging,
	onPing,
	title,
}: {
	provider: AgentProvider;
	isPinging: boolean;
	onPing: (item: AgentProvider) => void;
	title: string;
}) {
	const showSpinner = useDelayedLoading(isPinging);
	return (
		<Button
			variant="ghost"
			size="icon"
			className="h-8 w-8"
			title={title}
			disabled={isPinging}
			onClick={() => onPing(provider)}
		>
			{showSpinner ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
		</Button>
	);
}

export default function AgentProviderPage() {
	const { t } = useI18n();
	const reduce = useShouldReduceMotion();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();

	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [keyword, setKeyword] = useState("");
	const [providerType, setProviderType] = useState("all");
	const [debouncedKeyword] = useDebounce(keyword, 300);

	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<AgentProvider | null>(null);
	const [initialPreset, setInitialPreset] = useState<AgentProviderPreset | null>(null);
	const [pingingId, setPingingId] = useState<number | null>(null);
	const [presetsExpanded, setPresetsExpanded] = useState(true);
	const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");

	const listQueryKey = useMemo(
		() => ["agentProviders", page, pageSize, debouncedKeyword, providerType] as const,
		[page, pageSize, debouncedKeyword, providerType],
	);

	const { data: presets = [] } = useQuery({
		queryKey: ["agentProviderPresets"],
		queryFn: getProviderPresets,
		staleTime: 5 * 60_000,
	});

	const { data, isLoading } = useQuery({
		queryKey: listQueryKey,
		queryFn: () =>
			getProviderList({
				page,
				pageSize,
				keyword: debouncedKeyword,
				providerType: providerType === "all" ? undefined : providerType,
			}),
	});

	const configuredBaseUrls = useMemo(() => {
		const set = new Set<string>();
		for (const item of data?.list ?? []) {
			if (item.base_url) {
				set.add(item.base_url.replace(/\/+$/, "").toLowerCase());
			}
		}
		return set;
	}, [data?.list]);

	const filteredPresets = useMemo(() => {
		if (regionFilter === "all") return presets;
		if (regionFilter === "cn") return presets.filter((p) => p.region === "cn");
		return presets.filter((p) => p.region !== "cn");
	}, [presets, regionFilter]);

	const deleteMutation = useMutation({
		mutationFn: deleteProvider,
		onSuccess: () => {
			toast.success(t("agent.common.deleteSuccess"));
			queryClient.invalidateQueries({ queryKey: ["agentProviders"] });
		},
		onError: (err: Error) => toast.error(err.message),
	});

	// 乐观状态开关：点击瞬间更新本地缓存，后台静默落库，失败无损回滚并附一键重试
	const toggleStatusMutation = useMutation({
		mutationFn: async ({ item, nextStatus }: { item: AgentProvider; nextStatus: number }) =>
			updateProvider({
				id: item.id,
				name: item.name,
				provider_type: item.provider_type,
				base_url: item.base_url,
				default_model: item.default_model,
				models: item.models,
				timeout_sec: item.timeout_sec,
				status: nextStatus,
				remark: item.remark,
			}),
		onMutate: async ({ item, nextStatus }) => {
			await queryClient.cancelQueries({ queryKey: listQueryKey });
			const previous = queryClient.getQueryData<ProviderListResponse>(listQueryKey);
			queryClient.setQueryData<ProviderListResponse>(listQueryKey, (old) => {
				if (!old) return old;
				return {
					...old,
					list: old.list.map((row) => (row.id === item.id ? { ...row, status: nextStatus } : row)),
				};
			});
			return { previous };
		},
		onError: (err, variables, context) => {
			if (context?.previous) {
				queryClient.setQueryData(listQueryKey, context.previous);
			}
			toast.error(err instanceof Error ? err.message : t("agent.provider.statusToggleFailed"), {
				action: {
					label: t("profile.retry"),
					onClick: () => toggleStatusMutation.mutate(variables),
				},
			});
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ["agentProviders"] });
		},
	});

	const handlePing = useCallback(
		(item: AgentProvider) => {
			setPingingId(item.id);
			const task = pingProvider(item.id).then((res) => {
				if (!res.reachable) {
					throw new Error(`${item.name}: ${res.message}`);
				}
				return res;
			});

			toast.promise(task, {
				loading: t("agent.provider.pinging", { name: item.name }),
				success: (res) => `${item.name}: ${res.message} (${res.latency_ms}ms)`,
				error: (err) => (err instanceof Error ? err.message : t("agent.provider.pingFailed")),
			});

			void task.finally(() => {
				setPingingId((cur) => (cur === item.id ? null : cur));
			});
		},
		[t],
	);

	const handleDelete = useCallback(
		(item: AgentProvider) => {
			confirm(t("agent.provider.deleteConfirm", { name: item.name }), () => {
				deleteMutation.mutate(item.id);
			});
		},
		[confirm, deleteMutation, t],
	);

	const columns = useMemo<ColumnDef<AgentProvider>[]>(
		() => [
			{
				accessorKey: "name",
				header: t("agent.provider.name"),
				size: 160,
				cell: ({ row }) => (
					<div className="font-medium text-foreground truncate" title={row.original.name}>
						{row.original.name}
					</div>
				),
			},
			{
				accessorKey: "provider_type",
				header: t("agent.provider.type"),
				size: 110,
				cell: ({ row }) => (
					<Badge variant="outline" className="uppercase font-mono text-[11px]">
						{row.original.provider_type}
					</Badge>
				),
			},
			{
				accessorKey: "default_model",
				header: t("agent.provider.defaultModel"),
				size: 180,
				cell: ({ row }) => <span className="font-mono text-xs">{row.original.default_model}</span>,
			},
			{
				accessorKey: "base_url",
				header: t("agent.provider.baseUrl"),
				size: 240,
				cell: ({ row }) => (
					<span className="font-mono text-xs text-muted-foreground truncate block" title={row.original.base_url}>
						{row.original.base_url}
					</span>
				),
			},
			{
				accessorKey: "api_key_masked",
				header: t("agent.provider.apiKey"),
				size: 140,
				cell: ({ row }) => (
					<span className="font-mono text-xs text-muted-foreground">
						{row.original.has_api_key ? row.original.api_key_masked : "-"}
					</span>
				),
			},
			{
				accessorKey: "timeout_sec",
				header: t("agent.provider.timeoutSec"),
				size: 90,
				cell: ({ row }) => <span className="tabular-nums text-xs">{row.original.timeout_sec}s</span>,
			},
			{
				accessorKey: "status",
				header: t("common.status"),
				size: 100,
				cell: ({ row }) => {
					const item = row.original;
					const enabled = item.status === 0;
					return (
						<div className="flex items-center gap-2">
							<Switch
								checked={enabled}
								aria-label={item.name}
								onCheckedChange={(checked) => toggleStatusMutation.mutate({ item, nextStatus: checked ? 0 : 1 })}
							/>
							<span className="text-xs text-muted-foreground">
								{enabled ? t("common.normal") : t("common.disabled")}
							</span>
						</div>
					);
				},
			},
			{
				id: "actions",
				header: t("common.actions"),
				size: 150,
				meta: { fixed: "right" },
				cell: ({ row }) => {
					const item = row.original;
					return (
						<div className="flex items-center gap-1">
							<PingButton
								provider={item}
								isPinging={pingingId === item.id}
								onPing={handlePing}
								title={t("agent.provider.ping")}
							/>
							<Auth permission="agent:provider:update">
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8"
									title={t("common.edit")}
									onClick={() => {
										setEditing(item);
										setInitialPreset(null);
										setDialogOpen(true);
									}}
								>
									<Edit className="h-4 w-4" />
								</Button>
							</Auth>
							<Auth permission="agent:provider:delete">
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8 text-destructive hover:text-destructive"
									title={t("common.delete")}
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
		[handleDelete, handlePing, pingingId, t, toggleStatusMutation],
	);

	return (
		<div className="flex-1 flex flex-col space-y-4 min-h-0">
			{presets.length > 0 ? (
				<div
					data-zev-surface="shell"
					className="zev-squircle rounded-[var(--ui-radius-shell)] border-[length:var(--ui-border-width)] border-border bg-card shadow-[var(--ui-surface-shadow)] px-4 py-3 overflow-hidden"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-2 min-w-0">
							<Sparkles className="h-4 w-4 text-muted-foreground shrink-0" />
							<span className="text-[13px] font-semibold text-foreground">{t("agent.provider.quickConnectTitle")}</span>
							<span className="hidden md:inline text-xs text-muted-foreground">
								{t("agent.provider.quickConnectDesc")}
							</span>
						</div>
						<div className="flex items-center gap-1.5">
							{presetsExpanded ? (
								<div className="inline-flex items-center rounded-[9px] border border-border bg-[var(--color-surface-inset)] p-0.5 text-xs">
									<Highlight
										hover
										controlledItems
										className="pointer-events-none inset-0 rounded-[7px] bg-card shadow-xs"
									>
										{(
											[
												{ key: "all", label: t("agent.provider.regionAll") },
												{ key: "cn", label: t("agent.provider.regionCn") },
												{ key: "intl", label: t("agent.provider.regionIntl") },
											] as const
										).map((tab) => (
											<HighlightItem key={tab.key} value={tab.key}>
												<button
													type="button"
													onClick={() => setRegionFilter(tab.key)}
													className={cn(
														"relative z-[1] rounded-[7px] px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors",
														regionFilter === tab.key
															? "text-foreground"
															: "text-muted-foreground hover:text-foreground",
													)}
												>
													{tab.label}
												</button>
											</HighlightItem>
										))}
									</Highlight>
								</div>
							) : null}
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-7 px-2 text-xs text-muted-foreground"
								onClick={() => setPresetsExpanded((prev) => !prev)}
							>
								<ChevronDown
									className={cn(
										"mr-1 h-3.5 w-3.5 transition-transform duration-200",
										presetsExpanded ? "rotate-180" : "",
									)}
								/>
								{presetsExpanded ? t("agent.provider.collapsePresets") : t("agent.provider.expandPresets")}
							</Button>
						</div>
					</div>

					<AnimatePresence initial={false}>
						{presetsExpanded ? (
							<motion.div
								key="presets-grid"
								initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
								animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
								exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
								transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
								className="overflow-hidden"
							>
								<div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 pt-0.5">
									{filteredPresets.map((preset, idx) => {
										const normalizedUrl = preset.base_url.replace(/\/+$/, "").toLowerCase();
										const isConfigured = normalizedUrl !== "" && configuredBaseUrls.has(normalizedUrl);
										return (
											<Shine key={`${regionFilter}-${preset.id}`} enableOnHover opacity={0.18} duration={700} asChild>
												<motion.button
													type="button"
													initial={reduce ? undefined : { opacity: 0, y: 10 }}
													animate={reduce ? undefined : { opacity: 1, y: 0 }}
													transition={{
														duration: 0.22,
														delay: reduce ? 0 : Math.min(idx * 0.025, 0.25),
														ease: [0.22, 1, 0.36, 1],
													}}
													whileHover={reduce ? undefined : { y: -2 }}
													whileTap={reduce ? undefined : { scale: 0.98 }}
													onClick={() => {
														setEditing(null);
														setInitialPreset(preset);
														setDialogOpen(true);
													}}
													title={preset.description}
													className="zev-squircle group relative flex flex-col items-start gap-1 overflow-hidden rounded-[var(--ui-radius-card)] border border-border/80 bg-[var(--color-surface-inset)]/40 px-3 py-2 text-left transition-[border-color,background-color,box-shadow] hover:border-[var(--color-line-strong)] hover:bg-accent/55 hover:shadow-xs cursor-pointer outline-none focus-visible:shadow-[var(--shadow-focus)]"
												>
													<div className="flex w-full items-center justify-between gap-1.5">
														<span className="truncate text-xs font-medium text-foreground">{preset.name}</span>
														{isConfigured ? (
															<CheckCircle2
																className="h-3.5 w-3.5 shrink-0 text-[var(--color-morandi-sage)]"
																aria-label={t("agent.provider.configuredBadge")}
															/>
														) : null}
													</div>
													<div className="flex w-full items-center justify-between gap-1 text-[10.5px] font-mono text-muted-foreground">
														<span className="truncate">{preset.default_model}</span>
														<span className="uppercase shrink-0 opacity-70">{preset.provider_type}</span>
													</div>
												</motion.button>
											</Shine>
										);
									})}
								</div>
							</motion.div>
						) : null}
					</AnimatePresence>
				</div>
			) : null}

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
							placeholder={t("agent.provider.searchPlaceholder")}
							className="h-8 w-60"
						/>
						<TableFacetedFilter
							title={t("agent.provider.allTypes")}
							value={providerType}
							onChange={(val) => {
								setProviderType(val);
								setPage(1);
							}}
							options={[
								{ label: "OpenAI / 兼容", value: "openai" },
								{ label: "Anthropic", value: "anthropic" },
								{ label: "Gemini", value: "gemini" },
								{ label: "Ollama", value: "ollama" },
							]}
						/>
						{keyword || providerType !== "all" ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-8 px-2 text-xs"
								onClick={() => {
									setKeyword("");
									setProviderType("all");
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
					<Auth permission="agent:provider:create">
						<Button
							size="sm"
							className="h-8"
							onClick={() => {
								setEditing(null);
								setInitialPreset(presets[0] ?? null);
								setDialogOpen(true);
							}}
						>
							<Plus className="mr-1.5 h-3.5 w-3.5" />
							{t("agent.provider.addTitle")}
						</Button>
					</Auth>
				}
			/>

			<ProviderFormDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				editing={editing}
				presets={presets}
				initialPreset={initialPreset}
				onSuccess={() => queryClient.invalidateQueries({ queryKey: ["agentProviders"] })}
			/>
			<ConfirmDialog />
		</div>
	);
}
