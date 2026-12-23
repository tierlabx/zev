import { lazyRouteComponent, type RouteComponent } from "@tanstack/react-router";

// --- 使用 TanStack Router 原生 lazyRouteComponent，支持 .preload() 并在分包加载完成前不挂载空白占位 ---
/**
 * 稳定的后台管理壳子懒加载引用：
 * - 访问 /login 时不将侧栏、顶栏、全局搜索、通知与上传托盘打入首屏 index.js；
 * - 模块顶层单一引用确保 router.update({ routeTree }) 重建动态路由时不卸载重挂布局壳子；
 * - 登录过场期间由 Login.tsx 并行预加载分包，TanStack Router 原生等待 chunk 就绪后无白屏挂载。
 */
const DashboardLayout = lazyRouteComponent(() => import("@/layouts/dashboard"));
const Dashboard = lazyRouteComponent(() => import("@/pages/Dashboard"));
const UserManagement = lazyRouteComponent(() => import("@/pages/system/user"));
const RoleManagement = lazyRouteComponent(() => import("@/pages/system/role"));
const MenuManagement = lazyRouteComponent(() => import("@/pages/system/menu"));
const DeptManagement = lazyRouteComponent(() => import("@/pages/system/dept"));
const DictManagement = lazyRouteComponent(() => import("@/pages/system/dict"));
const NoticeManagement = lazyRouteComponent(() => import("@/pages/system/notice"));
const LogManagement = lazyRouteComponent(() => import("@/pages/system/log"));
const MessagesCenter = lazyRouteComponent(() => import("@/pages/messages"));
const Profile = lazyRouteComponent(() => import("@/pages/profile"));
const AgentProvider = lazyRouteComponent(() => import("@/pages/agent/provider"));
const AgentWorkspace = lazyRouteComponent(() => import("@/pages/agent/workspace"));
const AgentTraces = lazyRouteComponent(() => import("@/pages/agent/traces"));
const AgentEvals = lazyRouteComponent(() => import("@/pages/agent/evals"));
const StorageFiles = lazyRouteComponent(() => import("@/pages/storage/files"));
const StorageConfig = lazyRouteComponent(() => import("@/pages/storage/config"));
const AiChat = lazyRouteComponent(() => import("@/pages/ai-chat"));
const Forbidden = lazyRouteComponent(() => import("@/pages/Forbidden"));
const NotFound = lazyRouteComponent(() => import("@/pages/NotFound"));

/**
 * 后端菜单 component 字段 → 前端 React 组件的映射表
 *
 * 后端 seed.json 中的 component 值需要在此注册才能正确渲染。
 * 新增页面时只需在此处添加映射，无需修改路由代码。
 */
export const componentMap: Record<string, RouteComponent> = {
	"dashboard/index": Dashboard,
	"system/user/index": UserManagement,
	"system/role/index": RoleManagement,
	"system/menu/index": MenuManagement,
	"system/dept/index": DeptManagement,
	"system/dict/index": DictManagement,
	"system/notice/index": NoticeManagement,
	"system/log/index": LogManagement,
	"messages/index": MessagesCenter,
	"profile/index": Profile,
	"agent/provider/index": AgentProvider,
	"agent/workspace/index": AgentWorkspace,
	"agent/traces/index": AgentTraces,
	"agent/evals/index": AgentEvals,
	"storage/files/index": StorageFiles,
	"storage/config/index": StorageConfig,
	"ai-chat/index": AiChat,
};

/**
 * 已注册的前端页面组件路径清单（供菜单组件选择器点选）
 */
export const REGISTERED_COMPONENT_PATHS: readonly string[] = Object.keys(componentMap);

/**
 * 后台管理布局壳子组件（独立导出，不进入 componentMap 以保持 seed.json 映射纯粹）
 */
export const DashboardLayoutComponent: RouteComponent = DashboardLayout;

/**
 * 主动预热后台管理壳子分包与 TanStack Router 内部懒加载缓存（失败静默不阻断导航）
 */
export function preloadDashboardLayout(): Promise<void> {
	return (DashboardLayout.preload?.() ?? import("@/layouts/dashboard")).then(
		() => undefined,
		() => undefined,
	);
}

/**
 * 403 无权限兜底组件（独立导出，不进入 componentMap 以保持 seed.json 映射纯粹）
 */
export const ForbiddenComponent: RouteComponent = Forbidden;

/**
 * 404 兜底组件
 */
export const NotFoundComponent: RouteComponent = NotFound;

/**
 * 按菜单 component 键主动预加载对应路由分包（利用 lazyRouteComponent 内置 .preload()，失败静默不阻断导航）
 */
export function preloadRouteComponent(componentKey?: string): Promise<void> {
	if (!componentKey) {
		return Promise.resolve();
	}
	const target = componentMap[componentKey] as { preload?: () => Promise<unknown> | undefined } | undefined;
	const preload = target?.preload;
	if (!preload) {
		return Promise.resolve();
	}
	return Promise.resolve(preload()).then(
		() => undefined,
		() => undefined,
	);
}

// 仅在空闲时静默预热最高频的核心一级业务页，重型图表与低频后台页改由侧栏悬停/聚焦按需预热
const IDLE_PRELOAD_PRIORITY_KEYS = new Set([
	"ai-chat/index",
	"agent/provider/index",
	"agent/workspace/index",
	"storage/files/index",
]);

/**
 * 在浏览器空闲时段温和预热高频已授权路由分包，
 * 避免全量拉起含大型图表库的页面导致首屏后网络请求爆发与主线程长任务；其余菜单由导航悬停/聚焦触发预热。
 * 仅在生产环境启用：开发模式下 Vite 按文件提供未打包 ESM，全量预热会挤占 HTTP/1.1 连接池与转译队列导致页面卡顿。
 */
export function scheduleIdleRoutePreload(componentKeys: string[]): () => void {
	if (!import.meta.env.PROD) {
		return () => {};
	}
	const uniqueKeys = Array.from(
		new Set(componentKeys.filter((k) => Boolean(k && IDLE_PRELOAD_PRIORITY_KEYS.has(k) && componentMap[k]))),
	);
	if (uniqueKeys.length === 0 || typeof window === "undefined") {
		return () => {};
	}

	let cancelled = false;
	let cursor = 0;
	let idleId: number | null = null;
	let timerId: ReturnType<typeof setTimeout> | null = null;

	const runBatch = () => {
		if (cancelled || cursor >= uniqueKeys.length) return;
		// 每次空闲仅预热 1 个高频分包，避免与实时态势渲染抢占主线程
		const key = uniqueKeys[cursor];
		cursor += 1;
		void preloadRouteComponent(key).finally(() => {
			if (!cancelled && cursor < uniqueKeys.length) {
				scheduleNext();
			}
		});
	};

	const scheduleNext = () => {
		if (cancelled) return;
		if ("requestIdleCallback" in window) {
			idleId = window.requestIdleCallback(runBatch, { timeout: 2500 });
		} else {
			timerId = setTimeout(runBatch, 400);
		}
	};

	// 避开首屏冷启动与 3D 沙盘初始化黄金窗口（4s 后再静默预热）
	timerId = setTimeout(scheduleNext, 4000);

	return () => {
		cancelled = true;
		if (timerId !== null) clearTimeout(timerId);
		if (idleId !== null && "cancelIdleCallback" in window) {
			window.cancelIdleCallback(idleId);
		}
	};
}
