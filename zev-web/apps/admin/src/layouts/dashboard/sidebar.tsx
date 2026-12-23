import { Highlight } from "@animate-ui/react/primitives/effects/highlight";
import {
	transition as motionTransition,
	useShouldReduceMotion,
	useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { Link, useLocation } from "@tanstack/react-router";
import { BotAvatar } from "@zev/bot-avatar";
import { cn } from "@zev/ui/lib/utils";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ZevLogo } from "@/components/ZevLogo";
import { useI18n } from "@/i18n";
import { useUserStore } from "@/store";
import { useLayoutStore } from "@/store/layout";
import { useThemeSettingsStore } from "@/store/theme-settings";
import { buildNavItems, NavItem, type NavItemType } from "./components/nav-item";
import { SidebarFireworksBackground } from "./components/sidebar-fireworks-background";

function SidebarUserCard({ collapsed, dark = false }: { collapsed: boolean; dark?: boolean }) {
	const userInfo = useUserStore((state) => state.userInfo);
	const nickname = userInfo?.nickname || userInfo?.username || "User";
	const roleName = userInfo?.role_name || (userInfo?.username ? `@${userInfo.username}` : "");

	return (
		<Link
			to={"/profile" as never}
			title={collapsed ? nickname : undefined}
			className={cn(
				"flex items-center gap-2.5 rounded-[11px] p-1.5 transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
				collapsed ? "justify-center" : "",
				dark ? "hover:bg-white/10 text-white" : "hover:bg-accent/70 text-foreground",
			)}
		>
			<BotAvatar
				size={30}
				track="hover"
				breathing={false}
				blink="off"
				src={userInfo?.avatar || undefined}
				alt={nickname}
				className={cn("shrink-0 ring-1", dark ? "ring-white/20" : "ring-border/80")}
			/>
			{!collapsed ? (
				<div className="min-w-0 flex-1 leading-tight">
					<div className="truncate text-[12.5px] font-semibold">{nickname}</div>
					{roleName ? (
						<div className={cn("truncate text-[11px] mt-0.5", dark ? "text-white/60" : "text-muted-foreground")}>
							{roleName}
						</div>
					) : null}
				</div>
			) : null}
		</Link>
	);
}

function DualRailSidebar({
	navItems,
	activePath,
	collapsed,
	toggleSidebar,
}: {
	navItems: NavItemType[];
	activePath: string;
	collapsed: boolean;
	toggleSidebar: () => void;
}) {
	const { t, translateMenu } = useI18n();
	const openCommandPalette = useLayoutStore((state) => state.openCommandPalette);
	const reduce = useShouldReduceMotion();
	const collapseTransition = useTempoTransition(reduce ? { duration: 0 } : motionTransition.collapse);

	const activeRootPath = useMemo(() => {
		const hit = navItems.find(
			(item) =>
				activePath === item.path || (item.children?.some((child) => activePath.startsWith(child.path)) ?? false),
		);
		return hit?.path ?? navItems[0]?.path ?? "";
	}, [navItems, activePath]);

	const [selectedRootPath, setSelectedRootPath] = useState(activeRootPath);
	useEffect(() => {
		if (activeRootPath) setSelectedRootPath(activeRootPath);
	}, [activeRootPath]);

	const selectedRoot = navItems.find((item) => item.path === selectedRootPath) ?? navItems[0];
	const subItems = selectedRoot?.children?.length ? selectedRoot.children : selectedRoot ? [selectedRoot] : [];

	return (
		<aside className="hidden md:flex h-full z-20 shrink-0 select-none">
			{/* 左侧固定 56px 墨曜一级图标轨（Criterion 风格） */}
			<div className="flex w-[56px] shrink-0 flex-col items-center justify-between bg-[var(--sidebar-dark-cap)] py-3 text-white/75 border-r border-white/10">
				<div className="flex flex-col items-center gap-2.5 w-full">
					<Link
						to={"/dashboard" as never}
						className="mb-1 flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-white/10"
					>
						<ZevLogo size={26} />
					</Link>
					<div className="flex w-full flex-col items-center gap-1 px-2">
						{navItems.map((item) => {
							const isActive = item.path === selectedRoot?.path;
							const label = translateMenu(item.path, item.name);
							return (
								<button
									key={item.path}
									type="button"
									title={label}
									aria-label={label}
									onClick={() => {
										setSelectedRootPath(item.path);
										if (collapsed) toggleSidebar();
									}}
									className={cn(
										"flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] transition-colors",
										isActive ? "bg-white/16 text-white shadow-xs" : "text-white/60 hover:bg-white/10 hover:text-white",
									)}
								>
									<item.icon className="h-[17px] w-[17px]" />
								</button>
							);
						})}
					</div>
				</div>
				<div className="flex flex-col items-center gap-2">
					<button
						type="button"
						onClick={toggleSidebar}
						aria-label={collapsed ? t("header.expandSidebar") : t("header.collapseSidebar")}
						className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-white/60 hover:bg-white/10 hover:text-white transition-colors"
					>
						{collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
					</button>
					<SidebarUserCard collapsed dark />
				</div>
			</div>

			{/* 右侧可折叠二级导航面板 */}
			<motion.div
				initial={false}
				animate={{ width: collapsed ? 0 : 196, opacity: collapsed ? 0 : 1 }}
				transition={collapseTransition}
				className="overflow-hidden border-r border-border bg-sidebar flex flex-col shrink-0"
			>
				<div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3.5">
					<span className="truncate text-[13.5px] font-semibold text-foreground">
						{selectedRoot ? translateMenu(selectedRoot.path, selectedRoot.name) : "Zev"}
					</span>
				</div>
				<div className="px-2.5 pt-2.5 pb-1 shrink-0">
					<button
						type="button"
						onClick={openCommandPalette}
						className="flex h-8 w-full cursor-pointer items-center justify-between rounded-[var(--ui-radius-control)] border border-border/80 bg-[var(--color-surface-inset)]/65 px-2.5 text-xs text-muted-foreground hover:border-[var(--color-line-strong)] hover:text-foreground transition-colors"
					>
						<span className="flex items-center gap-1.5 truncate">
							<Search className="h-3.5 w-3.5 shrink-0" />
							<span className="truncate">{t("header.search")}</span>
						</span>
						<kbd className="font-mono text-[10px] opacity-70 shrink-0">⌘K</kbd>
					</button>
				</div>
				<nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-2 flex flex-col gap-0.5">
					<Highlight
						hover
						controlledItems
						exitDelay={100}
						className="pointer-events-none inset-0 rounded-[var(--ui-radius-item)] bg-accent/55"
					>
						{subItems.map((item) => (
							<NavItem
								key={item.path}
								item={item}
								activePath={activePath}
								sidebarCollapsed={false}
								toggleSidebar={toggleSidebar}
							/>
						))}
					</Highlight>
				</nav>
				<div className="border-t border-border/75 p-2.5 shrink-0">
					<SidebarUserCard collapsed={false} />
				</div>
			</motion.div>
		</aside>
	);
}

/**
 * 4 套无底部展开/收缩按钮的高定侧栏：
 * - classic：贴边全高（Tempo/Quire 风）
 * - floating：悬浮连续圆角卡片
 * - dual：双栏图标轨 + 二级面板（Criterion 风）
 * - header-dark：深墨品牌帽 + 清透导航体（Parcel 风）
 */
export function Sidebar() {
	const location = useLocation();
	const { t } = useI18n();
	const sidebarCollapsed = useLayoutStore((state) => state.sidebarCollapsed);
	const toggleSidebar = useLayoutStore((state) => state.toggleSidebar);
	const openCommandPalette = useLayoutStore((state) => state.openCommandPalette);
	const sidebarStyle = useThemeSettingsStore((state) => state.sidebarStyle);
	const menus = useUserStore((state) => state.menus);

	const navItems = buildNavItems(menus);
	const reduce = useShouldReduceMotion();
	const collapseTransition = useTempoTransition(reduce ? { duration: 0 } : motionTransition.collapse);

	if (sidebarStyle === "dual") {
		return (
			<DualRailSidebar
				navItems={navItems}
				activePath={location.pathname}
				collapsed={sidebarCollapsed}
				toggleSidebar={toggleSidebar}
			/>
		);
	}

	const isFloating = sidebarStyle === "floating";
	const isHeaderDark = sidebarStyle === "header-dark";

	return (
		<motion.aside
			initial={false}
			animate={{ width: sidebarCollapsed ? 68 : 224 }}
			transition={collapseTransition}
			className={cn(
				"hidden md:flex flex-col z-20 relative overflow-hidden bg-sidebar shrink-0",
				isFloating
					? "zev-squircle h-full rounded-[var(--ui-radius-card)] border-[length:var(--ui-border-width)] border-border shadow-[var(--ui-surface-shadow)]"
					: "border-r border-border",
			)}
		>
			<SidebarFireworksBackground collapsed={sidebarCollapsed} />

			{/* 顶部品牌 + 折叠按钮 + （可选深墨帽搜索框） */}
			<div
				className={cn(
					"relative z-10 shrink-0 border-b",
					isHeaderDark
						? "bg-[var(--sidebar-dark-cap)] text-white border-white/10"
						: "bg-sidebar/80 border-border/80 backdrop-blur-[2px]",
				)}
			>
				<div
					className={cn(
						"group h-14 px-3 flex items-center overflow-hidden",
						sidebarCollapsed ? "justify-center" : "justify-between",
					)}
				>
					<Link to={"/dashboard" as never} className="flex items-center gap-2 min-w-0">
						<ZevLogo size={30} />
						{!sidebarCollapsed ? (
							<span
								className={cn(
									"text-[15px] font-semibold tracking-[-0.02em] truncate",
									isHeaderDark ? "text-white" : "text-foreground",
								)}
							>
								Zev
							</span>
						) : null}
					</Link>
					{!sidebarCollapsed ? (
						<button
							type="button"
							onClick={toggleSidebar}
							aria-label={t("header.collapseSidebar")}
							title={t("header.collapseSidebar")}
							className={cn(
								"flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[8px] transition-colors",
								isHeaderDark
									? "text-white/65 hover:bg-white/10 hover:text-white"
									: "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
							)}
						>
							<PanelLeftClose className="h-4 w-4" />
						</button>
					) : null}
				</div>

				{/* 展开态快捷搜索栏（呼应 Splice / Parcel 风格） */}
				{!sidebarCollapsed ? (
					<div className="px-3 pb-3">
						<button
							type="button"
							onClick={openCommandPalette}
							className={cn(
								"flex h-8 w-full cursor-pointer items-center justify-between rounded-[var(--ui-radius-control)] border px-2.5 text-xs transition-colors",
								isHeaderDark
									? "border-white/12 bg-white/8 text-white/65 hover:bg-white/12 hover:text-white"
									: "border-border/80 bg-[var(--color-surface-inset)]/65 text-muted-foreground hover:border-[var(--color-line-strong)] hover:text-foreground",
							)}
						>
							<span className="flex items-center gap-1.5 truncate">
								<Search className="h-3.5 w-3.5 shrink-0" />
								<span className="truncate">{t("header.search")}</span>
							</span>
							<kbd className="font-mono text-[10px] opacity-70 shrink-0">⌘K</kbd>
						</button>
					</div>
				) : null}
			</div>

			{/* 导航菜单区（不再预留 mb-11 底部折叠条空间） */}
			<nav className="relative z-10 flex-1 px-2.5 py-2.5 flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
				<Highlight
					hover
					controlledItems
					exitDelay={100}
					className="pointer-events-none inset-0 rounded-[var(--ui-radius-item)] bg-accent/55"
				>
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

			{/* 底部用户身份卡（折叠态额外呈现顶部展开入口） */}
			<div className="relative z-10 border-t border-border/75 p-2.5 shrink-0 bg-sidebar/85 backdrop-blur-xs space-y-1">
				{sidebarCollapsed ? (
					<button
						type="button"
						onClick={toggleSidebar}
						aria-label={t("header.expandSidebar")}
						title={t("header.expandSidebar")}
						className="mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-muted-foreground hover:bg-accent/70 hover:text-foreground transition-colors"
					>
						<PanelLeftOpen className="h-4 w-4" />
					</button>
				) : null}
				<SidebarUserCard collapsed={sidebarCollapsed} />
			</div>
		</motion.aside>
	);
}

export { MobileSidebar } from "./components/mobile-sidebar";
