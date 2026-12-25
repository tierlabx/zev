import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

interface AnticipationSendButtonProps {
	isStreaming: boolean;
	disabled?: boolean;
	onSend: () => void;
	onStop: () => void;
	sendLabel: string;
	stopLabel: string;
	variant?: "composer" | "dock";
	className?: string;
}

/**
 * UI Moments · 蓄力纸飞机发送按钮（Anticipation Send）：
 * - 发送瞬间纸飞机先微微左下回缩蓄力，再斜飞离场，新纸飞机随即柔和落位
 * - 流式输出时弹性切换为带呼吸脉冲点的停止按钮
 */
export function AnticipationSendButton({
	isStreaming,
	disabled = false,
	onSend,
	onStop,
	sendLabel,
	stopLabel,
	variant = "composer",
	className,
}: AnticipationSendButtonProps) {
	const reduce = useShouldReduceMotion();
	const [flightId, setFlightId] = useState(0);
	const [isLaunching, setIsLaunching] = useState(false);
	const timerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (timerRef.current !== null) {
				window.clearTimeout(timerRef.current);
			}
		};
	}, []);

	const handleSendClick = () => {
		if (disabled || isStreaming) return;
		if (!reduce) {
			setIsLaunching(true);
			setFlightId((n) => n + 1);
			if (timerRef.current !== null) {
				window.clearTimeout(timerRef.current);
			}
			timerRef.current = window.setTimeout(() => {
				setIsLaunching(false);
				timerRef.current = null;
			}, 420);
		}
		onSend();
	};

	const isDock = variant === "dock";

	return (
		<AnimatePresence mode="wait" initial={false}>
			{isStreaming ? (
				<motion.button
					key="moment-stop"
					type="button"
					onClick={onStop}
					aria-label={stopLabel}
					title={stopLabel}
					initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.78 }}
					animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
					exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.78 }}
					whileTap={reduce ? undefined : { scale: 0.9 }}
					transition={{ type: "spring", stiffness: 420, damping: 28 }}
					className={cn(
						"inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-destructive text-destructive-foreground shadow-xs transition-colors hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
						isDock ? "h-7 w-7 rounded-full" : "h-8 rounded-lg px-2.5 text-xs font-medium",
						className,
					)}
				>
					<span className="relative flex size-2.5 items-center justify-center">
						{!reduce ? (
							<span className="absolute inline-flex h-full w-full animate-ping rounded-xs bg-current opacity-55" />
						) : null}
						<span className="relative inline-flex size-2 rounded-[2px] bg-current" />
					</span>
					{!isDock ? <span>{stopLabel}</span> : null}
				</motion.button>
			) : (
				<motion.button
					key="moment-send"
					type="button"
					disabled={disabled}
					onClick={handleSendClick}
					aria-label={sendLabel}
					title={sendLabel}
					initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
					animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
					exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
					whileTap={reduce || disabled ? undefined : { scale: 0.88 }}
					transition={{ type: "spring", stiffness: 420, damping: 26 }}
					className={cn(
						"relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden bg-primary text-primary-foreground shadow-xs transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
						isDock ? "h-7 w-7 rounded-full" : "h-8 w-8 rounded-lg",
						className,
					)}
				>
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.svg
							key={flightId}
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
							initial={
								reduce || flightId === 0 ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: -14, y: 14, scale: 0.7 }
							}
							animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
							exit={
								reduce
									? { opacity: 0 }
									: {
											x: [0, -3.5, 18],
											y: [0, 3.5, -18],
											scale: [1, 0.86, 0.72],
											opacity: [1, 1, 0],
										}
							}
							transition={
								reduce
									? { duration: 0.12 }
									: isLaunching
										? { duration: 0.36, times: [0, 0.28, 1], ease: [0.22, 1, 0.36, 1] }
										: { type: "spring", stiffness: 360, damping: 24 }
							}
							className={isDock ? "size-3.5" : "size-4"}
						>
							<path d="M22 2 11 13" />
							<path d="M22 2 15 22 11 13 2 9 22 2z" />
						</motion.svg>
					</AnimatePresence>
				</motion.button>
			)}
		</AnimatePresence>
	);
}
