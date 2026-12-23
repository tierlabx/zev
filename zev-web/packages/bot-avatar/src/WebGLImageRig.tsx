import { useEffect, useRef, useState } from "react";
import type { AvatarLayers, AvatarRenderState } from "./types";
import { getSharedWebGLAvatarEngine, type LayerTextureHandle, type WebGLRenderLayers } from "./webgl-engine";

interface WebGLImageRigProps {
	state: AvatarRenderState;
	size: number;
	depth?: number;
	focusX?: number;
	focusY?: number;
	src?: string;
	layers?: AvatarLayers;
	alt?: string;
	/** 当 WebGL 不可用或图片跨域无法上传 GPU 纹理时，通知外层平滑降级为 CSS 3D 渲染 */
	onWebGLFallback?: () => void;
}

function loadCorsImage(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		if (!url.startsWith("data:") && !url.startsWith("blob:")) {
			img.crossOrigin = "anonymous";
		}
		img.decoding = "async";
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error(`Failed to load image for WebGL: ${url}`));
		img.src = url;
	});
}

/**
 * 轻量级 WebGL 2.5D 深度网格图片渲染器。
 * 复用全局离屏 WebGL 上下文，将单图或四层分层图映射到 48×48 球面浮雕网格上，
 * 实现立体转头、多层景深视差与动态 Delta 光照，并自动处理 DPR 清晰度与资源回收。
 */
export function WebGLImageRig({
	state,
	size,
	depth = 0.34,
	focusX = 0.5,
	focusY = 0.46,
	src,
	layers,
	alt = "Avatar",
	onWebGLFallback,
}: WebGLImageRigProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const texturesRef = useRef<WebGLRenderLayers | null>(null);
	const [readyKey, setReadyKey] = useState(0);

	const fallbackRef = useRef(onWebGLFallback);
	fallbackRef.current = onWebGLFallback;

	const faceUrl = layers?.face ?? src;
	const backUrl = layers?.back;
	const eyesUrl = layers?.eyes;
	const hairUrl = layers?.hair;

	// 加载图层图片并上传至共享 WebGL 纹理缓存
	useEffect(() => {
		if (!faceUrl) return;
		const engine = getSharedWebGLAvatarEngine();
		if (!engine) {
			fallbackRef.current?.();
			return;
		}

		let cancelled = false;
		const acquiredUrls: string[] = [];

		const loadAll = async () => {
			try {
				const entries: Array<{ key: keyof WebGLRenderLayers; url: string }> = [{ key: "face", url: faceUrl }];
				if (backUrl) entries.push({ key: "back", url: backUrl });
				if (eyesUrl) entries.push({ key: "eyes", url: eyesUrl });
				if (hairUrl) entries.push({ key: "hair", url: hairUrl });

				const images = await Promise.all(entries.map((item) => loadCorsImage(item.url)));
				if (cancelled) return;

				const currentEngine = getSharedWebGLAvatarEngine();
				if (!currentEngine) {
					fallbackRef.current?.();
					return;
				}

				const loaded: Partial<Record<keyof WebGLRenderLayers, LayerTextureHandle>> = {};
				for (let i = 0; i < entries.length; i += 1) {
					const entry = entries[i];
					const image = images[i];
					if (!entry || !image) continue;
					const handle = currentEngine.acquireTexture(entry.url, image);
					acquiredUrls.push(entry.url);
					loaded[entry.key] = handle;
				}

				if (!loaded.face) {
					fallbackRef.current?.();
					return;
				}

				texturesRef.current = {
					face: loaded.face,
					back: loaded.back,
					eyes: loaded.eyes,
					hair: loaded.hair,
				};
				setReadyKey((k) => k + 1);
			} catch {
				// 图片跨域未开启 CORS 或加载受限：释放已占纹理并降级到 CSS 3D 视差
				for (const url of acquiredUrls) {
					getSharedWebGLAvatarEngine()?.releaseTexture(url);
				}
				acquiredUrls.length = 0;
				if (!cancelled) {
					fallbackRef.current?.();
				}
			}
		};

		void loadAll();

		return () => {
			cancelled = true;
			texturesRef.current = null;
			const currentEngine = getSharedWebGLAvatarEngine();
			for (const url of acquiredUrls) {
				currentEngine?.releaseTexture(url);
			}
		};
	}, [faceUrl, backUrl, eyesUrl, hairUrl]);

	// 根据物理帧状态绘制 WebGL 球面浮雕并 blit 至当前 2D Canvas
	useEffect(() => {
		const canvas = canvasRef.current;
		const loadedLayers = texturesRef.current;
		if (!canvas || !loadedLayers || readyKey === 0) return;

		const engine = getSharedWebGLAvatarEngine();
		if (!engine) {
			fallbackRef.current?.();
			return;
		}

		const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
		const ok = engine.renderToCanvas(canvas, size * dpr, loadedLayers, state, depth, focusX, focusY);
		if (!ok) {
			fallbackRef.current?.();
		}
	}, [state, size, depth, focusX, focusY, readyKey]);

	return (
		<canvas ref={canvasRef} role="img" aria-label={alt} className="block h-full w-full select-none rounded-full" />
	);
}
