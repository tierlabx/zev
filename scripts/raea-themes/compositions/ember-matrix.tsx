import { Composition, registerRoot } from "raea";
import bg from "../assets/ember-matrix.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="ember-matrix"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#140907"
				particleMode="embers"
				particleColors={["#F7B538", "#FF8C2A", "#E64A19", "#FFE59E"]}
				particleCount={42}
				particleSalt={1404}
				bloomIntensity={0.68}
			/>
		)}
	/>
));
