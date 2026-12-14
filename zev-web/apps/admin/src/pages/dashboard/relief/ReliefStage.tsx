import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { useTheme } from "next-themes";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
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
	const stageSizeRef = useRef({ width: 1200, height: 680 });
	const pinSizeCacheRef = useRef<Partial<Record<ReliefNodeId, { bw: number; bh: number }>>>({});
	const pinStyleCacheRef = useRef<Partial<Record<ReliefNodeId, { visible: boolean; tx: number; ty: number }>>>({});
	const pinObserverRef = useRef<ResizeObserver | null>(null);
	const pinIdByElRef = useRef<WeakMap<Element, ReliefNodeId>>(new WeakMap());

	const shouldUse3D = !reduce && webGlCapable && !glUnavailable;

	// 使用 ResizeObserver 缓存舞台与铭牌尺寸，避免在 rAF 循环内交替读写 DOM 触发布局抖动
	useEffect(() => {
		const container = containerRef.current;
		if (container) {
			stageSizeRef.current = {
				width: container.clientWidth || 1200,
				height: container.clientHeight || 680,
			};
		}

		if (typeof ResizeObserver === "undefined") return;

		const stageObserver = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) return;
			const w = entry.contentRect.width;
			const h = entry.contentRect.height;
			if (w > 0 && h > 0) {
				stageSizeRef.current = { width: w, height: h };
			}
		});
		if (container) {
			stageObserver.observe(container);
		}

		const pinObserver = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const id = pinIdByElRef.current.get(entry.target);
				if (!id) continue;
				const box = entry.borderBoxSize?.[0];
				const el = entry.target as HTMLElement;
				const bw = box ? box.inlineSize : el.offsetWidth;
				const bh = box ? box.blockSize : el.offsetHeight;
				if (bw > 0 && bh > 0) {
					pinSizeCacheRef.current[id] = { bw, bh };
				}
			}
		});
		pinObserverRef.current = pinObserver;

		for (const [id, el] of Object.entries(pinRefs.current) as Array<[ReliefNodeId, HTMLButtonElement | null]>) {
			if (!el) continue;
			pinIdByElRef.current.set(el, id);
			pinObserver.observe(el);
		}

		return () => {
			stageObserver.disconnect();
			pinObserver.disconnect();
			pinObserverRef.current = null;
		};
	}, []);

	// 切换至投影定位模式时清空样式缓存，确保首帧立即同步坐标
	useEffect(() => {
		if (shouldUse3D && isReady) {
			pinStyleCacheRef.current = {};
		}
	}, [shouldUse3D, isReady]);

	const registerPinRef = useCallback((id: ReliefNodeId, el: HTMLButtonElement | null) => {
		const prevEl = pinRefs.current[id];
		if (prevEl && prevEl !== el) {
			pinObserverRef.current?.unobserve(prevEl);
			delete pinStyleCacheRef.current[id];
		}
		pinRefs.current[id] = el;
		if (el) {
			pinIdByElRef.current.set(el, id);
			pinObserverRef.current?.observe(el);
			if (!pinSizeCacheRef.current[id]) {
				pinSizeCacheRef.current[id] = {
					bw: el.offsetWidth || 136,
					bh: el.offsetHeight || 28,
				};
			}
		}
	}, []);

	// 每帧执行安全区边界裁剪 + 3 轮轻量防碰撞推开，仅读取缓存尺寸并按需批量写 DOM，彻底消除 Forced Reflow
	const handleProjectPins = useCallback((pins: ProjectedNodePin[]) => {
		const { width: stageW, height: stageH } = stageSizeRef.current;
		const isDesktopHud = stageW >= 1280;

		interface LabelBox {
			id: ReliefNodeId;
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
			const prevStyle = pinStyleCacheRef.current[pin.id];
			if (!pin.visible) {
				if (prevStyle?.visible !== false) {
					el.style.visibility = "hidden";
					pinStyleCacheRef.current[pin.id] = {
						visible: false,
						tx: prevStyle?.tx ?? 0,
						ty: prevStyle?.ty ?? 0,
					};
				}
				continue;
			}
			const cachedSize = pinSizeCacheRef.current[pin.id];
			const bw = cachedSize?.bw || 136;
			const bh = cachedSize?.bh || 28;
			const leftGuard = (isDesktopHud ? 344 : 14) + bw * 0.5;
			const rightGuard = (isDesktopHud ? stageW - 404 : stageW - 14) - bw * 0.5;
			const safeRight = Math.max(leftGuard, rightGuard);
			const cx = Math.max(leftGuard, Math.min(safeRight, pin.x));
			const cy = Math.max(28, Math.min(stageH - 84, pin.y - 24));
			boxes.push({ id: pin.id, el, cx, cy, bw, bh });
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
						a.cy = Math.max(26, Math.min(stageH - 84, a.cy + pushY));
						b.cy = Math.max(26, Math.min(stageH - 84, b.cy - pushY));
					}
				}
			}
		}

		for (const box of boxes) {
			const tx = Number((box.cx - box.bw * 0.5).toFixed(1));
			const ty = Number((box.cy - box.bh * 0.5).toFixed(1));
			const prevStyle = pinStyleCacheRef.current[box.id];
			if (prevStyle?.visible !== true) {
				box.el.style.visibility = "visible";
			}
			if (!prevStyle?.visible || Math.abs(tx - prevStyle.tx) >= 0.1 || Math.abs(ty - prevStyle.ty) >= 0.1) {
				box.el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
			}
			pinStyleCacheRef.current[box.id] = { visible: true, tx, ty };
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
