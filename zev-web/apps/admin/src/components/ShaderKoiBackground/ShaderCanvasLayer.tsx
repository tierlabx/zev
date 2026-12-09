import { useEffect, useRef } from "react";
import { createKoiPondScene } from "./koi-scene";
import type { KoiPondController } from "./koi-types";

interface ShaderCanvasLayerProps {
	isReady: boolean;
	onReady: () => void;
	onUnavailable: () => void;
	onControllerChange?: (controller: KoiPondController | null) => void;
}

/** 检测当前浏览器是否支持 WebGL2 / WebGL 上下文 */
export function isWebGLSupported(): boolean {
	if (typeof document === "undefined") {
		return false;
	}
	try {
		const testCanvas = document.createElement("canvas");
		return Boolean(testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"));
	} catch {
		return false;
	}
}

/**
 * 独立异步加载的 Three.js 3D 黑白锦鲤水池画布层，避免将 Three.js 引擎静态打入首屏主包。
 * 内置 document.visibilitychange 失焦自动休眠与切回重置 lastTs，彻底防止 dt 跳变引起鱼群瞬移。
 */
export default function ShaderCanvasLayer({
	isReady,
	onReady,
	onUnavailable,
	onControllerChange,
}: ShaderCanvasLayerProps) {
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

		let controller: KoiPondController | null = null;
		let rafId = 0;
		let lastTs = performance.now();
		let contextLost = false;

		try {
			controller = createKoiPondScene(canvas);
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
			if (!controller || contextLost || document.hidden || rafId !== 0) {
				return;
			}
			// 切回可见时重置帧计时基准，避免失焦期间累积的超大 dt 导致鱼群瞬移
			lastTs = performance.now();
			rafId = requestAnimationFrame(tick);
		};

		const handleVisibilityChange = () => {
			if (document.hidden) {
				stopLoop();
			} else {
				startLoop();
			}
		};
		document.addEventListener("visibilitychange", handleVisibilityChange);

		const handleContextLost = (event: Event) => {
			event.preventDefault();
			contextLost = true;
			stopLoop();
			onControllerChangeRef.current?.(null);
			onUnavailableRef.current();
		};
		canvas.addEventListener("webglcontextlost", handleContextLost);

		const resizeObserver = new ResizeObserver((entries) => {
			if (!controller) return;
			const entry = entries[0];
			if (entry) {
				controller.resize(entry.contentRect.width, entry.contentRect.height);
			}
		});
		resizeObserver.observe(canvas);

		const updateFromClientPoint = (clientX: number, clientY: number, target: EventTarget | null) => {
			if (!controller) return;
			const rect = canvas.getBoundingClientRect();
			if (rect.width <= 0 || rect.height <= 0) return;
			const nx = (clientX - rect.left) / rect.width;
			const ny = (clientY - rect.top) / rect.height;
			const el = target instanceof Element ? target : null;
			const overCard = Boolean(el?.closest("[data-login-card]"));
			controller.setPointerNormalized(nx, ny, overCard);
		};

		const handleMouseMove = (event: MouseEvent) => {
			updateFromClientPoint(event.clientX, event.clientY, event.target);
		};

		const handlePointerDown = (event: PointerEvent) => {
			if (!controller) return;
			const el = event.target instanceof Element ? event.target : null;
			if (el?.closest("[data-login-card]")) return;
			const rect = canvas.getBoundingClientRect();
			if (rect.width <= 0 || rect.height <= 0) return;
			const nx = (event.clientX - rect.left) / rect.width;
			const ny = (event.clientY - rect.top) / rect.height;
			controller.setPointerNormalized(nx, ny, false);
			controller.triggerRipple(nx, ny, 0.92);
		};

		const handleTouchMove = (event: TouchEvent) => {
			const touch = event.touches[0];
			if (touch) {
				updateFromClientPoint(touch.clientX, touch.clientY, event.target);
			}
		};

		const handleMouseLeave = () => {
			controller?.clearPointer();
		};

		window.addEventListener("mousemove", handleMouseMove, { passive: true });
		window.addEventListener("pointerdown", handlePointerDown, { passive: true });
		window.addEventListener("touchmove", handleTouchMove, { passive: true });
		document.addEventListener("mouseleave", handleMouseLeave);

		if (!document.hidden) {
			startLoop();
		}

		return () => {
			stopLoop();
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("pointerdown", handlePointerDown);
			window.removeEventListener("touchmove", handleTouchMove);
			document.removeEventListener("mouseleave", handleMouseLeave);
			canvas.removeEventListener("webglcontextlost", handleContextLost);
			resizeObserver.disconnect();
			onControllerChangeRef.current?.(null);
			controller?.dispose();
			controller = null;
		};
	}, []);

	return (
		<canvas
			ref={canvasRef}
			className={`absolute inset-0 w-full h-full block transition-opacity duration-200 ${isReady ? "opacity-100" : "opacity-0"}`}
		/>
	);
}
