import type { AxiosInstance } from "axios";
import { installMockFetch } from "./fetch-interceptor";
import { registerAgentHandlers } from "./handlers/agent";
import { registerAuthHandlers } from "./handlers/auth";
import { registerStorageHandlers } from "./handlers/storage";
import { registerSystemHandlers } from "./handlers/system";
import { MockRouter } from "./router";

let installed = false;

/**
 * 仅在 VITE_MOCK=true 时由传输层按需装配：
 * - 为 Axios 实例替换自定义 Adapter（零侵入业务代码与 API 函数）
 * - 仅为 3 条 SSE 流式端点挂载 scoped fetch 拦截器
 * 在正常构建下整个 src/mock 目录会被 Vite Tree-Shaking 完全移除（0 字节残留）。
 */
export function installMockLayer(axiosInstance: AxiosInstance) {
	if (installed) return;
	installed = true;

	const router = new MockRouter(45);
	registerAuthHandlers(router);
	registerSystemHandlers(router);
	registerAgentHandlers(router);
	registerStorageHandlers(router);

	axiosInstance.defaults.adapter = router.toAxiosAdapter();
	installMockFetch();
}
