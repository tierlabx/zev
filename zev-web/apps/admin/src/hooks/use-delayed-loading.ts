import { useEffect, useRef, useState } from "react";

export interface DelayedLoadingOptions {
	/** 延迟防闪烁阈值（ms），默认 300ms */
	delayMs?: number;
	/** 一旦显示后的最短驻留时长（ms），默认 280ms */
	minDurationMs?: number;
}

/**
 * 遵循 DESIGN.md 7.8 等待分级协议：
 * - 请求耗时 < 300ms 时不闪烁 Spinner / Skeleton
 * - 一旦触发显示，至少驻留 280ms 以确保视觉顺滑
 */
export function useDelayedLoading(
	isLoading: boolean,
	{ delayMs = 300, minDurationMs = 280 }: DelayedLoadingOptions = {},
): boolean {
	const [visible, setVisible] = useState(false);
	const shownAtRef = useRef<number | null>(null);

	useEffect(() => {
		if (isLoading) {
			const timer = window.setTimeout(() => {
				shownAtRef.current = Date.now();
				setVisible(true);
			}, delayMs);
			return () => window.clearTimeout(timer);
		}

		if (!visible || shownAtRef.current === null) {
			return;
		}
		const elapsed = Date.now() - shownAtRef.current;
		const remain = Math.max(0, minDurationMs - elapsed);
		const timer = window.setTimeout(() => {
			shownAtRef.current = null;
			setVisible(false);
		}, remain);
		return () => window.clearTimeout(timer);
	}, [isLoading, visible, delayMs, minDurationMs]);

	return visible;
}
