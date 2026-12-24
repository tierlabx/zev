import { Composition, registerRoot } from "raea";
import bg from "../assets/midnight-tide.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="midnight-tide"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#07132A"
				particleMode="stars"
				particleColors={["#FFE4C9", "#F2AB84", "#C6DBFF"]}
				particleCount={36}
				particleSalt={1402}
				bloomIntensity={0.55}
				ambientGlow={{
					left: -80,
					top: 120,
					size: 860,
					colorRgba: "rgba(242,171,132,0.28)",
					maxOpacity: 0.45,
				}}
			/>
		)}
	/>
));
