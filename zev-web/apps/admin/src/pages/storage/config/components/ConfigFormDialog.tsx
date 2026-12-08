import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Modal from "@zev/ui/components/animate/overlay/modal";
import { Button } from "@zev/ui/components/button";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@zev/ui/components/form";
import { Input } from "@zev/ui/components/input";
import { Switch } from "@zev/ui/components/switch";
import { Textarea } from "@zev/ui/components/textarea";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
	createStorageConfig,
	type StorageConfig,
	type StorageDriver,
	type StoragePreset,
	updateStorageConfig,
} from "@/api/storage";
import { useI18n } from "@/i18n";

interface ConfigFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	editing: StorageConfig | null;
	onSuccess: () => void;
}

interface PresetTemplate {
	preset: StoragePreset;
	driver: StorageDriver;
	labelKey: string;
	endpoint: string;
	publicEndpoint: string;
	region: string;
	bucket: string;
	basePath: string;
	usePathStyle: boolean;
}

const PRESET_TEMPLATES: readonly PresetTemplate[] = [
	{
		preset: "rustfs",
		driver: "s3",
		labelKey: "storage.config.presetRustfs",
		endpoint: "http://rustfs:9000",
		publicEndpoint: "http://localhost:9000",
		region: "us-east-1",
		bucket: "zev-files",
		basePath: "",
		usePathStyle: true,
	},
	{
		preset: "local",
		driver: "local",
		labelKey: "storage.config.presetLocal",
		endpoint: "",
		publicEndpoint: "",
		region: "",
		bucket: "",
		basePath: "./storage_data",
		usePathStyle: false,
	},
	{
		preset: "oss",
		driver: "s3",
		labelKey: "storage.config.presetOss",
		endpoint: "https://oss-cn-hangzhou.aliyuncs.com",
		publicEndpoint: "https://oss-cn-hangzhou.aliyuncs.com",
		region: "cn-hangzhou",
		bucket: "",
		basePath: "",
		usePathStyle: false,
	},
	{
		preset: "cos",
		driver: "s3",
		labelKey: "storage.config.presetCos",
		endpoint: "https://cos.ap-guangzhou.myqcloud.com",
		publicEndpoint: "https://cos.ap-guangzhou.myqcloud.com",
		region: "ap-guangzhou",
		bucket: "",
		basePath: "",
		usePathStyle: false,
	},
	{
		preset: "r2",
		driver: "s3",
		labelKey: "storage.config.presetR2",
		endpoint: "https://<account-id>.r2.cloudflarestorage.com",
		publicEndpoint: "https://<account-id>.r2.cloudflarestorage.com",
		region: "auto",
		bucket: "",
		basePath: "",
		usePathStyle: true,
	},
	{
		preset: "aws",
		driver: "s3",
		labelKey: "storage.config.presetAws",
		endpoint: "https://s3.us-east-1.amazonaws.com",
		publicEndpoint: "https://s3.us-east-1.amazonaws.com",
		region: "us-east-1",
		bucket: "",
		basePath: "",
		usePathStyle: false,
	},
	{
		preset: "custom",
		driver: "s3",
		labelKey: "storage.config.presetCustom",
		endpoint: "",
		publicEndpoint: "",
		region: "us-east-1",
		bucket: "",
		basePath: "",
		usePathStyle: true,
	},
];

export function ConfigFormDialog({ open, onOpenChange, editing, onSuccess }: ConfigFormDialogProps) {
	const { t } = useI18n();

	const schema = useMemo(
		() =>
			z.object({
				name: z.string().min(2, t("storage.config.nameRequired")).max(100),
				driver: z.enum(["local", "s3"]),
				preset: z.enum(["local", "rustfs", "oss", "cos", "r2", "aws", "custom"]),
				endpoint: z.string().max(255),
				public_endpoint: z.string().max(255),
				custom_domain: z.string().max(255),
				region: z.string().max(64),
				bucket: z.string().max(128),
				base_path: z.string().max(255),
				path_prefix: z.string().max(128),
				use_path_style: z.boolean(),
				access_key: z.string(),
				secret_key: z.string(),
				is_default: z.boolean(),
				status: z.number(),
				max_file_size_mb: z.number().min(1).max(102400),
				allowed_exts: z.string().max(500),
				remark: z.string().max(500),
			}),
		[t],
	);

	type FormValues = z.infer<typeof schema>;

	const form = useForm<FormValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			name: "",
			driver: "s3",
			preset: "rustfs",
			endpoint: "http://rustfs:9000",
			public_endpoint: "http://localhost:9000",
			custom_domain: "",
			region: "us-east-1",
			bucket: "zev-files",
			base_path: "",
			path_prefix: "",
			use_path_style: true,
			access_key: "",
			secret_key: "",
			is_default: false,
			status: 0,
			max_file_size_mb: 500,
			allowed_exts: "",
			remark: "",
		},
	});

	const driver = form.watch("driver");
	const currentPreset = form.watch("preset");

	useEffect(() => {
		if (!open) return;
		if (editing) {
			form.reset({
				name: editing.name,
				driver: editing.driver,
				preset: editing.preset || (editing.driver === "local" ? "local" : "custom"),
				endpoint: editing.endpoint || "",
				public_endpoint: editing.public_endpoint || "",
				custom_domain: editing.custom_domain || "",
				region: editing.region || "",
				bucket: editing.bucket || "",
				base_path: editing.base_path || "",
				path_prefix: editing.path_prefix || "",
				use_path_style: editing.use_path_style,
				access_key: "",
				secret_key: "",
				is_default: editing.is_default,
				status: editing.status,
				max_file_size_mb: editing.max_file_size_mb || 500,
				allowed_exts: editing.allowed_exts || "",
				remark: editing.remark || "",
			});
		} else {
			form.reset({
				name: "",
				driver: "s3",
				preset: "rustfs",
				endpoint: "http://rustfs:9000",
				public_endpoint: "http://localhost:9000",
				custom_domain: "",
				region: "us-east-1",
				bucket: "zev-files",
				base_path: "",
				path_prefix: "",
				use_path_style: true,
				access_key: "",
				secret_key: "",
				is_default: false,
				status: 0,
				max_file_size_mb: 500,
				allowed_exts: "",
				remark: "",
			});
		}
	}, [open, editing, form]);

	const applyPreset = (tpl: PresetTemplate) => {
		form.setValue("preset", tpl.preset);
		form.setValue("driver", tpl.driver);
		form.setValue("endpoint", tpl.endpoint);
		form.setValue("public_endpoint", tpl.publicEndpoint);
		form.setValue("region", tpl.region);
		form.setValue("bucket", tpl.bucket);
		form.setValue("base_path", tpl.basePath);
		form.setValue("use_path_style", tpl.usePathStyle);
	};

	const mutation = useMutation({
		mutationFn: async (values: FormValues) => {
			if (editing) {
				return updateStorageConfig({ ...values, id: editing.id });
			}
			return createStorageConfig(values);
		},
		onSuccess: () => {
			toast.success(editing ? t("storage.common.updateSuccess") : t("storage.common.createSuccess"));
			onOpenChange(false);
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} className="max-w-2xl max-h-[90vh] overflow-y-auto">
			<div className="space-y-4">
				<h3 className="text-base font-semibold text-foreground">
					{editing ? t("storage.config.editTitle") : t("storage.config.addTitle")}
				</h3>

				<div className="space-y-1.5">
					<span className="text-xs font-medium text-muted-foreground">{t("storage.config.preset")}</span>
					<div className="flex flex-wrap gap-1.5">
						{PRESET_TEMPLATES.map((tpl) => {
							const active = currentPreset === tpl.preset;
							return (
								<Button
									key={tpl.preset}
									type="button"
									size="sm"
									variant={active ? "default" : "outline"}
									className="h-7 text-xs px-2.5"
									onClick={() => applyPreset(tpl)}
								>
									{t(tpl.labelKey as never)}
								</Button>
							);
						})}
					</div>
				</div>

				<Form {...form}>
					<form onSubmit={form.handleSubmit((vals) => mutation.mutate(vals))} className="space-y-4">
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("storage.config.name")}</FormLabel>
										<FormControl>
											<Input {...field} placeholder={t("storage.config.namePlaceholder")} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="path_prefix"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("storage.config.pathPrefix")}</FormLabel>
										<FormControl>
											<Input {...field} placeholder="zev/uploads" />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>

						{driver === "local" ? (
							<FormField
								control={form.control}
								name="base_path"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("storage.config.basePath")}</FormLabel>
										<FormControl>
											<Input {...field} placeholder="./storage_data" className="font-mono text-xs" />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
						) : (
							<>
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<FormField
										control={form.control}
										name="endpoint"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.endpoint")}</FormLabel>
												<FormControl>
													<Input {...field} placeholder="http://rustfs:9000" className="font-mono text-xs" />
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={form.control}
										name="public_endpoint"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.publicEndpoint")}</FormLabel>
												<FormControl>
													<Input {...field} placeholder="http://localhost:9000" className="font-mono text-xs" />
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>
								<p className="text-[11px] text-muted-foreground -mt-2">{t("storage.config.dockerEndpointHint")}</p>

								<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
									<FormField
										control={form.control}
										name="bucket"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.bucket")}</FormLabel>
												<FormControl>
													<Input {...field} placeholder="zev-files" className="font-mono text-xs" />
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={form.control}
										name="region"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.region")}</FormLabel>
												<FormControl>
													<Input {...field} placeholder="us-east-1" className="font-mono text-xs" />
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={form.control}
										name="custom_domain"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.customDomain")}</FormLabel>
												<FormControl>
													<Input {...field} placeholder="https://cdn.example.com" className="font-mono text-xs" />
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>

								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<FormField
										control={form.control}
										name="access_key"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.accessKey")}</FormLabel>
												<FormControl>
													<Input
														{...field}
														placeholder={
															editing?.access_key_masked
																? `${editing.access_key_masked} (${t("storage.config.secretKeepHint")})`
																: "rustfsadmin"
														}
														className="font-mono text-xs"
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={form.control}
										name="secret_key"
										render={({ field }) => (
											<FormItem>
												<FormLabel>{t("storage.config.secretKey")}</FormLabel>
												<FormControl>
													<Input
														{...field}
														type="password"
														placeholder={
															editing?.secret_key_masked
																? `${editing.secret_key_masked} (${t("storage.config.secretKeepHint")})`
																: "••••••••"
														}
														className="font-mono text-xs"
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>

								<FormField
									control={form.control}
									name="use_path_style"
									render={({ field }) => (
										<FormItem className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5">
											<div className="space-y-0.5">
												<FormLabel className="text-xs">{t("storage.config.usePathStyle")}</FormLabel>
												<FormDescription className="text-[11px]">
													{t("storage.config.usePathStyleHint")}
												</FormDescription>
											</div>
											<FormControl>
												<Switch checked={field.value} onCheckedChange={field.onChange} />
											</FormControl>
										</FormItem>
									)}
								/>
							</>
						)}

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
							<FormField
								control={form.control}
								name="max_file_size_mb"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("storage.config.maxFileSizeMB")}</FormLabel>
										<FormControl>
											<Input
												type="number"
												value={field.value}
												onChange={(e) => field.onChange(Number(e.target.value) || 500)}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="allowed_exts"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("storage.config.allowedExts")}</FormLabel>
										<FormControl>
											<Input {...field} placeholder={t("storage.config.allowedExtsPlaceholder")} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
							<FormField
								control={form.control}
								name="is_default"
								render={({ field }) => (
									<FormItem className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5">
										<FormLabel className="text-xs">{t("storage.config.setDefault")}</FormLabel>
										<FormControl>
											<Switch checked={field.value} onCheckedChange={field.onChange} />
										</FormControl>
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="status"
								render={({ field }) => (
									<FormItem className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5">
										<FormLabel className="text-xs">{t("common.status")}</FormLabel>
										<FormControl>
											<Switch
												checked={field.value === 0}
												onCheckedChange={(checked) => field.onChange(checked ? 0 : 1)}
											/>
										</FormControl>
									</FormItem>
								)}
							/>
						</div>

						<FormField
							control={form.control}
							name="remark"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("common.remark")}</FormLabel>
									<FormControl>
										<Textarea {...field} rows={2} />
									</FormControl>
									<FormMessage />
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
			</div>
		</Modal>
	);
}
