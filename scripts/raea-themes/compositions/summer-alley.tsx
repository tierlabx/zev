import { AbsoluteFill, Composition, Img, registerRoot, useCurrentFrame } from "raea";
import { Canvas3D, ToneMapping } from "raea/3d";
import { Camera3d } from "raea/camera";
import { LinearRgba, Srgba } from "raea/color";
import { AmbientLight, DirectionalLight } from "raea/light";
import { Mesh3d, Sphere } from "raea/mesh";
import { StandardMaterial } from "raea/pbr";
import { Quat, Transform } from "raea/transform";
import bg from "../assets/summer-alley.png";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH, createParticleSeeds, deg, loopPhase } from "../shared/loop";

const PETALS = createParticleSeeds(28, 1102);
const DUST = createParticleSeeds(24, 1118);
const DUST_EMISSIVE = LinearRgba.from(Srgba.hex("#FFF5CC")).mul(2.0);

function SummerAlley() {
	const f = useCurrentFrame();
	const phase = loopPhase(f);
	// 温柔呼吸运镜
	const scale = 1.015 + Math.sin(phase) * 0.01;
	const tx = Math.sin(phase) * 5;
	const ty = Math.cos(phase) * 3;
	const sunGlow = 0.06 + 0.05 * Math.sin(phase);

	return (
		<AbsoluteFill style={{ background: "#2A9FD6", overflow: "hidden" }}>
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
			{/* 左上暖阳呼吸光晕 */}
			<div
				style={{
					position: "absolute",
					left: -120,
					top: -120,
					width: 960,
					height: 960,
					borderRadius: 480,
					background: "radial-gradient(circle, rgba(255,232,168,0.45) 0%, rgba(255,232,168,0) 70%)",
					opacity: sunGlow * 3,
				}}
			/>
			<Canvas3D layered>
				<Camera3d
					transform={Transform.fromXyz(0, 0, 12.0).lookingAt([0, 0, 0])}
					projection={{ Perspective: { fov: deg(42), far: 80 } }}
				/>
				<ToneMapping mode="none" />
				<AmbientLight brightness={180} color="#fff5e6" />
				<DirectionalLight
					transform={Transform.fromXyz(-6, 8, 6).lookingAt([0, 0, 0])}
					illuminance={12000}
				/>

				{/* 随微风轻柔斜飘的三角梅花瓣（独立 z 层防擦碰 + 平滑整周期漂浮防瞬移） */}
				{PETALS.map((p) => {
					const px = -8.8 + p.u * 17.6 + Math.sin(phase + p.phase) * 0.9;
					const py = -3.8 + p.v * 8.4 + Math.cos(phase * p.speedCycles + p.phase) * 0.65;
					const pz = -1.0 - p.id * 0.14;
					const col = p.huePick > 0.4 ? "#FF6F61" : "#FFA596";
					return (
							<Mesh3d
							key={p.id}
							name={`petal-${p.id}`}
							transform={Transform.fromXyz(px, py, pz)
								.withRotation(Quat.fromEuler("XYZ", phase * 2 + p.tilt, phase + p.phase, phase * 1.3))
								.withScale([0.075 * p.scale, 0.02, 0.042 * p.scale])}
						>
							<Sphere radius={1} />
							<StandardMaterial base_color={col} unlit />
						</Mesh3d>
					);
				})}

				{/* 阳光悬浮微尘 */}
				{DUST.map((d) => {
					const px = -9.0 + d.u * 15.0 + Math.sin(phase + d.phase) * 0.4;
					const py = -4.5 + d.v * 9.5 + Math.cos(phase + d.phase) * 0.3;
					const pz = -5.2 - d.id * 0.12;
					const pulse = 0.55 + 0.45 * Math.sin(phase * d.speedCycles + d.phase);
					return (
						<Mesh3d key={d.id} name={`dust-${d.id}`} transform={Transform.fromXyz(px, py, pz)}>
							<Sphere radius={(0.022 + d.scale * 0.024) * pulse} />
							<StandardMaterial base_color="#FFF7D6" emissive={DUST_EMISSIVE} unlit />
						</Mesh3d>
					);
				})}
			</Canvas3D>
		</AbsoluteFill>
	);
}

registerRoot(() => (
	<Composition
		id="summer-alley"
		component={SummerAlley}
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
	/>
));
