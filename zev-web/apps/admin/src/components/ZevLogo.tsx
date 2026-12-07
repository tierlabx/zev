import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { useId } from "react";

export interface ZevLogoProps {
	/** 渲染尺寸（px），支持 16 / 26 / 32 / 40 / 56 等；<= 20px 时自动隐藏倒影细线并微增主线宽以保证锐利 */
	size?: number;
	/** 是否启用周期性燕麦铂银游鱼掠光（悬停掠光始终启用；减弱动效模式下自动静默关闭） */
	ambient?: boolean;
	/** 纯单色剪影模式 */
	monochrome?: boolean;
	className?: string;
	"aria-label"?: string;
}

const MAIN_PATH =
	"M 12.5 16 C 24 14.2 38 14.2 48.2 14.8 C 52.2 15.1 53.5 18.4 50.6 21.4 L 13.4 42.6 C 10.5 45.6 11.8 48.9 15.8 49.2 C 26 49.8 40 49.8 51.5 48";

/**
 * Zev 官方品牌标志「流澜 · Flow Z」内联动态 SVG 组件。
 * 严格直接内联 DOM（严禁 <use> 包裹动画图形），支持亮/暗莫兰迪色板自适应、小尺寸笔画校准与减弱动效降级。
 */
export function ZevLogo({
	size = 32,
	ambient = true,
	monochrome = false,
	className,
	"aria-label": ariaLabel = "Zev",
}: ZevLogoProps) {
	const uid = useId();
	const reduce = useShouldReduceMotion();
	const isCompact = size <= 20 || monochrome;
	const inkGradientId = `zev-flow-ink-${uid}`;
	const sheenGradientId = `zev-flow-sheen-${uid}`;

	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 64 64"
			fill="none"
			role="img"
			aria-label={ariaLabel}
			data-ambient={ambient && !reduce && !monochrome ? "true" : "false"}
			className={cn("zev-logo-flow block shrink-0 overflow-visible", className)}
		>
			{!monochrome ? (
				<defs>
					<linearGradient id={inkGradientId} x1="10" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="var(--logo-ink)" />
						<stop offset="56%" stopColor="var(--logo-mid)" />
						<stop offset="100%" stopColor="var(--logo-ink)" />
					</linearGradient>
					<linearGradient id={sheenGradientId} x1="12" y1="14" x2="52" y2="50" gradientUnits="userSpaceOnUse">
						<stop offset="0%" stopColor="var(--logo-sheen)" />
						<stop offset="50%" stopColor="var(--logo-sheen-bright)" />
						<stop offset="100%" stopColor="var(--logo-sheen)" />
					</linearGradient>
				</defs>
			) : null}

			{!isCompact ? (
				<>
					<path
						className="zev-flow-under"
						d="M 15.5 23.8 C 25.5 22.8 34.5 22.8 40.5 23.2"
						stroke="var(--logo-ring)"
						strokeWidth={2.2}
						strokeLinecap="round"
					/>
					<path
						className="zev-flow-under"
						d="M 23.5 40.8 C 29.5 41.2 38.5 41.2 48.5 40.2"
						stroke="var(--logo-ring)"
						strokeWidth={2.2}
						strokeLinecap="round"
					/>
				</>
			) : null}

			<path
				d={MAIN_PATH}
				stroke={monochrome ? "currentColor" : `url(#${inkGradientId})`}
				strokeWidth={isCompact ? 10.6 : 9.4}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>

			{!monochrome && !reduce ? (
				<path
					className="zev-flow-sheen"
					d={MAIN_PATH}
					stroke={`url(#${sheenGradientId})`}
					strokeWidth={isCompact ? 3.8 : 3.4}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			) : null}
		</svg>
	);
}
