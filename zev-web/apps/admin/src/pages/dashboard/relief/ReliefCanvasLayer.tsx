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
 * 独立懒加载的 Three.js 3D 白陶浮雕画布组件，不打入首页主包。
 */
export default function ReliefCanvasLayer({
	isDark,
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
		selectedNode,
		hoveredNode,
		layers,
		onProjectPins,
		onReady,
		onUnavailable,
		onBindControls,
	};

	// 初始化 WebGL 场景与交互监听（通过 latestPropsRef 读取初始值，避免状态变更重建上下文）
	useEffect(() => {
		const canvas = canvasRef.current;
		const {
			isDark: initialDark,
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
		let rafId = 0;
		let lastTs = performance.now();

		try {
			controller = createReliefScene(canvas, initialDark, (pins) => {
				latestPropsRef.current.onProjectPins(pins);
			});
			controllerRef.current = controller;
			controller.setLayers(initialLayers);
			controller.setSelectedNode(initialSelected);
			controller.setHoveredNode(initialHovered);
			controller.render();
			bindControls({
				zoomBy: (delta) => controller?.zoomBy(delta),
				resetCamera: () => controller?.resetCamera(),
			});
			notifyReady();
		} catch {
			notifyUnavailable();
			return;
		}

		const handleContextLost = (event: Event) => {
			event.preventDefault();
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			latestPropsRef.current.onUnavailable();
		};
		canvas.addEventListener("webglcontextlost", handleContextLost);

		const resizeObserver = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (entry && controller) {
				controller.resize(entry.contentRect.width, entry.contentRect.height);
			}
		});
		resizeObserver.observe(canvas);

		// 拖拽旋转沙盘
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
			if (!dragging || !controller) return;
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

		const handleWheel = (event: WheelEvent) => {
			if (!controller) return;
			// 仅当光标直接落在画布空白区缩放，阻止页面滚动抖动
			event.preventDefault();
			controller.zoomBy(event.deltaY * 0.0045);
		};

		canvas.addEventListener("pointerdown", handlePointerDown);
		canvas.addEventListener("pointermove", handlePointerMove);
		canvas.addEventListener("pointerup", handlePointerUp);
		canvas.addEventListener("pointercancel", handlePointerUp);
		canvas.addEventListener("wheel", handleWheel, { passive: false });

		const tick = (now: number) => {
			if (!controller) return;
			const dt = (now - lastTs) / 1000;
			lastTs = now;
			controller.step(dt);
			controller.render();
			rafId = requestAnimationFrame(tick);
		};
		rafId = requestAnimationFrame(tick);

		return () => {
			if (rafId) cancelAnimationFrame(rafId);
			resizeObserver.disconnect();
			canvas.removeEventListener("webglcontextlost", handleContextLost);
			canvas.removeEventListener("pointerdown", handlePointerDown);
			canvas.removeEventListener("pointermove", handlePointerMove);
			canvas.removeEventListener("pointerup", handlePointerUp);
			canvas.removeEventListener("pointercancel", handlePointerUp);
			canvas.removeEventListener("wheel", handleWheel);
			latestPropsRef.current.onBindControls(null);
			controllerRef.current = null;
			controller?.dispose();
		};
	}, []);

	// 亮/暗主题平滑同步
	useEffect(() => {
		controllerRef.current?.setTheme(isDark);
	}, [isDark]);

	// 选中与悬停节点同步
	useEffect(() => {
		controllerRef.current?.setSelectedNode(selectedNode);
	}, [selectedNode]);

	useEffect(() => {
		controllerRef.current?.setHoveredNode(hoveredNode);
	}, [hoveredNode]);

	// 图层开关同步
	useEffect(() => {
		controllerRef.current?.setLayers(layers);
	}, [layers]);

	return <canvas ref={canvasRef} className="block w-full h-full cursor-grab active:cursor-grabbing touch-none" />;
}
