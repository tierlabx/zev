import { clamp } from "./physics";
import type { AvatarLayers, AvatarRenderState } from "./types";

interface LayeredImageRigProps {
	state: AvatarRenderState;
	src?: string;
	layers?: AvatarLayers;
	alt?: string;
	onError?: () => void;
}

/**
 * 自定义图片（单图或四层分层图）的 2.5D 伪 3D 视差渲染器。
 * 利用 CSS 3D perspective + 分层深度偏移 + 动态转头明暗遮罩，让任意平面角色头像跟随鼠标转头。
 */
export function LayeredImageRig({ state, src, layers, alt = "Avatar", onError }: LayeredImageRigProps) {
	const faceSrc = layers?.face ?? src;
	if (!faceSrc) return null;

	const yaw = clamp(state.headYaw, -22, 22);
	const pitch = clamp(state.headPitch, -16, 16);
	const yawNorm = yaw / 22;
	const pitchNorm = pitch / 16;

	const eyeYawNorm = clamp(state.eyeYaw / 24, -1, 1);
	const eyePitchNorm = clamp(state.eyePitch / 16, -1, 1);

	const rootTx = state.offsetX * 100;
	const rootTy = state.offsetY * 100;
	const scaleY = 1 + state.squashY;
	const scaleX = 1 - state.squashY * 0.4;

	// 转头明暗渐变方向与强度
	const shadeOpacity = Math.min(0.28, Math.abs(yawNorm) * 0.22 + Math.abs(pitchNorm) * 0.08);
	const shadeAngle = yawNorm >= 0 ? "90deg" : "270deg";

	// 仅单图时稍微放大 1.08 防止透视旋转露出底边
	const baseScale = layers?.back ? 1.04 : 1.09;

	return (
		<div className="relative h-full w-full overflow-hidden rounded-full" style={{ perspective: "260px" }}>
			<div
				className="relative h-full w-full"
				style={{
					transformStyle: "preserve-3d",
					transform: `translate3d(${rootTx}%, ${rootTy}%, 0) rotateY(${yaw * 0.72}deg) rotateX(${-pitch * 0.65}deg) rotateZ(${state.headRoll}deg) scale(${scaleX * baseScale}, ${scaleY * baseScale})`,
					willChange: "transform",
				}}
			>
				{/* 后发层（负深度视差） */}
				{layers?.back ? (
					<img
						src={layers.back}
						alt=""
						aria-hidden="true"
						draggable={false}
						onError={onError}
						className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
						style={{
							transform: `translate3d(${-yawNorm * 4.5}%, ${-pitchNorm * 3.5}%, -8px)`,
						}}
					/>
				) : null}

				{/* 脸部/主图 */}
				<img
					src={faceSrc}
					alt={alt}
					draggable={false}
					onError={onError}
					className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
					style={{
						transform: `translate3d(${yawNorm * 2.2}%, ${pitchNorm * 1.8}%, 0px)`,
					}}
				/>

				{/* 独立眼睛层（眼睛先于头部跟随，并支持眨眼缩放） */}
				{layers?.eyes ? (
					<img
						src={layers.eyes}
						alt=""
						aria-hidden="true"
						draggable={false}
						onError={onError}
						className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
						style={{
							transform: `translate3d(${yawNorm * 2.5 + eyeYawNorm * 3.2}%, ${pitchNorm * 2 + eyePitchNorm * 2.4}%, 4px) scaleY(${Math.max(0.08, state.lid)})`,
						}}
					/>
				) : null}

				{/* 前发层（正深度视差 + 惯性滞后） */}
				{layers?.hair ? (
					<img
						src={layers.hair}
						alt=""
						aria-hidden="true"
						draggable={false}
						onError={onError}
						className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
						style={{
							transform: `translate3d(${yawNorm * 5.2 + state.hairLagX * 1.1}%, ${pitchNorm * 3.6 + state.hairLagY * 0.8}%, 10px)`,
						}}
					/>
				) : null}

				{/* 转头明暗 Delta 光影层 */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 rounded-full"
					style={{
						background: `linear-gradient(${shadeAngle}, rgba(17, 19, 23, ${shadeOpacity}) 0%, rgba(17, 19, 23, 0) 54%, rgba(253, 253, 254, ${shadeOpacity * 0.42}) 100%)`,
					}}
				/>
			</div>
		</div>
	);
}
