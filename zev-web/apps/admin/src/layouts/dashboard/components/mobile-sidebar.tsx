import { Highlight } from "@animate-ui/react/primitives/effects/highlight";
import { useLocation } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetTrigger } from "@zev/ui/components/sheet";
import { ZevLogo } from "@/components/ZevLogo";
import { useUserStore } from "@/store";
import { buildNavItems, NavItem } from "./nav-item";
import { SidebarFireworksBackground } from "./sidebar-fireworks-background";

export function MobileSidebar({ children }: { children: React.ReactNode }) {
	const location = useLocation();
	const menus = useUserStore((state) => state.menus);
	const navItems = buildNavItems(menus);
	const toggleSidebar = () => {}; // Dummy toggle for mobile

	return (
		<Sheet>
			<SheetTrigger asChild>{children}</SheetTrigger>
			<SheetContent side="left" className="w-[216px] p-0 bg-sidebar border-r-border">
				<div className="relative flex flex-col h-full overflow-hidden">
					<SidebarFireworksBackground />
					<div className="group h-14 px-3.5 flex items-center justify-center gap-2.5 border-b border-border overflow-hidden shrink-0 relative z-10 bg-sidebar/78 backdrop-blur-[1px]">
						<div className="flex size-8 items-center justify-center shrink-0">
							<ZevLogo size={28} />
						</div>
						<span className="text-[17px] font-semibold tracking-[-0.03em] truncate whitespace-nowrap text-foreground">
							Zev
						</span>
					</div>
					<nav className="relative z-10 flex-1 px-2.5 py-3 flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden mb-11">
						<Highlight hover controlledItems exitDelay={100} className="inset-0 rounded-[9px] bg-accent/55">
							{navItems.map((item) => (
								<NavItem
									key={item.path}
									item={item}
									activePath={location.pathname}
									sidebarCollapsed={false}
									toggleSidebar={toggleSidebar}
								/>
							))}
						</Highlight>
					</nav>
				</div>
			</SheetContent>
		</Sheet>
	);
}
