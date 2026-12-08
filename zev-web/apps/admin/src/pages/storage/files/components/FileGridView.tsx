import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@zev/ui/components/dropdown-menu";
import {
	Check,
	Copy,
	Download,
	Edit,
	Eye,
	FolderInput,
	Info,
	MoreVertical,
	RotateCcw,
	Tag,
	Trash2,
} from "lucide-react";
import type { StorageFileItem } from "@/api/storage";
import { Auth } from "@/components/auth";
import { formatBytes, getCategoryIcon, getTagClass } from "@/components/storage";
import { useI18n } from "@/i18n";

interface FileGridViewProps {
	files: StorageFileItem[];
	selectedIds: Set<number>;
	onlyTrashed: boolean;
	onToggleSelect: (id: number) => void;
	onPreview: (file: StorageFileItem) => void;
	onDownload: (file: StorageFileItem) => void;
	onCopyLink: (file: StorageFileItem) => void;
	onRename: (file: StorageFileItem) => void;
	onMove: (file: StorageFileItem) => void;
	onBindTags: (file: StorageFileItem) => void;
	onShowDetail: (file: StorageFileItem) => void;
	onSoftDelete: (file: StorageFileItem) => void;
	onRestore: (file: StorageFileItem) => void;
	onPermanentDelete: (file: StorageFileItem) => void;
}

export function FileGridView({
	files,
	selectedIds,
	onlyTrashed,
	onToggleSelect,
	onPreview,
	onDownload,
	onCopyLink,
	onRename,
	onMove,
	onBindTags,
	onShowDetail,
	onSoftDelete,
	onRestore,
	onPermanentDelete,
}: FileGridViewProps) {
	const { t } = useI18n();

	if (files.length === 0) {
		return (
			<div className="flex-1 flex items-center justify-center text-sm text-muted-foreground min-h-[240px]">
				{onlyTrashed ? t("storage.files.trashEmptyTip") : t("storage.files.emptyTip")}
			</div>
		);
	}

	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
			{files.map((file) => {
				const selected = selectedIds.has(file.id);
				const Icon = getCategoryIcon(file.category);

				return (
					<div
						key={file.id}
						className={`group relative flex flex-col rounded-lg border p-2.5 transition-colors ${
							selected
								? "border-primary ring-1 ring-primary bg-primary/5"
								: "border-border/70 bg-muted/15 hover:bg-muted/35 hover:border-border"
						}`}
					>
						<button
							type="button"
							aria-label={file.name}
							onClick={(e) => {
								e.stopPropagation();
								onToggleSelect(file.id);
							}}
							className={`absolute top-2 left-2 z-10 h-5 w-5 rounded border flex items-center justify-center transition-opacity ${
								selected
									? "bg-primary border-primary text-primary-foreground opacity-100"
									: "bg-background/85 border-border opacity-0 group-hover:opacity-100"
							}`}
						>
							{selected ? <Check className="h-3 w-3" /> : null}
						</button>

						<div className="absolute top-1.5 right-1.5 z-10">
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										type="button"
										variant="secondary"
										size="icon"
										className="h-6 w-6 opacity-80 group-hover:opacity-100 shadow-xs"
									>
										<MoreVertical className="h-3.5 w-3.5" />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									{!onlyTrashed ? (
										<>
											<DropdownMenuItem onClick={() => onPreview(file)}>
												<Eye className="h-3.5 w-3.5 mr-2" />
												{t("storage.files.preview")}
											</DropdownMenuItem>
											<Auth permission="storage:file:download">
												<DropdownMenuItem onClick={() => onDownload(file)}>
													<Download className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.download")}
												</DropdownMenuItem>
												<DropdownMenuItem onClick={() => onCopyLink(file)}>
													<Copy className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.copyLink")}
												</DropdownMenuItem>
											</Auth>
											<DropdownMenuItem onClick={() => onShowDetail(file)}>
												<Info className="h-3.5 w-3.5 mr-2" />
												{t("storage.files.details")}
											</DropdownMenuItem>
											<DropdownMenuSeparator />
											<Auth permission="storage:file:update">
												<DropdownMenuItem onClick={() => onRename(file)}>
													<Edit className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.rename")}
												</DropdownMenuItem>
												<DropdownMenuItem onClick={() => onMove(file)}>
													<FolderInput className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.move")}
												</DropdownMenuItem>
												<DropdownMenuItem onClick={() => onBindTags(file)}>
													<Tag className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.bindTags")}
												</DropdownMenuItem>
											</Auth>
											<Auth permission="storage:file:delete">
												<DropdownMenuSeparator />
												<DropdownMenuItem
													className="text-destructive focus:text-destructive"
													onClick={() => onSoftDelete(file)}
												>
													<Trash2 className="h-3.5 w-3.5 mr-2" />
													{t("storage.files.moveToTrash")}
												</DropdownMenuItem>
											</Auth>
										</>
									) : (
										<Auth permission="storage:file:delete">
											<DropdownMenuItem onClick={() => onRestore(file)}>
												<RotateCcw className="h-3.5 w-3.5 mr-2" />
												{t("storage.files.restore")}
											</DropdownMenuItem>
											<DropdownMenuItem
												className="text-destructive focus:text-destructive"
												onClick={() => onPermanentDelete(file)}
											>
												<Trash2 className="h-3.5 w-3.5 mr-2" />
												{t("storage.files.permanentDelete")}
											</DropdownMenuItem>
										</Auth>
									)}
								</DropdownMenuContent>
							</DropdownMenu>
						</div>

						<button
							type="button"
							onClick={() => (onlyTrashed ? onToggleSelect(file.id) : onPreview(file))}
							className="aspect-[4/3] w-full rounded-lg bg-muted/40 flex items-center justify-center overflow-hidden mb-2 cursor-pointer"
						>
							{file.category === "image" && file.preview_url && !onlyTrashed ? (
								<img src={file.preview_url} alt={file.name} className="h-full w-full object-cover" loading="lazy" />
							) : (
								<Icon className="h-9 w-9 text-muted-foreground" />
							)}
						</button>

						<div className="space-y-1 min-w-0">
							<button
								type="button"
								className="w-full text-left text-xs font-medium text-foreground truncate cursor-pointer hover:underline"
								title={file.name}
								onClick={() => (onlyTrashed ? onToggleSelect(file.id) : onPreview(file))}
							>
								{file.name}
							</button>
							<div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
								<span>{formatBytes(file.size)}</span>
								<Badge variant="outline" className="text-[10px] px-1 py-0 max-w-[90px] truncate">
									{file.config_name || file.driver}
								</Badge>
							</div>
							{file.tags.length > 0 ? (
								<div className="flex flex-wrap gap-1 pt-0.5">
									{file.tags.slice(0, 2).map((tag) => (
										<span
											key={tag.id}
											className={`inline-block rounded border px-1 py-0 text-[10px] truncate max-w-[80px] ${getTagClass(tag.color)}`}
										>
											{tag.name}
										</span>
									))}
								</div>
							) : null}
						</div>
					</div>
				);
			})}
		</div>
	);
}
