import { useEffect, useRef } from "react";
import { createCraneInkScene } from "./crane-scene";
import type { CraneSceneController } from "./crane-types";

interface CraneCanvasLayerProps {
	isReady: boolean;
	onReady: () => void;
	onUnavailable: () => void;
	onControllerChange?: (controller: CraneSceneController | null) => void;
}

function isWebGLSupported(): boolean {
	if (typeof document === "undefined") return false;
	try {
		const test = document.createElement("canvas");
		return Boolean(test.getContext("webgl2") || test.getContext("webgl"));
	} catch {
		return false;
	}
}

/**
 * 独立异步加载的 Three.js 3D「朱砂玄鹤」画布层，避免将 Three.js 静态打入首屏主包。
 * 内置 ResizeObserver 零回流缩放、失焦休眠、切回重置 dt 与 webglcontextlost 优雅降级。
 */
export default function CraneCanvasLayer({
	isReady,
	onReady,
	onUnavailable,
	onControllerChange,
}: CraneCanvasLayerProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const onReadyRef = useRef(onReady);
	const onUnavailableRef = useRef(onUnavailable);
	const onControllerChangeRef = useRef(onControllerChange);
	onReadyRef.current = onReady;
	onUnavailableRef.current = onUnavailable;
	onControllerChangeRef.current = onControllerChange;

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !isWebGLSupported()) {
			onUnavailableRef.current();
			return;
		}

		let controller: CraneSceneController | null = null;
		let rafId = 0;
		let lastTs = performance.now();
		let contextLost = false;

		try {
			controller = createCraneInkScene(canvas);
			controller.step(0.016);
			controller.render();
			onControllerChangeRef.current?.(controller);
			onReadyRef.current();
		} catch {
			onControllerChangeRef.current?.(null);
			onUnavailableRef.current();
			return;
		}

		const stopLoop = () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};

		const tick = (now: number) => {
			if (!controller || contextLost || document.hidden) {
				rafId = 0;
				return;
			}
			const dt = (now - lastTs) / 1000;
			lastTs = now;
			controller.step(dt);
			controller.render();
			rafId = requestAnimationFrame(tick);
		};

		const startLoop = () => {
			if (!controller || contextLost || document.hidden || rafId !== 0) return;
			lastTs = performance.now();
			rafId = requestAnimationFrame(tick);
		};

		const handleVisibility = () => {
			if (document.hidden) stopLoop();
			else startLoop();
		};

		const handleContextLost = (e: Event) => {
			e.preventDefault();
			contextLost = true;
			stopLoop();
			onControllerChangeRef.current?.(null);
			onUnavailableRef.current();
		};

		const handlePointerMove = (e: PointerEvent) => {
			if (!controller) return;
			const target = e.target as HTMLElement | null;
			const overCard = Boolean(target?.closest?.("[data-login-card]"));
			const nx = e.clientX / Math.max(1, window.innerWidth);
			const ny = e.clientY / Math.max(1, window.innerHeight);
			controller.setPointerNormalized(nx, ny, overCard);
		};

		const handlePointerLeave = () => {
			controller?.clearPointer();
		};

		const resizeObserver = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (!controller || !rect || rect.width <= 0 || rect.height <= 0) return;
			controller.resize(rect.width, rect.height);
		});
		resizeObserver.observe(canvas);

		document.addEventListener("visibilitychange", handleVisibility);
		canvas.addEventListener("webglcontextlost", handleContextLost, false);
		window.addEventListener("pointermove", handlePointerMove, { passive: true });
		document.addEventListener("pointerleave", handlePointerLeave);

		startLoop();

		return () => {
			stopLoop();
			resizeObserver.disconnect();
			document.removeEventListener("visibilitychange", handleVisibility);
			canvas.removeEventListener("webglcontextlost", handleContextLost);
			window.removeEventListener("pointermove", handlePointerMove);
			document.removeEventListener("pointerleave", handlePointerLeave);
			onControllerChangeRef.current?.(null);
			controller?.dispose();
		};
	}, []);

	return (
		<canvas
			ref={canvasRef}
			className="absolute inset-0 h-full w-full transition-opacity duration-700 ease-out"
			style={{ opacity: isReady ? 1 : 0 }}
		/>
	);
}
