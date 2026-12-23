import { useId } from "react";
import { clamp, EXPRESSION_PRESETS } from "./physics";
import { resolveEyeColor } from "./presets";
import { SHAPE_PATHS } from "./shapes";
import type { AvatarExpression, AvatarMaterial, AvatarRenderState, AvatarShape, AvatarState } from "./types";

interface StateOverlayProps {
	stateType: AvatarState;
	color: string;
	animTime: number;
	uid: string;
	material?: AvatarMaterial;
}

/** 轻量级 SVG 状态特效层（扁平化与毛绒各自拥有专属视觉语言，小尺寸下也一眼可辨） */
export function AvatarStateOverlay({ stateType, color, animTime, uid, material = "flat" }: StateOverlayProps) {
	if (
		stateType === "idle" ||
		stateType === "wide" ||
		stateType === "wink" ||
		stateType === "egg" ||
		stateType === "hexagon"
	) {
		return null;
	}

	const isPlush = material === "plush";

	// 1. 感叹号：居中直立惊叹号（扁平与毛绒均以符号化呈现）
	if (stateType === "exclaim") {
		const bounce = Math.sin(animTime * 5.2) * 3.5;
		const dotScale = 1 + Math.max(0, -Math.sin(animTime * 5.2)) * 0.16;
		return (
			<g transform={`translate(60, ${58 + bounce * 0.6})`}>
				<rect x="-7.5" y="-36" width="15" height="44" rx="7.5" fill={color} />
				<circle cx="0" cy="24" r={8 * dotScale} fill={color} />
				{isPlush ? (
					<rect x="-4" y="-32" width="4" height="30" rx="2" fill="#FFFFFF" opacity="0.28" />
				) : null}
			</g>
		);
	}

	// 2. 警告：扁平态完全变身倾斜大感叹号；毛绒态保留摇晃绒球 + 超大高对比珊瑚红警报符
	if (stateType === "alert") {
		const sway = Math.sin(animTime * 7.5) * 6;
		if (!isPlush) {
			return (
				<g transform={`translate(60, 60) rotate(${18 + sway})`} fill={color}>
					<path d="M -9 -36 C -9 -40 9 -40 9 -36 L 6 8 C 6 12 -6 12 -6 8 Z" />
					<circle cx="0" cy="26" r="8.2" />
				</g>
			);
		}
		return (
			<g transform={`translate(90, 29) rotate(${14 + sway})`}>
				<rect
					x="-8.5"
					y="-20"
					width="17"
					height="28"
					rx="8.5"
					fill="#E5534B"
					stroke="#FFFFFF"
					strokeWidth="3"
				/>
				<circle cx="0" cy="18" r="7.2" fill="#E5534B" stroke="#FFFFFF" strokeWidth="3" />
			</g>
		);
	}

	// 3. 思考：扁平态变身居中三枚脉动圆点；毛绒态头顶超大三连思考泡泡
	if (stateType === "thinking") {
		if (!isPlush) {
			const dots = [-28, 0, 28];
			return (
				<g>
					{dots.map((dx, i) => {
						const wave = Math.sin(animTime * 4.6 - i * 0.85);
						const dy = -Math.max(0, wave) * 6;
						const scale = 0.86 + Math.max(0, wave) * 0.24;
						const alpha = 0.55 + Math.max(0, wave) * 0.45;
						return (
							<circle key={dx} cx={60 + dx} cy={60 + dy} r={9.8 * scale} fill={color} opacity={alpha} />
						);
					})}
				</g>
			);
		}
		const dots = [-22, 0, 22];
		return (
			<g>
				{dots.map((dx, i) => {
					const wave = Math.sin(animTime * 4.8 - i * 0.8);
					const dy = -Math.max(0, wave) * 6;
					const r = i === 1 ? 8.8 : 7.4;
					return (
						<circle
							key={dx}
							cx={60 + dx}
							cy={19 + dy}
							r={r}
							fill={color}
							stroke="#FFFFFF"
							strokeWidth="2.8"
							opacity={0.75 + Math.max(0, wave) * 0.25}
						/>
					);
				})}
			</g>
		);
	}

	// 4. 睡眠：扁平态收缩为居中静谧呼吸小圆点；毛绒态保留蜷缩绒球 + 醒目漂浮 Zz
	if (stateType === "sleep") {
		if (!isPlush) {
			const breath = Math.sin(animTime * 2.2);
			const r = 9.5 + breath * 1.8;
			return (
				<g>
					<circle cx="60" cy="60" r={r + 6} fill={color} opacity={0.14 + (breath + 1) * 0.08} />
					<circle cx="60" cy="60" r={r} fill={color} />
				</g>
			);
		}
		const float1 = (animTime * 0.48) % 1;
		const float2 = (animTime * 0.48 + 0.5) % 1;
		return (
			<g fontFamily="var(--font-sans, sans-serif)" fontWeight="800">
				<text
					x={74 + float1 * 10}
					y={38 - float1 * 14}
					fontSize="20"
					fill={color}
					stroke="#FFFFFF"
					strokeWidth="3.5"
					paintOrder="stroke"
					opacity={0.45 + Math.sin(float1 * Math.PI) * 0.55}
				>
					z
				</text>
				<text
					x={86 + float2 * 12}
					y={24 - float2 * 14}
					fontSize="26"
					fill={color}
					stroke="#FFFFFF"
					strokeWidth="4"
					paintOrder="stroke"
					opacity={0.5 + Math.sin(float2 * Math.PI) * 0.5}
				>
					Z
				</text>
			</g>
		);
	}

	// 5. 通知：亮天蓝通知角标 + 脉冲涟漪（配眼睛向右上注视）
	if (stateType === "notify") {
		const pulse = 0.5 + 0.5 * Math.sin(animTime * 4.2);
		return (
			<g>
				<circle cx="92" cy="26" r={13 + pulse * 6} fill="#38BDF8" opacity={0.3 * (1 - pulse * 0.5)} />
				<circle cx="92" cy="26" r="11.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="3.5" />
			</g>
		);
	}

	// 6. 播放：斜向轻盈环绕轨
	if (stateType === "play") {
		const angle = animTime * 2.1;
		const px = 60 + Math.cos(angle) * 46;
		const py = 60 + Math.sin(angle) * 19;
		return (
			<g fill="none" transform="rotate(-18 60 60)">
				<ellipse
					cx="60"
					cy="60"
					rx="46"
					ry="19"
					stroke={isPlush ? "#38BDF8" : color}
					strokeWidth={isPlush ? "3.2" : "2.6"}
					opacity={isPlush ? "0.82" : "0.52"}
				/>
				<circle cx={px} cy={py} r={isPlush ? "4.8" : "4"} fill={isPlush ? "#FB7185" : color} />
			</g>
		);
	}

	// 7. 轨道：四重高饱和彩色多轴环绕轨（配合倒置三角核心）
	if (stateType === "orbit") {
		const spinA = Math.sin(animTime * 1.4) * 14;
		const spinB = Math.cos(animTime * 1.1) * 16;
		const sw = isPlush ? 3.5 : 3.0;
		return (
			<g fill="none" strokeLinecap="round">
				<g transform={`rotate(${-26 + spinA} 60 60)`}>
					<ellipse cx="60" cy="60" rx="51" ry="20" stroke="#8B5CF6" strokeWidth={sw} opacity="0.92" />
				</g>
				<g transform={`rotate(${32 - spinB} 60 60)`}>
					<ellipse cx="60" cy="60" rx="51" ry="21" stroke="#38BDF8" strokeWidth={sw} opacity="0.9" />
				</g>
				<g transform={`rotate(${84 + spinA * 0.8} 60 60)`}>
					<ellipse cx="60" cy="60" rx="50" ry="19" stroke="#34D399" strokeWidth={sw} opacity="0.88" />
				</g>
				<g transform={`rotate(${-74 - spinB * 0.7} 60 60)`}>
					<ellipse cx="60" cy="60" rx="48" ry="22" stroke="#FB7185" strokeWidth={sw} opacity="0.88" />
				</g>
			</g>
		);
	}

	// 8. 漩涡：高对比薄荷绿 + 珊瑚橙双彩环斜交缠绕
	if (stateType === "swirl") {
		const spin = animTime * 22;
		const gradIdA = `bloub-swirl-a-${uid}`;
		const gradIdB = `bloub-swirl-b-${uid}`;
		const sw = isPlush ? 4.4 : 3.8;
		return (
			<g>
				<defs>
					<linearGradient id={gradIdA} x1="0%" y1="0%" x2="100%" y2="100%">
						<stop offset="0%" stopColor="#34D399" />
						<stop offset="55%" stopColor="#38BDF8" />
						<stop offset="100%" stopColor="#8B5CF6" />
					</linearGradient>
					<linearGradient id={gradIdB} x1="100%" y1="0%" x2="0%" y2="100%">
						<stop offset="0%" stopColor="#FB7185" />
						<stop offset="55%" stopColor="#F59E0B" />
						<stop offset="100%" stopColor="#34D399" />
					</linearGradient>
				</defs>
				<g transform={`rotate(${-32 + Math.sin(animTime * 0.9) * 8} 60 60)`}>
					<ellipse
						cx="60"
						cy="60"
						rx="51"
						ry="21"
						fill="none"
						stroke={`url(#${gradIdA})`}
						strokeWidth={sw}
						strokeDasharray="124 30"
						strokeDashoffset={-spin}
						strokeLinecap="round"
						opacity="0.96"
					/>
				</g>
				<g transform={`rotate(${36 - Math.cos(animTime * 0.75) * 9} 60 60)`}>
					<ellipse
						cx="60"
						cy="60"
						rx="50"
						ry="22"
						fill="none"
						stroke={`url(#${gradIdB})`}
						strokeWidth={sw}
						strokeDasharray="114 38"
						strokeDashoffset={spin * 1.15}
						strokeLinecap="round"
						opacity="0.95"
					/>
				</g>
			</g>
		);
	}

	// 9. 爆发：核心收缩为小球（扁平矢量点 / 毛绒绒球核）+ 四射星火粒子
	if (stateType === "burst") {
		const rays = [
			{ deg: 15, c: color, r: 4.5, d: 1.0 },
			{ deg: 62, c: "#38BDF8", r: 3.6, d: 0.85 },
			{ deg: 118, c: "#FB7185", r: 4.2, d: 1.05 },
			{ deg: 165, c: "#34D399", r: 3.4, d: 0.9 },
			{ deg: 212, c: color, r: 4.6, d: 1.0 },
			{ deg: 264, c: "#F59E0B", r: 3.8, d: 0.88 },
			{ deg: 308, c: "#8B5CF6", r: 4.4, d: 1.08 },
			{ deg: 344, c: "#34D399", r: 3.2, d: 0.82 },
		];
		const phase = (animTime * 1.05) % 1;
		const baseDist = (isPlush ? 28 : 22) + phase * 24;
		const alpha = 0.28 + Math.sin(phase * Math.PI) * 0.72;
		const corePulse = 1 + Math.sin(animTime * 6.5) * 0.14;
		return (
			<g>
				{!isPlush ? <circle cx="60" cy="60" r={10.5 * corePulse} fill={color} /> : null}
				{rays.map((ray) => {
					const rad = (ray.deg * Math.PI) / 180;
					const x = 60 + Math.cos(rad) * baseDist * ray.d;
					const y = 60 + Math.sin(rad) * baseDist * ray.d;
					const sx = 60 + Math.cos(rad) * (baseDist * ray.d - 8);
					const sy = 60 + Math.sin(rad) * (baseDist * ray.d - 8);
					return (
						<g key={ray.deg} opacity={alpha}>
							<line
								x1={sx}
								y1={sy}
								x2={x}
								y2={y}
								stroke={ray.c}
								strokeWidth={isPlush ? "3.2" : "2.6"}
								strokeLinecap="round"
							/>
							<circle cx={x} cy={y} r={ray.r} fill={ray.c} />
						</g>
					);
				})}
			</g>
		);
	}

	// 10. 彗星：核心小星核 + 高饱和炫彩弧形拖尾
	if (stateType === "comet") {
		const gradId = `bloub-comet-${uid}`;
		const swing = Math.sin(animTime * 2.6) * 14;
		return (
			<g transform={`rotate(${swing} 60 60)`}>
				<defs>
					<linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
						<stop offset="0%" stopColor="#8B5CF6" />
						<stop offset="48%" stopColor="#34D399" />
						<stop offset="100%" stopColor="#FB7185" />
					</linearGradient>
				</defs>
				<path
					d="M 24 28 Q 60 44 96 86"
					fill="none"
					stroke={`url(#${gradId})`}
					strokeWidth={isPlush ? "9.5" : "8.5"}
					strokeLinecap="round"
					opacity="0.92"
				/>
				<path
					d="M 32 24 Q 64 40 94 76"
					fill="none"
					stroke="#38BDF8"
					strokeWidth="3.2"
					strokeLinecap="round"
					opacity="0.78"
				/>
				{!isPlush ? <circle cx="56" cy="62" r="8.8" fill={color} stroke="#FFFFFF" strokeWidth="2.5" /> : null}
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
 * 支持 14 种几何形状、自适应对比度极简双胶囊眼、8 种表情与 15 种高区分度状态动效。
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

	// 扁平化纯符号变身状态：隐藏常规主体，直接呈现极简图形化符号
	const isSymbolMorph =
		stateType === "thinking" ||
		stateType === "alert" ||
		stateType === "exclaim" ||
		stateType === "sleep" ||
		stateType === "burst" ||
		stateType === "comet";

	const isOrbit = stateType === "orbit";
	const isEgg = stateType === "egg";
	const isHex = stateType === "hexagon";
	const isPlay = stateType === "play";
	const isWide = stateType === "wide";
	const isWinkState = stateType === "wink";
	const isNotify = stateType === "notify";

	const effectiveShape: AvatarShape = isEgg
		? "pebble"
		: isHex
			? "hexagon"
			: isPlay || isOrbit
				? "triangle"
				: shape;
	const bodyPath = SHAPE_PATHS[effectiveShape] ?? SHAPE_PATHS.squircle;
	const eyeColor = resolveEyeColor(color);
	const exprPreset = EXPRESSION_PRESETS[expression];

	const yawNorm = clamp(state.headYaw / 24, -1, 1);
	const pitchNorm = clamp(state.headPitch / 16, -1, 1);
	const eyeYawNorm = clamp(state.eyeYaw / 24, -1, 1);
	const eyePitchNorm = clamp(state.eyePitch / 16, -1, 1);

	const rootTx = state.offsetX * 120;
	const rootTy = state.offsetY * 120;
	const wideScaleX = isWide ? 1.08 : isEgg ? 0.86 : isOrbit ? 0.78 : 1;
	const wideScaleY = isWide ? 0.96 : isEgg ? 1.12 : isOrbit ? 0.78 : 1;
	const scaleY = (1 + state.squashY) * wideScaleY;
	const scaleX = (1 - state.squashY * 0.45) * wideScaleX;

	const tiltBias = exprPreset.tiltBias ?? 0;
	const stateRot = isEgg
		? Math.sin(animTime * 2.2) * 6.5
		: isHex
			? Math.sin(animTime * 1.6) * 4.5
			: isPlay
				? Math.sin(animTime * 2.4) * 3.5
				: isOrbit
					? 180 + Math.sin(animTime * 1.5) * 10
					: 0;
	const headRot =
		state.headRoll + tiltBias + stateRot + (expression === "curious" ? Math.sin(animTime * 1.2) * 1.8 : 0);

	// 眼睛在主体曲面上的视差滑动（蛋/六边形向右上探头，通知态仰望右上蓝点）
	const peekX = isEgg || isHex ? 9.5 : isNotify ? 8.5 : 0;
	const peekY = isEgg || isHex ? -11.5 : isNotify ? -7.5 : 0;
	const eyeCxOffset = yawNorm * 5.2 + eyeYawNorm * 5.5 + peekX;
	const eyeCyOffset = pitchNorm * 4.2 + eyePitchNorm * 3.6 + peekY;

	const lid = clamp(state.lid, 0, 1);
	const bend = clamp(state.bend, 0, 1);
	const cut = clamp(state.cut, 0, 1);
	const eyeScale = (exprPreset.eyeScale ?? 1) * (isNotify ? 1.18 : 1);

	const isHappyEye = bend > 0.45 && lid > 0.25 && !isWide;
	const isClosedEye = lid <= 0.16 && !isWide;
	const isRightWink = isWinkState || (exprPreset.rightWink ?? 0) > 0.5;

	// 胶囊眼尺寸（宽状态拉长放大为标志性大竖眼）
	const eyeW = (isWide ? 14.5 : 9.4) * eyeScale;
	const eyeH = Math.max(2.6, (isWide ? 37 : 20.5) * eyeScale * (isWide ? 1 : lid));
	const eyeSpacing = isWide
		? 15.2
		: effectiveShape === "pill"
			? 13.5
			: effectiveShape === "triangle"
				? 10.5
				: 12.6;
	const eyeBaseY =
		effectiveShape === "triangle" ? 66 : effectiveShape === "drop" ? 68 : effectiveShape === "ghost" ? 55 : 58;
	const eyeTilt = isWide ? -10 : expression === "curious" ? -8 : expression === "focused" ? 0 : -11 + yawNorm * 6;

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
							? `M ${ex - 6.2} ${ey + 0.8} Q ${ex} ${ey - 4.8} ${ex + 6.2} ${ey + 0.8}`
							: `M ${ex - 5.6} ${ey + 0.6} Q ${ex} ${ey + 3.4} ${ex + 5.6} ${ey + 0.6}`
					}
					stroke={eyeColor}
					strokeWidth="4.2"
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

		const skewDeg = cut > 0.25 && !isWide ? side * 14 * cut : eyeTilt;
		const heightAdjust = side === 1 && expression === "curious" && !isWide ? eyeH * 0.84 : eyeH;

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

			{/* 后置主体（纯符号变身态隐藏主体，轨道态隐藏眼睛以突出彩色多轴轨道与三角核） */}
			{!isSymbolMorph ? (
				<g
					transform={`translate(${60 + rootTx}, ${60 + rootTy}) rotate(${headRot}) scale(${scaleX}, ${scaleY}) translate(-60, -60)`}
				>
					<path d={bodyPath} fill={color} />
					<path d={bodyPath} fill={`url(#${bodyGradId})`} />
					<path d={bodyPath} fill={`url(#${shadeGradId})`} opacity="0.6" />

					{!isOrbit ? (
						<>
							{renderCapsuleEye(-eyeSpacing, false, -1)}
							{renderCapsuleEye(eyeSpacing, isRightWink, 1)}
						</>
					) : null}

					{!isOrbit && !isWide && cut > 0.45 && !isClosedEye && !isHappyEye ? (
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
			) : null}

			{/* 前置状态特效（扁平态独立参数） */}
			<AvatarStateOverlay stateType={stateType} color={color} animTime={animTime} uid={uid} material="flat" />
		</svg>
	);
}
