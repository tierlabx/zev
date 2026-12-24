import { AbsoluteFill, Composition, Img, registerRoot, useCurrentFrame } from "raea";
import { Bloom, Canvas3D, ToneMapping } from "raea/3d";
import { Camera3d } from "raea/camera";
import { LinearRgba, Srgba } from "raea/color";
import { Mesh3d, Sphere } from "raea/mesh";
import { StandardMaterial } from "raea/pbr";
import { Transform } from "raea/transform";
import bg from "../assets/forest-fireflies.png";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH, createParticleSeeds, deg, loopPhase, loopWave } from "../shared/loop";

const FIREFLIES = createParticleSeeds(42, 1203);
const LIME_GLOW = LinearRgba.from(Srgba.hex("#D4F857")).mul(3.4);
const SOFT_GLOW = LinearRgba.from(Srgba.hex("#EEFF9C")).mul(2.4);

function ForestFireflies() {
	const f = useCurrentFrame();
	const phase = loopPhase(f);
	const scale = 1.015 + Math.sin(phase) * 0.01;
	const tx = Math.sin(phase) * 4;
	const ty = Math.cos(phase) * 3;

	return (
		<AbsoluteFill style={{ background: "#040D0B", overflow: "hidden" }}>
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
				<Bloom intensity={0.65} threshold={0.9} />

				{/* 42 只立体荧光萤火虫，按整周期 Lissajous 轨迹在林间错落飞舞 */}
				{FIREFLIES.map((s) => {
					// 约 75% 萤火虫聚集在左侧夜溪与树冠间，右侧暗林仅留稀疏微光
					const inLeft = s.id % 4 !== 0;
					const baseX = inLeft ? -8.6 + s.u * 9.8 : 1.5 + s.u * 7.2;
					const px = baseX + Math.sin(phase * s.speedCycles + s.phase) * (0.38 + s.w * 0.36);
					const py = -4.2 + s.v * 8.4 + Math.cos(phase + s.phase * 1.3) * (0.28 + s.u * 0.22);
					const pz = -1.0 - s.id * 0.14;
					const blink = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * loopWave(f, s.speedCycles, s.phase), 1.6);
					const r = (inLeft ? 0.026 + s.scale * 0.04 : 0.018 + s.scale * 0.024) * blink;
					return (
						<Mesh3d key={s.id} name={`firefly-${s.id}`} transform={Transform.fromXyz(px, py, pz)}>
							<Sphere radius={r} />
							<StandardMaterial
								base_color="#F0FFAD"
								emissive={s.huePick > 0.4 ? LIME_GLOW : SOFT_GLOW}
								unlit
							/>
						</Mesh3d>
					);
				})}
			</Canvas3D>
		</AbsoluteFill>
	);
}

registerRoot(() => (
	<Composition
		id="forest-fireflies"
		component={ForestFireflies}
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
	/>
));
