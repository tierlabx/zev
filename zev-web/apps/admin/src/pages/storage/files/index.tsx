import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Card } from "@zev/ui/components/card";
import { Input } from "@zev/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import {
	ChevronRight,
	FolderInput,
	FolderPlus,
	LayoutGrid,
	List,
	RotateCcw,
	Search,
	Tag,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { type DragEvent, useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
	deleteFiles,
	deleteFolder,
	emptyTrash,
	type FileCategory,
	type FileVisibility,
	getFileAccessUrl,
	getFileList,
	getFolderTree,
	getStorageConfigOptions,
	getTagList,
	permanentDeleteFiles,
	restoreFiles,
	type StorageFileItem,
	type StorageFolderNode,
} from "@/api/storage";
import { Auth } from "@/components/auth";
import { FilePreviewModal, triggerDownload, useUploadStore } from "@/components/storage";
import { useConfirm } from "@/hooks/use-confirm";
import { useI18n } from "@/i18n";
import {
	BindFileTagsDialog,
	FileDetailDialog,
	FolderFormDialog,
	MoveFileDialog,
	RenameFileDialog,
	TagManageDialog,
} from "./components/FileActionDialogs";
import { FileGridView } from "./components/FileGridView";
import { FileTableView } from "./components/FileTableView";
import { FolderSidebar } from "./components/FolderSidebar";

function findFolderBreadcrumb(nodes: StorageFolderNode[], targetId: number): StorageFolderNode[] {
	for (const node of nodes) {
		if (node.id === targetId) return [node];
		if (node.children?.length) {
			const childTrail = findFolderBreadcrumb(node.children, targetId);
			if (childTrail.length > 0) return [node, ...childTrail];
		}
	}
	return [];
}

export default function StorageFilesPage() {
	const { t } = useI18n();
	const queryClient = useQueryClient();
	const { confirm, ConfirmDialog } = useConfirm();
	const enqueueFiles = useUploadStore((s) => s.enqueueFiles);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(24);
	const [keyword, setKeyword] = useState("");
	const [debouncedKeyword] = useDebounce(keyword, 300);
	const [folderId, setFolderId] = useState<number | undefined>(undefined);
	const [category, setCategory] = useState<FileCategory | "all">("all");
	const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
	const [filterConfigId, setFilterConfigId] = useState<string>("all");
	const [visibility, setVisibility] = useState<FileVisibility | "all">("all");
	const [sortKey, setSortKey] = useState<"created_desc" | "size_desc" | "name_asc">("created_desc");
	const [onlyTrashed, setOnlyTrashed] = useState(false);

	const [writeConfigId, setWriteConfigId] = useState<string>("default");
	const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
	const [isDragging, setIsDragging] = useState(false);

	// 弹窗状态
	const [previewFile, setPreviewFile] = useState<StorageFileItem | null>(null);
	const [folderDialog, setFolderDialog] = useState<{
		open: boolean;
		parentId: number;
		editing: StorageFolderNode | null;
	}>({ open: false, parentId: 0, editing: null });
	const [renameTarget, setRenameTarget] = useState<StorageFileItem | null>(null);
	const [moveTargetIds, setMoveTargetIds] = useState<number[]>([]);
	const [moveDialogOpen, setMoveDialogOpen] = useState(false);
	const [tagManageOpen, setTagManageOpen] = useState(false);
	const [bindTagTarget, setBindTagTarget] = useState<{ open: boolean; ids: number[]; initial: number[] }>({
		open: false,
		ids: [],
		initial: [],
	});
	const [detailFile, setDetailFile] = useState<StorageFileItem | null>(null);

	const { data: configOptions = [] } = useQuery({
		queryKey: ["storageConfigOptions"],
		queryFn: getStorageConfigOptions,
	});

	const { data: folders = [] } = useQuery({
		queryKey: ["storageFolders"],
		queryFn: getFolderTree,
	});

	const { data: tags = [] } = useQuery({
		queryKey: ["storageTags"],
		queryFn: getTagList,
	});

	const sortParams = useMemo(() => {
		if (sortKey === "size_desc") return { sortBy: "size" as const, sortOrder: "desc" as const };
		if (sortKey === "name_asc") return { sortBy: "name" as const, sortOrder: "asc" as const };
		return { sortBy: "created_at" as const, sortOrder: "desc" as const };
	}, [sortKey]);

	const { data: filePage, isLoading } = useQuery({
		queryKey: [
			"storageFiles",
			page,
			pageSize,
			debouncedKeyword,
			folderId,
			category,
			selectedTagIds.join(","),
			filterConfigId,
			visibility,
			sortKey,
			onlyTrashed,
		],
		queryFn: () =>
			getFileList({
				page,
				pageSize,
				folderId: !onlyTrashed && folderId !== undefined ? folderId : undefined,
				keyword: debouncedKeyword || undefined,
				category: !onlyTrashed && category !== "all" ? category : undefined,
				tagIds: !onlyTrashed && selectedTagIds.length > 0 ? selectedTagIds.join(",") : undefined,
				configId: filterConfigId !== "all" ? Number(filterConfigId) : undefined,
				visibility: visibility !== "all" ? visibility : undefined,
				onlyTrashed,
				...sortParams,
			}),
	});

	const files = filePage?.list ?? [];
	const total = filePage?.total ?? 0;
	const totalPages = Math.max(1, Math.ceil(total / pageSize));

	const refreshAll = useCallback(() => {
		void queryClient.invalidateQueries({ queryKey: ["storageFiles"] });
		void queryClient.invalidateQueries({ queryKey: ["storageFolders"] });
		void queryClient.invalidateQueries({ queryKey: ["storageTags"] });
		void queryClient.invalidateQueries({ queryKey: ["storageConfigs"] });
	}, [queryClient]);

	const deleteFolderMutation = useMutation({
		mutationFn: deleteFolder,
		onSuccess: () => {
			toast.success(t("storage.common.deleteSuccess"));
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const softDeleteMutation = useMutation({
		mutationFn: deleteFiles,
		onSuccess: () => {
			toast.success(t("storage.common.operationSuccess"));
			setSelectedIds(new Set());
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const restoreMutation = useMutation({
		mutationFn: restoreFiles,
		onSuccess: () => {
			toast.success(t("storage.common.operationSuccess"));
			setSelectedIds(new Set());
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const permanentDeleteMutation = useMutation({
		mutationFn: permanentDeleteFiles,
		onSuccess: () => {
			toast.success(t("storage.common.deleteSuccess"));
			setSelectedIds(new Set());
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const emptyTrashMutation = useMutation({
		mutationFn: emptyTrash,
		onSuccess: () => {
			toast.success(t("storage.common.operationSuccess"));
			setSelectedIds(new Set());
			refreshAll();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const breadcrumb = useMemo(() => {
		if (!folderId || onlyTrashed) return [];
		return findFolderBreadcrumb(folders, folderId);
	}, [folders, folderId, onlyTrashed]);

	const handleUploadFiles = useCallback(
		(fileList: FileList | File[]) => {
			const cfgId = writeConfigId === "default" ? undefined : Number(writeConfigId);
			enqueueFiles(fileList, {
				folderId: !onlyTrashed && folderId ? folderId : 0,
				configId: cfgId,
			});
		},
		[enqueueFiles, folderId, onlyTrashed, writeConfigId],
	);

	const handleDrop = (e: DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		setIsDragging(false);
		if (onlyTrashed) return;
		if (e.dataTransfer.files?.length) {
			handleUploadFiles(e.dataTransfer.files);
		}
	};

	const toggleSelect = useCallback((id: number) => {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}, []);

	const toggleSelectAll = useCallback(() => {
		setSelectedIds((prev) => {
			if (files.length > 0 && files.every((f) => prev.has(f.id))) {
				return new Set();
			}
			return new Set(files.map((f) => f.id));
		});
	}, [files]);

	const handleDownload = useCallback(async (file: StorageFileItem) => {
		if (file.download_url) {
			triggerDownload(file.download_url, file.name);
			return;
		}
		const res = await getFileAccessUrl(file.id, true);
		triggerDownload(res.url, file.name);
	}, []);

	const handleCopyLink = useCallback(
		async (file: StorageFileItem) => {
			const res = await getFileAccessUrl(file.id, false);
			const full = res.url.startsWith("http") ? res.url : `${window.location.origin}${res.url}`;
			await navigator.clipboard.writeText(full);
			toast.success(t("storage.files.linkCopied"));
		},
		[t],
	);

	const selectedArr = useMemo(() => Array.from(selectedIds), [selectedIds]);

	return (
		<div className="flex-1 flex gap-4 min-h-0">
			<FolderSidebar
				folders={folders}
				tags={tags}
				activeFolderId={folderId}
				activeCategory={category}
				activeTagIds={selectedTagIds}
				onlyTrashed={onlyTrashed}
				onSelectAll={() => {
					setOnlyTrashed(false);
					setFolderId(undefined);
					setCategory("all");
					setSelectedTagIds([]);
					setSelectedIds(new Set());
					setPage(1);
				}}
				onSelectFolder={(id) => {
					setOnlyTrashed(false);
					setFolderId(id);
					setSelectedIds(new Set());
					setPage(1);
				}}
				onSelectCategory={(cat) => {
					setOnlyTrashed(false);
					setCategory(cat);
					setSelectedIds(new Set());
					setPage(1);
				}}
				onToggleTag={(tagId) => {
					setOnlyTrashed(false);
					setSelectedTagIds((prev) =>
						prev.includes(tagId) ? prev.filter((item) => item !== tagId) : [...prev, tagId],
					);
					setSelectedIds(new Set());
					setPage(1);
				}}
				onSelectTrash={() => {
					setOnlyTrashed(true);
					setSelectedIds(new Set());
					setPage(1);
				}}
				onCreateFolder={(parentId) => setFolderDialog({ open: true, parentId, editing: null })}
				onRenameFolder={(node) => setFolderDialog({ open: true, parentId: node.parent_id, editing: node })}
				onDeleteFolder={(node) =>
					confirm(t("storage.files.deleteFolderConfirm", { name: node.name }), () =>
						deleteFolderMutation.mutate(node.id),
					)
				}
				onOpenTagManager={() => setTagManageOpen(true)}
			/>

			<Card
				className="relative flex-1 flex flex-col p-4 min-h-0 min-w-0 overflow-hidden"
				onDragOver={(e) => {
					e.preventDefault();
					if (!onlyTrashed) setIsDragging(true);
				}}
				onDragLeave={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget as Node)) {
						setIsDragging(false);
					}
				}}
				onDrop={handleDrop}
			>
				{isDragging ? (
					<div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-background/85 backdrop-blur-xs border-2 border-dashed border-primary rounded-xl pointer-events-none">
						<Upload className="h-10 w-10 text-primary mb-2" />
						<p className="text-sm font-medium text-foreground">{t("storage.files.dropHint")}</p>
					</div>
				) : null}

				{/* 顶部导航与主操作栏 */}
				<div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/60 shrink-0">
					<div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
						<button
							type="button"
							className="hover:text-foreground font-medium"
							onClick={() => {
								setOnlyTrashed(false);
								setFolderId(undefined);
								setPage(1);
							}}
						>
							{onlyTrashed ? t("storage.common.trash") : t("storage.common.allFiles")}
						</button>
						{breadcrumb.map((node) => (
							<span key={node.id} className="flex items-center gap-1 min-w-0">
								<ChevronRight className="h-3.5 w-3.5 shrink-0" />
								<button
									type="button"
									className="hover:text-foreground truncate max-w-[140px]"
									onClick={() => {
										setFolderId(node.id);
										setPage(1);
									}}
								>
									{node.name}
								</button>
							</span>
						))}
					</div>

					<div className="flex items-center gap-2 flex-wrap">
						{!onlyTrashed ? (
							<>
								<Auth permission="storage:folder:manage">
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="h-8"
										onClick={() => setFolderDialog({ open: true, parentId: folderId ?? 0, editing: null })}
									>
										<FolderPlus className="h-3.5 w-3.5 mr-1.5" />
										{t("storage.files.newFolder")}
									</Button>
								</Auth>

								<Auth permission="storage:file:upload">
									<Select value={writeConfigId} onValueChange={setWriteConfigId}>
										<SelectTrigger className="h-8 w-40 text-xs">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="default">{t("storage.files.defaultChannel")}</SelectItem>
											{configOptions.map((opt) => (
												<SelectItem key={opt.id} value={String(opt.id)}>
													{opt.name}
													{opt.is_default ? ` (${t("storage.config.defaultBadge")})` : ""}
												</SelectItem>
											))}
										</SelectContent>
									</Select>

									<input
										ref={fileInputRef}
										type="file"
										multiple
										className="hidden"
										onChange={(e) => {
											if (e.target.files?.length) handleUploadFiles(e.target.files);
											e.target.value = "";
										}}
									/>
									<Button type="button" size="sm" className="h-8" onClick={() => fileInputRef.current?.click()}>
										<Upload className="h-3.5 w-3.5 mr-1.5" />
										{t("storage.files.upload")}
									</Button>
								</Auth>
							</>
						) : (
							<Auth permission="storage:file:delete">
								<Button
									type="button"
									variant="destructive"
									size="sm"
									className="h-8"
									disabled={files.length === 0 || emptyTrashMutation.isPending}
									onClick={() => confirm(t("storage.files.emptyTrashConfirm"), () => emptyTrashMutation.mutate())}
								>
									<Trash2 className="h-3.5 w-3.5 mr-1.5" />
									{t("storage.files.emptyTrash")}
								</Button>
							</Auth>
						)}

						<div className="flex items-center rounded-md border border-border p-0.5">
							<Button
								type="button"
								variant={viewMode === "grid" ? "secondary" : "ghost"}
								size="icon"
								className="h-7 w-7"
								title={t("storage.files.gridView")}
								onClick={() => setViewMode("grid")}
							>
								<LayoutGrid className="h-3.5 w-3.5" />
							</Button>
							<Button
								type="button"
								variant={viewMode === "list" ? "secondary" : "ghost"}
								size="icon"
								className="h-7 w-7"
								title={t("storage.files.listView")}
								onClick={() => setViewMode("list")}
							>
								<List className="h-3.5 w-3.5" />
							</Button>
						</div>
					</div>
				</div>

				{/* 检索筛选栏 + 批量操作条 */}
				<div className="flex flex-wrap items-center justify-between gap-2 py-3 shrink-0">
					<div className="flex items-center gap-2 flex-wrap">
						<div className="relative w-56">
							<Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
							<Input
								value={keyword}
								onChange={(e) => {
									setKeyword(e.target.value);
									setPage(1);
								}}
								placeholder={t("storage.files.searchPlaceholder")}
								className="h-8 pl-8"
							/>
						</div>

						<Select
							value={filterConfigId}
							onValueChange={(v) => {
								setFilterConfigId(v);
								setPage(1);
							}}
						>
							<SelectTrigger className="h-8 w-36 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">{t("storage.files.allChannels")}</SelectItem>
								{configOptions.map((opt) => (
									<SelectItem key={opt.id} value={String(opt.id)}>
										{opt.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<Select
							value={visibility}
							onValueChange={(v) => {
								setVisibility(v as FileVisibility | "all");
								setPage(1);
							}}
						>
							<SelectTrigger className="h-8 w-36 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">{t("storage.files.allVisibilities")}</SelectItem>
								<SelectItem value="private">{t("storage.files.visPrivate")}</SelectItem>
								<SelectItem value="dept">{t("storage.files.visDept")}</SelectItem>
								<SelectItem value="public">{t("storage.files.visPublic")}</SelectItem>
							</SelectContent>
						</Select>

						<Select value={sortKey} onValueChange={(v) => setSortKey(v as "created_desc" | "size_desc" | "name_asc")}>
							<SelectTrigger className="h-8 w-36 text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="created_desc">{t("storage.files.sortCreatedDesc")}</SelectItem>
								<SelectItem value="size_desc">{t("storage.files.sortSizeDesc")}</SelectItem>
								<SelectItem value="name_asc">{t("storage.files.sortNameAsc")}</SelectItem>
							</SelectContent>
						</Select>
					</div>

					{selectedArr.length > 0 ? (
						<div className="flex items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1">
							<Badge variant="secondary" className="text-[11px] tabular-nums">
								{t("storage.files.selectedCount", { count: selectedArr.length })}
							</Badge>
							{!onlyTrashed ? (
								<Auth permission="storage:file:update">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="h-7 px-2 text-xs"
										onClick={() => {
											setMoveTargetIds(selectedArr);
											setMoveDialogOpen(true);
										}}
									>
										<FolderInput className="h-3.5 w-3.5 mr-1" />
										{t("storage.files.move")}
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="h-7 px-2 text-xs"
										onClick={() => setBindTagTarget({ open: true, ids: selectedArr, initial: [] })}
									>
										<Tag className="h-3.5 w-3.5 mr-1" />
										{t("storage.files.bindTags")}
									</Button>
								</Auth>
							) : (
								<Auth permission="storage:file:delete">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="h-7 px-2 text-xs"
										onClick={() => restoreMutation.mutate(selectedArr)}
									>
										<RotateCcw className="h-3.5 w-3.5 mr-1" />
										{t("storage.files.restore")}
									</Button>
								</Auth>
							)}
							<Auth permission="storage:file:delete">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-7 px-2 text-xs text-destructive hover:text-destructive"
									onClick={() => {
										if (onlyTrashed) {
											confirm(t("storage.files.permanentDeleteConfirm", { count: selectedArr.length }), () =>
												permanentDeleteMutation.mutate(selectedArr),
											);
										} else {
											confirm(t("storage.files.moveToTrashConfirm", { count: selectedArr.length }), () =>
												softDeleteMutation.mutate(selectedArr),
											);
										}
									}}
								>
									<Trash2 className="h-3.5 w-3.5 mr-1" />
									{onlyTrashed ? t("storage.files.permanentDelete") : t("storage.files.moveToTrash")}
								</Button>
							</Auth>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-6 w-6"
								onClick={() => setSelectedIds(new Set())}
							>
								<X className="h-3.5 w-3.5" />
							</Button>
						</div>
					) : null}
				</div>

				{/* 文件展示区 */}
				{viewMode === "grid" ? (
					<div className="flex-1 flex flex-col min-h-0 overflow-hidden">
						<div className="flex-1 overflow-y-auto pr-1">
							{isLoading ? (
								<div className="h-48 flex items-center justify-center text-sm text-muted-foreground">
									{t("common.loading")}
								</div>
							) : (
								<FileGridView
									files={files}
									selectedIds={selectedIds}
									onlyTrashed={onlyTrashed}
									onToggleSelect={toggleSelect}
									onPreview={setPreviewFile}
									onDownload={handleDownload}
									onCopyLink={handleCopyLink}
									onRename={setRenameTarget}
									onMove={(f) => {
										setMoveTargetIds([f.id]);
										setMoveDialogOpen(true);
									}}
									onBindTags={(f) =>
										setBindTagTarget({ open: true, ids: [f.id], initial: f.tags.map((item) => item.id) })
									}
									onShowDetail={setDetailFile}
									onSoftDelete={(f) =>
										confirm(t("storage.files.moveToTrashConfirm", { count: 1 }), () =>
											softDeleteMutation.mutate([f.id]),
										)
									}
									onRestore={(f) => restoreMutation.mutate([f.id])}
									onPermanentDelete={(f) =>
										confirm(t("storage.files.permanentDeleteConfirm", { count: 1 }), () =>
											permanentDeleteMutation.mutate([f.id]),
										)
									}
								/>
							)}
						</div>

						<div className="flex items-center justify-between pt-3 mt-2 border-t border-border/60 text-xs text-muted-foreground shrink-0">
							<span className="tabular-nums">{t("table.totalRecords", { total })}</span>
							<div className="flex items-center gap-2 tabular-nums">
								<span>{t("table.pageOf", { page, totalPages })}</span>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 px-2 text-xs"
									disabled={page <= 1}
									onClick={() => setPage((p) => Math.max(1, p - 1))}
								>
									{t("table.prevPage")}
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 px-2 text-xs"
									disabled={page >= totalPages}
									onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
								>
									{t("table.nextPage")}
								</Button>
							</div>
						</div>
					</div>
				) : (
					<FileTableView
						files={files}
						isLoading={isLoading}
						page={page}
						pageSize={pageSize}
						total={total}
						selectedIds={selectedIds}
						onlyTrashed={onlyTrashed}
						onPageChange={setPage}
						onPageSizeChange={(next) => {
							setPageSize(next);
							setPage(1);
						}}
						onToggleSelect={toggleSelect}
						onToggleSelectAll={toggleSelectAll}
						onPreview={setPreviewFile}
						onDownload={handleDownload}
						onCopyLink={handleCopyLink}
						onRename={setRenameTarget}
						onShowDetail={setDetailFile}
						onSoftDelete={(f) =>
							confirm(t("storage.files.moveToTrashConfirm", { count: 1 }), () => softDeleteMutation.mutate([f.id]))
						}
						onRestore={(f) => restoreMutation.mutate([f.id])}
						onPermanentDelete={(f) =>
							confirm(t("storage.files.permanentDeleteConfirm", { count: 1 }), () =>
								permanentDeleteMutation.mutate([f.id]),
							)
						}
					/>
				)}
			</Card>

			<FilePreviewModal
				open={Boolean(previewFile)}
				onOpenChange={(open) => {
					if (!open) setPreviewFile(null);
				}}
				file={previewFile}
				files={files}
				onSelectFile={setPreviewFile}
			/>

			<FolderFormDialog
				open={folderDialog.open}
				onOpenChange={(open) => setFolderDialog((prev) => ({ ...prev, open }))}
				parentId={folderDialog.parentId}
				editing={folderDialog.editing}
				onSuccess={refreshAll}
			/>

			<RenameFileDialog
				open={Boolean(renameTarget)}
				onOpenChange={(open) => {
					if (!open) setRenameTarget(null);
				}}
				file={renameTarget}
				onSuccess={refreshAll}
			/>

			<MoveFileDialog
				open={moveDialogOpen}
				onOpenChange={setMoveDialogOpen}
				fileIds={moveTargetIds}
				folders={folders}
				onSuccess={() => {
					setSelectedIds(new Set());
					refreshAll();
				}}
			/>

			<TagManageDialog open={tagManageOpen} onOpenChange={setTagManageOpen} tags={tags} onSuccess={refreshAll} />

			<BindFileTagsDialog
				open={bindTagTarget.open}
				onOpenChange={(open) => setBindTagTarget((prev) => ({ ...prev, open }))}
				fileIds={bindTagTarget.ids}
				initialTagIds={bindTagTarget.initial}
				tags={tags}
				onSuccess={() => {
					setSelectedIds(new Set());
					refreshAll();
				}}
			/>

			<FileDetailDialog
				open={Boolean(detailFile)}
				onOpenChange={(open) => {
					if (!open) setDetailFile(null);
				}}
				file={detailFile}
				onSuccess={refreshAll}
			/>

			<ConfirmDialog />
		</div>
	);
}
