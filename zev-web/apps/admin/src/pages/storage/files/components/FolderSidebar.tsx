import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@zev/ui/components/dropdown-menu";
import {
	ChevronDown,
	ChevronRight,
	Edit,
	FileArchive,
	FileAudio,
	FileCode2,
	FileImage,
	FileText,
	FileVideo,
	Folder,
	FolderOpen,
	FolderPlus,
	MoreHorizontal,
	Settings2,
	Tag,
	Trash2,
} from "lucide-react";
import { useState } from "react";
import type { FileCategory, StorageFolderNode, StorageTag } from "@/api/storage";
import { Auth } from "@/components/auth";
import { getTagClass } from "@/components/storage";
import { useI18n } from "@/i18n";

interface FolderSidebarProps {
	folders: StorageFolderNode[];
	tags: StorageTag[];
	activeFolderId: number | undefined;
	activeCategory: FileCategory | "all";
	activeTagIds: number[];
	onlyTrashed: boolean;
	onSelectAll: () => void;
	onSelectFolder: (folderId: number) => void;
	onSelectCategory: (category: FileCategory | "all") => void;
	onToggleTag: (tagId: number) => void;
	onSelectTrash: () => void;
	onCreateFolder: (parentId: number) => void;
	onRenameFolder: (node: StorageFolderNode) => void;
	onDeleteFolder: (node: StorageFolderNode) => void;
	onOpenTagManager: () => void;
}

export function FolderSidebar({
	folders,
	tags,
	activeFolderId,
	activeCategory,
	activeTagIds,
	onlyTrashed,
	onSelectAll,
	onSelectFolder,
	onSelectCategory,
	onToggleTag,
	onSelectTrash,
	onCreateFolder,
	onRenameFolder,
	onDeleteFolder,
	onOpenTagManager,
}: FolderSidebarProps) {
	const { t } = useI18n();
	const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

	const toggleExpand = (id: number) => {
		setExpandedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const categoryItems: Array<{ value: FileCategory; label: string; icon: typeof FileImage }> = [
		{ value: "image", label: t("storage.files.categoryImage"), icon: FileImage },
		{ value: "document", label: t("storage.files.categoryDocument"), icon: FileText },
		{ value: "video", label: t("storage.files.categoryVideo"), icon: FileVideo },
		{ value: "audio", label: t("storage.files.categoryAudio"), icon: FileAudio },
		{ value: "archive", label: t("storage.files.categoryArchive"), icon: FileArchive },
		{ value: "code", label: t("storage.files.categoryCode"), icon: FileCode2 },
	];

	const renderTree = (nodes: StorageFolderNode[], depth = 0) => {
		return nodes.map((node) => {
			const hasChildren = (node.children?.length ?? 0) > 0;
			const isExpanded = expandedIds.has(node.id);
			const isActive = !onlyTrashed && activeFolderId === node.id;

			return (
				<div key={node.id}>
					<div
						className={`group flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
							isActive
								? "bg-accent text-accent-foreground font-medium"
								: "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
						}`}
						style={{ paddingLeft: `${8 + depth * 14}px` }}
					>
						<div className="flex items-center gap-1.5 min-w-0 flex-1">
							{hasChildren ? (
								<button
									type="button"
									className="p-0.5 hover:text-foreground shrink-0"
									onClick={() => toggleExpand(node.id)}
								>
									{isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
								</button>
							) : (
								<span className="w-4 shrink-0" />
							)}
							<button
								type="button"
								className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
								onClick={() => onSelectFolder(node.id)}
							>
								{isActive ? (
									<FolderOpen className="h-3.5 w-3.5 shrink-0" />
								) : (
									<Folder className="h-3.5 w-3.5 shrink-0" />
								)}
								<span className="truncate" title={node.name}>
									{node.name}
								</span>
							</button>
						</div>

						<div className="flex items-center gap-1 shrink-0">
							{node.file_count > 0 ? (
								<span className="text-[10px] text-muted-foreground/80 tabular-nums group-hover:hidden">
									{node.file_count}
								</span>
							) : null}
							<Auth permission="storage:folder:manage">
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<button
											type="button"
											className="hidden group-hover:flex h-5 w-5 items-center justify-center rounded hover:bg-background/80"
											onClick={(e) => e.stopPropagation()}
										>
											<MoreHorizontal className="h-3.5 w-3.5" />
										</button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuItem onClick={() => onCreateFolder(node.id)}>
											<FolderPlus className="h-3.5 w-3.5 mr-2" />
											{t("storage.files.newFolder")}
										</DropdownMenuItem>
										<DropdownMenuItem onClick={() => onRenameFolder(node)}>
											<Edit className="h-3.5 w-3.5 mr-2" />
											{t("storage.files.renameFolder")}
										</DropdownMenuItem>
										<DropdownMenuItem
											className="text-destructive focus:text-destructive"
											onClick={() => onDeleteFolder(node)}
										>
											<Trash2 className="h-3.5 w-3.5 mr-2" />
											{t("storage.files.deleteFolder")}
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							</Auth>
						</div>
					</div>
					{hasChildren && isExpanded ? renderTree(node.children, depth + 1) : null}
				</div>
			);
		});
	};

	const isAllSelected =
		!onlyTrashed && activeFolderId === undefined && activeCategory === "all" && activeTagIds.length === 0;

	return (
		<aside
			data-zev-surface="shell"
			className="zev-squircle w-full lg:w-[250px] shrink-0 rounded-[var(--ui-radius-shell)] border-[length:var(--ui-border-width)] border-border bg-card shadow-[var(--ui-surface-shadow)] flex flex-col min-h-[220px] lg:min-h-0 overflow-hidden"
		>
			<div className="p-3 space-y-1 border-b border-border/60">
				<button
					type="button"
					onClick={onSelectAll}
					className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors ${
						isAllSelected
							? "bg-accent text-accent-foreground font-medium"
							: "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
					}`}
				>
					<span className="flex items-center gap-2">
						<FolderOpen className="h-3.5 w-3.5" />
						{t("storage.common.allFiles")}
					</span>
				</button>

				<button
					type="button"
					onClick={onSelectTrash}
					className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors ${
						onlyTrashed
							? "bg-destructive/10 text-destructive font-medium"
							: "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
					}`}
				>
					<span className="flex items-center gap-2">
						<Trash2 className="h-3.5 w-3.5" />
						{t("storage.common.trash")}
					</span>
				</button>
			</div>

			<div className="flex-1 overflow-y-auto p-3 space-y-4">
				<div className="space-y-1">
					<div className="flex items-center justify-between px-1 mb-1">
						<span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
							{t("storage.files.parentFolder")}
						</span>
						<Auth permission="storage:folder:manage">
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-5 w-5"
								title={t("storage.files.newFolder")}
								onClick={() => onCreateFolder(0)}
							>
								<FolderPlus className="h-3.5 w-3.5" />
							</Button>
						</Auth>
					</div>
					{folders.length === 0 ? (
						<p className="text-[11px] text-muted-foreground/70 px-2 py-1">{t("storage.files.noFolders")}</p>
					) : (
						renderTree(folders)
					)}
				</div>

				<div className="space-y-1">
					<div className="px-1 mb-1 text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
						{t("storage.files.allCategories")}
					</div>
					<div className="grid grid-cols-2 gap-1">
						{categoryItems.map((cat) => {
							const Icon = cat.icon;
							const active = !onlyTrashed && activeCategory === cat.value;
							return (
								<button
									key={cat.value}
									type="button"
									onClick={() => onSelectCategory(active ? "all" : cat.value)}
									className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors ${
										active
											? "bg-accent text-accent-foreground font-medium"
											: "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
									}`}
								>
									<Icon className="h-3.5 w-3.5 shrink-0" />
									<span className="truncate">{cat.label}</span>
								</button>
							);
						})}
					</div>
				</div>

				<div className="space-y-1.5">
					<div className="flex items-center justify-between px-1">
						<span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
							{t("storage.files.tagsLabel")}
						</span>
						<Auth permission="storage:tag:manage">
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-5 w-5"
								title={t("storage.files.manageTags")}
								onClick={onOpenTagManager}
							>
								<Settings2 className="h-3.5 w-3.5" />
							</Button>
						</Auth>
					</div>
					{tags.length === 0 ? (
						<p className="text-[11px] text-muted-foreground/70 px-2 py-1">{t("storage.files.noTags")}</p>
					) : (
						<div className="flex flex-wrap gap-1 px-1">
							{tags.map((tag) => {
								const active = !onlyTrashed && activeTagIds.includes(tag.id);
								return (
									<button
										key={tag.id}
										type="button"
										onClick={() => onToggleTag(tag.id)}
										className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-all ${
											active ? "ring-1 ring-foreground font-medium" : "opacity-80 hover:opacity-100"
										} ${getTagClass(tag.color)}`}
									>
										<Tag className="h-2.5 w-2.5" />
										<span>{tag.name}</span>
										{tag.file_count > 0 ? (
											<Badge variant="secondary" className="text-[9px] px-1 py-0">
												{tag.file_count}
											</Badge>
										) : null}
									</button>
								);
							})}
						</div>
					)}
				</div>
			</div>
		</aside>
	);
}
