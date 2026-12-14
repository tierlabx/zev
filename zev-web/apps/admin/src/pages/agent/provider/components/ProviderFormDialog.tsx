import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Modal from "@zev/ui/components/animate/overlay/modal";
import { Button } from "@zev/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@zev/ui/components/form";
import { Input } from "@zev/ui/components/input";
import { Label } from "@zev/ui/components/label";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "@zev/ui/components/select";
import { Switch } from "@zev/ui/components/switch";
import { Textarea } from "@zev/ui/components/textarea";
import { cn } from "@zev/ui/lib/utils";
import { Check, ChevronDown, ChevronUp, Plus, RefreshCw, Search, Star, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
	type AgentProvider,
	type AgentProviderPreset,
	createProvider,
	fetchProviderModels,
	type ProviderType,
	updateProvider,
} from "@/api/agent";
import { useI18n } from "@/i18n";

interface ProviderFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	editing: AgentProvider | null;
	presets: AgentProviderPreset[];
	initialPreset?: AgentProviderPreset | null;
	onSuccess: () => void;
}

const DEFAULT_BASE_URLS: Record<ProviderType, string> = {
	openai: "https://api.openai.com/v1",
	anthropic: "https://api.anthropic.com",
	gemini: "https://generativelanguage.googleapis.com/v1beta",
	ollama: "http://localhost:11434/v1",
};

function dedupeModels(items: string[], ensureDefault?: string): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	const push = (raw: string) => {
		const trimmed = raw.trim();
		if (!trimmed || seen.has(trimmed)) return;
		seen.add(trimmed);
		out.push(trimmed);
	};
	if (ensureDefault) push(ensureDefault);
	for (const m of items) push(m);
	return out;
}

export function ProviderFormDialog({
	open,
	onOpenChange,
	editing,
	presets,
	initialPreset,
	onSuccess,
}: ProviderFormDialogProps) {
	const { t } = useI18n();
	const [selectedPresetId, setSelectedPresetId] = useState<string>("");
	const [showAdvanced, setShowAdvanced] = useState(false);
	const [customModelInput, setCustomModelInput] = useState("");
	const [remoteModels, setRemoteModels] = useState<string[]>([]);
	const [remotePickerOpen, setRemotePickerOpen] = useState(false);
	const [remoteSearch, setRemoteSearch] = useState("");

	const schema = useMemo(
		() =>
			z.object({
				name: z.string().min(2, t("agent.provider.nameRequired")).max(100),
				provider_type: z.enum(["openai", "anthropic", "gemini", "ollama"]),
				base_url: z.string().max(255),
				api_key: z.string(),
				default_model: z.string().min(1, t("agent.provider.modelRequired")).max(100),
				models: z.array(z.string()),
				timeout_sec: z.number().min(5).max(300),
				status: z.number(),
				remark: z.string().max(500),
			}),
		[t],
	);

	type FormValues = z.infer<typeof schema>;

	const form = useForm<FormValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			name: "",
			provider_type: "openai",
			base_url: DEFAULT_BASE_URLS.openai,
			api_key: "",
			default_model: "gpt-4o-mini",
			models: ["gpt-4o-mini", "gpt-4o"],
			timeout_sec: 60,
			status: 0,
			remark: "",
		},
	});

	useEffect(() => {
		if (!open) return;
		setCustomModelInput("");
		setRemoteModels([]);
		setRemotePickerOpen(false);
		setRemoteSearch("");

		if (editing) {
			setSelectedPresetId("");
			setShowAdvanced(true);
			form.reset({
				name: editing.name,
				provider_type: editing.provider_type,
				base_url: editing.base_url,
				api_key: "",
				default_model: editing.default_model,
				models: dedupeModels(editing.models || [], editing.default_model),
				timeout_sec: editing.timeout_sec || 60,
				status: editing.status,
				remark: editing.remark || "",
			});
			return;
		}
		const target = initialPreset ?? presets[0] ?? null;
		if (target) {
			setSelectedPresetId(target.id);
			setShowAdvanced(target.id === "custom" || !target.base_url);
			form.reset({
				name: target.name,
				provider_type: target.provider_type,
				base_url: target.base_url || DEFAULT_BASE_URLS[target.provider_type],
				api_key: "",
				default_model: target.default_model,
				models: dedupeModels(target.models, target.default_model),
				timeout_sec: 60,
				status: 0,
				remark: "",
			});
		} else {
			setSelectedPresetId("");
			setShowAdvanced(true);
			form.reset({
				name: "",
				provider_type: "openai",
				base_url: DEFAULT_BASE_URLS.openai,
				api_key: "",
				default_model: "gpt-4o-mini",
				models: ["gpt-4o-mini", "gpt-4o"],
				timeout_sec: 60,
				status: 0,
				remark: "",
			});
		}
	}, [open, editing, initialPreset, presets, form]);

	const activePreset = useMemo(
		() => presets.find((p) => p.id === selectedPresetId) ?? null,
		[presets, selectedPresetId],
	);

	const cnPresets = useMemo(() => presets.filter((p) => p.region === "cn"), [presets]);
	const intlPresets = useMemo(() => presets.filter((p) => p.region !== "cn"), [presets]);

	const handleSelectPreset = (presetId: string) => {
		const target = presets.find((p) => p.id === presetId);
		if (!target) return;
		setSelectedPresetId(target.id);
		setRemoteModels([]);
		setRemotePickerOpen(false);
		form.setValue("name", target.name, { shouldValidate: true });
		form.setValue("provider_type", target.provider_type);
		form.setValue("base_url", target.base_url || DEFAULT_BASE_URLS[target.provider_type]);
		form.setValue("default_model", target.default_model, { shouldValidate: true });
		form.setValue("models", dedupeModels(target.models, target.default_model));
		if (target.id === "custom" || !target.base_url) {
			setShowAdvanced(true);
		}
	};

	const fetchModelsMutation = useMutation({
		mutationFn: async () => {
			const values = form.getValues();
			return fetchProviderModels({
				provider_id: editing?.id,
				provider_type: values.provider_type,
				base_url: values.base_url,
				api_key: values.api_key || undefined,
			});
		},
		onSuccess: (res) => {
			if (res.models.length === 0) {
				toast.info(t("agent.provider.fetchModelsEmpty"));
				return;
			}
			setRemoteModels(res.models);
			setRemotePickerOpen(true);
			setRemoteSearch("");
			toast.success(t("agent.provider.fetchModelsSuccess", { count: res.models.length }));
		},
		onError: (err: Error) => {
			toast.error(err.message || t("agent.provider.fetchModelsFailed"));
		},
	});

	const mutation = useMutation({
		mutationFn: async (values: FormValues) => {
			const payload = {
				id: editing?.id,
				name: values.name,
				provider_type: values.provider_type,
				base_url: values.base_url,
				api_key: values.api_key || undefined,
				default_model: values.default_model,
				models: dedupeModels(values.models, values.default_model),
				timeout_sec: values.timeout_sec,
				status: values.status,
				remark: values.remark,
			};
			return editing ? updateProvider(payload) : createProvider(payload);
		},
		onSuccess: () => {
			toast.success(editing ? t("agent.common.updateSuccess") : t("agent.common.createSuccess"));
			onSuccess();
			onOpenChange(false);
		},
		onError: (err: Error) => {
			toast.error(err.message || t("agent.common.saveFailed"));
		},
	});

	const watchedModels = form.watch("models");
	const watchedDefaultModel = form.watch("default_model");
	const watchedProviderType = form.watch("provider_type");

	const selectedSet = useMemo(() => new Set(watchedModels), [watchedModels]);
	const filteredRemoteModels = useMemo(() => {
		const kw = remoteSearch.trim().toLowerCase();
		if (!kw) return remoteModels;
		return remoteModels.filter((m) => m.toLowerCase().includes(kw));
	}, [remoteModels, remoteSearch]);

	const handleSetDefaultModel = (modelId: string) => {
		form.setValue("default_model", modelId, { shouldValidate: true });
		if (!selectedSet.has(modelId)) {
			form.setValue("models", dedupeModels([...watchedModels, modelId]));
		}
	};

	const handleAddCustomModel = () => {
		const trimmed = customModelInput.trim();
		if (!trimmed) return;
		const next = dedupeModels([...watchedModels, trimmed]);
		form.setValue("models", next);
		if (!watchedDefaultModel.trim()) {
			form.setValue("default_model", trimmed, { shouldValidate: true });
		}
		setCustomModelInput("");
	};

	const handleRemoveModel = (modelId: string) => {
		const next = watchedModels.filter((m) => m !== modelId);
		form.setValue("models", next);
		if (watchedDefaultModel === modelId) {
			form.setValue("default_model", next[0] ?? "", { shouldValidate: true });
		}
	};

	const handleToggleRemoteModel = (modelId: string) => {
		if (selectedSet.has(modelId)) {
			handleRemoveModel(modelId);
		} else {
			const next = dedupeModels([...watchedModels, modelId]);
			form.setValue("models", next);
			if (!watchedDefaultModel.trim()) {
				form.setValue("default_model", modelId, { shouldValidate: true });
			}
		}
	};

	const handleSelectAllFilteredRemote = () => {
		const next = dedupeModels([...watchedModels, ...filteredRemoteModels]);
		form.setValue("models", next);
		if (!watchedDefaultModel.trim() && next.length > 0) {
			form.setValue("default_model", next[0], { shouldValidate: true });
		}
	};

	const apiKeyPlaceholder = editing?.has_api_key
		? `${t("agent.provider.keepKeyPlaceholder")} (${editing.api_key_masked})`
		: activePreset?.requires_api_key === false || watchedProviderType === "ollama"
			? t("agent.provider.apiKeyOptionalOllama")
			: "sk-...";

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)}>
			<div className="mb-4 space-y-1">
				<h2 className="text-base font-semibold">
					{editing ? t("agent.provider.editTitle") : t("agent.provider.addTitle")}
				</h2>
				<p className="text-xs text-muted-foreground">{t("agent.provider.formDesc")}</p>
			</div>

			<Form {...form}>
				<form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
					{!editing && presets.length > 0 ? (
						<div className="space-y-1.5">
							<Label>{t("agent.provider.presetSelectLabel")}</Label>
							<Select value={selectedPresetId} onValueChange={handleSelectPreset}>
								<SelectTrigger>
									<SelectValue placeholder={t("agent.provider.presetPlaceholder")} />
								</SelectTrigger>
								<SelectContent className="max-h-72">
									{cnPresets.length > 0 ? (
										<SelectGroup>
											<SelectLabel>{t("agent.provider.regionCn")}</SelectLabel>
											{cnPresets.map((p) => (
												<SelectItem key={p.id} value={p.id}>
													{p.name}
												</SelectItem>
											))}
										</SelectGroup>
									) : null}
									{intlPresets.length > 0 ? (
										<SelectGroup>
											<SelectLabel>{t("agent.provider.regionIntl")}</SelectLabel>
											{intlPresets.map((p) => (
												<SelectItem key={p.id} value={p.id}>
													{p.name}
												</SelectItem>
											))}
										</SelectGroup>
									) : null}
								</SelectContent>
							</Select>
							{activePreset ? (
								<p className="text-[11px] text-muted-foreground">
									{activePreset.description} · <span className="font-mono">{activePreset.base_url || "Custom"}</span>
								</p>
							) : null}
						</div>
					) : null}

					<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("agent.provider.name")}</FormLabel>
									<FormControl>
										<Input placeholder="DeepSeek / OpenAI" {...field} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="default_model"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("agent.provider.defaultModel")}</FormLabel>
									<FormControl>
										<Input placeholder="deepseek-chat" {...field} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>

					<FormField
						control={form.control}
						name="api_key"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("agent.provider.apiKey")}</FormLabel>
								<FormControl>
									<Input type="password" autoComplete="new-password" placeholder={apiKeyPlaceholder} {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>

					{/* 交互式模型标签管理器 + 可搜索远端模型选择器 */}
					<div className="space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label className="text-xs font-medium">
								{t("agent.provider.configuredModels", { count: watchedModels.length })}
							</Label>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
								disabled={fetchModelsMutation.isPending}
								onClick={() => fetchModelsMutation.mutate()}
							>
								<RefreshCw className={cn("mr-1 h-3 w-3", fetchModelsMutation.isPending && "animate-spin")} />
								{t("agent.provider.fetchModels")}
							</Button>
						</div>

						<div className="rounded-lg border border-border/80 bg-muted/20 p-2.5 space-y-2.5">
							{watchedModels.length > 0 ? (
								<div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
									{watchedModels.map((modelId) => {
										const isDefault = modelId === watchedDefaultModel;
										return (
											<div
												key={modelId}
												className={cn(
													"inline-flex items-center rounded-md border text-[11px] font-mono transition-colors",
													isDefault
														? "border-primary bg-primary text-primary-foreground"
														: "border-border bg-background text-foreground hover:border-foreground/40",
												)}
											>
												<button
													type="button"
													onClick={() => handleSetDefaultModel(modelId)}
													title={t("agent.provider.clickToSetDefault")}
													className="inline-flex items-center gap-1 px-2 py-0.5 cursor-pointer"
												>
													{isDefault ? <Star className="h-2.5 w-2.5 fill-current shrink-0" /> : null}
													<span>{modelId}</span>
												</button>
												<button
													type="button"
													onClick={() => handleRemoveModel(modelId)}
													aria-label={`${t("common.delete")} ${modelId}`}
													className={cn(
														"pr-1.5 pl-0.5 py-0.5 cursor-pointer transition-opacity opacity-70 hover:opacity-100",
													)}
												>
													<X className="h-3 w-3" />
												</button>
											</div>
										);
									})}
								</div>
							) : (
								<p className="text-[11px] text-muted-foreground">{t("agent.provider.noModelsHint")}</p>
							)}

							<div className="flex items-center gap-1.5">
								<Input
									value={customModelInput}
									onChange={(e) => setCustomModelInput(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											handleAddCustomModel();
										}
									}}
									placeholder={t("agent.provider.addModelPlaceholder")}
									className="h-7 text-xs font-mono bg-background"
								/>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 px-2.5 text-xs shrink-0"
									disabled={!customModelInput.trim()}
									onClick={handleAddCustomModel}
								>
									<Plus className="mr-1 h-3 w-3" />
									{t("common.add")}
								</Button>
							</div>

							{remoteModels.length > 0 && remotePickerOpen ? (
								<div className="border-t border-border/70 pt-2.5 space-y-2">
									<div className="flex items-center gap-1.5">
										<div className="relative flex-1">
											<Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
											<Input
												value={remoteSearch}
												onChange={(e) => setRemoteSearch(e.target.value)}
												placeholder={t("agent.provider.searchRemotePlaceholder")}
												className="h-7 pl-7 text-xs bg-background"
											/>
										</div>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="h-7 px-2 text-[11px] shrink-0"
											onClick={handleSelectAllFilteredRemote}
										>
											{t("agent.provider.addFilteredRemote")}
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="h-7 px-2 text-[11px] text-muted-foreground shrink-0"
											onClick={() => setRemotePickerOpen(false)}
										>
											{t("agent.provider.collapsePresets")}
										</Button>
									</div>

									<div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pr-0.5">
										{filteredRemoteModels.map((m) => {
											const checked = selectedSet.has(m);
											return (
												<button
													key={m}
													type="button"
													onClick={() => handleToggleRemoteModel(m)}
													className={cn(
														"flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] font-mono cursor-pointer transition-colors",
														checked
															? "border-primary/50 bg-accent text-foreground"
															: "border-transparent bg-background/60 text-muted-foreground hover:bg-accent/50 hover:text-foreground",
													)}
												>
													<span
														className={cn(
															"flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border",
															checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
														)}
													>
														{checked ? <Check className="h-2.5 w-2.5" /> : null}
													</span>
													<span className="truncate">{m}</span>
												</button>
											);
										})}
									</div>
								</div>
							) : remoteModels.length > 0 ? (
								<button
									type="button"
									onClick={() => setRemotePickerOpen(true)}
									className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
								>
									{t("agent.provider.reopenRemotePicker", { count: remoteModels.length })}
								</button>
							) : null}
						</div>
					</div>

					<div className="rounded-lg border border-border/70">
						<button
							type="button"
							onClick={() => setShowAdvanced((prev) => !prev)}
							className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
						>
							<span>{t("agent.provider.advancedEndpoint")}</span>
							{showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
						</button>

						{showAdvanced ? (
							<div className="space-y-3 border-t border-border/70 px-3 py-3">
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
									<FormField
										control={form.control}
										name="provider_type"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("agent.provider.type")}</FormLabel>
												<Select
													value={field.value}
													onValueChange={(val: ProviderType) => {
														field.onChange(val);
														if (!editing) {
															form.setValue("base_url", DEFAULT_BASE_URLS[val]);
														}
													}}
												>
													<FormControl>
														<SelectTrigger>
															<SelectValue />
														</SelectTrigger>
													</FormControl>
													<SelectContent>
														<SelectItem value="openai">OpenAI / 兼容协议</SelectItem>
														<SelectItem value="anthropic">Anthropic Claude</SelectItem>
														<SelectItem value="gemini">Google Gemini</SelectItem>
														<SelectItem value="ollama">Ollama 本地部署</SelectItem>
													</SelectContent>
												</Select>
												<FormMessage />
											</FormItem>
										)}
									/>

									<FormField
										control={form.control}
										name="timeout_sec"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("agent.provider.timeoutSec")}</FormLabel>
												<FormControl>
													<Input
														type="number"
														min={5}
														max={300}
														value={field.value}
														onChange={(e) => field.onChange(Number(e.target.value) || 60)}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>

								<FormField
									control={form.control}
									name="base_url"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{t("agent.provider.baseUrl")}</FormLabel>
											<FormControl>
												<Input placeholder="https://api.openai.com/v1" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="remark"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{t("common.remark")}</FormLabel>
											<FormControl>
												<Textarea rows={2} placeholder={t("agent.provider.remarkPlaceholder")} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
						) : null}
					</div>

					<FormField
						control={form.control}
						name="status"
						render={({ field }) => (
							<FormItem className="flex items-center justify-between rounded-md border px-3 py-2">
								<FormLabel className="mb-0">{t("common.status")}</FormLabel>
								<div className="flex items-center gap-2 text-xs text-muted-foreground">
									<span>{field.value === 0 ? t("common.normal") : t("common.disabled")}</span>
									<Switch checked={field.value === 0} onCheckedChange={(c) => field.onChange(c ? 0 : 1)} />
								</div>
							</FormItem>
						)}
					/>

					<div className="flex justify-end gap-2 pt-2">
						<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
							{t("common.cancel")}
						</Button>
						<Button type="submit" disabled={mutation.isPending}>
							{mutation.isPending ? t("common.saving") : t("common.save")}
						</Button>
					</div>
				</form>
			</Form>
		</Modal>
	);
}
