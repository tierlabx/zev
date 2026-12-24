import { Outlet, useRouterState } from "@tanstack/react-router";
import { cn } from "@zev/ui/lib/utils";
import { PageTransition } from "@/components/animate-ui/components/page-transition";
import { LAYOUT_MAIN_PROGRESS_ID } from "@/utils/progress";

export function Main() {
	// 3D 态势仪表盘直接边到边融入 Main，去除外层内边距与滚动留白
	const isDashboard = useRouterState({
		select: (s) => s.location.pathname === "/dashboard" || s.location.pathname === "/",
	});

	return (
		<main id={LAYOUT_MAIN_PROGRESS_ID} className="flex-1 flex flex-col relative overflow-hidden bg-transparent">
			{/* 使用固定视口容器承载 view-transition 快照，避免滚动内容溢出遮挡顶栏/侧边栏 */}
			<PageTransition effect="iris" className="flex-1 flex flex-col min-h-0 overflow-hidden bg-transparent">
				<div
					className={cn(
						"flex-1 flex flex-col min-h-0",
						isDashboard ? "overflow-hidden" : "p-4 overflow-y-auto overflow-x-hidden",
					)}
				>
					<div className={cn("flex-1 flex flex-col min-h-0 min-w-0", !isDashboard && "pb-4")}>
						<Outlet />
					</div>
				</div>
			</PageTransition>
		</main>
	);
}
