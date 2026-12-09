import { Skeleton } from "@zev/ui/components/skeleton";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ReliefDashboardView } from "./dashboard/relief/ReliefDashboardView";

const ClassicDashboardView = lazy(() =>
	import("./dashboard/ClassicDashboardView").then((module) => ({
		default: module.ClassicDashboardView,
	})),
);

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

/**
 * 经典仪表盘按需分包加载占位（仅用户主动切至 classic 视图且分包未命中缓存时展示，严格遵循莫兰迪无套娃发丝面规范）
 */
function ClassicDashboardSkeleton() {
	return (
		<div className="flex flex-col gap-4 pb-6 shrink-0" aria-busy="true">
			<div className="flex justify-end">
				<Skeleton className="h-8 w-28 rounded-[10px]" />
			</div>
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{[0, 1, 2, 3].map((slot) => (
					<div
						key={slot}
						className="flex flex-col gap-3 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-5"
					>
						<div className="flex items-center justify-between gap-2">
							<Skeleton className="h-4 w-20" />
							<Skeleton className="size-4 rounded-full" />
						</div>
						<Skeleton className="h-7 w-24" />
						<Skeleton className="h-3.5 w-32" />
					</div>
				))}
			</div>
			<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
				<div className="lg:col-span-4 flex flex-col gap-4">
					<div className="flex flex-col gap-4 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
						<Skeleton className="h-5 w-32" />
						<Skeleton className="h-56 w-full rounded-[10px]" />
					</div>
					<div className="flex flex-col gap-3 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
						<Skeleton className="h-5 w-28" />
						<Skeleton className="h-28 w-full rounded-[10px]" />
					</div>
				</div>
				<div className="lg:col-span-3 flex flex-col gap-4">
					<div className="flex flex-col gap-3 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
						<Skeleton className="h-5 w-28" />
						<Skeleton className="h-36 w-full rounded-[10px]" />
					</div>
					<div className="flex-1 flex flex-col gap-3 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
						<Skeleton className="h-5 w-28" />
						<Skeleton className="h-9 w-full" />
						<Skeleton className="h-9 w-full" />
						<Skeleton className="h-9 w-5/6" />
					</div>
				</div>
			</div>
		</div>
	);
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
		return (
			<Suspense fallback={<ClassicDashboardSkeleton />}>
				<ClassicDashboardView onSwitchToRelief={() => handleSwitchMode("relief")} />
			</Suspense>
		);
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
