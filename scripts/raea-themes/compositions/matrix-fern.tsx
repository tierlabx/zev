import { Composition, registerRoot } from "raea";
import bg from "../assets/matrix-fern.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="matrix-fern"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#041209"
				particleMode="fireflies"
				particleColors={["#45C774", "#B8F2C9", "#7CF5A5"]}
				particleCount={40}
				particleSalt={1407}
				bloomIntensity={0.65}
			/>
		)}
	/>
));
