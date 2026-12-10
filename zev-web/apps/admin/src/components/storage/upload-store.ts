import { create } from "zustand";
import { queryClient } from "@/api/queryClient";
import {
	abortMultipartUpload,
	checkFileHash,
	completeMultipartUpload,
	type FileVisibility,
	getUploadPartUrls,
	initMultipartUpload,
	reportUploadedPart,
	type StorageFileItem,
	type UploadedPartInfo,
	uploadFile,
	uploadFileThumbnail,
	uploadLocalPart,
	uploadPartToS3,
} from "@/api/storage";
import { t } from "@/i18n";
import { computeFileSHA256 } from "./file-hash";
import { extractVideoThumbnail, isBrowserExtractableVideo } from "./video-thumbnail";

const MULTIPART_THRESHOLD_BYTES = 20 * 1024 * 1024;
const PART_CONCURRENCY = 3;

export type UploadTaskStatus =
	| "queued"
	| "hashing"
	| "uploading"
	| "merging"
	| "paused"
	| "completed"
	| "failed"
	| "canceled";

export interface UploadTaskItem {
	id: string;
	file: File;
	fileName: string;
	fileSize: number;
	folderId: number;
	configId?: number;
	visibility?: FileVisibility;
	bizType?: string;
	bizId?: string;
	status: UploadTaskStatus;
	progress: number;
	uploadedBytes: number;
	speedBps: number;
	resumed: boolean;
	instantMatched: boolean;
	taskUuid?: string;
	totalParts?: number;
	completedParts?: number;
	error?: string;
	resultFile?: StorageFileItem;
	onCompleted?: (file: StorageFileItem) => void;
}

interface EnqueueOptions {
	folderId?: number;
	configId?: number;
	visibility?: FileVisibility;
	bizType?: string;
	bizId?: string;
	onFileUploaded?: (file: StorageFileItem) => void;
}

interface UploadStoreState {
	tasks: UploadTaskItem[];
	minimized: boolean;
	enqueueFiles: (files: FileList | File[], options?: EnqueueOptions) => void;
	pauseTask: (id: string) => void;
	resumeTask: (id: string) => void;
	retryTask: (id: string) => void;
	cancelTask: (id: string) => void;
	clearCompleted: () => void;
	setMinimized: (minimized: boolean) => void;
}

const controllers = new Map<string, AbortController>();

function updateTask(id: string, patch: Partial<UploadTaskItem>) {
	useUploadStore.setState((state) => ({
		tasks: state.tasks.map((item) => (item.id === id ? { ...item, ...patch } : item)),
	}));
}

function invalidateStorageQueries() {
	void queryClient.invalidateQueries({ queryKey: ["storageFiles"] });
	void queryClient.invalidateQueries({ queryKey: ["storageFolders"] });
	void queryClient.invalidateQueries({ queryKey: ["storageConfigs"] });
}

// 上传完成后静默补传视频封面与时长，失败不影响主文件上传结果
function attachVideoThumbnailInBackground(
	taskId: string,
	rawFile: File,
	uploaded: StorageFileItem,
	thumbPromise: Promise<Awaited<ReturnType<typeof extractVideoThumbnail>>> | null,
) {
	if (!thumbPromise || uploaded.thumb_url || uploaded.category !== "video") {
		return;
	}
	void thumbPromise
		.then(async (extracted) => {
			if (!extracted) return;
			const updated = await uploadFileThumbnail(uploaded.id, extracted.blob, extracted.ext, extracted.duration);
			updateTask(taskId, { resultFile: updated });
			void queryClient.invalidateQueries({ queryKey: ["storageFiles"] });
		})
		.catch(() => {
			// 封面抽取或补传失败静默降级至莫兰迪视频占位图标
			void rawFile;
		});
}

async function runUploadTask(taskId: string) {
	const current = useUploadStore.getState().tasks.find((item) => item.id === taskId);
	if (!current || current.status === "canceled" || current.status === "completed") return;

	const abortCtrl = new AbortController();
	controllers.set(taskId, abortCtrl);
	const startedAt = Date.now();

	const calcSpeed = (bytes: number) => {
		const elapsedSec = Math.max((Date.now() - startedAt) / 1000, 0.2);
		return Math.round(bytes / elapsedSec);
	};

	try {
		// 视频文件与哈希计算并行抽帧（内置并发度=2 与 2.5s 超时降级，不阻塞上传）
		const thumbPromise = isBrowserExtractableVideo(current.file) ? extractVideoThumbnail(current.file) : null;

		updateTask(taskId, { status: "hashing", error: undefined, progress: 0 });
		const sha256 = await computeFileSHA256(current.file, {
			signal: abortCtrl.signal,
			onProgress: (pct) => {
				updateTask(taskId, { progress: Math.round(pct * 0.08) });
			},
		});

		// 1. 优先检查哈希秒传
		const hashCheck = await checkFileHash({
			sha256,
			size: current.fileSize,
			file_name: current.fileName,
			mime_type: current.file.type,
			folder_id: current.folderId,
			config_id: current.configId,
			visibility: current.visibility,
			biz_type: current.bizType,
			biz_id: current.bizId,
		});
		if (hashCheck.matched && hashCheck.file) {
			updateTask(taskId, {
				status: "completed",
				progress: 100,
				uploadedBytes: current.fileSize,
				instantMatched: true,
				resultFile: hashCheck.file,
			});
			current.onCompleted?.(hashCheck.file);
			invalidateStorageQueries();
			attachVideoThumbnailInBackground(taskId, current.file, hashCheck.file, thumbPromise);
			return;
		}

		// 2. 小文件直接走标准表单上传（兼容 Local 与 S3，带进度与魔数校验）
		if (current.fileSize <= MULTIPART_THRESHOLD_BYTES) {
			updateTask(taskId, { status: "uploading", progress: 10 });
			const uploaded = await uploadFile(current.file, {
				folderId: current.folderId,
				configId: current.configId,
				visibility: current.visibility,
				bizType: current.bizType,
				bizId: current.bizId,
				signal: abortCtrl.signal,
				onProgress: (loaded, total) => {
					const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 50;
					updateTask(taskId, {
						uploadedBytes: loaded,
						progress: pct,
						speedBps: calcSpeed(loaded),
					});
				},
			});
			updateTask(taskId, {
				status: "completed",
				progress: 100,
				uploadedBytes: current.fileSize,
				resultFile: uploaded,
			});
			current.onCompleted?.(uploaded);
			invalidateStorageQueries();
			attachVideoThumbnailInBackground(taskId, current.file, uploaded, thumbPromise);
			return;
		}

		// 3. 大文件走分片断点续传（S3 预签名并发直传 / Local 并发分片流）
		updateTask(taskId, { status: "uploading", progress: 8 });
		const initRes = await initMultipartUpload({
			file_name: current.fileName,
			file_size: current.fileSize,
			mime_type: current.file.type,
			file_sha256: sha256,
			folder_id: current.folderId,
			config_id: current.configId,
			visibility: current.visibility,
			biz_type: current.bizType,
			biz_id: current.bizId,
		});

		if (initRes.instant_matched && initRes.instant_file) {
			updateTask(taskId, {
				status: "completed",
				progress: 100,
				uploadedBytes: current.fileSize,
				instantMatched: true,
				resultFile: initRes.instant_file,
			});
			current.onCompleted?.(initRes.instant_file);
			invalidateStorageQueries();
			attachVideoThumbnailInBackground(taskId, current.file, initRes.instant_file, thumbPromise);
			return;
		}

		const chunkSize = initRes.chunk_size;
		const totalParts = initRes.total_parts;
		const doneMap = new Map<number, UploadedPartInfo>();
		for (const p of initRes.uploaded_parts ?? []) {
			doneMap.set(p.part_number, p);
		}

		updateTask(taskId, {
			taskUuid: initRes.task_uuid,
			totalParts,
			completedParts: doneMap.size,
			resumed: initRes.resumed,
		});

		const pendingPartNumbers: number[] = [];
		for (let pn = 1; pn <= totalParts; pn++) {
			if (!doneMap.has(pn)) {
				pendingPartNumbers.push(pn);
			}
		}

		const inflightBytes = new Map<number, number>();
		const refreshMultipartProgress = () => {
			let baseBytes = 0;
			for (const p of doneMap.values()) {
				baseBytes += p.size;
			}
			let activeBytes = 0;
			for (const b of inflightBytes.values()) {
				activeBytes += b;
			}
			const totalLoaded = Math.min(current.fileSize, baseBytes + activeBytes);
			const pct = current.fileSize > 0 ? Math.min(98, Math.round((totalLoaded / current.fileSize) * 100)) : 98;
			updateTask(taskId, {
				uploadedBytes: totalLoaded,
				progress: pct,
				completedParts: doneMap.size,
				speedBps: calcSpeed(Math.max(activeBytes, totalLoaded)),
			});
		};
		refreshMultipartProgress();

		// 按 50 片为批次获取上传地址并按并发度执行
		for (let batchStart = 0; batchStart < pendingPartNumbers.length; batchStart += 50) {
			if (abortCtrl.signal.aborted) {
				throw new DOMException("Aborted", "AbortError");
			}
			const batchNums = pendingPartNumbers.slice(batchStart, batchStart + 50);
			const urlsRes = await getUploadPartUrls({
				task_uuid: initRes.task_uuid,
				part_numbers: batchNums,
			});

			let cursor = 0;
			const workers = Array.from({ length: Math.min(PART_CONCURRENCY, urlsRes.parts.length) }, async () => {
				while (cursor < urlsRes.parts.length) {
					if (abortCtrl.signal.aborted) {
						throw new DOMException("Aborted", "AbortError");
					}
					const target = urlsRes.parts[cursor++];
					const start = (target.part_number - 1) * chunkSize;
					const end = Math.min(start + chunkSize, current.fileSize);
					const blob = current.file.slice(start, end);

					if (urlsRes.upload_mode === "local_backend") {
						const partInfo = await uploadLocalPart(initRes.task_uuid, target.part_number, blob, {
							signal: abortCtrl.signal,
							onProgress: (loaded) => {
								inflightBytes.set(target.part_number, loaded);
								refreshMultipartProgress();
							},
						});
						inflightBytes.delete(target.part_number);
						doneMap.set(target.part_number, partInfo);
						refreshMultipartProgress();
					} else {
						const etag = await uploadPartToS3(target.url, blob, {
							signal: abortCtrl.signal,
							missingEtagMessage: t("storage.upload.missingEtagError"),
							onProgress: (loaded) => {
								inflightBytes.set(target.part_number, loaded);
								refreshMultipartProgress();
							},
						});
						inflightBytes.delete(target.part_number);
						const partInfo: UploadedPartInfo = {
							part_number: target.part_number,
							etag,
							size: blob.size,
						};
						await reportUploadedPart({
							task_uuid: initRes.task_uuid,
							part_number: partInfo.part_number,
							etag: partInfo.etag,
							size: partInfo.size,
						});
						doneMap.set(target.part_number, partInfo);
						refreshMultipartProgress();
					}
				}
			});
			await Promise.all(workers);
		}

		updateTask(taskId, { status: "merging", progress: 99 });
		const finalFile = await completeMultipartUpload({
			task_uuid: initRes.task_uuid,
			parts: Array.from(doneMap.values()).sort((a, b) => a.part_number - b.part_number),
		});

		updateTask(taskId, {
			status: "completed",
			progress: 100,
			uploadedBytes: current.fileSize,
			resultFile: finalFile,
		});
		current.onCompleted?.(finalFile);
		invalidateStorageQueries();
		attachVideoThumbnailInBackground(taskId, current.file, finalFile, thumbPromise);
	} catch (err) {
		const latest = useUploadStore.getState().tasks.find((item) => item.id === taskId);
		if (latest?.status === "paused" || latest?.status === "canceled") {
			return;
		}
		if (err instanceof DOMException && err.name === "AbortError") {
			updateTask(taskId, { status: "paused" });
			return;
		}
		const message = err instanceof Error ? err.message : t("storage.upload.failed");
		updateTask(taskId, { status: "failed", error: message });
	} finally {
		controllers.delete(taskId);
	}
}

export const useUploadStore = create<UploadStoreState>((set, get) => ({
	tasks: [],
	minimized: false,

	enqueueFiles: (files, options = {}) => {
		const fileList = Array.from(files);
		if (fileList.length === 0) return;

		const created: UploadTaskItem[] = fileList.map((file) => ({
			id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
			file,
			fileName: file.name,
			fileSize: file.size,
			folderId: options.folderId ?? 0,
			configId: options.configId,
			visibility: options.visibility ?? "private",
			bizType: options.bizType,
			bizId: options.bizId,
			status: "queued",
			progress: 0,
			uploadedBytes: 0,
			speedBps: 0,
			resumed: false,
			instantMatched: false,
			onCompleted: options.onFileUploaded,
		}));

		set((state) => ({
			tasks: [...created, ...state.tasks],
			minimized: false,
		}));

		for (const item of created) {
			void runUploadTask(item.id);
		}
	},

	pauseTask: (id) => {
		updateTask(id, { status: "paused", speedBps: 0 });
		controllers.get(id)?.abort();
	},

	resumeTask: (id) => {
		const task = get().tasks.find((item) => item.id === id);
		if (!task || (task.status !== "paused" && task.status !== "failed")) return;
		void runUploadTask(id);
	},

	retryTask: (id) => {
		const task = get().tasks.find((item) => item.id === id);
		if (task?.status !== "failed") return;
		void runUploadTask(id);
	},

	cancelTask: (id) => {
		const task = get().tasks.find((item) => item.id === id);
		updateTask(id, { status: "canceled", speedBps: 0 });
		controllers.get(id)?.abort();
		if (task?.taskUuid) {
			void abortMultipartUpload(task.taskUuid).catch(() => {});
		}
		set((state) => ({
			tasks: state.tasks.filter((item) => item.id !== id),
		}));
	},

	clearCompleted: () => {
		set((state) => ({
			tasks: state.tasks.filter((item) => item.status !== "completed" && item.status !== "canceled"),
		}));
	},

	setMinimized: (minimized) => set({ minimized }),
}));
