import { useEffect, useId, useRef, useState } from "react";
import { AvatarStateOverlay, BloubFlatRig } from "./BloubFlatRig";
import { getSharedWebGLPlushEngine } from "./plush-engine";
import { resolveEyeColor } from "./presets";
import type { AvatarExpression, AvatarRenderState, AvatarShape, AvatarState } from "./types";

interface BloubPlushRigProps {
	state: AvatarRenderState;
	size: number;
	shape: AvatarShape;
	color: string;
	expression: AvatarExpression;
	stateType: AvatarState;
	animTime: number;
	alt?: string;
}

/**
 * Bloub 毛绒玩具角色渲染器（WebGL 绒毛着色器 + SVG 状态特效叠加）。
 * 极端无 WebGL 环境下自动平滑降级为 BloubFlatRig。
 */
export function BloubPlushRig({
	state,
	size,
	shape,
	color,
	expression,
	stateType,
	animTime,
	alt = "Zev Plush Avatar",
}: BloubPlushRigProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const uid = useId();
	const [fallback, setFallback] = useState(false);

	useEffect(() => {
		if (fallback) return;
		const canvas = canvasRef.current;
		if (!canvas) return;

		const engine = getSharedWebGLPlushEngine();
		if (!engine) {
			setFallback(true);
			return;
		}

		const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
		const eyeColor = resolveEyeColor(color);
		const ok = engine.renderToCanvas(canvas, size * dpr, {
			shape,
			color,
			eyeColor,
			expression,
			stateType,
			state,
			animTime,
		});
		if (!ok) {
			setFallback(true);
		}
	}, [fallback, size, shape, color, expression, stateType, state, animTime]);

	if (fallback) {
		return (
			<BloubFlatRig
				state={state}
				size={size}
				shape={shape}
				color={color}
				expression={expression}
				stateType={stateType}
				animTime={animTime}
				alt={alt}
			/>
		);
	}

	const isExclaim = stateType === "exclaim";
	const hasOverlay =
		stateType !== "idle" &&
		stateType !== "wide" &&
		stateType !== "wink" &&
		stateType !== "egg" &&
		stateType !== "hexagon";

	return (
		<div className="relative h-full w-full select-none">
			{!isExclaim ? (
				<canvas ref={canvasRef} role="img" aria-label={alt} className="block h-full w-full select-none" />
			) : null}
			{hasOverlay ? (
				<svg
					viewBox="0 0 120 120"
					fill="none"
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
				>
					<AvatarStateOverlay stateType={stateType} color={color} animTime={animTime} uid={uid} material="plush" />
				</svg>
			) : null}
		</div>
	);
}
