import { Composition, registerRoot } from "raea";
import bg from "../assets/sky-whale.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="sky-whale"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#0B1528"
				particleMode="stars"
				particleColors={["#D6E7F7", "#8ABCF2", "#F5FAFF"]}
				particleCount={40}
				particleSalt={1409}
				bloomIntensity={0.58}
			/>
		)}
	/>
));
