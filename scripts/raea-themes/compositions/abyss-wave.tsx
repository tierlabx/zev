import { Composition, registerRoot } from "raea";
import bg from "../assets/abyss-wave.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="abyss-wave"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#031924"
				particleMode="stars"
				particleColors={["#A6F4F9", "#24B7CC", "#E8FEFF"]}
				particleCount={40}
				particleSalt={1403}
				bloomIntensity={0.62}
			/>
		)}
	/>
));
