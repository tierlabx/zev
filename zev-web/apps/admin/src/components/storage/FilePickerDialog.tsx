import { useQuery } from "@tanstack/react-query";
import Modal from "@zev/ui/components/animate/overlay/modal";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import { Check, Folder, Search, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
	type FileCategory,
	getFileList,
	getFolderTree,
	type StorageFileItem,
	type StorageFolderNode,
} from "@/api/storage";
import { useI18n } from "@/i18n";
import { formatBytes, getCategoryIcon } from "./format";
import { useUploadStore } from "./upload-store";

export interface FilePickerDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	multiple?: boolean;
	maxCount?: number;
	accept?: string;
	category?: FileCategory;
	bizType?: string;
	folderId?: number;
	title?: string;
	onConfirm: (files: StorageFileItem[]) => void;
}

function flattenFolders(nodes: StorageFolderNode[], depth = 0): Array<{ id: number; name: string; depth: number }> {
	const res: Array<{ id: number; name: string; depth: number }> = [];
	for (const node of nodes) {
		res.push({ id: node.id, name: node.name, depth });
		if (node.children?.length) {
			res.push(...flattenFolders(node.children, depth + 1));
		}
	}
	return res;
}

export function FilePickerDialog({
	open,
	onOpenChange,
	multiple = false,
	maxCount = 9,
	accept,
	category,
	bizType,
	folderId: initialFolderId = 0,
	title,
	onConfirm,
}: FilePickerDialogProps) {
	const { t } = useI18n();
	const enqueueFiles = useUploadStore((s) => s.enqueueFiles);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const [page, setPage] = useState(1);
	const [keyword, setKeyword] = useState("");
	const [debouncedKeyword] = useDebounce(keyword, 300);
	const [selectedFolderId, setSelectedFolderId] = useState<number>(initialFolderId);
	const [activeCategory, setActiveCategory] = useState<FileCategory | "all">(category ?? "all");
	const [selectedMap, setSelectedMap] = useState<Map<number, StorageFileItem>>(new Map());

	useEffect(() => {
		if (!open) return;
		setPage(1);
		setSelectedFolderId(initialFolderId);
		setActiveCategory(category ?? "all");
		setSelectedMap(new Map());
	}, [open, initialFolderId, category]);

	const { data: folders = [] } = useQuery({
		queryKey: ["storageFolders"],
		queryFn: getFolderTree,
		enabled: open,
	});

	const { data, isLoading } = useQuery({
		queryKey: ["storageFiles", "picker", page, debouncedKeyword, selectedFolderId, activeCategory, bizType],
		queryFn: () =>
			getFileList({
				page,
				pageSize: 18,
				keyword: debouncedKeyword || undefined,
				folderId: selectedFolderId > 0 ? selectedFolderId : undefined,
				category: activeCategory === "all" ? undefined : activeCategory,
				bizType: bizType || undefined,
			}),
		enabled: open,
	});

	const flatFolders = useMemo(() => flattenFolders(folders), [folders]);

	const toggleSelect = (item: StorageFileItem) => {
		setSelectedMap((prev) => {
			const next = new Map(prev);
			if (!multiple) {
				if (next.has(item.id)) {
					next.clear();
				} else {
					next.clear();
					next.set(item.id, item);
				}
				return next;
			}
			if (next.has(item.id)) {
				next.delete(item.id);
				return next;
			}
			if (next.size >= maxCount) {
				toast.warning(t("storage.picker.maxCountWarning", { max: maxCount }));
				return prev;
			}
			next.set(item.id, item);
			return next;
		});
	};

	const handleDirectUpload = (fileList: FileList | null) => {
		if (!fileList || fileList.length === 0) return;
		enqueueFiles(fileList, {
			folderId: selectedFolderId,
			bizType,
			onFileUploaded: (uploaded) => {
				setSelectedMap((prev) => {
					const next = new Map(prev);
					if (!multiple) {
						next.clear();
						next.set(uploaded.id, uploaded);
						return next;
					}
					if (next.size < maxCount) {
						next.set(uploaded.id, uploaded);
					}
					return next;
				});
			},
		});
	};

	const items = data?.list ?? [];
	const total = data?.total ?? 0;
	const totalPages = Math.max(1, Math.ceil(total / 18));

	return (
		<Modal
			isOpen={open}
			onClose={() => onOpenChange(false)}
			className="max-w-4xl p-0 overflow-hidden flex flex-col max-h-[88vh]"
		>
			<div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/20">
				<h3 className="text-base font-semibold text-foreground">{title || t("storage.picker.title")}</h3>
				<div className="flex items-center gap-2">
					<input
						ref={fileInputRef}
						type="file"
						multiple={multiple}
						accept={accept}
						className="hidden"
						onChange={(e) => {
							handleDirectUpload(e.target.files);
							e.target.value = "";
						}}
					/>
					<Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
						<Upload className="h-3.5 w-3.5 mr-1.5" />
						{t("storage.picker.uploadAndSelect")}
					</Button>
					<Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => onOpenChange(false)}>
						<X className="h-4 w-4" />
					</Button>
				</div>
			</div>

			<div className="flex items-center gap-2 px-5 py-3 border-b border-border/60 flex-wrap">
				<div className="relative flex-1 min-w-[200px]">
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
					value={String(selectedFolderId)}
					onValueChange={(v) => {
						setSelectedFolderId(Number(v));
						setPage(1);
					}}
				>
					<SelectTrigger className="h-8 w-44">
						<Folder className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="0">{t("storage.common.allFiles")}</SelectItem>
						{flatFolders.map((f) => (
							<SelectItem key={f.id} value={String(f.id)}>
								{"\u00A0".repeat(f.depth * 2)}
								{f.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				{!category ? (
					<Select
						value={activeCategory}
						onValueChange={(v) => {
							setActiveCategory(v as FileCategory | "all");
							setPage(1);
						}}
					>
						<SelectTrigger className="h-8 w-36">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">{t("storage.files.allCategories")}</SelectItem>
							<SelectItem value="image">{t("storage.files.categoryImage")}</SelectItem>
							<SelectItem value="document">{t("storage.files.categoryDocument")}</SelectItem>
							<SelectItem value="video">{t("storage.files.categoryVideo")}</SelectItem>
							<SelectItem value="audio">{t("storage.files.categoryAudio")}</SelectItem>
							<SelectItem value="archive">{t("storage.files.categoryArchive")}</SelectItem>
							<SelectItem value="code">{t("storage.files.categoryCode")}</SelectItem>
						</SelectContent>
					</Select>
				) : null}
			</div>

			<div className="flex-1 overflow-y-auto p-5 min-h-[320px]">
				{isLoading ? (
					<div className="h-48 flex items-center justify-center text-sm text-muted-foreground">
						{t("common.loading")}
					</div>
				) : items.length === 0 ? (
					<div className="h-48 flex items-center justify-center text-sm text-muted-foreground">
						{t("storage.files.emptyTip")}
					</div>
				) : (
					<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
						{items.map((item) => {
							const selected = selectedMap.has(item.id);
							const Icon = getCategoryIcon(item.category);
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => toggleSelect(item)}
									className={`group relative rounded-lg border p-2 text-left transition-colors ${
										selected
											? "border-primary bg-primary/5 ring-1 ring-primary"
											: "border-border hover:border-foreground/30 bg-card"
									}`}
								>
									<div
										className={`absolute top-1.5 right-1.5 z-10 h-5 w-5 rounded-full flex items-center justify-center border text-xs ${
											selected
												? "bg-primary border-primary text-primary-foreground"
												: "bg-background/80 border-border opacity-0 group-hover:opacity-100"
										}`}
									>
										{selected ? <Check className="h-3 w-3" /> : null}
									</div>
									<div className="aspect-square rounded bg-muted/40 flex items-center justify-center overflow-hidden mb-1.5">
										{item.category === "image" && item.preview_url ? (
											<img
												src={item.preview_url}
												alt={item.name}
												className="h-full w-full object-cover"
												loading="lazy"
											/>
										) : (
											<Icon className="h-8 w-8 text-muted-foreground" />
										)}
									</div>
									<div className="text-xs font-medium truncate text-foreground" title={item.name}>
										{item.name}
									</div>
									<div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
										<span className="tabular-nums">{formatBytes(item.size)}</span>
										<Badge variant="outline" className="text-[10px] px-1 py-0 uppercase">
											{item.ext.replace(".", "") || item.category}
										</Badge>
									</div>
								</button>
							);
						})}
					</div>
				)}
			</div>

			<div className="flex items-center justify-between px-5 py-3 border-t border-border bg-muted/20">
				<div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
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
				<div className="flex items-center gap-2">
					<Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
						{t("common.cancel")}
					</Button>
					<Button
						type="button"
						size="sm"
						disabled={selectedMap.size === 0}
						onClick={() => {
							onConfirm(Array.from(selectedMap.values()));
							onOpenChange(false);
						}}
					>
						{t("storage.picker.confirmSelect", { count: selectedMap.size })}
					</Button>
				</div>
			</div>
		</Modal>
	);
}
