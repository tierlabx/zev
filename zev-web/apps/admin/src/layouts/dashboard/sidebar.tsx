import { Highlight } from "@animate-ui/react/primitives/effects/highlight";
import {
	transition as motionTransition,
	useShouldReduceMotion,
	useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { useLocation } from "@tanstack/react-router";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ZevLogo } from "@/components/ZevLogo";
import { useUserStore } from "@/store";
import { useLayoutStore } from "@/store/layout";
import { buildNavItems, NavItem } from "./components/nav-item";
import { SidebarFireworksBackground } from "./components/sidebar-fireworks-background";

export function Sidebar() {
	const location = useLocation();
	const sidebarCollapsed = useLayoutStore((state) => state.sidebarCollapsed);
	const toggleSidebar = useLayoutStore((state) => state.toggleSidebar);
	const menus = useUserStore((state) => state.menus);

	const navItems = buildNavItems(menus);
	const reduce = useShouldReduceMotion();
	const collapseTransition = useTempoTransition(reduce ? { duration: 0 } : motionTransition.collapse);
	const labelTransition = useTempoTransition(reduce ? { duration: 0 } : motionTransition.collapseLabel);

	return (
		<motion.aside
			initial={false}
			animate={{ width: sidebarCollapsed ? 64 : 216 }}
			transition={collapseTransition}
			className="bg-sidebar border-r border-border flex flex-col z-20 relative overflow-hidden hidden md:flex"
		>
			<SidebarFireworksBackground collapsed={sidebarCollapsed} />
			<div className="group h-14 px-3.5 flex items-center justify-center gap-2.5 border-b border-border overflow-hidden shrink-0 relative z-10 bg-sidebar/78 backdrop-blur-[1px]">
				<div className="flex size-8 items-center justify-center shrink-0">
					<ZevLogo size={28} />
				</div>
				<AnimatePresence>
					{!sidebarCollapsed && (
						<motion.span
							initial={{ opacity: 0, width: 0 }}
							animate={{ opacity: 1, width: "auto" }}
							exit={{ opacity: 0, width: 0 }}
							transition={labelTransition}
							className="text-[17px] font-semibold tracking-[-0.03em] text-foreground truncate whitespace-nowrap"
						>
							Zev
						</motion.span>
					)}
				</AnimatePresence>
			</div>
			<nav className="relative z-10 flex-1 px-2.5 py-3 flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden mb-11">
				<Highlight hover controlledItems exitDelay={100} className="inset-0 rounded-[9px] bg-accent/55">
					{navItems.map((item) => (
						<NavItem
							key={item.path}
							item={item}
							activePath={location.pathname}
							sidebarCollapsed={sidebarCollapsed}
							toggleSidebar={toggleSidebar}
						/>
					))}
				</Highlight>
			</nav>
			<button
				type="button"
				className="absolute bottom-0 left-0 right-0 h-11 border-t border-border flex items-center justify-center cursor-pointer hover:bg-accent/70 text-muted-foreground hover:text-foreground transition-colors bg-sidebar/85 backdrop-blur-xs z-20 w-full"
				onClick={toggleSidebar}
			>
				{sidebarCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
			</button>
		</motion.aside>
	);
}

export { MobileSidebar } from "./components/mobile-sidebar";
