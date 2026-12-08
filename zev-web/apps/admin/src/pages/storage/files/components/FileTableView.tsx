import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Check, Copy, Download, Edit, Eye, Info, RotateCcw, Trash2 } from "lucide-react";
import { useMemo } from "react";
import type { StorageFileItem } from "@/api/storage";
import { Auth } from "@/components/auth";
import { formatBytes, getCategoryIcon, getTagClass } from "@/components/storage";
import { ZevTable } from "@/components/zev-table";
import { useI18n } from "@/i18n";

interface FileTableViewProps {
	files: StorageFileItem[];
	isLoading: boolean;
	page: number;
	pageSize: number;
	total: number;
	selectedIds: Set<number>;
	onlyTrashed: boolean;
	onPageChange: (page: number) => void;
	onPageSizeChange: (pageSize: number) => void;
	onToggleSelect: (id: number) => void;
	onToggleSelectAll: () => void;
	onPreview: (file: StorageFileItem) => void;
	onDownload: (file: StorageFileItem) => void;
	onCopyLink: (file: StorageFileItem) => void;
	onRename: (file: StorageFileItem) => void;
	onShowDetail: (file: StorageFileItem) => void;
	onSoftDelete: (file: StorageFileItem) => void;
	onRestore: (file: StorageFileItem) => void;
	onPermanentDelete: (file: StorageFileItem) => void;
}

export function FileTableView({
	files,
	isLoading,
	page,
	pageSize,
	total,
	selectedIds,
	onlyTrashed,
	onPageChange,
	onPageSizeChange,
	onToggleSelect,
	onToggleSelectAll,
	onPreview,
	onDownload,
	onCopyLink,
	onRename,
	onShowDetail,
	onSoftDelete,
	onRestore,
	onPermanentDelete,
}: FileTableViewProps) {
	const { t } = useI18n();
	const allChecked = files.length > 0 && files.every((f) => selectedIds.has(f.id));

	const columns = useMemo<ColumnDef<StorageFileItem>[]>(
		() => [
			{
				id: "select",
				size: 42,
				header: () => (
					<button
						type="button"
						onClick={onToggleSelectAll}
						className={`h-4 w-4 rounded border flex items-center justify-center ${
							allChecked ? "bg-primary border-primary text-primary-foreground" : "border-border"
						}`}
					>
						{allChecked ? <Check className="h-3 w-3" /> : null}
					</button>
				),
				cell: ({ row }) => {
					const checked = selectedIds.has(row.original.id);
					return (
						<button
							type="button"
							onClick={() => onToggleSelect(row.original.id)}
							className={`h-4 w-4 rounded border flex items-center justify-center ${
								checked ? "bg-primary border-primary text-primary-foreground" : "border-border"
							}`}
						>
							{checked ? <Check className="h-3 w-3" /> : null}
						</button>
					);
				},
			},
			{
				accessorKey: "name",
				header: t("storage.files.fileName"),
				size: 260,
				cell: ({ row }) => {
					const file = row.original;
					const Icon = getCategoryIcon(file.category);
					return (
						<div className="flex items-center gap-2 min-w-0">
							<Icon className="h-4 w-4 text-muted-foreground shrink-0" />
							<button
								type="button"
								className="text-left font-medium text-foreground truncate hover:underline"
								title={file.name}
								onClick={() => (!onlyTrashed ? onPreview(file) : onToggleSelect(file.id))}
							>
								{file.name}
							</button>
						</div>
					);
				},
			},
			{
				accessorKey: "size",
				header: t("storage.files.size"),
				size: 100,
				cell: ({ row }) => (
					<span className="text-xs tabular-nums text-muted-foreground">{formatBytes(row.original.size)}</span>
				),
			},
			{
				accessorKey: "config_name",
				header: t("storage.files.channel"),
				size: 140,
				cell: ({ row }) => (
					<Badge variant="outline" className="text-[11px] font-normal">
						{row.original.config_name || row.original.driver}
					</Badge>
				),
			},
			{
				accessorKey: "tags",
				header: t("storage.files.tagsLabel"),
				size: 160,
				cell: ({ row }) => (
					<div className="flex flex-wrap gap-1">
						{row.original.tags.slice(0, 3).map((tag) => (
							<span key={tag.id} className={`rounded border px-1.5 py-0 text-[10px] ${getTagClass(tag.color)}`}>
								{tag.name}
							</span>
						))}
					</div>
				),
			},
			{
				accessorKey: "visibility",
				header: t("storage.files.visibility"),
				size: 100,
				cell: ({ row }) => (
					<Badge variant="secondary" className="text-[11px] font-normal">
						{row.original.visibility === "public"
							? t("storage.files.visPublic")
							: row.original.visibility === "dept"
								? t("storage.files.visDept")
								: t("storage.files.visPrivate")}
					</Badge>
				),
			},
			{
				accessorKey: "created_at",
				header: t("storage.files.createdAt"),
				size: 155,
				cell: ({ row }) => (
					<span className="text-xs text-muted-foreground tabular-nums">
						{row.original.created_at ? new Date(row.original.created_at).toLocaleString() : "-"}
					</span>
				),
			},
			{
				id: "actions",
				header: t("common.actions"),
				size: 190,
				meta: { fixed: "right" },
				cell: ({ row }) => {
					const file = row.original;
					return (
						<div className="flex items-center gap-0.5">
							{!onlyTrashed ? (
								<>
									<Button
										variant="ghost"
										size="icon"
										className="h-7 w-7"
										title={t("storage.files.preview")}
										onClick={() => onPreview(file)}
									>
										<Eye className="h-3.5 w-3.5" />
									</Button>
									<Auth permission="storage:file:download">
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7"
											title={t("storage.files.download")}
											onClick={() => onDownload(file)}
										>
											<Download className="h-3.5 w-3.5" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7"
											title={t("storage.files.copyLink")}
											onClick={() => onCopyLink(file)}
										>
											<Copy className="h-3.5 w-3.5" />
										</Button>
									</Auth>
									<Auth permission="storage:file:update">
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7"
											title={t("storage.files.rename")}
											onClick={() => onRename(file)}
										>
											<Edit className="h-3.5 w-3.5" />
										</Button>
									</Auth>
									<Button
										variant="ghost"
										size="icon"
										className="h-7 w-7"
										title={t("storage.files.details")}
										onClick={() => onShowDetail(file)}
									>
										<Info className="h-3.5 w-3.5" />
									</Button>
									<Auth permission="storage:file:delete">
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7 text-destructive hover:text-destructive"
											title={t("storage.files.moveToTrash")}
											onClick={() => onSoftDelete(file)}
										>
											<Trash2 className="h-3.5 w-3.5" />
										</Button>
									</Auth>
								</>
							) : (
								<Auth permission="storage:file:delete">
									<Button
										variant="ghost"
										size="icon"
										className="h-7 w-7"
										title={t("storage.files.restore")}
										onClick={() => onRestore(file)}
									>
										<RotateCcw className="h-3.5 w-3.5" />
									</Button>
									<Button
										variant="ghost"
										size="icon"
										className="h-7 w-7 text-destructive hover:text-destructive"
										title={t("storage.files.permanentDelete")}
										onClick={() => onPermanentDelete(file)}
									>
										<Trash2 className="h-3.5 w-3.5" />
									</Button>
								</Auth>
							)}
						</div>
					);
				},
			},
		],
		[
			allChecked,
			onCopyLink,
			onDownload,
			onPermanentDelete,
			onPreview,
			onRename,
			onRestore,
			onShowDetail,
			onSoftDelete,
			onToggleSelect,
			onToggleSelectAll,
			onlyTrashed,
			selectedIds,
			t,
		],
	);

	return (
		<ZevTable
			className="flex-1 min-h-0"
			columns={columns}
			data={files}
			isLoading={isLoading}
			pagination={true}
			page={page}
			pageSize={pageSize}
			total={total}
			onPageChange={onPageChange}
			onPageSizeChange={onPageSizeChange}
		/>
	);
}
