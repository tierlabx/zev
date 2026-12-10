import request from "../request";
import type {
	FileAccessURLResult,
	FileCategory,
	FileCheckHashResult,
	FileVisibility,
	PageResult,
	StorageFileItem,
} from "./types";

export interface FileListQuery {
	page: number;
	pageSize: number;
	folderId?: number;
	keyword?: string;
	category?: FileCategory | "all";
	tagIds?: string;
	configId?: number;
	visibility?: FileVisibility | "all";
	bizType?: string;
	onlyTrashed?: boolean;
	sortBy?: "created_at" | "size" | "name";
	sortOrder?: "asc" | "desc";
}

export function getFileList(params: FileListQuery): Promise<PageResult<StorageFileItem>> {
	return request.get("/storage/file/list", { params });
}

export function checkFileHash(data: {
	sha256: string;
	size: number;
	file_name: string;
	mime_type?: string;
	folder_id?: number;
	config_id?: number;
	visibility?: FileVisibility;
	biz_type?: string;
	biz_id?: string;
}): Promise<FileCheckHashResult> {
	return request.post("/storage/file/check-hash", data);
}

export function uploadFile(
	file: File,
	options: {
		folderId?: number;
		configId?: number;
		visibility?: FileVisibility;
		bizType?: string;
		bizId?: string;
		signal?: AbortSignal;
		onProgress?: (loaded: number, total: number) => void;
	} = {},
): Promise<StorageFileItem> {
	const formData = new FormData();
	formData.append("file", file);
	if (options.folderId !== undefined) formData.append("folderId", String(options.folderId));
	if (options.configId !== undefined && options.configId > 0) formData.append("configId", String(options.configId));
	if (options.visibility) formData.append("visibility", options.visibility);
	if (options.bizType) formData.append("bizType", options.bizType);
	if (options.bizId) formData.append("bizId", options.bizId);

	return request.post("/storage/file/upload", formData, {
		timeout: 300000,
		signal: options.signal,
		onUploadProgress: (evt) => {
			if (options.onProgress && evt.total) {
				options.onProgress(evt.loaded, evt.total);
			}
		},
	});
}

export function getFileAccessUrl(id: number, download = false): Promise<FileAccessURLResult> {
	return request.get(`/storage/file/url/${id}`, { params: { download } });
}

export function uploadFileThumbnail(
	id: number,
	blob: Blob,
	ext: ".webp" | ".jpg" = ".webp",
	duration = 0,
): Promise<StorageFileItem> {
	const formData = new FormData();
	formData.append("thumbnail", blob, `thumb${ext}`);
	if (duration > 0) {
		formData.append("duration", String(duration));
	}
	return request.post(`/storage/file/thumbnail/${id}`, formData, {
		timeout: 30000,
	});
}

export function renameFile(data: { id: number; name: string }): Promise<void> {
	return request.put("/storage/file/rename", data);
}

export function moveFiles(data: { ids: number[]; folder_id: number }): Promise<void> {
	return request.put("/storage/file/move", data);
}

export function updateFileVisibility(data: { ids: number[]; visibility: FileVisibility }): Promise<void> {
	return request.put("/storage/file/visibility", data);
}

export function deleteFiles(ids: number[]): Promise<void> {
	return request.post("/storage/file/delete", { ids });
}

export function restoreFiles(ids: number[]): Promise<void> {
	return request.post("/storage/file/restore", { ids });
}

export function permanentDeleteFiles(ids: number[]): Promise<void> {
	return request.post("/storage/file/permanent", { ids });
}

export function emptyTrash(): Promise<void> {
	return request.post("/storage/file/empty-trash");
}
