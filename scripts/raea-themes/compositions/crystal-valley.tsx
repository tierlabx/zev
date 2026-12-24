import { Composition, registerRoot } from "raea";
import bg from "../assets/crystal-valley.png";
import { IllustratedBackdrop } from "../shared/IllustratedBackdrop";
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from "../shared/loop";

registerRoot(() => (
	<Composition
		id="crystal-valley"
		width={WIDTH}
		height={HEIGHT}
		fps={FPS}
		durationInFrames={DURATION_FRAMES}
		component={() => (
			<IllustratedBackdrop
				src={bg}
				bgColor="#102B3A"
				particleMode="stars"
				particleColors={["#E0FAFF", "#7CEBFF", "#FFF5CC"]}
				particleCount={36}
				particleSalt={1408}
				bloomIntensity={0.55}
				ambientGlow={{
					left: -100,
					top: -100,
					size: 920,
					colorRgba: "rgba(124,235,255,0.24)",
					maxOpacity: 0.45,
				}}
			/>
		)}
	/>
));
