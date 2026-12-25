import { Navigate, useRouterState } from "@tanstack/react-router";
import { cn } from "@zev/ui/lib/utils";
import { useEffect, useRef, useState } from "react";
import type { MenuItem } from "@/api/interface/system/user";
import { getUserInfoApi } from "@/api/system/auth";
import { UploadFloatingTray } from "@/components/storage";
import { ThemeArtDecorations, ThemeSceneBackdrop } from "@/components/theme-deck";
import { useI18n } from "@/i18n";
import { scheduleIdleRoutePreload } from "@/router/components";
import {
	clearSessionAndRedirectToLogin,
	invalidateRouter,
	isRedirectingToLogin,
	syncRouterRoutes,
} from "@/router/session";
import { useUserStore } from "@/store";
import { useLayoutStore } from "@/store/layout";
import { useThemeSettingsStore } from "@/store/theme-settings";
import { Header } from "./header";
import { Main } from "./main";
import { Sidebar } from "./sidebar";
import { TagsView } from "./tags-view";

function collectMenuComponentKeys(items: MenuItem[]): string[] {
	const keys: string[] = [];
	for (const item of items) {
		if (item.type === "C" && item.component) {
			keys.push(item.component);
		}
		if (item.children?.length) {
			keys.push(...collectMenuComponentKeys(item.children));
		}
	}
	return keys;
}

function menuSignature(items: MenuItem[]): string {
	return JSON.stringify(
		items.map((m) => [m.ID, m.path, m.component, m.perms, m.children ? menuSignature(m.children) : ""]),
	);
}

export default function DashboardLayout() {
	const { t } = useI18n();
	const token = useUserStore((state) => state.token);
	const userInfo = useUserStore((state) => state.userInfo);
	const menus = useUserStore((state) => state.menus);
	const setUserInfo = useUserStore((state) => state.setUserInfo);
	const immersive = useLayoutStore((state) => state.immersive);
	const setImmersive = useLayoutStore((state) => state.setImmersive);
	const sidebarStyle = useThemeSettingsStore((state) => state.sidebarStyle);

	const [loading, setLoading] = useState(false);
	const syncedTokenRef = useRef<string | null>(null);

	const currentPath = useRouterState({
		select: (s) => s.location.pathname,
	});
	const resolvedPath = useRouterState({
		select: (s) => s.resolvedLocation?.pathname,
	});
	const isNavigatingToLogin = currentPath === "/login" || resolvedPath === "/login";

	// 离开仪表盘时自动退出沉浸全屏，防止切换其他业务页被隐藏壳子困住
	useEffect(() => {
		if (immersive && currentPath !== "/dashboard" && currentPath !== "/") {
			setImmersive(false);
		}
	}, [immersive, currentPath, setImmersive]);

	// 空闲时段静默预热所有已授权菜单路由分包，确保点击任意菜单即时播放 iris 切页动画
	useEffect(() => {
		if (!userInfo || menus.length === 0) return;
		return scheduleIdleRoutePreload(collectMenuComponentKeys(menus));
	}, [userInfo, menus]);

	// 每次挂载或 token 变化时向服务端校验并同步最新菜单与权限，防止清库重建后仍读 localStorage 旧菜单缓存
	useEffect(() => {
		if (!token) {
			syncedTokenRef.current = null;
			return;
		}
		if (syncedTokenRef.current === token) return;
		syncedTokenRef.current = token;

		const needBlockingSpinner = !useUserStore.getState().userInfo;
		if (needBlockingSpinner) {
			setLoading(true);
		}
		const prevSig = menuSignature(useUserStore.getState().menus);

		getUserInfoApi()
			.then((info) => {
				setUserInfo(info);
				const nextMenus = info.menus || [];
				if (prevSig !== menuSignature(nextMenus)) {
					syncRouterRoutes(nextMenus);
					void invalidateRouter();
				}
			})
			.catch(() => {
				if (needBlockingSpinner) {
					clearSessionAndRedirectToLogin();
				}
			})
			.finally(() => {
				if (needBlockingSpinner) {
					setLoading(false);
				}
			});
	}, [token, setUserInfo]);

	if (!token) {
		if (isNavigatingToLogin || isRedirectingToLogin()) {
			return <div className="min-h-screen w-full bg-background" />;
		}
		return <Navigate to="/login" replace viewTransition={false} />;
	}

	// 仅在本地无任何用户信息缓存且正在拉取时显示加载态
	if (!userInfo || loading) {
		return (
			<div className="flex h-screen w-full items-center justify-center bg-background">
				<div className="flex flex-col items-center gap-3">
					<div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
					<span className="text-sm text-muted-foreground">{t("common.loading")}</span>
				</div>
			</div>
		);
	}

	const isFloatingShell = !immersive && sidebarStyle === "floating";

	return (
		<div
			className={cn(
				"relative flex h-screen w-full overflow-hidden bg-transparent",
				isFloatingShell && "md:p-2.5 md:gap-2.5",
			)}
		>
			<ThemeSceneBackdrop />
			{!immersive ? <ThemeArtDecorations /> : null}
			{!immersive ? <Sidebar /> : null}
			<div
				data-zev-surface={isFloatingShell ? "shell" : undefined}
				className={cn(
					"relative z-10 flex-1 flex flex-col min-w-0 min-h-0 bg-transparent",
					isFloatingShell &&
						"zev-squircle md:rounded-[var(--ui-radius-card)] md:border-[length:var(--ui-border-width)] md:border-border md:shadow-[var(--ui-surface-shadow)] md:overflow-hidden",
				)}
			>
				{!immersive ? <Header /> : null}
				{!immersive ? <TagsView /> : null}
				<Main />
			</div>
			{!immersive ? <UploadFloatingTray /> : null}
		</div>
	);
}
