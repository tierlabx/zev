import NProgress from "nprogress";

export const LAYOUT_MAIN_PROGRESS_ID = "zev-layout-main";
const LAYOUT_MAIN_PARENT = `#${LAYOUT_MAIN_PROGRESS_ID}`;
const FALLBACK_PARENT = "body";

let currentParent = FALLBACK_PARENT;

NProgress.configure({
	showSpinner: false,
	trickleSpeed: 180,
	minimum: 0.14,
	easing: "ease",
	speed: 280,
	parent: currentParent,
});

// 遵循 DESIGN.md 7.8 节 300ms 防闪烁阈值：<300ms 的常规切页不显示顶部进度条；
// 仅真实慢加载（>300ms）触发显示，触发后至少驻留 260ms 保证节奏连贯
const START_DELAY_MS = 300;
const MIN_VISIBLE_MS = 260;
const SAFETY_TIMEOUT_MS = 12000;

let navActive = false;
let isStarted = false;
let startedAt = 0;
let startTimer: ReturnType<typeof setTimeout> | null = null;
let finishTimer: ReturnType<typeof setTimeout> | null = null;
let safetyTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers(): void {
	if (startTimer !== null) {
		clearTimeout(startTimer);
		startTimer = null;
	}
	if (finishTimer !== null) {
		clearTimeout(finishTimer);
		finishTimer = null;
	}
	if (safetyTimer !== null) {
		clearTimeout(safetyTimer);
		safetyTimer = null;
	}
}

function resolveProgressParent(): string {
	if (typeof document !== "undefined" && document.getElementById(LAYOUT_MAIN_PROGRESS_ID)) {
		return LAYOUT_MAIN_PARENT;
	}
	return FALLBACK_PARENT;
}

function syncProgressParent(): void {
	const nextParent = resolveProgressParent();
	if (nextParent === currentParent) {
		return;
	}
	if (typeof document === "undefined") {
		NProgress.configure({ parent: nextParent });
		currentParent = nextParent;
		return;
	}
	// 旧挂载容器仍存在时先移除旧 DOM 再切配置；若已随 Layout 卸载则先切配置避免 NProgress.remove() 访问 null 节点报错
	const hasCurrentParent = document.querySelector(currentParent) !== null;
	if (hasCurrentParent) {
		NProgress.remove();
		NProgress.configure({ parent: nextParent });
	} else {
		NProgress.configure({ parent: nextParent });
		NProgress.remove();
	}
	currentParent = nextParent;
}

function stopProgress(immediate = false): void {
	navActive = false;
	if (startTimer !== null) {
		clearTimeout(startTimer);
		startTimer = null;
	}
	if (safetyTimer !== null) {
		clearTimeout(safetyTimer);
		safetyTimer = null;
	}
	const parentMissing =
		currentParent !== FALLBACK_PARENT &&
		typeof document !== "undefined" &&
		document.querySelector(currentParent) === null;

	if (parentMissing) {
		clearTimers();
		isStarted = false;
		startedAt = 0;
		NProgress.status = null;
		NProgress.configure({ parent: FALLBACK_PARENT });
		currentParent = FALLBACK_PARENT;
		NProgress.remove();
		return;
	}

	if (!isStarted) {
		return;
	}

	const elapsed = Date.now() - startedAt;
	if (!immediate && elapsed < MIN_VISIBLE_MS) {
		if (finishTimer !== null) {
			clearTimeout(finishTimer);
		}
		finishTimer = setTimeout(() => {
			finishTimer = null;
			if (!navActive && isStarted) {
				isStarted = false;
				startedAt = 0;
				NProgress.done();
			}
		}, MIN_VISIBLE_MS - elapsed);
		return;
	}

	if (finishTimer !== null) {
		clearTimeout(finishTimer);
		finishTimer = null;
	}
	isStarted = false;
	startedAt = 0;
	NProgress.done();
}

function startNow(): void {
	if (startTimer !== null) {
		clearTimeout(startTimer);
		startTimer = null;
	}
	if (finishTimer !== null) {
		clearTimeout(finishTimer);
		finishTimer = null;
	}
	if (!isStarted) {
		syncProgressParent();
		isStarted = true;
		startedAt = Date.now();
		NProgress.start();
	}
	if (safetyTimer !== null) {
		clearTimeout(safetyTimer);
	}
	// 兜底释放：防止异常中断或重定向导致进度条永久悬挂
	safetyTimer = setTimeout(() => {
		forceStopRouteProgress();
	}, SAFETY_TIMEOUT_MS);
}

/** 路由导航开始时调用（配合 TanStack Router onBeforeLoad） */
export function startNavigationProgress(): void {
	navActive = true;
	if (isStarted) {
		// 连续切换目标路由时重置安全兜底计时器，保持进度条连贯推进
		startNow();
		return;
	}
	if (startTimer === null) {
		startTimer = setTimeout(() => {
			startTimer = null;
			if (navActive) {
				startNow();
			}
		}, START_DELAY_MS);
	}
}

/** 路由导航解析提交完成后调用（仅配合 TanStack Router onResolved） */
export function finishNavigationProgress(): void {
	stopProgress(false);
}

/** 强制收尾并重置所有状态 */
export function forceStopRouteProgress(): void {
	stopProgress(true);
}
