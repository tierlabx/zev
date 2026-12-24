import { AbsoluteFill, Composition, Img, registerRoot, useCurrentFrame } from "raea";
import { Canvas3D, ToneMapping } from "raea/3d";
import { Camera3d } from "raea/camera";
import { AmbientLight, DirectionalLight } from "raea/light";
import { Cuboid, Mesh3d, Torus } from "raea/mesh";
import { ToonMaterial } from "raea/pbr";
import { Quat, Transform } from "raea/transform";
import bg from "../assets/monster-pop.png";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH, createParticleSeeds, deg, loopPhase } from "../shared/loop";

const SPARKS = createParticleSeeds(18, 1005);
const PALETTE = ["#FFB800", "#F23827", "#18C2B8", "#B5E61D", "#FFF6DC"];

function MonsterPop() {
	const f = useCurrentFrame();
	const phase = loopPhase(f);
	// 极轻缓整周期呼吸运镜，既保留原画清晰锐利又让角色画面鲜活起来
	const scale = 1.016 + Math.sin(phase) * 0.012;
	const tx = Math.sin(phase) * 6;
	const ty = Math.cos(phase) * 4;

	return (
		<AbsoluteFill style={{ background: "#E5A000", overflow: "hidden" }}>
			<Img
				src={bg}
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
			<Canvas3D layered>
				<Camera3d
					transform={Transform.fromXyz(0, 0, 12.0).lookingAt([0, 0, 0])}
					projection={{ Perspective: { fov: deg(42), far: 80 } }}
				/>
				<ToneMapping mode="none" />
				<AmbientLight brightness={200} color="#fff7e2" />
				<DirectionalLight
					transform={Transform.fromXyz(-4, 6, 8).lookingAt([0, 0, 0])}
					illuminance={12000}
				/>

				{/* 漂浮波普星芒与几何闪片（独立 z 层防擦碰 + 整周期平滑浮游防瞬移） */}
				{SPARKS.map((s) => {
					const px = (s.u < 0.25 ? -9.0 + s.u * 5.2 : -0.6 + ((s.u - 0.25) / 0.75) * 9.8) + Math.sin(phase * s.speedCycles + s.phase) * 0.35;
					const py = -3.8 + s.w * 7.6 + Math.cos(phase + s.phase) * 0.55;
					const pz = -1.0 - s.id * 0.22;
					const pulse = 0.68 + 0.28 * Math.sin(phase * s.speedCycles + s.phase);
					const col = PALETTE[s.id % PALETTE.length];
					if (s.id % 3 === 0) {
						return (
							<Mesh3d
								key={s.id}
								name={`ring-${s.id}`}
								transform={Transform.fromXyz(px, py, pz)
									.withRotation(Quat.fromEuler("XYZ", phase + s.tilt, phase * 0.5, 0))
									.withScale([0.16 * s.scale * pulse, 0.16 * s.scale * pulse, 0.16 * s.scale * pulse])}
							>
								<Torus major_radius={0.9} minor_radius={0.22} />
								<ToonMaterial base_color={col} outline={{ width: 1.4, color: "#1F140A" }} steps={2} />
							</Mesh3d>
						);
					}
					return (
						<Mesh3d
							key={s.id}
							name={`diamond-${s.id}`}
							transform={Transform.fromXyz(px, py, pz)
								.withRotation(Quat.fromEuler("XYZ", phase + s.tilt, phase * 1.5, deg(45)))
								.withScale([0.11 * s.scale * pulse, 0.11 * s.scale * pulse, 0.035])}
						>
							<Cuboid half_size={[1, 1, 1]} />
							<ToonMaterial base_color={col} outline={{ width: 1.3, color: "#1F140A" }} steps={2} />
						</Mesh3d>
					);
				})}
			</Canvas3D>
		</AbsoluteFill>
	);
}

registerRoot(() => (
	<Composition
		id="monster-pop"
		component={MonsterPop}
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
	/>
));
