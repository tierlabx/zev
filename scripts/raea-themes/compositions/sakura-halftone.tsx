import { Composition, registerRoot } from "raea";
import bg from "../assets/sakura-halftone.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="sakura-halftone"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#F2ECE4"
				particleMode="petals"
				particleColors={["#E06395", "#F5B2CC", "#FBE0EB"]}
				particleCount={36}
				particleSalt={1405}
				motionAmp={0.008}
			/>
		)}
	/>
));
