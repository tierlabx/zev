import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@zev/ui/components/alert-dialog";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { AlertTriangle } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useI18n } from "@/i18n";

export interface DangerConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** 弹窗标题，如 "删除用户" / "删除角色" */
	title: string;
	/** 主体描述（支持加粗高亮目标名与角色/编码） */
	description: ReactNode;
	/** 确认输入前的行内标签，如 "用户名" / "角色名" */
	confirmLabel: string;
	/** 需要用户输入以解锁删除按钮的精确字符串 */
	confirmValue: string;
	/** 输入框占位提示 */
	confirmPlaceholder: string;
	/** 警告框标题，默认取 i18n */
	warningTitle?: string;
	/** 警告框正文，默认取 i18n */
	warningMessage?: string;
	/** 删除按钮文案，默认取 common.delete */
	confirmButtonText?: string;
	/** 提交中状态 */
	isPending?: boolean;
	onConfirm: () => void;
}

/**
 * 高危删除二次输入确认弹窗（对齐 shadcn-admin Delete User 规范）：
 * 红色警告图标 + 竖线分割红色标题、精确输入确认、红色警告提示框与禁用态红色删除按钮。
 */
export function DangerConfirmDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel,
	confirmValue,
	confirmPlaceholder,
	warningTitle,
	warningMessage,
	confirmButtonText,
	isPending = false,
	onConfirm,
}: DangerConfirmDialogProps) {
	const { t } = useI18n();
	const [typed, setTyped] = useState("");

	useEffect(() => {
		if (!open) {
			setTyped("");
		}
	}, [open]);

	const matched = confirmValue.length > 0 && typed.trim() === confirmValue;

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!matched || isPending) return;
		onConfirm();
	};

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent className="sm:max-w-[500px] gap-4">
				<AlertDialogHeader className="text-left space-y-2.5">
					<AlertDialogTitle className="flex items-center gap-2 text-destructive text-lg font-semibold">
						<AlertTriangle className="h-[18px] w-[18px] shrink-0 stroke-[2]" />
						<span aria-hidden="true" className="h-4 w-[1.5px] bg-destructive/75 shrink-0" />
						<span>{title}</span>
					</AlertDialogTitle>
					<AlertDialogDescription asChild>
						<div className="text-sm text-muted-foreground leading-relaxed space-y-1">{description}</div>
					</AlertDialogDescription>
				</AlertDialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="flex items-center gap-2.5">
						<label htmlFor="danger-confirm-input" className="text-sm text-foreground/85 shrink-0 whitespace-nowrap">
							{confirmLabel}:
						</label>
						<Input
							id="danger-confirm-input"
							value={typed}
							onChange={(e) => setTyped(e.target.value)}
							placeholder={confirmPlaceholder}
							autoComplete="off"
							autoFocus
							className="h-9 flex-1"
						/>
					</div>

					<div className="rounded-lg border border-border bg-card px-4 py-3 text-destructive">
						<p className="text-sm font-semibold leading-snug">{warningTitle ?? t("common.warningTitle")}</p>
						<p className="mt-1 text-sm leading-snug">{warningMessage ?? t("common.warningCannotRollback")}</p>
					</div>

					<AlertDialogFooter className="pt-1">
						<AlertDialogCancel type="button" disabled={isPending}>
							{t("common.cancel")}
						</AlertDialogCancel>
						<Button type="submit" variant="destructive" disabled={!matched || isPending}>
							{confirmButtonText ?? t("common.delete")}
						</Button>
					</AlertDialogFooter>
				</form>
			</AlertDialogContent>
		</AlertDialog>
	);
}
