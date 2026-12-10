/**
 * 浏览器端轻量化视频封面抽帧工具：
 * - 读取本地 File 的 Blob URL，零网络开销；
 * - 限制最大宽度 480px、输出 WebP（不支持时回退 JPEG），单张约 15–30KB；
 * - 内置 2 秒超时与严格资源释放，遇到 HEVC/MKV 等不支持编码时静默返回 null，绝不阻塞上传；
 * - 内部维护并发度 = 2 的串行队列，批量拖入多个视频时不抢占主线程。
 */

export interface ExtractedVideoThumbnail {
	blob: Blob;
	duration: number;
	ext: ".webp" | ".jpg";
}

const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov", ".m4v", ".ogv", ".ogg"]);
const MAX_THUMB_WIDTH = 480;
const LOCAL_EXTRACT_TIMEOUT_MS = 2500;
const REMOTE_EXTRACT_TIMEOUT_MS = 8000;
const MAX_CONCURRENCY = 2;

let activeCount = 0;
const waitQueue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
	if (activeCount < MAX_CONCURRENCY) {
		activeCount++;
		return Promise.resolve();
	}
	return new Promise((resolve) => {
		waitQueue.push(() => {
			activeCount++;
			resolve();
		});
	});
}

function releaseSlot(): void {
	activeCount = Math.max(0, activeCount - 1);
	const next = waitQueue.shift();
	if (next) next();
}

export function isBrowserExtractableVideo(file: File): boolean {
	if (file.type.toLowerCase().startsWith("video/")) {
		return true;
	}
	const dotIdx = file.name.lastIndexOf(".");
	if (dotIdx < 0) return false;
	return VIDEO_EXTS.has(file.name.slice(dotIdx).toLowerCase());
}

function extractFrameFromSrc(
	src: string,
	options: { isObjectUrl?: boolean; timeoutMs: number },
): Promise<ExtractedVideoThumbnail | null> {
	if (typeof document === "undefined" || typeof URL === "undefined") {
		return Promise.resolve(null);
	}

	return new Promise((resolve) => {
		const video = document.createElement("video");
		video.muted = true;
		video.playsInline = true;
		video.preload = "metadata";
		if (!options.isObjectUrl) {
			// 远程签名链接（如 RustFS/S3）需开启 anonymous 跨域，否则 canvas.toBlob 会因画布污染抛 SecurityError
			video.crossOrigin = "anonymous";
		}

		let settled = false;
		const finish = (result: ExtractedVideoThumbnail | null) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			video.onloadedmetadata = null;
			video.onseeked = null;
			video.onerror = null;
			video.pause();
			video.removeAttribute("src");
			video.load();
			if (options.isObjectUrl) {
				URL.revokeObjectURL(src);
			}
			resolve(result);
		};

		const timer = setTimeout(() => finish(null), options.timeoutMs);

		video.onerror = () => finish(null);

		video.onloadedmetadata = () => {
			const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
			// 避开首帧黑屏：取 min(1s, duration * 0.1)，超短视频取 0
			const targetTime = duration > 0.2 ? Math.min(1, duration * 0.1) : 0;
			try {
				video.currentTime = targetTime;
			} catch {
				finish(null);
			}
		};

		video.onseeked = () => {
			const vw = video.videoWidth;
			const vh = video.videoHeight;
			if (!vw || !vh) {
				finish(null);
				return;
			}
			const scale = vw > MAX_THUMB_WIDTH ? MAX_THUMB_WIDTH / vw : 1;
			const width = Math.max(1, Math.round(vw * scale));
			const height = Math.max(1, Math.round(vh * scale));

			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				finish(null);
				return;
			}
			try {
				ctx.drawImage(video, 0, 0, width, height);
			} catch {
				finish(null);
				return;
			}

			const duration = Number.isFinite(video.duration) && video.duration > 0 ? Number(video.duration.toFixed(2)) : 0;
			try {
				canvas.toBlob(
					(webpBlob) => {
						if (webpBlob && webpBlob.size > 0) {
							finish({ blob: webpBlob, duration, ext: ".webp" });
							return;
						}
						try {
							canvas.toBlob(
								(jpgBlob) => {
									if (jpgBlob && jpgBlob.size > 0) {
										finish({ blob: jpgBlob, duration, ext: ".jpg" });
									} else {
										finish(null);
									}
								},
								"image/jpeg",
								0.82,
							);
						} catch {
							finish(null);
						}
					},
					"image/webp",
					0.82,
				);
			} catch {
				finish(null);
			}
		};

		video.src = src;
	});
}

export async function extractVideoThumbnail(file: File): Promise<ExtractedVideoThumbnail | null> {
	if (!isBrowserExtractableVideo(file)) {
		return null;
	}
	await acquireSlot();
	try {
		const objectUrl = URL.createObjectURL(file);
		return await extractFrameFromSrc(objectUrl, {
			isObjectUrl: true,
			timeoutMs: LOCAL_EXTRACT_TIMEOUT_MS,
		});
	} finally {
		releaseSlot();
	}
}

/**
 * 从可访问的远程/本地受控预览 URL 补抽视频封面（用于历史未带封面的视频自动静默回填）
 */
export async function extractVideoThumbnailFromUrl(url: string): Promise<ExtractedVideoThumbnail | null> {
	if (!url || typeof document === "undefined") {
		return null;
	}
	await acquireSlot();
	try {
		return await extractFrameFromSrc(url, {
			isObjectUrl: false,
			timeoutMs: REMOTE_EXTRACT_TIMEOUT_MS,
		});
	} finally {
		releaseSlot();
	}
}
