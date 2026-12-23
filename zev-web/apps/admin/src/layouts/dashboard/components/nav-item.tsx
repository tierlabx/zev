import { AnimateIcon } from "@animate-ui/react/icons";
import { HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import {
	transition as motionTransition,
	spring,
	useShouldReduceMotion,
	useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { Link } from "@tanstack/react-router";
import { cn } from "@zev/ui/lib/utils";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { MenuItem } from "@/api/interface/system/user";
import { useI18n } from "@/i18n";
import { preloadRouteComponent } from "@/router/components";
import { getMenuIcon, type MenuIcon } from "@/utils/menu-icons";

export type NavItemType = {
	name: string;
	path: string;
	component?: string;
	icon: MenuIcon;
	children?: NavItemType[];
};

/**
 * 将后端菜单树转换为侧边栏导航项
 * 仅保留目录(M)和菜单(C)类型，过滤掉按钮(F)
 * 拼接父子路径生成完整路由
 */
export function buildNavItems(menus: MenuItem[], parentPath = ""): NavItemType[] {
	return menus
		.filter((m) => m.type === "M" || m.type === "C")
		.map((m) => {
			const fullPath = m.path.startsWith("/") ? m.path : `${parentPath}/${m.path}`.replace(/\/+/g, "/");

			const item: NavItemType = {
				name: m.name,
				path: fullPath,
				component: m.component,
				icon: getMenuIcon(m.icon),
			};

			if (m.children && m.children.length > 0) {
				item.children = buildNavItems(m.children, fullPath);
			}

			return item;
		});
}

export function NavItem({
	item,
	activePath,
	sidebarCollapsed,
	toggleSidebar,
}: {
	item: NavItemType;
	activePath: string;
	sidebarCollapsed: boolean;
	toggleSidebar: () => void;
}) {
	const { translateMenu } = useI18n();
	const displayName = translateMenu(item.path, item.name);
	const hasChildren = item.children && item.children.length > 0;
	const reduce = useShouldReduceMotion();
	const disclosureTransition = useTempoTransition(reduce ? { duration: 0 } : motionTransition.disclosure);
	const selectionTransition = useTempoTransition(reduce ? { duration: 0 } : spring.selection);

	// A parent is active if any of its children match the current route path
	const isChildActive = hasChildren && item.children?.some((child) => activePath.startsWith(child.path));
	const [expanded, setExpanded] = useState(isChildActive);

	useEffect(() => {
		if (isChildActive && !sidebarCollapsed) {
			setExpanded(true);
		}
	}, [isChildActive, sidebarCollapsed]);

	if (hasChildren) {
		return (
			<div className="space-y-1">
				{/* 整行悬停即播放图标动画，并由 HighlightItem 驱动侧栏共享 hover 滑块 */}
				<HighlightItem value={item.path}>
					<AnimateIcon animateOnHover asChild>
						<button
							type="button"
							onClick={() => {
								if (sidebarCollapsed) {
									toggleSidebar();
									setExpanded(true);
								} else {
									setExpanded(!expanded);
								}
							}}
							title={sidebarCollapsed ? displayName : undefined}
							className={cn(
								"w-full flex items-center justify-between px-3 py-2 rounded-[9px] cursor-pointer transition-colors relative z-[1] group whitespace-nowrap",
								sidebarCollapsed ? "justify-center" : "",
								isChildActive
									? "text-foreground font-semibold"
									: "text-muted-foreground font-medium hover:text-foreground",
							)}
						>
							<div className={cn("flex items-center", sidebarCollapsed ? "justify-center" : "gap-2.5")}>
								<item.icon
									className={cn(
										"h-[17px] w-[17px] shrink-0",
										isChildActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
									)}
								/>
								{!sidebarCollapsed && <span className="text-[13px] truncate relative z-10">{displayName}</span>}
							</div>
							{!sidebarCollapsed && (
								<ChevronDown
									className={cn(
										"h-4 w-4 transition-transform relative z-10",
										isChildActive ? "text-foreground" : "text-muted-foreground",
										expanded ? "rotate-180" : "",
									)}
								/>
							)}
						</button>
					</AnimateIcon>
				</HighlightItem>
				<AnimatePresence initial={false}>
					{expanded && !sidebarCollapsed && (
						<motion.div
							initial={{ height: 0, opacity: 0, overflow: "hidden" }}
							animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
							exit={{ height: 0, opacity: 0, overflow: "hidden" }}
							transition={disclosureTransition}
							className="ml-4 pl-2.5 border-l border-border/75 space-y-0.5 mt-0.5"
						>
							{item.children?.map((child) => (
								<NavItem
									key={child.path}
									item={child}
									activePath={activePath}
									sidebarCollapsed={sidebarCollapsed}
									toggleSidebar={toggleSidebar}
								/>
							))}
						</motion.div>
					)}
				</AnimatePresence>
			</div>
		);
	}

	const active = activePath === item.path;
	return (
		<HighlightItem value={item.path}>
			<AnimateIcon animateOnHover asChild>
				<Link
					to={item.path as never}
					title={sidebarCollapsed ? displayName : undefined}
					onMouseEnter={() => {
						void preloadRouteComponent(item.component);
					}}
					onFocus={() => {
						void preloadRouteComponent(item.component);
					}}
					className={cn(
						"flex items-center px-3 py-2 rounded-[9px] cursor-pointer transition-colors relative z-[1] group whitespace-nowrap",
						sidebarCollapsed ? "justify-center" : "gap-2.5",
						active ? "text-foreground font-semibold" : "text-muted-foreground font-medium hover:text-foreground",
					)}
				>
					{active && (
						<motion.div
							layoutId="sidebar-active"
							className="pointer-events-none absolute inset-0 rounded-[9px] bg-accent"
							transition={selectionTransition}
						/>
					)}
					<item.icon
						className={cn(
							"h-[17px] w-[17px] shrink-0 relative z-10 transition-colors",
							active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
						)}
					/>
					{!sidebarCollapsed && <span className="text-[13px] truncate relative z-10">{displayName}</span>}
				</Link>
			</AnimateIcon>
		</HighlightItem>
	);
}
