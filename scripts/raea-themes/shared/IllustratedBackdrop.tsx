import { AbsoluteFill, Img, useCurrentFrame } from "raea";
import { Bloom, Canvas3D, ToneMapping } from "raea/3d";
import { Camera3d } from "raea/camera";
import { LinearRgba, Srgba } from "raea/color";
import { AmbientLight, DirectionalLight } from "raea/light";
import { Cuboid, Mesh3d, Sphere, Torus } from "raea/mesh";
import { StandardMaterial, ToonMaterial } from "raea/pbr";
import { Quat, Transform } from "raea/transform";
import { createParticleSeeds, deg, loopPhase, loopWave } from "./loop";

export type BackdropParticleMode = "petals" | "fireflies" | "embers" | "stars" | "pop";

export interface IllustratedBackdropProps {
	src: string;
	bgColor: string;
	particleMode: BackdropParticleMode;
	particleColors: readonly string[];
	particleCount?: number;
	particleSalt: number;
	/** 0 表示不开启 Bloom */
	bloomIntensity?: number;
	/** 原画极轻缓呼吸缩放幅度（默认 0.009） */
	motionAmp?: number;
	/** 左侧聚集比例（0~1，默认 0.72 偏左衬托主视觉，右侧留白承接登录卡） */
	leftBias?: number;
	/** 可选柔和径向呼吸光晕 */
	ambientGlow?: {
		left: number;
		top: number;
		size: number;
		colorRgba: string;
		maxOpacity: number;
	};
}

/**
 * 16:9 原画 + raea GPU 3D 粒子动效统一合成舞台：
 * - 所有粒子分配独立 z 层（防止 clips 擦碰报错）
 * - 所有运动采用平滑整周期正弦/余弦振荡（禁止 % 模回绕，防止 part-snap 跳变警告）
 */
export function IllustratedBackdrop({
	src,
	bgColor,
	particleMode,
	particleColors,
	particleCount = 30,
	particleSalt,
	bloomIntensity = 0,
	motionAmp = 0.009,
	leftBias = 0.72,
	ambientGlow,
}: IllustratedBackdropProps) {
	const f = useCurrentFrame();
	const phase = loopPhase(f);
	const seeds = createParticleSeeds(particleCount, particleSalt);
	const scale = 1.014 + Math.sin(phase) * motionAmp;
	const tx = Math.sin(phase) * 4.5;
	const ty = Math.cos(phase) * 2.5;
	const glowOpacity = ambientGlow ? ambientGlow.maxOpacity * (0.65 + 0.35 * Math.sin(phase)) : 0;

	return (
		<AbsoluteFill style={{ background: bgColor, overflow: "hidden" }}>
			<Img
				src={src}
				style={{
					position: "absolute",
					left: 0,
					top: 0,
					width: "100%",
					height: "100%",
					objectFit: "cover",
					transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
				}}
			/>

			{ambientGlow ? (
				<div
					style={{
						position: "absolute",
						left: ambientGlow.left,
						top: ambientGlow.top,
						width: ambientGlow.size,
						height: ambientGlow.size,
						borderRadius: ambientGlow.size / 2,
						background: `radial-gradient(circle, ${ambientGlow.colorRgba} 0%, rgba(255,255,255,0) 70%)`,
						opacity: glowOpacity,
					}}
				/>
			) : null}

			<Canvas3D layered>
				<Camera3d
					transform={Transform.fromXyz(0, 0, 12.0).lookingAt([0, 0, 0])}
					projection={{ Perspective: { fov: deg(42), far: 80 } }}
				/>
				<ToneMapping mode="none" />
				{bloomIntensity > 0 ? <Bloom intensity={bloomIntensity} threshold={0.88} /> : null}
				{particleMode === "pop" ? (
					<>
						<AmbientLight brightness={200} color="#fff7e2" />
						<DirectionalLight
							transform={Transform.fromXyz(-4, 6, 8).lookingAt([0, 0, 0])}
							illuminance={12000}
						/>
					</>
				) : null}

				{seeds.map((s) => {
					const col = particleColors[s.id % particleColors.length];
					const inLeft = s.id / particleCount < leftBias;
					const baseX = inLeft ? -8.8 + s.u * 9.8 : 1.2 + s.u * 7.6;
					const pz = -1.0 - s.id * 0.14;

					if (particleMode === "pop") {
						const px = (s.u < 0.22 ? -9.0 + s.u * 5.0 : -0.4 + ((s.u - 0.22) / 0.78) * 9.4) + Math.sin(phase * s.speedCycles + s.phase) * 0.32;
						const py = -3.8 + s.w * 7.6 + Math.cos(phase + s.phase) * 0.48;
						const pulse = 0.68 + 0.28 * Math.sin(phase * s.speedCycles + s.phase);
						if (s.id % 3 === 0) {
							return (
								<Mesh3d
									key={s.id}
									name={`pop-ring-${s.id}`}
									transform={Transform.fromXyz(px, py, pz)
										.withRotation(Quat.fromEuler("XYZ", phase + s.tilt, phase * 0.5, 0))
										.withScale([0.15 * s.scale * pulse, 0.15 * s.scale * pulse, 0.15 * s.scale * pulse])}
								>
									<Torus major_radius={0.9} minor_radius={0.22} />
									<ToonMaterial base_color={col} outline={{ width: 1.4, color: "#2B0616" }} steps={2} />
								</Mesh3d>
							);
						}
						return (
							<Mesh3d
								key={s.id}
								name={`pop-diamond-${s.id}`}
								transform={Transform.fromXyz(px, py, pz)
									.withRotation(Quat.fromEuler("XYZ", phase + s.tilt, phase * 1.5, deg(45)))
									.withScale([0.11 * s.scale * pulse, 0.11 * s.scale * pulse, 0.035])}
							>
								<Cuboid half_size={[1, 1, 1]} />
								<ToonMaterial base_color={col} outline={{ width: 1.3, color: "#2B0616" }} steps={2} />
							</Mesh3d>
						);
					}

					if (particleMode === "petals") {
						const px = -8.6 + s.u * 17.2 + Math.sin(phase + s.phase) * 0.85;
						const py = -3.8 + s.v * 8.2 + Math.cos(phase * s.speedCycles + s.phase) * 0.6;
						return (
							<Mesh3d
								key={s.id}
								name={`petal-${s.id}`}
								transform={Transform.fromXyz(px, py, pz)
									.withRotation(Quat.fromEuler("XYZ", phase * 2 + s.tilt, phase + s.phase, phase * 1.3))
									.withScale([0.075 * s.scale, 0.02, 0.042 * s.scale])}
							>
								<Sphere radius={1} />
								<StandardMaterial base_color={col} unlit />
							</Mesh3d>
						);
					}

					const px = baseX + Math.sin(phase * s.speedCycles + s.phase) * (particleMode === "embers" ? 0.34 : 0.42);
					const py =
						-4.0 +
						s.v * 8.2 +
						(particleMode === "embers"
							? Math.sin(phase + s.phase) * 0.72
							: Math.cos(phase + s.phase * 1.2) * 0.28);
					const blink = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * loopWave(f, s.speedCycles, s.phase), 1.5);
					const baseR =
						particleMode === "stars"
							? inLeft
								? 0.018 + s.scale * 0.026
								: 0.014 + s.scale * 0.018
							: inLeft
								? 0.024 + s.scale * 0.036
								: 0.016 + s.scale * 0.022;
					const emissive = LinearRgba.from(Srgba.hex(col)).mul(particleMode === "stars" ? 2.6 : 3.2);

					return (
						<Mesh3d key={s.id} name={`pt-${s.id}`} transform={Transform.fromXyz(px, py, pz)}>
							<Sphere radius={baseR * blink} />
							<StandardMaterial base_color={col} emissive={emissive} unlit />
						</Mesh3d>
					);
				})}
			</Canvas3D>
		</AbsoluteFill>
	);
}
