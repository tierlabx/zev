import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { forwardRef, lazy, Suspense, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { getThemeWidescreenPosterUrl } from "@/components/theme-deck/palettes";
import type { CraneSceneController, KoiExitMode, ShaderKoiBackgroundHandle } from "./crane-types";

const CraneCanvasLayer = lazy(() => import("./CraneCanvasLayer"));

function detectWebGLCapable(): boolean {
	if (typeof document === "undefined") return false;
	try {
		const canvas = document.createElement("canvas");
		return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
	} catch {
		return false;
	}
}

export interface ShaderCraneBackgroundProps {
	onCanvasReadyChange?: (ready: boolean) => void;
}

/**
 * 基于 img2threejs 单图程序化重建方法打造的「朱砂玄鹤」实时 3D WebGL 登录背景。
 * - 0ms 展示原生高清静帧兜底（无白屏、无跳变）；
 * - WebGL 可用且未开启减动效时异步加载 3D 场景，首帧就绪后平滑溶入；
 * - 暴露与 ShaderKoiBackground 一致的 triggerExit / resetExit 命令式过场句柄。
 */
const ShaderCraneBackground = forwardRef<ShaderKoiBackgroundHandle, ShaderCraneBackgroundProps>(
	function ShaderCraneBackground({ onCanvasReadyChange }, ref) {
		const reduce = useShouldReduceMotion();
		const [webGlCapable] = useState(detectWebGLCapable);
		const [glUnavailable, setGlUnavailable] = useState(false);
		const [isReady, setIsReady] = useState(false);

		const controllerRef = useRef<CraneSceneController | null>(null);
		const pendingExitRef = useRef<{ mode: KoiExitMode; targetBgHex: string } | null>(null);
		const onCanvasReadyChangeRef = useRef(onCanvasReadyChange);
		onCanvasReadyChangeRef.current = onCanvasReadyChange;
		const lastReportedRef = useRef<boolean | null>(null);

		const shouldUse3D = !reduce && webGlCapable && !glUnavailable;

		const notifyReady = useCallback((ready: boolean) => {
			if (lastReportedRef.current === ready) return;
			lastReportedRef.current = ready;
			onCanvasReadyChangeRef.current?.(ready);
		}, []);

		useEffect(() => {
			if (!shouldUse3D) {
				pendingExitRef.current = null;
				setIsReady(false);
				notifyReady(false);
			}
		}, [shouldUse3D, notifyReady]);

		const handleReady = useCallback(() => {
			setIsReady(true);
			notifyReady(true);
		}, [notifyReady]);

		const handleUnavailable = useCallback(() => {
			pendingExitRef.current = null;
			setIsReady(false);
			setGlUnavailable(true);
			notifyReady(false);
		}, [notifyReady]);

		const handleControllerChange = useCallback((controller: CraneSceneController | null) => {
			controllerRef.current = controller;
			if (controller && pendingExitRef.current) {
				const { mode, targetBgHex } = pendingExitRef.current;
				pendingExitRef.current = null;
				controller.triggerExit(mode, targetBgHex);
			}
		}, []);

		useImperativeHandle(
			ref,
			() => ({
				triggerExit: (mode: KoiExitMode, targetBgHex: string) => {
					if (reduce || !shouldUse3D) return;
					if (controllerRef.current) {
						controllerRef.current.triggerExit(mode, targetBgHex);
					} else {
						pendingExitRef.current = { mode, targetBgHex };
					}
				},
				resetExit: () => {
					pendingExitRef.current = null;
					controllerRef.current?.resetExit();
				},
			}),
			[reduce, shouldUse3D],
		);

		return (
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-hidden bg-[#031514] select-none"
			>
				{/* 0ms 静帧兜底（减动效或无 WebGL 时常驻显示） */}
				<img
					src={getThemeWidescreenPosterUrl("crane-ink")}
					alt=""
					decoding="async"
					draggable={false}
					style={{ objectPosition: "30% 50%" }}
					className="h-full w-full object-cover"
				/>

				{shouldUse3D ? (
					<Suspense fallback={null}>
						<CraneCanvasLayer
							isReady={isReady}
							onReady={handleReady}
							onUnavailable={handleUnavailable}
							onControllerChange={handleControllerChange}
						/>
					</Suspense>
				) : null}

				{/* 右侧轻柔暗角压层，保障登录卡片高对比清晰 */}
				<div className="absolute inset-0 bg-gradient-to-r from-transparent via-black/6 to-black/38" />
			</div>
		);
	},
);

export default ShaderCraneBackground;
