import {
	scale as motionScale,
	ReducedMotionConfig,
	spring,
	useShouldReduceMotion,
	useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { animate, type HTMLMotionProps, motion, useMotionTemplate, useMotionValue } from "motion/react";
import * as React from "react";

export interface ShinyButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
	children: React.ReactNode;
	className?: string;
}

const ShinyButtonInner = React.forwardRef<HTMLButtonElement, ShinyButtonProps>(
	({ children, className, ...props }, ref) => {
		const reduce = useShouldReduceMotion();
		const tapTransition = useTempoTransition(spring.press);
		const sheenPercent = useMotionValue(100);

		React.useEffect(() => {
			if (reduce) {
				sheenPercent.set(-100);
				return;
			}
			const controls = animate(sheenPercent, -100, {
				repeat: Number.POSITIVE_INFINITY,
				repeatType: "loop",
				repeatDelay: 1.4,
				duration: 1.6,
				ease: "easeInOut",
			});
			return () => controls.stop();
		}, [reduce, sheenPercent]);

		const sheenGradient = useMotionTemplate`linear-gradient(115deg, transparent calc(${sheenPercent}% - 22%), color-mix(in srgb, var(--color-morandi-sand, #bfb3a2) 34%, transparent) calc(${sheenPercent}% + 2%), transparent calc(${sheenPercent}% + 26%))`;
		const borderGradient = useMotionTemplate`linear-gradient(-75deg, color-mix(in srgb, var(--color-morandi-sand, #bfb3a2) 14%, transparent) calc(${sheenPercent}% + 20%), color-mix(in srgb, var(--color-morandi-sand, #bfb3a2) 55%, transparent) calc(${sheenPercent}% + 25%), color-mix(in srgb, var(--color-morandi-sand, #bfb3a2) 14%, transparent) calc(${sheenPercent}% + 100%))`;

		return (
			<motion.button
				ref={ref}
				whileTap={reduce ? undefined : { scale: motionScale.press, transition: tapTransition }}
				{...props}
				className={cn(
					"relative overflow-hidden rounded-lg px-6 py-2 font-medium transition-[background-color,box-shadow,transform] duration-300 ease-out hover:shadow-md",
					className,
				)}
			>
				{!reduce ? (
					<motion.span
						aria-hidden="true"
						style={{ backgroundImage: sheenGradient }}
						className="pointer-events-none absolute inset-0 z-0"
					/>
				) : null}
				<span className="inherit-text-color relative z-10 flex h-full w-full items-center justify-center gap-2 text-sm tracking-wide">
					{children}
				</span>
				<motion.span
					aria-hidden="true"
					style={{
						backgroundImage: borderGradient,
						mask: "linear-gradient(rgb(0,0,0), rgb(0,0,0)) content-box, linear-gradient(rgb(0,0,0), rgb(0,0,0))",
						maskComposite: "exclude",
					}}
					className="pointer-events-none absolute inset-0 z-10 block rounded-[inherit] p-px"
				/>
			</motion.button>
		);
	},
);
ShinyButtonInner.displayName = "ShinyButtonInner";

export const ShinyButton = React.forwardRef<HTMLButtonElement, ShinyButtonProps>((props, ref) => (
	<ReducedMotionConfig>
		<ShinyButtonInner ref={ref} {...props} />
	</ReducedMotionConfig>
));
ShinyButton.displayName = "ShinyButton";
