import { Button } from "@zev/ui/components/button";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect } from "react";
import { useI18n } from "@/i18n";

export interface BulkActionsBarProps {
	selectedCount: number;
	entityName?: string;
	onClearSelection: () => void;
	children: ReactNode;
}

/**
 * 底部居中悬浮批量操作栏（对标 shadcn-admin DataTableBulkActions）。
 * 当表格勾选行数 > 0 时平滑浮现，支持 Esc 键一键清空选中。
 */
export function BulkActionsBar({ selectedCount, entityName, onClearSelection, children }: BulkActionsBarProps) {
	const { t } = useI18n();

	useEffect(() => {
		if (selectedCount <= 0) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				onClearSelection();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [selectedCount, onClearSelection]);

	const label = entityName
		? t("table.bulkSelectedWithEntity", { entity: entityName })
		: t("table.bulkSelected");

	return (
		<AnimatePresence>
			{selectedCount > 0 ? (
				<motion.div
					role="toolbar"
					aria-label={t("table.bulkActions")}
					initial={{ opacity: 0, y: 16, scale: 0.96 }}
					animate={{ opacity: 1, y: 0, scale: 1 }}
					exit={{ opacity: 0, y: 12, scale: 0.96 }}
					transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
					className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-border bg-card/95 px-2.5 py-2 shadow-lg backdrop-blur-md"
				>
					<Button
						type="button"
						variant="outline"
						size="icon"
						onClick={onClearSelection}
						title={t("table.clearSelection")}
						aria-label={t("table.clearSelection")}
						className="h-6 w-6 rounded-full border-border/80 text-muted-foreground hover:text-foreground"
					>
						<X className="h-3.5 w-3.5" />
					</Button>

					<span aria-hidden="true" className="h-4 w-px bg-border" />

					<div className="flex items-center gap-2 px-1 text-sm select-none whitespace-nowrap">
						<span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-xs font-semibold tabular-nums text-background">
							{selectedCount}
						</span>
						<span className="text-xs font-medium text-muted-foreground">{label}</span>
					</div>

					<span aria-hidden="true" className="h-4 w-px bg-border" />

					<div className="flex items-center gap-1.5">{children}</div>
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
