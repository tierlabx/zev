import type { MenuItem } from "@/api/interface/system/user";
import { queryClient } from "@/api/queryClient";
import { useUserStore } from "@/store";
import { useTagsStore } from "@/store/tags";
import { getFrontendRouteOptions } from "@/utils/menu-utils";

export interface RouterBridge {
	updateMenus: (menus: MenuItem[]) => void;
	navigateToLogin: () => Promise<void>;
	invalidate: () => Promise<void>;
	getCurrentPathname?: () => string;
}

let routerBridge: RouterBridge | null = null;
let isClearingSession = false;

/**
 * 供布局壳子判断是否正在执行退出跳转流程，避免并发挂载 <Navigate> 抢占导航
 */
export function isRedirectingToLogin(): boolean {
	return isClearingSession;
}

/**
 * 由 router/index.tsx 在创建实例后注册运行时桥接能力，
 * 避免 api/request、layouts、pages 与 router 实例之间形成循环依赖。
 */
export function registerRouterBridge(bridge: RouterBridge): void {
	routerBridge = bridge;
}

/**
 * 运行时用最新菜单重建 TanStack Router 路由树（无需整页刷新），并裁剪无权访问的残留标签页
 */
export function syncRouterRoutes(menus: MenuItem[]): void {
	if (menus.length === 0) {
		useTagsStore.getState().resetViews();
	} else {
		const allowedPaths = new Set(getFrontendRouteOptions(menus).map((item) => item.path));
		useTagsStore.getState().pruneViews(allowedPaths);
	}
	routerBridge?.updateMenus(menus);
}

/**
 * 触发当前路由重新校验与加载
 */
export function invalidateRouter(): Promise<void> {
	return routerBridge?.invalidate() ?? Promise.resolve();
}

function getCurrentPath(): string {
	const bridgePath = routerBridge?.getCurrentPathname?.();
	if (bridgePath) return bridgePath;
	if (typeof window !== "undefined") return window.location.pathname;
	return "";
}

/**
 * 清空当前登录会话（用户凭证、标签页缓存、Query 缓存、动态路由）并无刷新跳转至登录页。
 * 具备幂等与防重入保护：先在当前路由树上关闭 ViewTransition 完成向 /login 的导航，
 * 再收敛旧动态路由树，彻底避免卸载当前路由分支引发的空白卡死。
 */
export function clearSessionAndRedirectToLogin(): void {
	const alreadyAtLogin = getCurrentPath() === "/login";
	if (!useUserStore.getState().token && alreadyAtLogin) {
		return;
	}
	if (isClearingSession) {
		return;
	}

	isClearingSession = true;
	useUserStore.getState().logout();
	useTagsStore.getState().resetViews();
	queryClient.clear();

	if (routerBridge) {
		const bridge = routerBridge;
		void bridge
			.navigateToLogin()
			.catch(() => undefined)
			.then(() => {
				// 导航落地 /login 后再收敛动态路由树，防止退出瞬间卸载当前路由组件导致空白
				bridge.updateMenus([]);
				if (getCurrentPath() !== "/login") {
					return bridge.invalidate().catch(() => undefined);
				}
				return undefined;
			})
			.finally(() => {
				isClearingSession = false;
			});
	} else if (typeof window !== "undefined" && !alreadyAtLogin) {
		isClearingSession = false;
		window.location.replace("/login");
	} else {
		isClearingSession = false;
	}
}
