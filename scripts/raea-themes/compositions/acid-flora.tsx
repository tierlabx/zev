import { Composition, registerRoot } from "raea";
import bg from "../assets/acid-flora.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="acid-flora"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#8E1240"
				particleMode="pop"
				particleColors={["#C9F23A", "#FCEBF3", "#FF4D8E", "#E6FF70"]}
				particleCount={18}
				particleSalt={1406}
			/>
		)}
	/>
));
