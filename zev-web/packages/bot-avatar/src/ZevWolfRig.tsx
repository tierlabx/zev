import { useId } from "react";
import { clamp } from "./physics";
import type { AvatarRenderState } from "./types";

interface ZevWolfRigProps {
	state: AvatarRenderState;
	size: number;
	alt?: string;
}

/**
 * ZEV 莫兰迪墨韵 2.5D 分层动态小狼头像（默认内置角色）。
 * 严格遵循 DESIGN.md 的零泛黄黑白灰莫兰迪色板（B >= G >= R），
 * 通过后脑/耳廓负视差、脸庞明暗转头、独立眼球先行、额发惯性摆动实现灵动的伪 3D 效果。
 */
export function ZevWolfRig({ state, size, alt = "Zev Bot Avatar" }: ZevWolfRigProps) {
	const uid = useId();
	const clipId = `zev-bot-clip-${uid}`;
	const bgGradId = `zev-bot-bg-${uid}`;
	const furGradId = `zev-bot-fur-${uid}`;
	const shadeGradId = `zev-bot-shade-${uid}`;

	const yawNorm = clamp(state.headYaw / 24, -1, 1);
	const pitchNorm = clamp(state.headPitch / 16, -1, 1);
	const eyeYawNorm = clamp(state.eyeYaw / 24, -1, 1);
	const eyePitchNorm = clamp(state.eyePitch / 16, -1, 1);

	// 整体动作位移与挤压（围绕中心点）
	const rootTx = state.offsetX * 64;
	const rootTy = state.offsetY * 64;
	const scaleY = 1 + state.squashY;
	const scaleX = 1 - state.squashY * 0.45;

	// 分层视差偏移（单位：viewBox 64x64 坐标）
	const backX = -yawNorm * 3.1;
	const backY = -pitchNorm * 2.1;

	const headX = yawNorm * 3.2;
	const headY = pitchNorm * 2.4;

	const muzzleX = yawNorm * 5.2;
	const muzzleY = pitchNorm * 3.8;

	// 眼睛比头部先到达目标视线，且瞳孔在眼眶内额外微移
	const eyeSocketX = yawNorm * 3.8 + eyeYawNorm * 1.6;
	const eyeSocketY = pitchNorm * 2.8 + eyePitchNorm * 1.2;
	const pupilX = eyeYawNorm * 2.15;
	const pupilY = eyePitchNorm * 1.45;

	// 前发与额毛：最高正深度视差 + 弹簧惯性滞后摆动
	const hairX = yawNorm * 4.8 + clamp(state.hairLagX, -3, 3) * 0.85;
	const hairY = pitchNorm * 3.2 + clamp(state.hairLagY, -2, 2) * 0.65;
	const hairRot = clamp(state.hairLagX * 2.2, -7, 7);

	// 表情通道
	const lid = clamp(state.lid, 0, 1);
	const bend = clamp(state.bend, 0, 1);
	const cut = clamp(state.cut, 0, 1);

	// 眼睛开合高度与笑眼判定
	const eyeRy = Math.max(0.35, 4.15 * lid);
	const isHappyEye = bend > 0.42 && lid > 0.25;
	const isClosedEye = lid <= 0.18;

	// 转头明暗阴影方向（远离镜头的一侧轻微变暗）
	const shadeOpacity = Math.min(0.24, Math.abs(yawNorm) * 0.2 + Math.abs(pitchNorm) * 0.06);
	const shadeX1 = yawNorm >= 0 ? "0%" : "100%";
	const shadeX2 = yawNorm >= 0 ? "100%" : "0%";

	// 透视微缩放：靠近镜头一侧稍微饱满
	const leftEarScale = 1 + yawNorm * 0.07;
	const rightEarScale = 1 - yawNorm * 0.07;

	// 腮红（开心时轻微浮现莫兰迪灰玫瑰陶红）
	const blushOpacity = 0.12 + bend * 0.34;

	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 64 64"
			fill="none"
			role="img"
			aria-label={alt}
			className="block h-full w-full select-none overflow-visible"
		>
			<defs>
				<clipPath id={clipId}>
					<circle cx="32" cy="32" r="31" />
				</clipPath>

				{/* 莫兰迪月雾底盘渐变 */}
				<radialGradient id={bgGradId} cx="36%" cy="28%" r="76%">
					<stop offset="0%" stopColor="#F3F5F8" />
					<stop offset="68%" stopColor="#E4E8EE" />
					<stop offset="100%" stopColor="#D3D8E0" />
				</radialGradient>

				{/* 墨曜丝绒毛色渐变 */}
				<linearGradient id={furGradId} x1="14" y1="10" x2="50" y2="56" gradientUnits="userSpaceOnUse">
					<stop offset="0%" stopColor="#323742" />
					<stop offset="52%" stopColor="#232730" />
					<stop offset="100%" stopColor="#181A1F" />
				</linearGradient>

				{/* 转头明暗 Delta 遮罩 */}
				<linearGradient id={shadeGradId} x1={shadeX1} y1="0%" x2={shadeX2} y2="0%">
					<stop offset="0%" stopColor="#111317" stopOpacity={shadeOpacity} />
					<stop offset="55%" stopColor="#111317" stopOpacity="0" />
					<stop offset="100%" stopColor="#FDFDFE" stopOpacity={shadeOpacity * 0.45} />
				</linearGradient>
			</defs>

			<g clipPath={`url(#${clipId})`}>
				{/* 圆形月雾霜瓷底盘 */}
				<circle cx="32" cy="32" r="31" fill={`url(#${bgGradId})`} />

				{/* 柔和环境光晕（随视线微弱反移，强化空间深度） */}
				<circle cx={24 - yawNorm * 3.5} cy={18 - pitchNorm * 2.5} r="20" fill="#FDFDFE" opacity="0.55" />

				{/* 整体头部动作变换层（点头/摇头/挤压） */}
				<g
					transform={`translate(${32 + rootTx}, ${34 + rootTy}) rotate(${state.headRoll}) scale(${scaleX}, ${scaleY}) translate(-32, -34)`}
				>
					{/* 1. 后景层：后脑壳 + 双耳外廓（负深度视差） */}
					<g transform={`translate(${backX}, ${backY})`}>
						{/* 颈肩剪影 */}
						<path d="M 18 64 C 20 53, 24 49, 32 49 C 40 49, 44 53, 46 64 Z" fill="#1F232B" />
						<path d="M 26 53 Q 32 58 38 53 L 36 64 L 28 64 Z" fill="#E9ECEF" opacity="0.92" />

						{/* 左耳外廓 */}
						<g transform={`translate(18, 22) scale(${leftEarScale}) translate(-18, -22)`}>
							<path
								d="M 11.5 29 C 9.8 20.5, 11.4 11.2, 15.6 8.2 C 19.4 10.2, 23.6 15.8, 25.4 21.8 Z"
								fill="#1F232B"
								stroke="#181A1F"
								strokeWidth="1.2"
								strokeLinejoin="round"
							/>
							<path
								d="M 13.8 25.2 C 13.2 19.6, 14.3 14.4, 16.4 12.2 C 18.8 14, 21.2 17.5, 22.4 21.2 Z"
								fill="#87A5C2"
								opacity="0.52"
							/>
						</g>

						{/* 右耳外廓 */}
						<g transform={`translate(46, 22) scale(${rightEarScale}) translate(-46, -22)`}>
							<path
								d="M 52.5 29 C 54.2 20.5, 52.6 11.2, 48.4 8.2 C 44.6 10.2, 40.4 15.8, 38.6 21.8 Z"
								fill="#1F232B"
								stroke="#181A1F"
								strokeWidth="1.2"
								strokeLinejoin="round"
							/>
							<path
								d="M 50.2 25.2 C 50.8 19.6, 49.7 14.4, 47.6 12.2 C 45.2 14, 42.8 17.5, 41.6 21.2 Z"
								fill="#87A5C2"
								opacity="0.52"
							/>
						</g>

						{/* 后脑圆润壳体（避免转头时边缘削平） */}
						<ellipse cx="32" cy="36" rx="20.2" ry="18.2" fill="#181A1F" />
					</g>

					{/* 2. 主头部基底（莫兰迪墨曜毛发 + 霜瓷雪白脸颊） */}
					<g transform={`translate(${headX}, ${headY})`}>
						{/* 外脸轮廓 */}
						<path
							d="M 13 36.5 C 12.6 24.5, 20.5 17.2, 32 17.2 C 43.5 17.2, 51.4 24.5, 51 36.5 C 50.6 46.6, 42.6 53.6, 32 53.6 C 21.4 53.6, 13.4 46.6, 13 36.5 Z"
							fill={`url(#${furGradId})`}
						/>

						{/* 左右蓬松颊毛尖 */}
						<path d="M 13.8 36.5 L 10.5 39.2 L 14.6 42.2 Z" fill="#232730" />
						<path d="M 50.2 36.5 L 53.5 39.2 L 49.4 42.2 Z" fill="#232730" />

						{/* 霜瓷白狼脸面罩 */}
						<path
							d="M 16.2 38.2 C 16.5 31.5, 21.5 27.6, 26.8 29.4 C 29.5 30.3, 30.6 28.2, 32 26.2 C 33.4 28.2, 34.5 30.3, 37.2 29.4 C 42.5 27.6, 47.5 31.5, 47.8 38.2 C 48 45.8, 41.5 52.2, 32 52.2 C 22.5 52.2, 16 45.8, 16.2 38.2 Z"
							fill="#FAFBFD"
						/>

						{/* 柔和转头明暗层 */}
						<ellipse cx="32" cy="36" rx="19" ry="17.8" fill={`url(#${shadeGradId})`} />
					</g>

					{/* 3. 面部前沿特征（腮红、小鼻头、嘴角） */}
					<g transform={`translate(${muzzleX}, ${muzzleY})`}>
						{/* 莫兰迪灰玫瑰陶红微腮红 */}
						<ellipse cx="21.4" cy="41.4" rx="3.1" ry="1.65" fill="#B26A6A" opacity={blushOpacity} />
						<ellipse cx="42.6" cy="41.4" rx="3.1" ry="1.65" fill="#B26A6A" opacity={blushOpacity} />

						{/* 小巧立体鼻尖 */}
						<path
							d="M 29.8 39.2 C 29.8 38.3, 34.2 38.3, 34.2 39.2 C 34.2 40.3, 32.8 41.2, 32 41.2 C 31.2 41.2, 29.8 40.3, 29.8 39.2 Z"
							fill="#181A1F"
						/>
						<ellipse cx="31.4" cy="39.1" rx="0.8" ry="0.4" fill="#9CA2AE" opacity="0.7" />

						{/* 灵动小嘴：根据表情切换微笑/常态/微抿 */}
						{bend > 0.35 ? (
							<path
								d="M 28.3 43.2 Q 30.2 45.8 32 43.4 Q 33.8 45.8 35.7 43.2"
								stroke="#1F232B"
								strokeWidth="1.55"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						) : cut > 0.35 ? (
							<path d="M 29.4 44.3 Q 32 42.9 34.6 44.3" stroke="#1F232B" strokeWidth="1.5" strokeLinecap="round" />
						) : (
							<path
								d="M 28.8 43.4 Q 30.4 44.8 32 43.3 Q 33.6 44.8 35.2 43.4"
								stroke="#2B2E36"
								strokeWidth="1.4"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						)}
					</g>

					{/* 4. 独立眼部层（眼睛先于头部追随鼠标） */}
					<g transform={`translate(${eyeSocketX}, ${eyeSocketY})`}>
						{isClosedEye ? (
							/* 眨眼闭合微弧线 */
							<>
								<path d="M 20.6 35.6 Q 23.8 37.3 27.1 35.6" stroke="#181A1F" strokeWidth="1.8" strokeLinecap="round" />
								<path d="M 36.9 35.6 Q 40.2 37.3 43.4 35.6" stroke="#181A1F" strokeWidth="1.8" strokeLinecap="round" />
							</>
						) : isHappyEye ? (
							/* 开心弯月笑眼 ^ ^ */
							<>
								<path d="M 20.5 36.4 Q 23.8 32.1 27.2 36.4" stroke="#181A1F" strokeWidth="2.1" strokeLinecap="round" />
								<path d="M 36.8 36.4 Q 40.2 32.1 43.5 36.4" stroke="#181A1F" strokeWidth="2.1" strokeLinecap="round" />
							</>
						) : (
							/* 常态 / 专注 / 傲娇眼神 */
							<>
								{/* 左眼 */}
								<g transform="translate(23.8, 35.3)">
									<ellipse cx="0" cy="0" rx="3.45" ry={eyeRy} fill="#181A1F" />
									{/* 莫兰迪雾霾蓝灰虹膜微光 */}
									<ellipse
										cx={pupilX * 0.52}
										cy={pupilY * 0.52 + 0.55}
										rx="2.05"
										ry={Math.max(0.25, eyeRy * 0.58)}
										fill="#627D98"
										opacity="0.72"
									/>
									{/* 瞳孔核 */}
									<ellipse
										cx={pupilX * 0.62}
										cy={pupilY * 0.62}
										rx="1.4"
										ry={Math.max(0.2, eyeRy * 0.45)}
										fill="#111317"
									/>
									{/* 追光主高光 + 次高光 */}
									{lid > 0.45 ? (
										<>
											<circle cx={-1.05 + pupilX * 0.35} cy={-1.2 + pupilY * 0.3} r="1.05" fill="#FDFDFE" />
											<circle
												cx={1.0 + pupilX * 0.35}
												cy={1.05 + pupilY * 0.3}
												r="0.48"
												fill="#E8EEF4"
												opacity="0.88"
											/>
										</>
									) : null}
								</g>

								{/* 右眼 */}
								<g transform="translate(40.2, 35.3)">
									<ellipse cx="0" cy="0" rx="3.45" ry={eyeRy} fill="#181A1F" />
									<ellipse
										cx={pupilX * 0.52}
										cy={pupilY * 0.52 + 0.55}
										rx="2.05"
										ry={Math.max(0.25, eyeRy * 0.58)}
										fill="#627D98"
										opacity="0.72"
									/>
									<ellipse
										cx={pupilX * 0.62}
										cy={pupilY * 0.62}
										rx="1.4"
										ry={Math.max(0.2, eyeRy * 0.45)}
										fill="#111317"
									/>
									{lid > 0.45 ? (
										<>
											<circle cx={-1.05 + pupilX * 0.35} cy={-1.2 + pupilY * 0.3} r="1.05" fill="#FDFDFE" />
											<circle
												cx={1.0 + pupilX * 0.35}
												cy={1.05 + pupilY * 0.3}
												r="0.48"
												fill="#E8EEF4"
												opacity="0.88"
											/>
										</>
									) : null}
								</g>

								{/* 生气/专注时的斜切压眉 */}
								{cut > 0.08 ? (
									<>
										<path
											d={`M 19.6 ${31.6 - cut * 0.6} L 27.6 ${31.6 + cut * 2.5}`}
											stroke="#181A1F"
											strokeWidth="1.9"
											strokeLinecap="round"
										/>
										<path
											d={`M 44.4 ${31.6 - cut * 0.6} L 36.4 ${31.6 + cut * 2.5}`}
											stroke="#181A1F"
											strokeWidth="1.9"
											strokeLinecap="round"
										/>
									</>
								) : null}
							</>
						)}
					</g>

					{/* 5. 前景层：额前毛簇与眉心高定铂银微光（正视差 + 惯性滞后摆动） */}
					<g transform={`translate(${32 + hairX}, ${21 + hairY}) rotate(${hairRot}) translate(-32, -21)`}>
						<path
							d="M 26.2 19.8 C 28.4 16.2, 31.8 14.5, 34.4 15.2 C 33.4 17.6, 33.8 20.4, 36.8 21.8 C 34.2 22.8, 32.4 24.4, 31.6 27.2 C 30.4 24.2, 28.6 22.2, 26.2 19.8 Z"
							fill="#262A34"
						/>
						{/* 燕麦铂银细微高光挑染（呼应 ZEV DESIGN.md 高定掠光） */}
						<path
							d="M 30.2 17.4 C 31.2 19.2, 31.6 21.2, 31.6 23.6"
							stroke="#BFB3A2"
							strokeWidth="1.05"
							strokeLinecap="round"
							opacity="0.72"
						/>
					</g>
				</g>
			</g>
		</svg>
	);
}
