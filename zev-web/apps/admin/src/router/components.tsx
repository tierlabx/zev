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
const AgentPlayground = lazyRouteComponent(() => import("@/pages/agent/playground"));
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
	"agent/playground/index": AgentPlayground,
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
	const target = componentMap[componentKey] as (RouteComponent & { preload?: () => Promise<unknown> }) | undefined;
	if (!target?.preload) {
		return Promise.resolve();
	}
	return target.preload().then(
		() => undefined,
		() => undefined,
	);
}

/**
 * 在浏览器空闲时段分批预热已授权菜单对应的路由分包，
 * 避免点击二级目录或首次切换菜单时因同步拉取 chunk 阻塞 iris 切页动效。
 * 仅在生产环境启用：开发模式下 Vite 按文件提供未打包 ESM，全量预热会挤占 HTTP/1.1 连接池与转译队列导致页面卡顿。
 */
export function scheduleIdleRoutePreload(componentKeys: string[]): () => void {
	if (!import.meta.env.PROD) {
		return () => {};
	}
	const uniqueKeys = Array.from(new Set(componentKeys.filter((k) => Boolean(k && componentMap[k]))));
	if (uniqueKeys.length === 0 || typeof window === "undefined") {
		return () => {};
	}

	let cancelled = false;
	let cursor = 0;
	let idleId: number | null = null;
	let timerId: ReturnType<typeof setTimeout> | null = null;

	const runBatch = () => {
		if (cancelled || cursor >= uniqueKeys.length) return;
		// 每轮空闲仅预热 2 个分包，不抢占首屏与当前页交互主线程
		const batch = uniqueKeys.slice(cursor, cursor + 2);
		cursor += batch.length;
		void Promise.all(batch.map((key) => preloadRouteComponent(key))).finally(() => {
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
			timerId = setTimeout(runBatch, 300);
		}
	};

	// 首屏稳定 1.2s 后再静默启动，不干扰登录过场与首屏渲染
	timerId = setTimeout(scheduleNext, 1200);

	return () => {
		cancelled = true;
		if (timerId !== null) clearTimeout(timerId);
		if (idleId !== null && "cancelIdleCallback" in window) {
			window.cancelIdleCallback(idleId);
		}
	};
}
