import NumberFlow, { type Format } from "@number-flow/react";

export interface AnimatedNumberProps {
	value: number;
	format?: Format;
	prefix?: string;
	suffix?: string;
	className?: string;
}

/**
 * 轻量数字滚动过渡组件（基于 @number-flow/react）：
 * 适用于仪表盘 KPI、审计计数与实时遥测指标的平滑跳变。
 */
export function AnimatedNumber({ value, format, prefix, suffix, className }: AnimatedNumberProps) {
	return <NumberFlow value={value} format={format} prefix={prefix} suffix={suffix} className={className} />;
}
