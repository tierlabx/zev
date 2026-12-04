import { useCallback, useEffect, useState } from "react";
import { ClassicDashboardView } from "./dashboard/ClassicDashboardView";
import { ReliefDashboardView } from "./dashboard/relief/ReliefDashboardView";

type DashboardViewMode = "relief" | "classic";

const VIEW_MODE_STORAGE_KEY = "zev:dashboard-view-mode";

function readInitialViewMode(): DashboardViewMode {
	if (typeof window === "undefined") return "relief";
	try {
		const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
		return saved === "classic" ? "classic" : "relief";
	} catch {
		return "relief";
	}
}

function saveViewMode(mode: DashboardViewMode): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
	} catch {
		// 隐私模式下 localStorage 不可用时静默忽略
	}
}

export default function Dashboard() {
	const [viewMode, setViewMode] = useState<DashboardViewMode>(readInitialViewMode);
	const [isImmersive, setIsImmersive] = useState(false);

	const handleSwitchMode = useCallback((nextMode: DashboardViewMode) => {
		setViewMode(nextMode);
		if (nextMode === "classic") {
			setIsImmersive(false);
		}
		saveViewMode(nextMode);
	}, []);

	const handleToggleImmersive = useCallback(() => {
		setIsImmersive((prev) => !prev);
	}, []);

	// 沉浸全屏态下支持 Esc 一键退出
	useEffect(() => {
		if (!isImmersive) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setIsImmersive(false);
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [isImmersive]);

	if (viewMode === "classic") {
		return <ClassicDashboardView onSwitchToRelief={() => handleSwitchMode("relief")} />;
	}

	return (
		<div className="flex-1 flex flex-col min-h-0">
			<ReliefDashboardView
				isImmersive={isImmersive}
				onToggleImmersive={handleToggleImmersive}
				onSwitchToClassic={() => handleSwitchMode("classic")}
			/>
		</div>
	);
}
