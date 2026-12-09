import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { forwardRef, lazy, Suspense, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { KoiExitMode, KoiPondController, ShaderKoiBackgroundHandle } from "./koi-types";
import { StaticKoiFallback } from "./StaticKoiFallback";

const ShaderCanvasLayer = lazy(() => import("./ShaderCanvasLayer"));

function detectWebGLCapable(): boolean {
	if (typeof document === "undefined") {
		return false;
	}
	try {
		const canvas = document.createElement("canvas");
		return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
	} catch {
		return false;
	}
}

export type { KoiExitMode, ShaderKoiBackgroundHandle };

export interface ShaderKoiBackgroundProps {
	/** 通知外层 WebGL 3D 画布是否就绪（用于非 WebGL 环境自动回退轻柔底色淡切） */
	onCanvasReadyChange?: (ready: boolean) => void;
}

/**
 * 基于 Three.js WebGL 的 3D 黑白锦鲤水池动态登录页背景。
 * - 0ms 立即展示与 3D 池底同曲线的 S 形水墨底（StaticKoiFallback），零白屏、零曲线跳变；
 * - 支持 WebGL 且未开启“减弱动态效果”时按需异步加载 3D 画布，首帧触发双鲤破浪入池；
 * - 暴露 triggerExit / resetExit 命令式句柄以协同登录双态退出过场。
 */
const ShaderKoiBackground = forwardRef<ShaderKoiBackgroundHandle, ShaderKoiBackgroundProps>(
	function ShaderKoiBackground({ onCanvasReadyChange }, ref) {
		const reduce = useShouldReduceMotion();

		const [webGlCapable] = useState(detectWebGLCapable);
		const [glUnavailable, setGlUnavailable] = useState(false);
		const [isReady, setIsReady] = useState(false);

		const controllerRef = useRef<KoiPondController | null>(null);
		const pendingExitRef = useRef<{ mode: KoiExitMode; targetBgHex: string } | null>(null);
		const onCanvasReadyChangeRef = useRef(onCanvasReadyChange);
		onCanvasReadyChangeRef.current = onCanvasReadyChange;
		const lastReportedReadyRef = useRef<boolean | null>(null);

		const shouldUse3D = !reduce && webGlCapable && !glUnavailable;

		const notifyReadyChange = useCallback((ready: boolean) => {
			if (lastReportedReadyRef.current === ready) {
				return;
			}
			lastReportedReadyRef.current = ready;
			onCanvasReadyChangeRef.current?.(ready);
		}, []);

		// 运行中动态关闭 3D（如系统开启 prefers-reduced-motion 或 WebGL 失效）时，同步复位就绪态并通知外层
		useEffect(() => {
			if (!shouldUse3D) {
				pendingExitRef.current = null;
				setIsReady(false);
				notifyReadyChange(false);
			}
		}, [shouldUse3D, notifyReadyChange]);

		const handleReady = useCallback(() => {
			setIsReady(true);
			notifyReadyChange(true);
		}, [notifyReadyChange]);

		const handleUnavailable = useCallback(() => {
			pendingExitRef.current = null;
			setIsReady(false);
			setGlUnavailable(true);
			notifyReadyChange(false);
		}, [notifyReadyChange]);

		const handleControllerChange = useCallback((controller: KoiPondController | null) => {
			controllerRef.current = controller;
			// 若用户在 WebGL 尚在异步加载时即完成鉴权，则就绪瞬间补发退出过场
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
					if (reduce || !shouldUse3D) {
						return;
					}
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
			<div className="absolute inset-0 w-full h-full z-0 overflow-hidden pointer-events-none">
				<StaticKoiFallback />
				{shouldUse3D ? (
					<Suspense fallback={null}>
						<ShaderCanvasLayer
							isReady={isReady}
							onReady={handleReady}
							onUnavailable={handleUnavailable}
							onControllerChange={handleControllerChange}
						/>
					</Suspense>
				) : null}
			</div>
		);
	},
);

export default ShaderKoiBackground;
