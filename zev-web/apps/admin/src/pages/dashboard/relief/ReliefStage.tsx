import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { useTheme } from "next-themes";
import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { StageOverlayPins } from "./panels/StageOverlayPins";
import { StaticTopologyFallback } from "./StaticTopologyFallback";
import type { ProjectedNodePin, ReliefLayerState, ReliefNodeId, ReliefNodeItem, ReliefStageHandle } from "./types";

const ReliefCanvasLayer = lazy(() => import("./ReliefCanvasLayer"));

interface ReliefStageProps {
	nodes: readonly ReliefNodeItem[];
	isZeroState: boolean;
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
 * 3D 莫兰迪丝绸浮雕拓扑主舞台容器：
 * 结合 WebGL 异步分包加载、主题同步、减弱动效降级、安全区裁剪与 3 轮防碰撞投影铭牌定位。
 */
export function ReliefStage({
	nodes,
	isZeroState,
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

	const containerRef = useRef<HTMLDivElement | null>(null);
	const pinRefs = useRef<Partial<Record<ReliefNodeId, HTMLButtonElement | null>>>({});

	const shouldUse3D = !reduce && webGlCapable && !glUnavailable;

	const registerPinRef = useCallback((id: ReliefNodeId, el: HTMLButtonElement | null) => {
		pinRefs.current[id] = el;
	}, []);

	// 每帧执行安全区边界裁剪 + 3 轮轻量防碰撞推开，直接操作 DOM transform 避免触发 React 重渲染
	const handleProjectPins = useCallback((pins: ProjectedNodePin[]) => {
		const container = containerRef.current;
		const stageW = container?.clientWidth || 1200;
		const stageH = container?.clientHeight || 680;
		const isDesktopHud = stageW >= 1280;

		interface LabelBox {
			el: HTMLButtonElement;
			cx: number;
			cy: number;
			bw: number;
			bh: number;
		}

		const boxes: LabelBox[] = [];
		for (const pin of pins) {
			const el = pinRefs.current[pin.id];
			if (!el) continue;
			if (!pin.visible) {
				el.style.visibility = "hidden";
				continue;
			}
			el.style.visibility = "visible";
			const bw = el.offsetWidth || 136;
			const bh = el.offsetHeight || 28;
			const leftGuard = (isDesktopHud ? 374 : 14) + bw * 0.5;
			const rightGuard = (isDesktopHud ? stageW - 412 : stageW - 14) - bw * 0.5;
			const safeRight = Math.max(leftGuard, rightGuard);
			const cx = Math.max(leftGuard, Math.min(safeRight, pin.x));
			const cy = Math.max(28, Math.min(stageH - 64, pin.y - 24));
			boxes.push({ el, cx, cy, bw, bh });
		}

		for (let iter = 0; iter < 3; iter++) {
			for (let i = 0; i < boxes.length; i++) {
				const a = boxes[i];
				if (!a) continue;
				for (let j = i + 1; j < boxes.length; j++) {
					const b = boxes[j];
					if (!b) continue;
					const ox = (a.bw + b.bw) * 0.5 + 10 - Math.abs(a.cx - b.cx);
					const oy = (a.bh + b.bh) * 0.5 + 8 - Math.abs(a.cy - b.cy);
					if (ox > 0 && oy > 0) {
						const pushY = oy * 0.55 * (a.cy <= b.cy ? -1 : 1);
						a.cy = Math.max(26, Math.min(stageH - 64, a.cy + pushY));
						b.cy = Math.max(26, Math.min(stageH - 64, b.cy - pushY));
					}
				}
			}
		}

		for (const box of boxes) {
			box.el.style.transform = `translate3d(${(box.cx - box.bw * 0.5).toFixed(1)}px, ${(box.cy - box.bh * 0.5).toFixed(1)}px, 0)`;
		}
	}, []);

	const handleReady = useCallback(() => {
		setIsReady(true);
	}, []);

	const handleUnavailable = useCallback(() => {
		setGlUnavailable(true);
	}, []);

	return (
		<div ref={containerRef} className="relative w-full h-full overflow-hidden">
			{!shouldUse3D || !isReady ? (
				<StaticTopologyFallback nodes={nodes} layers={layers} isZeroState={isZeroState} />
			) : null}

			{shouldUse3D ? (
				<Suspense fallback={null}>
					<ReliefCanvasLayer
						isDark={isDark}
						isZeroState={isZeroState}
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
				nodes={nodes}
				isZeroState={isZeroState}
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
