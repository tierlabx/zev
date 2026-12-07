import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { type HTMLAttributes, useCallback } from "react";

/**
 * E3 莫兰迪毛玻璃悬浮卡片：
 * 桌面指针移动时追踪 --mx / --my 更新燕麦铂银微光边框；减动画与触屏模式下自动静默。
 */
export function PointerGlowCard({ className, children, onPointerMove, ...props }: HTMLAttributes<HTMLDivElement>) {
	const reduce = useShouldReduceMotion();

	const handlePointerMove = useCallback(
		(event: React.PointerEvent<HTMLDivElement>) => {
			if (!reduce && event.pointerType !== "touch") {
				const rect = event.currentTarget.getBoundingClientRect();
				event.currentTarget.style.setProperty("--mx", `${(event.clientX - rect.left).toFixed(1)}px`);
				event.currentTarget.style.setProperty("--my", `${(event.clientY - rect.top).toFixed(1)}px`);
			}
			onPointerMove?.(event);
		},
		[reduce, onPointerMove],
	);

	return (
		<div
			onPointerMove={handlePointerMove}
			className={cn("zev-glass-card pointer-events-auto rounded-[18px] p-4 overflow-hidden", className)}
			{...props}
		>
			{children}
		</div>
	);
}
