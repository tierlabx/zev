import * as CheckboxPrimitive from "@animate-ui/react/primitives/radix-ui/checkbox";
import { cn } from "@zev/ui/lib/utils";
import { Check, Minus } from "lucide-react";
import * as React from "react";

export type CheckboxProps = React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>;

const Checkbox = React.forwardRef<React.ElementRef<typeof CheckboxPrimitive.Root>, CheckboxProps>(
	({ className, checked, ...props }, ref) => (
		<CheckboxPrimitive.Root
			ref={ref}
			checked={checked}
			className={cn(
				"peer flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-muted-foreground/60 bg-background text-primary-foreground shadow-none transition-[background-color,border-color,box-shadow] outline-none",
				"focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
				"data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary",
				"disabled:cursor-not-allowed disabled:opacity-50",
				className,
			)}
			{...props}
		>
			<CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
				{checked === "indeterminate" ? (
					<Minus className="size-3.5" strokeWidth={3} />
				) : (
					<Check className="size-3.5" strokeWidth={3} />
				)}
			</CheckboxPrimitive.Indicator>
		</CheckboxPrimitive.Root>
	),
);
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
