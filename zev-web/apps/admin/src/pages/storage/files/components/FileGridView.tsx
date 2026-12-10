import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@zev/ui/components/dropdown-menu";
import { Skeleton } from "@zev/ui/components/skeleton";
import {
	Check,
	Copy,
	Download,
	Edit,
	Eye,
	FolderInput,
	Info,
	MoreVertical,
	Play,
	RotateCcw,
	Tag,
	Trash2,
} from "lucide-react";
import type { StorageFileItem } from "@/api/storage";
import { Auth } from "@/components/auth";
import { FileTypeIllustration, formatBytes, formatDuration, getTagClass } from "@/components/storage";
import { useI18n } from "@/i18n";

const SKELETON_SLOTS = [
	"slot-01",
	"slot-02",
	"slot-03",
	"slot-04",
	"slot-05",
	"slot-06",
	"slot-07",
	"slot-08",
	"slot-09",
	"slot-10",
	"slot-11",
	"slot-12",
];

/**
 * 1:1 匹配文件网格卡片尺寸的骨架屏（遵循 DESIGN.md 7.8 节零布局跳动规范）
 */
export function FileGridSkeleton({ count = 12 }: { count?: number }) {
	const slots = SKELETON_SLOTS.slice(0, Math.max(1, Math.min(count, SKELETON_SLOTS.length)));
	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3" aria-busy="true">
			{slots.map((slotKey) => (
				<div key={slotKey} className="flex flex-col rounded-lg border border-border/70 bg-muted/15 p-2.5">
					<Skeleton className="aspect-[4/3] w-full rounded-lg mb-2" />
					<div className="space-y-1.5">
						<Skeleton className="h-3.5 w-4/5" />
						<div className="flex items-center justify-between">
							<Skeleton className="h-3 w-12" />
							<Skeleton className="h-4 w-14 rounded-full" />
						</div>
					</div>
				</div>
			))}
		</div>
	);
}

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
				const durationLabel = file.category === "video" ? formatDuration(file.duration) : "";
				const hasImagePreview = file.category === "image" && Boolean(file.preview_url) && !onlyTrashed;
				const hasVideoThumb = file.category === "video" && Boolean(file.thumb_url) && !onlyTrashed;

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
							className="relative aspect-[4/3] w-full rounded-lg bg-muted/40 flex items-center justify-center overflow-hidden mb-2 cursor-pointer"
						>
							{hasImagePreview ? (
								<img
									src={file.preview_url}
									alt={file.name}
									className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-[1.03]"
									loading="lazy"
								/>
							) : hasVideoThumb ? (
								<>
									<img
										src={file.thumb_url}
										alt={file.name}
										className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-[1.03]"
										loading="lazy"
									/>
									<span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 transition-colors duration-200 group-hover:bg-black/22">
										<span className="flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-foreground shadow-xs backdrop-blur-xs transition-transform duration-200 group-hover:scale-105">
											<Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
										</span>
									</span>
									{durationLabel ? (
										<span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-[5px] bg-[#181a1f]/72 px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#fafbfd] tabular-nums backdrop-blur-xs">
											{durationLabel}
										</span>
									) : null}
								</>
							) : (
								<FileTypeIllustration category={file.category} ext={file.ext} />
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
