import { useId } from "react";
import { clamp, EXPRESSION_PRESETS } from "./physics";
import { resolveEyeColor } from "./presets";
import { SHAPE_PATHS } from "./shapes";
import type { AvatarExpression, AvatarRenderState, AvatarShape, AvatarState } from "./types";

interface StateOverlayProps {
	stateType: AvatarState;
	color: string;
	animTime: number;
	uid: string;
}

/** 轻量级 SVG 状态特效层（扁平与毛绒双材质共用） */
export function AvatarStateOverlay({ stateType, color, animTime, uid }: StateOverlayProps) {
	if (stateType === "idle" || stateType === "wide" || stateType === "wink") {
		return null;
	}

	if (stateType === "thinking") {
		const dots = [-12, 0, 12];
		return (
			<g>
				{dots.map((dx, i) => {
					const wave = Math.sin(animTime * 4.5 - i * 0.75);
					const dy = -Math.max(0, wave) * 4.5;
					const alpha = 0.55 + Math.max(0, wave) * 0.45;
					return <circle key={dx} cx={60 + dx} cy={14 + dy} r="3.4" fill={color} opacity={alpha} />;
				})}
			</g>
		);
	}

	if (stateType === "notify") {
		const pulse = 0.5 + 0.5 * Math.sin(animTime * 3.8);
		return (
			<g>
				<circle cx="94" cy="26" r={10 + pulse * 4} fill="#627D98" opacity={0.22 * (1 - pulse * 0.5)} />
				<circle cx="94" cy="26" r="7.5" fill="#627D98" stroke="#FAFBFD" strokeWidth="2.5" />
			</g>
		);
	}

	if (stateType === "alert") {
		const sway = Math.sin(animTime * 7) * 5;
		return (
			<g transform={`translate(93, 25) rotate(${10 + sway})`}>
				<rect x="-4" y="-11" width="8" height="14" rx="4" fill="#B26A6A" />
				<circle cx="0" cy="8.5" r="3.8" fill="#B26A6A" />
			</g>
		);
	}

	if (stateType === "sleep") {
		const float1 = (animTime * 0.45) % 1;
		const float2 = (animTime * 0.45 + 0.5) % 1;
		return (
			<g fill={color} fontFamily="var(--font-sans, sans-serif)" fontWeight="700">
				<text x={82 + float1 * 8} y={34 - float1 * 14} fontSize="12" opacity={Math.sin(float1 * Math.PI) * 0.85}>
					z
				</text>
				<text x={92 + float2 * 10} y={24 - float2 * 14} fontSize="15" opacity={Math.sin(float2 * Math.PI) * 0.9}>
					Z
				</text>
			</g>
		);
	}

	if (stateType === "orbit") {
		const a1 = animTime * 1.9;
		const a2 = animTime * 1.45 + 2.1;
		const a3 = -animTime * 1.65 + 4.2;
		const p1x = 60 + Math.cos(a1) * 49;
		const p1y = 60 + Math.sin(a1) * 18;
		const p2x = 60 + Math.cos(a2) * 49;
		const p2y = 60 + Math.sin(a2) * 18;
		const p3x = 60 + Math.cos(a3) * 48;
		const p3y = 60 + Math.sin(a3) * 16;
		return (
			<g fill="none">
				<g transform="rotate(-22 60 60)">
					<ellipse cx="60" cy="60" rx="49" ry="18" stroke="#627D98" strokeWidth="2.1" opacity="0.72" />
					<circle cx={p1x} cy={p1y} r="3.4" fill="#627D98" />
				</g>
				<g transform="rotate(34 60 60)">
					<ellipse cx="60" cy="60" rx="49" ry="18" stroke="#7F7796" strokeWidth="2" opacity="0.65" />
					<circle cx={p2x} cy={p2y} r="3" fill="#7F7796" />
				</g>
				<g transform="rotate(86 60 60)">
					<ellipse cx="60" cy="60" rx="48" ry="16" stroke="#62877B" strokeWidth="1.8" opacity="0.58" />
					<circle cx={p3x} cy={p3y} r="2.8" fill="#62877B" />
				</g>
			</g>
		);
	}

	if (stateType === "swirl") {
		const spin = animTime * 18;
		const gradIdA = `bloub-swirl-a-${uid}`;
		const gradIdB = `bloub-swirl-b-${uid}`;
		return (
			<g>
				<defs>
					<linearGradient id={gradIdA} x1="0%" y1="0%" x2="100%" y2="100%">
						<stop offset="0%" stopColor="#52B788" />
						<stop offset="50%" stopColor="#5B8DEF" />
						<stop offset="100%" stopColor="#B26A6A" />
					</linearGradient>
					<linearGradient id={gradIdB} x1="100%" y1="0%" x2="0%" y2="100%">
						<stop offset="0%" stopColor="#C8A96A" />
						<stop offset="50%" stopColor="#62877B" />
						<stop offset="100%" stopColor="#7F7796" />
					</linearGradient>
				</defs>
				<g transform={`rotate(${-24 + Math.sin(animTime * 0.8) * 6} 60 60)`}>
					<ellipse
						cx="60"
						cy="60"
						rx="51"
						ry="19"
						fill="none"
						stroke={`url(#${gradIdA})`}
						strokeWidth="2.8"
						strokeDasharray="110 38"
						strokeDashoffset={-spin}
						strokeLinecap="round"
						opacity="0.9"
					/>
				</g>
				<g transform={`rotate(${42 - Math.cos(animTime * 0.65) * 8} 60 60)`}>
					<ellipse
						cx="60"
						cy="60"
						rx="50"
						ry="21"
						fill="none"
						stroke={`url(#${gradIdB})`}
						strokeWidth="2.5"
						strokeDasharray="96 48"
						strokeDashoffset={spin * 1.15}
						strokeLinecap="round"
						opacity="0.86"
					/>
				</g>
			</g>
		);
	}

	if (stateType === "burst") {
		const rays = [0, 45, 90, 135, 180, 225, 270, 315];
		const phase = (animTime * 0.9) % 1;
		const dist = 42 + phase * 11;
		const alpha = Math.sin(phase * Math.PI) * 0.9;
		return (
			<g>
				{rays.map((deg, idx) => {
					const rad = (deg * Math.PI) / 180;
					const x = 60 + Math.cos(rad) * dist;
					const y = 60 + Math.sin(rad) * dist;
					return (
						<circle
							key={deg}
							cx={x}
							cy={y}
							r={idx % 2 === 0 ? 3.2 : 2.1}
							fill={idx % 2 === 0 ? color : "#9C8F7E"}
							opacity={alpha}
						/>
					);
				})}
			</g>
		);
	}

	if (stateType === "comet") {
		const angle = (animTime * 1.8) % (Math.PI * 2);
		const cx = 60 + Math.cos(angle) * 47;
		const cy = 60 + Math.sin(angle) * 47;
		const trailX = 60 + Math.cos(angle - 0.52) * 47;
		const trailY = 60 + Math.sin(angle - 0.52) * 47;
		const midX = 60 + Math.cos(angle - 0.26) * 51;
		const midY = 60 + Math.sin(angle - 0.26) * 51;
		return (
			<g>
				<path
					d={`M ${trailX} ${trailY} Q ${midX} ${midY} ${cx} ${cy}`}
					fill="none"
					stroke="#9C8F7E"
					strokeWidth="3.2"
					strokeLinecap="round"
					opacity="0.72"
				/>
				<circle cx={cx} cy={cy} r="4.5" fill={color} stroke="#FAFBFD" strokeWidth="1.5" />
			</g>
		);
	}

	return null;
}

interface BloubFlatRigProps {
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
 * 对标 Bloub 的扁平矢量动态角色渲染器。
 * 支持 14 种几何形状、自适应对比度极简双胶囊眼、8 种表情与 11 种状态动效。
 */
export function BloubFlatRig({
	state,
	size,
	shape,
	color,
	expression,
	stateType,
	animTime,
	alt = "Zev Bot Avatar",
}: BloubFlatRigProps) {
	const uid = useId();
	const bodyGradId = `bloub-body-${uid}`;
	const shadeGradId = `bloub-shade-${uid}`;
	const bodyPath = SHAPE_PATHS[shape] ?? SHAPE_PATHS.squircle;
	const eyeColor = resolveEyeColor(color);
	const exprPreset = EXPRESSION_PRESETS[expression];

	const yawNorm = clamp(state.headYaw / 24, -1, 1);
	const pitchNorm = clamp(state.headPitch / 16, -1, 1);
	const eyeYawNorm = clamp(state.eyeYaw / 24, -1, 1);
	const eyePitchNorm = clamp(state.eyePitch / 16, -1, 1);

	const isWide = stateType === "wide";
	const isSleepState = stateType === "sleep";
	const isWinkState = stateType === "wink";
	const isThinking = stateType === "thinking";

	const rootTx = state.offsetX * 120;
	const rootTy = state.offsetY * 120 + (isSleepState ? Math.sin(animTime * 1.6) * 2.5 : 0);
	const wideScaleX = isWide ? 1.15 : 1;
	const wideScaleY = isWide ? 0.91 : 1;
	const scaleY = (1 + state.squashY) * wideScaleY;
	const scaleX = (1 - state.squashY * 0.45) * wideScaleX;

	const tiltBias = exprPreset.tiltBias ?? 0;
	const headRot = state.headRoll + tiltBias + (expression === "curious" ? Math.sin(animTime * 1.2) * 1.8 : 0);

	// 眼睛在主体曲面上的视差滑动
	const eyeCxOffset = yawNorm * 5.2 + eyeYawNorm * 5.5 + (isThinking ? Math.sin(animTime * 1.4) * 3.2 : 0);
	const eyeCyOffset = pitchNorm * 4.2 + eyePitchNorm * 3.6 + (isThinking ? -3.2 : 0);

	const lid = clamp(state.lid, 0, 1);
	const bend = clamp(state.bend, 0, 1);
	const cut = clamp(state.cut, 0, 1);
	const eyeScale = exprPreset.eyeScale ?? 1;

	const isHappyEye = bend > 0.45 && lid > 0.25;
	const isClosedEye = lid <= 0.16 || isSleepState;
	const isRightWink = isWinkState || (exprPreset.rightWink ?? 0) > 0.5;

	// 胶囊眼尺寸
	const eyeW = 9.2 * eyeScale;
	const eyeH = Math.max(2.6, 20.5 * eyeScale * lid);
	const eyeSpacing = shape === "pill" ? 13.5 : shape === "triangle" ? 10.5 : 12.6;
	const eyeBaseY = shape === "triangle" ? 66 : shape === "drop" ? 68 : shape === "ghost" ? 55 : 58;
	const eyeTilt = expression === "curious" ? -8 : expression === "focused" ? 0 : -11 + yawNorm * 6;

	// 柔和立体光影方向
	const lightX = clamp(32 - yawNorm * 14, 14, 52);
	const lightY = clamp(24 - pitchNorm * 12, 10, 44);

	const renderCapsuleEye = (dx: number, forceWink: boolean, side: -1 | 1) => {
		const ex = 60 + dx + eyeCxOffset;
		const ey = eyeBaseY + eyeCyOffset;

		if (isClosedEye || forceWink) {
			return (
				<path
					key={side}
					d={
						forceWink
							? `M ${ex - 5.2} ${ey + 0.8} Q ${ex} ${ey - 4.4} ${ex + 5.2} ${ey + 0.8}`
							: `M ${ex - 5.2} ${ey + 0.6} Q ${ex} ${ey + 3.2} ${ex + 5.2} ${ey + 0.6}`
					}
					stroke={eyeColor}
					strokeWidth="3.6"
					strokeLinecap="round"
					fill="none"
				/>
			);
		}

		if (isHappyEye) {
			return (
				<path
					key={side}
					d={`M ${ex - 5.4} ${ey + 2.8} Q ${ex} ${ey - 6.8} ${ex + 5.4} ${ey + 2.8}`}
					stroke={eyeColor}
					strokeWidth="4.2"
					strokeLinecap="round"
					fill="none"
				/>
			);
		}

		// 怒眉/专注时上方斜切或压低
		const skewDeg = cut > 0.25 ? side * 14 * cut : eyeTilt;
		const heightAdjust = side === 1 && expression === "curious" ? eyeH * 0.84 : eyeH;

		return (
			<g key={side} transform={`translate(${ex}, ${ey}) rotate(${skewDeg})`}>
				<rect x={-eyeW / 2} y={-heightAdjust / 2} width={eyeW} height={heightAdjust} rx={eyeW / 2} fill={eyeColor} />
			</g>
		);
	};

	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 120 120"
			fill="none"
			role="img"
			aria-label={alt}
			className="block h-full w-full select-none overflow-visible"
		>
			<defs>
				<radialGradient id={bodyGradId} cx={`${lightX}%`} cy={`${lightY}%`} r="85%">
					<stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
					<stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
					<stop offset="100%" stopColor="#0E1015" stopOpacity="0.24" />
				</radialGradient>
				<linearGradient id={shadeGradId} x1="0%" y1="0%" x2="0%" y2="100%">
					<stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.1" />
					<stop offset="100%" stopColor="#0E1015" stopOpacity="0.18" />
				</linearGradient>
			</defs>

			{/* 后置状态装饰（漩涡/轨道先在背后衬托深度感） */}
			<g
				transform={`translate(${60 + rootTx}, ${60 + rootTy}) rotate(${headRot}) scale(${scaleX}, ${scaleY}) translate(-60, -60)`}
			>
				{/* 主体纯色形状 */}
				<path d={bodyPath} fill={color} />
				{/* 随视线微移的柔和球面体积光 */}
				<path d={bodyPath} fill={`url(#${bodyGradId})`} />
				<path d={bodyPath} fill={`url(#${shadeGradId})`} opacity="0.6" />

				{/* 双胶囊灵动双眼 */}
				{renderCapsuleEye(-eyeSpacing, false, -1)}
				{renderCapsuleEye(eyeSpacing, isRightWink, 1)}

				{/* 怒气微眉线 */}
				{cut > 0.45 && !isClosedEye && !isHappyEye ? (
					<g stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" opacity={0.85}>
						<line
							x1={60 - eyeSpacing + eyeCxOffset - 6}
							y1={eyeBaseY + eyeCyOffset - 12}
							x2={60 - eyeSpacing + eyeCxOffset + 5}
							y2={eyeBaseY + eyeCyOffset - 8}
						/>
						<line
							x1={60 + eyeSpacing + eyeCxOffset + 6}
							y1={eyeBaseY + eyeCyOffset - 12}
							x2={60 + eyeSpacing + eyeCxOffset - 5}
							y2={eyeBaseY + eyeCyOffset - 8}
						/>
					</g>
				) : null}
			</g>

			{/* 前置状态特效（轨道、漩涡、思考点、通知点、惊叹号、睡眠Z、爆发星点、彗星） */}
			<AvatarStateOverlay stateType={stateType} color={color} animTime={animTime} uid={uid} />
		</svg>
	);
}
