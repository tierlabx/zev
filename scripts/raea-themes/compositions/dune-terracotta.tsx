import { Composition, registerRoot } from "raea";
import bg from "../assets/dune-terracotta.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="dune-terracotta"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#2C2118"
				particleMode="stars"
				particleColors={["#F6E3BC", "#E8A878", "#EDE1CB"]}
				particleCount={32}
				particleSalt={1502}
				leftBias={0.7}
				bloomIntensity={0.4}
				motionAmp={0.008}
				ambientGlow={{
					left: -80,
					top: -60,
					size: 880,
					colorRgba: "rgba(246,204,132,0.24)",
					maxOpacity: 0.4,
				}}
			/>
		)}
	/>
));
