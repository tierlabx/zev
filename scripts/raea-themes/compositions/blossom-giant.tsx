import { Composition, registerRoot } from "raea";
import bg from "../assets/blossom-giant.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="blossom-giant"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#041C5C"
				particleMode="petals"
				particleColors={["#F6C2DB", "#FFE4F0", "#E99AC1"]}
				particleCount={34}
				particleSalt={1401}
				motionAmp={0.008}
			/>
		)}
	/>
));
