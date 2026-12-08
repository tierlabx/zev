import { useMutation } from "@tanstack/react-query";
import Modal from "@zev/ui/components/animate/overlay/modal";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import { Check, Copy, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
	bindFileTags,
	createFolder,
	createTag,
	deleteTag,
	type FileVisibility,
	getFileAccessUrl,
	moveFiles,
	renameFile,
	type StorageFileItem,
	type StorageFolderNode,
	type StorageTag,
	updateFileVisibility,
	updateFolder,
} from "@/api/storage";
import { formatBytes, getTagClass, TAG_COLOR_CLASSES } from "@/components/storage";
import { useConfirm } from "@/hooks/use-confirm";
import { useI18n } from "@/i18n";

const TAG_COLORS = Object.keys(TAG_COLOR_CLASSES);

export function FolderFormDialog({
	open,
	onOpenChange,
	parentId,
	editing,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	parentId: number;
	editing: StorageFolderNode | null;
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const [name, setName] = useState("");

	useEffect(() => {
		if (open) setName(editing?.name ?? "");
	}, [open, editing]);

	const mutation = useMutation({
		mutationFn: () =>
			editing
				? updateFolder({ id: editing.id, name: name.trim(), sort: editing.sort })
				: createFolder({ parent_id: parentId, name: name.trim() }),
		onSuccess: () => {
			toast.success(editing ? t("storage.common.updateSuccess") : t("storage.common.createSuccess"));
			onOpenChange(false);
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="sm">
			<div className="space-y-4">
				<h3 className="text-base font-semibold">
					{editing ? t("storage.files.renameFolder") : t("storage.files.newFolder")}
				</h3>
				<Input
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder={t("storage.files.folderNameRequired")}
					autoFocus
					onKeyDown={(e) => {
						if (e.key === "Enter" && name.trim()) mutation.mutate();
					}}
				/>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{t("common.cancel")}
					</Button>
					<Button type="button" disabled={!name.trim() || mutation.isPending} onClick={() => mutation.mutate()}>
						{t("common.save")}
					</Button>
				</div>
			</div>
		</Modal>
	);
}

export function RenameFileDialog({
	open,
	onOpenChange,
	file,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	file: StorageFileItem | null;
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const [name, setName] = useState("");

	useEffect(() => {
		if (open && file) setName(file.name);
	}, [open, file]);

	const mutation = useMutation({
		mutationFn: () => renameFile({ id: file?.id ?? 0, name: name.trim() }),
		onSuccess: () => {
			toast.success(t("storage.common.updateSuccess"));
			onOpenChange(false);
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="sm">
			<div className="space-y-4">
				<h3 className="text-base font-semibold">{t("storage.files.rename")}</h3>
				<Input
					value={name}
					onChange={(e) => setName(e.target.value)}
					autoFocus
					onKeyDown={(e) => {
						if (e.key === "Enter" && name.trim() && file) mutation.mutate();
					}}
				/>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{t("common.cancel")}
					</Button>
					<Button type="button" disabled={!name.trim() || mutation.isPending} onClick={() => mutation.mutate()}>
						{t("common.save")}
					</Button>
				</div>
			</div>
		</Modal>
	);
}

function flattenFolderOptions(
	nodes: StorageFolderNode[],
	depth = 0,
): Array<{ id: number; name: string; depth: number }> {
	const out: Array<{ id: number; name: string; depth: number }> = [];
	for (const n of nodes) {
		out.push({ id: n.id, name: n.name, depth });
		if (n.children?.length) out.push(...flattenFolderOptions(n.children, depth + 1));
	}
	return out;
}

export function MoveFileDialog({
	open,
	onOpenChange,
	fileIds,
	folders,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	fileIds: number[];
	folders: StorageFolderNode[];
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const [targetFolderId, setTargetFolderId] = useState("0");
	const options = useMemo(() => flattenFolderOptions(folders), [folders]);

	useEffect(() => {
		if (open) setTargetFolderId("0");
	}, [open]);

	const mutation = useMutation({
		mutationFn: () => moveFiles({ ids: fileIds, folder_id: Number(targetFolderId) }),
		onSuccess: () => {
			toast.success(t("storage.common.operationSuccess"));
			onOpenChange(false);
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="sm">
			<div className="space-y-4">
				<h3 className="text-base font-semibold">{t("storage.files.move")}</h3>
				<Select value={targetFolderId} onValueChange={setTargetFolderId}>
					<SelectTrigger>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="0">{t("storage.common.rootFolder")}</SelectItem>
						{options.map((opt) => (
							<SelectItem key={opt.id} value={String(opt.id)}>
								{"\u00A0".repeat(opt.depth * 2)}
								{opt.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{t("common.cancel")}
					</Button>
					<Button type="button" disabled={fileIds.length === 0 || mutation.isPending} onClick={() => mutation.mutate()}>
						{t("common.confirm")}
					</Button>
				</div>
			</div>
		</Modal>
	);
}

export function TagManageDialog({
	open,
	onOpenChange,
	tags,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	tags: StorageTag[];
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const { confirm, ConfirmDialog } = useConfirm();
	const [newName, setNewName] = useState("");
	const [newColor, setNewColor] = useState("zinc");

	const createMutation = useMutation({
		mutationFn: () => createTag({ name: newName.trim(), color: newColor }),
		onSuccess: () => {
			setNewName("");
			toast.success(t("storage.common.createSuccess"));
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const deleteMutation = useMutation({
		mutationFn: deleteTag,
		onSuccess: () => {
			toast.success(t("storage.common.deleteSuccess"));
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<>
			<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="lg">
				<div className="space-y-4">
					<div className="flex items-center justify-between">
						<h3 className="text-base font-semibold">{t("storage.files.manageTags")}</h3>
						<Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => onOpenChange(false)}>
							<X className="h-4 w-4" />
						</Button>
					</div>

					<div className="flex items-center gap-2">
						<Input
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							placeholder={t("storage.files.tagName")}
							className="h-8 flex-1"
						/>
						<div className="flex items-center gap-1">
							{TAG_COLORS.map((c) => (
								<button
									key={c}
									type="button"
									onClick={() => setNewColor(c)}
									className={`h-6 w-6 rounded border flex items-center justify-center text-[10px] ${getTagClass(c)} ${
										newColor === c ? "ring-2 ring-foreground" : ""
									}`}
								>
									{newColor === c ? <Check className="h-3 w-3" /> : null}
								</button>
							))}
						</div>
						<Button
							type="button"
							size="sm"
							className="h-8"
							disabled={!newName.trim() || createMutation.isPending}
							onClick={() => createMutation.mutate()}
						>
							<Plus className="h-3.5 w-3.5 mr-1" />
							{t("storage.files.addTag")}
						</Button>
					</div>

					<div className="max-h-64 overflow-y-auto divide-y divide-border/60 rounded-lg border border-border">
						{tags.length === 0 ? (
							<div className="py-8 text-center text-xs text-muted-foreground">{t("storage.files.noTags")}</div>
						) : (
							tags.map((tag) => (
								<div key={tag.id} className="flex items-center justify-between px-3 py-2">
									<div className="flex items-center gap-2">
										<span className={`rounded border px-2 py-0.5 text-xs ${getTagClass(tag.color)}`}>{tag.name}</span>
										<span className="text-xs text-muted-foreground tabular-nums">{tag.file_count}</span>
									</div>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="h-7 w-7 text-destructive hover:text-destructive"
										onClick={() =>
											confirm(t("storage.files.deleteTagConfirm", { name: tag.name }), () =>
												deleteMutation.mutate(tag.id),
											)
										}
									>
										<Trash2 className="h-3.5 w-3.5" />
									</Button>
								</div>
							))
						)}
					</div>
				</div>
			</Modal>
			<ConfirmDialog />
		</>
	);
}

export function BindFileTagsDialog({
	open,
	onOpenChange,
	fileIds,
	initialTagIds,
	tags,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	fileIds: number[];
	initialTagIds: number[];
	tags: StorageTag[];
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);

	useEffect(() => {
		if (open) setSelectedTagIds(initialTagIds);
	}, [open, initialTagIds]);

	const toggleTag = (id: number) => {
		setSelectedTagIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
	};

	const mutation = useMutation({
		mutationFn: () => bindFileTags({ file_ids: fileIds, tag_ids: selectedTagIds, mode: "replace" }),
		onSuccess: () => {
			toast.success(t("storage.common.operationSuccess"));
			onOpenChange(false);
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="sm">
			<div className="space-y-4">
				<h3 className="text-base font-semibold">{t("storage.files.bindTags")}</h3>
				<div className="flex flex-wrap gap-2 min-h-[60px]">
					{tags.length === 0 ? (
						<span className="text-xs text-muted-foreground">{t("storage.files.noTags")}</span>
					) : (
						tags.map((tag) => {
							const active = selectedTagIds.includes(tag.id);
							return (
								<button
									key={tag.id}
									type="button"
									onClick={() => toggleTag(tag.id)}
									className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs ${getTagClass(tag.color)} ${
										active ? "ring-2 ring-foreground font-medium" : "opacity-65 hover:opacity-100"
									}`}
								>
									{active ? <Check className="h-3 w-3" /> : null}
									{tag.name}
								</button>
							);
						})
					)}
				</div>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{t("common.cancel")}
					</Button>
					<Button type="button" disabled={fileIds.length === 0 || mutation.isPending} onClick={() => mutation.mutate()}>
						{t("common.save")}
					</Button>
				</div>
			</div>
		</Modal>
	);
}

export function FileDetailDialog({
	open,
	onOpenChange,
	file,
	onSuccess,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	file: StorageFileItem | null;
	onSuccess: () => void;
}) {
	const { t } = useI18n();
	const [visibility, setVisibility] = useState<FileVisibility>("private");

	useEffect(() => {
		if (open && file) setVisibility(file.visibility);
	}, [open, file]);

	const visMutation = useMutation({
		mutationFn: (nextVis: FileVisibility) => updateFileVisibility({ ids: [file?.id ?? 0], visibility: nextVis }),
		onSuccess: () => {
			toast.success(t("storage.common.updateSuccess"));
			onSuccess();
		},
		onError: (err: Error) => toast.error(err.message),
	});

	const handleCopyUrl = async () => {
		if (!file) return;
		const res = await getFileAccessUrl(file.id, false);
		const full = res.url.startsWith("http") ? res.url : `${window.location.origin}${res.url}`;
		await navigator.clipboard.writeText(full);
		toast.success(t("storage.files.linkCopied"));
	};

	if (!file) return null;

	return (
		<Modal isOpen={open} onClose={() => onOpenChange(false)} modalSize="lg">
			<div className="space-y-4">
				<div className="flex items-center justify-between gap-2">
					<h3 className="text-base font-semibold truncate">{t("storage.files.details")}</h3>
					<Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => onOpenChange(false)}>
						<X className="h-4 w-4" />
					</Button>
				</div>

				<div className="space-y-2.5 text-xs">
					<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.fileName")}</span>
						<span className="col-span-2 font-medium break-all">{file.name}</span>
					</div>
					<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.size")}</span>
						<span className="col-span-2 tabular-nums">
							{formatBytes(file.size)} ({file.size} {t("storage.common.bytes")})
						</span>
					</div>
					<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.channel")}</span>
						<span className="col-span-2 flex items-center gap-1.5">
							<Badge variant="outline">{file.config_name}</Badge>
							<span className="text-muted-foreground font-mono uppercase">{file.driver}</span>
						</span>
					</div>
					{file.bucket ? (
						<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
							<span className="text-muted-foreground">{t("storage.files.bucket")}</span>
							<span className="col-span-2 font-mono">{file.bucket}</span>
						</div>
					) : null}
					<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.objectKey")}</span>
						<span className="col-span-2 font-mono break-all text-muted-foreground">{file.object_key}</span>
					</div>
					<div className="grid grid-cols-3 gap-2 py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.sha256")}</span>
						<span className="col-span-2 font-mono break-all text-muted-foreground">{file.sha256 || "-"}</span>
					</div>
					<div className="grid grid-cols-3 gap-2 items-center py-1.5 border-b border-border/60">
						<span className="text-muted-foreground">{t("storage.files.visibility")}</span>
						<div className="col-span-2">
							<Select
								value={visibility}
								onValueChange={(v) => {
									const nextVis = v as FileVisibility;
									setVisibility(nextVis);
									visMutation.mutate(nextVis);
								}}
							>
								<SelectTrigger className="h-8 w-48">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="private">{t("storage.files.visPrivate")}</SelectItem>
									<SelectItem value="dept">{t("storage.files.visDept")}</SelectItem>
									<SelectItem value="public">{t("storage.files.visPublic")}</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>
				</div>

				<div className="flex justify-end gap-2 pt-2">
					<Button type="button" variant="outline" size="sm" onClick={() => void handleCopyUrl()}>
						<Copy className="h-3.5 w-3.5 mr-1.5" />
						{t("storage.files.copyLink")}
					</Button>
					<Button type="button" size="sm" onClick={() => onOpenChange(false)}>
						{t("common.confirm")}
					</Button>
				</div>
			</div>
		</Modal>
	);
}
