import { Composition, registerRoot } from "raea";
import bg from "../assets/crane-ink.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="crane-ink"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#031514"
				particleMode="stars"
				particleColors={["#EF5A42", "#F4B8A8", "#E6ECEA"]}
				particleCount={26}
				particleSalt={1501}
				leftBias={0.68}
				bloomIntensity={0.45}
				motionAmp={0.008}
				ambientGlow={{
					left: -100,
					top: -80,
					size: 920,
					colorRgba: "rgba(239,90,66,0.22)",
					maxOpacity: 0.42,
				}}
			/>
		)}
	/>
));
