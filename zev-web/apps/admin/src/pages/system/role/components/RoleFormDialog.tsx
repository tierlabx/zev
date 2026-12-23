import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Modal from "@zev/ui/components/animate/overlay/modal";
import { Button } from "@zev/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@zev/ui/components/form";
import { Input } from "@zev/ui/components/input";
import { NumberStepper } from "@zev/ui/components/number-stepper";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import { Switch } from "@zev/ui/components/switch";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { createRole, type DataScopeValue, type Role, updateRole } from "@/api/system/role";
import { usePermission } from "@/hooks/use-permission";
import { useShake } from "@/hooks/use-shake";
import { useI18n } from "@/i18n";
import { DATA_SCOPE_OPTIONS } from "@/utils/data-scope";

interface RoleFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	editingRole: Role | null;
	onSuccess: () => void;
}

export function RoleFormDialog({ open, onOpenChange, editingRole, onSuccess }: RoleFormDialogProps) {
	const { t } = useI18n();
	const { hasAllDataScope } = usePermission();
	const { scope: formRef, shake } = useShake();

	const roleSchema = useMemo(
		() =>
			z.object({
				name: z.string().min(2, t("role.nameMin")).max(32, t("role.nameMax")),
				code: z.string().min(2, t("role.codeMin")),
				status: z.number(),
				sort: z.number(),
				desc: z.string(),
				data_scope: z.number(),
			}),
		[t],
	);

	type RoleFormData = z.infer<typeof roleSchema>;

	const form = useForm<RoleFormData>({
		resolver: zodResolver(roleSchema),
		defaultValues: {
			name: "",
			code: "",
			status: 0,
			sort: 0,
			desc: "",
			data_scope: 5,
		},
	});

	const isSuperRole = Boolean(editingRole && (editingRole.ID === 1 || editingRole.code === "admin"));
	const selectableScopes = DATA_SCOPE_OPTIONS.filter((opt) => hasAllDataScope || opt.value !== 1);

	useEffect(() => {
		if (!open) return;
		if (editingRole) {
			form.reset({
				name: editingRole.name,
				code: editingRole.code,
				status: editingRole.status,
				sort: editingRole.sort,
				desc: editingRole.desc || "",
				data_scope: editingRole.data_scope || 5,
			});
		} else {
			form.reset({ name: "", code: "", status: 0, sort: 0, desc: "", data_scope: 5 });
		}
	}, [open, editingRole, form]);

	const createMutation = useMutation({
		mutationFn: createRole,
		onSuccess: () => {
			toast.success(t("role.createSuccess"));
			onSuccess();
			onOpenChange(false);
		},
		onError: (error: Error) => {
			toast.error(error.message || t("role.createFailed"));
		},
	});

	const updateMutation = useMutation({
		mutationFn: updateRole,
		onSuccess: () => {
			toast.success(t("role.updateSuccess"));
			onSuccess();
			onOpenChange(false);
		},
		onError: (error: Error) => {
			toast.error(error.message || t("role.updateFailed"));
		},
	});

	const onSubmit = (values: RoleFormData) => {
		const payload: Partial<Role> = {
			...values,
			data_scope: values.data_scope as DataScopeValue,
		};
		if (editingRole) {
			updateMutation.mutate({
				ID: editingRole.ID,
				...payload,
			});
		} else {
			createMutation.mutate(payload);
		}
	};

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)}>
			<div className="flex flex-col space-y-1.5 text-center sm:text-left mb-4">
				<h2 className="text-lg font-semibold leading-none tracking-tight">
					{editingRole ? t("role.editRole") : t("role.addRole")}
				</h2>
				<p className="text-sm text-muted-foreground">{editingRole ? t("role.editDesc") : t("role.addDesc")}</p>
			</div>

			<Form {...form}>
				<form ref={formRef} onSubmit={form.handleSubmit(onSubmit, shake)} className="space-y-4 mt-6">
					<FormField
						control={form.control}
						name="name"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("role.name")}</FormLabel>
								<FormControl>
									<Input placeholder={t("role.namePlaceholder")} {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="code"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("role.code")}</FormLabel>
								<FormControl>
									<Input placeholder={t("role.codePlaceholder")} disabled={isSuperRole} {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<FormField
							control={form.control}
							name="data_scope"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("dataScope.scopeLabel")}</FormLabel>
									<Select
										disabled={isSuperRole}
										value={String(field.value)}
										onValueChange={(val) => field.onChange(Number(val))}
									>
										<FormControl>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
										</FormControl>
										<SelectContent>
											{selectableScopes.map((opt) => (
												<SelectItem key={opt.value} value={String(opt.value)}>
													{t(opt.labelKey)}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="sort"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("common.sort")}</FormLabel>
									<FormControl>
										<NumberStepper
											value={field.value}
											onChange={field.onChange}
											min={0}
											max={9999}
											ariaLabel={t("common.sort")}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>
					<FormField
						control={form.control}
						name="desc"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("common.description")}</FormLabel>
								<FormControl>
									<Input placeholder={t("role.descPlaceholder")} {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="status"
						render={({ field }) => (
							<FormItem className="flex flex-row items-center justify-between pt-1">
								<FormLabel className="text-sm font-medium">{t("common.status")}</FormLabel>
								<div className="flex items-center gap-2">
									<span className="text-xs text-muted-foreground">
										{field.value === 0 ? t("common.normal") : t("common.stopped")}
									</span>
									<FormControl>
										<Switch
											disabled={isSuperRole}
											checked={field.value === 0}
											onCheckedChange={(checked) => field.onChange(checked ? 0 : 1)}
										/>
									</FormControl>
								</div>
							</FormItem>
						)}
					/>

					<div className="pt-4 flex justify-end">
						<Button type="button" variant="outline" className="mr-2" onClick={() => onOpenChange(false)}>
							{t("common.cancel")}
						</Button>
						<Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
							{createMutation.isPending || updateMutation.isPending ? t("common.saving") : t("common.save")}
						</Button>
					</div>
				</form>
			</Form>
		</Modal>
	);
}
