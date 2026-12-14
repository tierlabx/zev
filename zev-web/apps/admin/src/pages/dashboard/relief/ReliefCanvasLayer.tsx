import { useEffect, useRef } from "react";
import { createReliefScene } from "./three/relief-scene";
import type {
	ProjectedNodePin,
	ReliefLayerState,
	ReliefNodeId,
	ReliefSceneController,
	ReliefStageHandle,
} from "./types";

interface ReliefCanvasLayerProps {
	isDark: boolean;
	isZeroState: boolean;
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	layers: ReliefLayerState;
	onProjectPins: (pins: ProjectedNodePin[]) => void;
	onReady: () => void;
	onUnavailable: () => void;
	onBindControls: (controls: ReliefStageHandle | null) => void;
}

/** 检测浏览器是否支持 WebGL2 / WebGL */
function isWebGLSupported(): boolean {
	if (typeof document === "undefined") return false;
	try {
		const testCanvas = document.createElement("canvas");
		return Boolean(testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"));
	} catch {
		return false;
	}
}

/**
 * 独立懒加载的 Three.js 3D 莫兰迪丝绸浮雕画布组件：
 * 内置 document.visibilitychange + IntersectionObserver 双路自动休眠守卫与 DPR <= 2 性能上限。
 */
export default function ReliefCanvasLayer({
	isDark,
	isZeroState,
	selectedNode,
	hoveredNode,
	layers,
	onProjectPins,
	onReady,
	onUnavailable,
	onBindControls,
}: ReliefCanvasLayerProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const controllerRef = useRef<ReliefSceneController | null>(null);
	const latestPropsRef = useRef({
		isDark,
		isZeroState,
		selectedNode,
		hoveredNode,
		layers,
		onProjectPins,
		onReady,
		onUnavailable,
		onBindControls,
	});
	latestPropsRef.current = {
		isDark,
		isZeroState,
		selectedNode,
		hoveredNode,
		layers,
		onProjectPins,
		onReady,
		onUnavailable,
		onBindControls,
	};

	useEffect(() => {
		const canvas = canvasRef.current;
		const {
			isDark: initialDark,
			isZeroState: initialZero,
			selectedNode: initialSelected,
			hoveredNode: initialHovered,
			layers: initialLayers,
			onReady: notifyReady,
			onUnavailable: notifyUnavailable,
			onBindControls: bindControls,
		} = latestPropsRef.current;

		if (!canvas || !isWebGLSupported()) {
			notifyUnavailable();
			return;
		}

		let controller: ReliefSceneController | null = null;
		let rafId: number | null = null;
		let lastTs = performance.now();
		let isPageVisible = !document.hidden;
		let isInViewport = true;

		try {
			controller = createReliefScene(canvas, initialDark, (pins) => {
				latestPropsRef.current.onProjectPins(pins);
			});
			controllerRef.current = controller;
			controller.setLayers(initialLayers);
			controller.setZeroState(initialZero);
			controller.setSelectedNode(initialSelected);
			controller.setHoveredNode(initialHovered);
			controller.render();
			bindControls({
				zoomBy: (delta) => controller?.zoomBy(delta),
				resetCamera: () => controller?.resetCamera(),
				triggerPulse: (nodeId, channel) => controller?.triggerPulse(nodeId, channel),
			});
			notifyReady();
		} catch {
			notifyUnavailable();
			return;
		}

		const stopLoop = () => {
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
				rafId = null;
			}
		};

		const tick = (now: number) => {
			rafId = null;
			if (!controller || !isPageVisible || !isInViewport) return;
			const dt = (now - lastTs) / 1000;
			lastTs = now;
			controller.step(dt);
			controller.render();
			rafId = requestAnimationFrame(tick);
		};

		const ensureLoop = () => {
			if (rafId === null && isPageVisible && isInViewport && controller) {
				lastTs = performance.now();
				rafId = requestAnimationFrame(tick);
			}
		};

		const handleVisibilityChange = () => {
			isPageVisible = !document.hidden;
			if (isPageVisible) ensureLoop();
			else stopLoop();
		};
		document.addEventListener("visibilitychange", handleVisibilityChange);

		const intersectionObserver = new IntersectionObserver(
			(entries) => {
				isInViewport = entries[0]?.isIntersecting ?? true;
				if (isInViewport) ensureLoop();
				else stopLoop();
			},
			{ threshold: 0.05 },
		);
		intersectionObserver.observe(canvas);

		const handleContextLost = (event: Event) => {
			event.preventDefault();
			stopLoop();
			latestPropsRef.current.onUnavailable();
		};
		canvas.addEventListener("webglcontextlost", handleContextLost);

		const resizeObserver = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (entry && controller) {
				controller.resize(entry.contentRect.width, entry.contentRect.height);
				controller.render();
			}
		});
		resizeObserver.observe(canvas);

		// 拖拽旋转 + 轻柔鼠标微视差
		let dragging = false;
		let lastX = 0;
		let lastY = 0;

		const handlePointerDown = (event: PointerEvent) => {
			if (event.button !== 0) return;
			dragging = true;
			lastX = event.clientX;
			lastY = event.clientY;
			canvas.setPointerCapture(event.pointerId);
		};

		const handlePointerMove = (event: PointerEvent) => {
			if (!controller) return;
			const rect = canvas.getBoundingClientRect();
			if (rect.width > 0 && rect.height > 0) {
				const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
				const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
				controller.setParallax(nx, ny);
			}
			if (!dragging) return;
			const dx = event.clientX - lastX;
			const dy = event.clientY - lastY;
			lastX = event.clientX;
			lastY = event.clientY;
			controller.orbitBy(dx, dy);
		};

		const handlePointerUp = (event: PointerEvent) => {
			if (!dragging) return;
			dragging = false;
			if (canvas.hasPointerCapture(event.pointerId)) {
				canvas.releasePointerCapture(event.pointerId);
			}
		};

		const handlePointerLeave = () => {
			controller?.setParallax(0, 0);
		};

		const handleWheel = (event: WheelEvent) => {
			if (!controller) return;
			event.preventDefault();
			controller.zoomBy(event.deltaY * 0.0045);
		};

		canvas.addEventListener("pointerdown", handlePointerDown);
		canvas.addEventListener("pointermove", handlePointerMove);
		canvas.addEventListener("pointerup", handlePointerUp);
		canvas.addEventListener("pointercancel", handlePointerUp);
		canvas.addEventListener("pointerleave", handlePointerLeave);
		canvas.addEventListener("wheel", handleWheel, { passive: false });

		ensureLoop();

		return () => {
			stopLoop();
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			intersectionObserver.disconnect();
			resizeObserver.disconnect();
			canvas.removeEventListener("webglcontextlost", handleContextLost);
			canvas.removeEventListener("pointerdown", handlePointerDown);
			canvas.removeEventListener("pointermove", handlePointerMove);
			canvas.removeEventListener("pointerup", handlePointerUp);
			canvas.removeEventListener("pointercancel", handlePointerUp);
			canvas.removeEventListener("pointerleave", handlePointerLeave);
			canvas.removeEventListener("wheel", handleWheel);
			latestPropsRef.current.onBindControls(null);
			controllerRef.current = null;
			controller?.dispose();
		};
	}, []);

	useEffect(() => {
		controllerRef.current?.setTheme(isDark);
	}, [isDark]);

	useEffect(() => {
		controllerRef.current?.setZeroState(isZeroState);
	}, [isZeroState]);

	useEffect(() => {
		controllerRef.current?.setSelectedNode(selectedNode);
	}, [selectedNode]);

	useEffect(() => {
		controllerRef.current?.setHoveredNode(hoveredNode);
	}, [hoveredNode]);

	useEffect(() => {
		controllerRef.current?.setLayers(layers);
	}, [layers]);

	return <canvas ref={canvasRef} className="block w-full h-full cursor-grab active:cursor-grabbing touch-none" />;
}
