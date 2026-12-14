import { useCallback, useEffect } from "react";
import { useLayoutStore } from "@/store/layout";
import { ReliefDashboardView } from "./dashboard/relief/ReliefDashboardView";

export default function Dashboard() {
	const immersive = useLayoutStore((state) => state.immersive);
	const setImmersive = useLayoutStore((state) => state.setImmersive);
	const toggleImmersive = useLayoutStore((state) => state.toggleImmersive);

	const handleToggleImmersive = useCallback(() => {
		const next = !immersive;
		toggleImmersive();

		if (typeof document === "undefined") return;
		if (next) {
			if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
				void document.documentElement.requestFullscreen().catch(() => {});
			}
		} else if (document.fullscreenElement && document.exitFullscreen) {
			void document.exitFullscreen().catch(() => {});
		}
	}, [immersive, toggleImmersive]);

	// 监听浏览器原生全屏退出（如按 Esc 退出全屏）与无原生全屏支持时的 Esc 键兜底
	useEffect(() => {
		const handleFullscreenChange = () => {
			if (!document.fullscreenElement) {
				setImmersive(false);
			}
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && immersive) {
				setImmersive(false);
			}
		};
		document.addEventListener("fullscreenchange", handleFullscreenChange);
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("fullscreenchange", handleFullscreenChange);
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [immersive, setImmersive]);

	// 页面卸载时确保恢复正常壳子布局
	useEffect(() => {
		return () => {
			setImmersive(false);
			if (typeof document !== "undefined" && document.fullscreenElement && document.exitFullscreen) {
				void document.exitFullscreen().catch(() => {});
			}
		};
	}, [setImmersive]);

	return (
		<div className="flex-1 flex flex-col min-h-0">
			<ReliefDashboardView isImmersive={immersive} onToggleImmersive={handleToggleImmersive} />
		</div>
	);
}
