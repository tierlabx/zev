import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { useTheme } from "next-themes";
import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { StageOverlayPins } from "./panels/StageOverlayPins";
import { StaticTopologyFallback } from "./StaticTopologyFallback";
import type { ProjectedNodePin, ReliefLayerState, ReliefNodeId, ReliefStageHandle } from "./types";

const ReliefCanvasLayer = lazy(() => import("./ReliefCanvasLayer"));

interface ReliefStageProps {
	selectedNode: ReliefNodeId | null;
	hoveredNode: ReliefNodeId | null;
	layers: ReliefLayerState;
	onSelectNode: (id: ReliefNodeId) => void;
	onHoverNode: (id: ReliefNodeId | null) => void;
	onBindControls: (controls: ReliefStageHandle | null) => void;
}

function detectWebGLCapable(): boolean {
	if (typeof document === "undefined") return false;
	try {
		const canvas = document.createElement("canvas");
		return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
	} catch {
		return false;
	}
}

/**
 * 3D 白陶浮雕拓扑主舞台容器：
 * 结合 WebGL 懒加载、主题实时同步、无动效降级与 60FPS 锐利 DOM 铭牌投影。
 */
export function ReliefStage({
	selectedNode,
	hoveredNode,
	layers,
	onSelectNode,
	onHoverNode,
	onBindControls,
}: ReliefStageProps) {
	const reduce = useShouldReduceMotion();
	const { resolvedTheme } = useTheme();
	const isDark = resolvedTheme === "dark";

	const [webGlCapable] = useState(detectWebGLCapable);
	const [glUnavailable, setGlUnavailable] = useState(false);
	const [isReady, setIsReady] = useState(false);

	const pinRefs = useRef<Partial<Record<ReliefNodeId, HTMLButtonElement | null>>>({});

	const shouldUse3D = !reduce && webGlCapable && !glUnavailable;

	const registerPinRef = useCallback((id: ReliefNodeId, el: HTMLButtonElement | null) => {
		pinRefs.current[id] = el;
	}, []);

	// 每帧直接操作 DOM transform，避免在 requestAnimationFrame 中频繁触发 React 重渲染
	const handleProjectPins = useCallback((pins: ProjectedNodePin[]) => {
		for (const pin of pins) {
			const el = pinRefs.current[pin.id];
			if (!el) continue;
			if (!pin.visible) {
				el.style.visibility = "hidden";
				continue;
			}
			el.style.visibility = "visible";
			el.style.transform = `translate3d(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
		}
	}, []);

	const handleReady = useCallback(() => {
		setIsReady(true);
	}, []);

	const handleUnavailable = useCallback(() => {
		setGlUnavailable(true);
	}, []);

	return (
		<div className="relative w-full h-full overflow-hidden">
			{!shouldUse3D || !isReady ? <StaticTopologyFallback layers={layers} /> : null}

			{shouldUse3D ? (
				<Suspense fallback={null}>
					<ReliefCanvasLayer
						isDark={isDark}
						selectedNode={selectedNode}
						hoveredNode={hoveredNode}
						layers={layers}
						onProjectPins={handleProjectPins}
						onReady={handleReady}
						onUnavailable={handleUnavailable}
						onBindControls={onBindControls}
					/>
				</Suspense>
			) : null}

			<StageOverlayPins
				selectedNode={selectedNode}
				hoveredNode={hoveredNode}
				useProjectedPosition={shouldUse3D && isReady}
				registerPinRef={registerPinRef}
				onSelectNode={onSelectNode}
				onHoverNode={onHoverNode}
			/>
		</div>
	);
}
