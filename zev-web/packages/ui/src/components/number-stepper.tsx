import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number";
import { spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { Minus, Plus } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

export interface NumberStepperProps {
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	ariaLabel?: string;
}

/**
 * 基于 Animate UI SlidingNumber 的带滚动数字与弹簧按压步进控件。
 * 点击数字区域可直接键入数值，支持键盘上下方向键增减。
 */
export function NumberStepper({
	value,
	onChange,
	min = 0,
	max = 9999,
	step = 1,
	disabled = false,
	className,
	id,
	name,
	ariaLabel,
}: NumberStepperProps) {
	const reduce = useShouldReduceMotion();
	const pressSpring = useTempoTransition(spring.press);
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState("");

	const safeValue = Number.isFinite(value) ? value : min;
	const clamp = (n: number) => Math.min(max, Math.max(min, n));

	const commit = (next: number) => {
		if (disabled) return;
		onChange(clamp(Math.round(next / step) * step));
	};

	const startEdit = () => {
		if (disabled) return;
		setDraft(String(safeValue));
		setEditing(true);
	};

	const finishEdit = () => {
		setEditing(false);
		const parsed = Number(draft.trim());
		if (draft.trim() !== "" && Number.isFinite(parsed)) {
			commit(parsed);
		}
	};

	return (
		<div
			className={cn(
				"inline-flex h-9 w-full items-center justify-between rounded-[10px] border border-input bg-[var(--color-surface-inset)]/55 p-1 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[var(--shadow-focus)]",
				disabled && "opacity-55 cursor-not-allowed",
				className,
			)}
		>
			<motion.button
				type="button"
				whileTap={reduce || disabled ? undefined : { scale: 0.9 }}
				transition={pressSpring}
				disabled={disabled || safeValue <= min}
				onClick={() => commit(safeValue - step)}
				aria-label="Decrease"
				className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] bg-card text-foreground border border-border/70 transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
			>
				<Minus className="h-3.5 w-3.5" />
			</motion.button>

			{editing ? (
				<input
					id={id}
					name={name}
					type="text"
					inputMode="numeric"
					aria-label={ariaLabel}
					value={draft}
					onChange={(e) => setDraft(e.target.value.replace(/[^0-9-]/g, ""))}
					onBlur={finishEdit}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							finishEdit();
						} else if (e.key === "Escape") {
							setEditing(false);
						} else if (e.key === "ArrowUp") {
							e.preventDefault();
							commit(safeValue + step);
							setDraft(String(clamp(safeValue + step)));
						} else if (e.key === "ArrowDown") {
							e.preventDefault();
							commit(safeValue - step);
							setDraft(String(clamp(safeValue - step)));
						}
					}}
					className="w-full min-w-[48px] bg-transparent px-2 text-center font-mono text-sm font-medium text-foreground tabular-nums outline-none"
				/>
			) : (
				<button
					type="button"
					id={id}
					aria-label={ariaLabel}
					disabled={disabled}
					onClick={startEdit}
					onKeyDown={(e) => {
						if (e.key === "ArrowUp") {
							e.preventDefault();
							commit(safeValue + step);
						} else if (e.key === "ArrowDown") {
							e.preventDefault();
							commit(safeValue - step);
						}
					}}
					className="flex flex-1 min-w-[48px] h-7 cursor-text items-center justify-center rounded-[6px] px-2 font-mono text-sm font-medium text-foreground tabular-nums hover:bg-card/60 outline-none"
				>
					<SlidingNumber number={safeValue} initiallyStable />
				</button>
			)}

			<motion.button
				type="button"
				whileTap={reduce || disabled ? undefined : { scale: 0.9 }}
				transition={pressSpring}
				disabled={disabled || safeValue >= max}
				onClick={() => commit(safeValue + step)}
				aria-label="Increase"
				className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] bg-card text-foreground border border-border/70 transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
			>
				<Plus className="h-3.5 w-3.5" />
			</motion.button>
		</div>
	);
}
