import request from "../request";
import type {
	FileVisibility,
	StorageFileItem,
	UploadedPartInfo,
	UploadInitResult,
	UploadPartURLsResult,
} from "./types";

export function initMultipartUpload(data: {
	file_name: string;
	file_size: number;
	mime_type?: string;
	file_sha256?: string;
	folder_id?: number;
	config_id?: number;
	chunk_size?: number;
	visibility?: FileVisibility;
	biz_type?: string;
	biz_id?: string;
}): Promise<UploadInitResult> {
	return request.post("/storage/upload/init", data);
}

export function getUploadPartUrls(data: { task_uuid: string; part_numbers: number[] }): Promise<UploadPartURLsResult> {
	return request.post("/storage/upload/part-urls", data);
}

export function uploadLocalPart(
	taskUuid: string,
	partNumber: number,
	blob: Blob,
	options: {
		signal?: AbortSignal;
		onProgress?: (loaded: number, total: number) => void;
	} = {},
): Promise<UploadedPartInfo> {
	return request.put(`/storage/upload/part/${taskUuid}/${partNumber}`, blob, {
		timeout: 300000,
		headers: { "Content-Type": "application/octet-stream" },
		signal: options.signal,
		onUploadProgress: (evt) => {
			if (options.onProgress) {
				options.onProgress(evt.loaded, evt.total ?? blob.size);
			}
		},
	});
}

export function reportUploadedPart(data: {
	task_uuid: string;
	part_number: number;
	etag: string;
	size: number;
}): Promise<void> {
	return request.post("/storage/upload/report-part", data);
}

export function completeMultipartUpload(data: {
	task_uuid: string;
	parts: UploadedPartInfo[];
}): Promise<StorageFileItem> {
	return request.post("/storage/upload/complete", data, { timeout: 120000 });
}

export function abortMultipartUpload(taskUuid: string): Promise<void> {
	return request.post("/storage/upload/abort", { task_uuid: taskUuid });
}

/**
 * 直接向 S3 / RustFS 预签名地址 PUT 分片数据，并读取响应中的 ETag 头
 */
export function uploadPartToS3(
	presignedUrl: string,
	blob: Blob,
	options: {
		signal?: AbortSignal;
		onProgress?: (loaded: number, total: number) => void;
		missingEtagMessage: string;
	},
): Promise<string> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open("PUT", presignedUrl, true);

		const onAbort = () => {
			xhr.abort();
		};
		if (options.signal) {
			if (options.signal.aborted) {
				reject(new DOMException("Aborted", "AbortError"));
				return;
			}
			options.signal.addEventListener("abort", onAbort, { once: true });
		}

		const cleanup = () => {
			if (options.signal) {
				options.signal.removeEventListener("abort", onAbort);
			}
		};

		xhr.upload.onprogress = (evt) => {
			if (evt.lengthComputable && options.onProgress) {
				options.onProgress(evt.loaded, evt.total);
			}
		};

		xhr.onload = () => {
			cleanup();
			if (xhr.status >= 200 && xhr.status < 300) {
				const rawEtag = xhr.getResponseHeader("ETag") || xhr.getResponseHeader("etag") || "";
				const etag = rawEtag.replaceAll('"', "").trim();
				if (!etag) {
					reject(new Error(options.missingEtagMessage));
					return;
				}
				resolve(etag);
			} else {
				reject(new Error(`S3 分片直传失败 (HTTP ${xhr.status})`));
			}
		};

		xhr.onerror = () => {
			cleanup();
			reject(new Error("S3 直传网络异常，请检查外网 Endpoint 连通性及存储桶 CORS 配置"));
		};

		xhr.onabort = () => {
			cleanup();
			reject(new DOMException("Aborted", "AbortError"));
		};

		xhr.send(blob);
	});
}
