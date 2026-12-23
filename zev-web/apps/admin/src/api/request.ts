import axios, { type AxiosRequestConfig } from "axios";
import { toast } from "sonner";
import { t } from "@/i18n";
import { clearSessionAndRedirectToLogin } from "@/router/session";
import { useUserStore } from "@/store";

export class RequestError extends Error {
	status?: number;
	constructor(message: string, status?: number) {
		super(message);
		this.name = "RequestError";
		this.status = status;
	}
}

const service = axios.create({
	baseURL: "/api",
	timeout: 10000,
});

// 仅在 VITE_MOCK=true（如 GitHub Pages 演示站）按需装配 Mock Adapter；正常构建由 Vite 自动 Tree-Shaking 移除（0 字节残留）
if (import.meta.env.VITE_MOCK === "true") {
	let mockReady: Promise<void> | null = null;
	service.defaults.adapter = async (config) => {
		if (!mockReady) {
			mockReady = import("@/mock").then((m) => m.installMockLayer(service));
		}
		await mockReady;
		const adapter = service.defaults.adapter;
		if (typeof adapter === "function") {
			return adapter(config);
		}
		throw new Error("Mock adapter failed to initialize");
	};
}

// 并发相同 GET 请求去重（共享同一个在途 Promise，避免同一时刻发两次相同请求且不抛 CanceledError）
const inflightGetRequests = new Map<string, Promise<unknown>>();

function buildRequestKey(url: string, config?: AxiosRequestConfig): string {
	const params = config?.params ? JSON.stringify(config.params) : "";
	const responseType = config?.responseType ?? "";
	return `GET:${url}:${params}:${responseType}`;
}

function showForbiddenToast() {
	toast.error(t("request.forbidden"), { id: "http-forbidden" });
}

// 请求拦截
service.interceptors.request.use((config) => {
	const token = useUserStore.getState().token;
	if (token) {
		config.headers.Authorization = `Bearer ${token}`;
	}
	return config;
});

// 响应拦截
service.interceptors.response.use(
	async (response) => {
		// 文件流下载响应直接透传 Blob；若后端因权限/参数报错返回了 JSON 错误体则解析提示
		if (response.config.responseType === "blob" && response.data instanceof Blob) {
			if (response.data.type.includes("application/json")) {
				try {
					const text = await response.data.text();
					const parsed = JSON.parse(text) as { code?: number; msg?: string };
					if (parsed.code !== 200) {
						if (parsed.code === 403) {
							showForbiddenToast();
						} else {
							toast.error(parsed.msg || t("request.errorFallback"));
						}
						return Promise.reject(new RequestError(parsed.msg || t("request.errorFallback"), parsed.code));
					}
				} catch {
					toast.error(t("request.errorFallback"));
					return Promise.reject(new RequestError(t("request.errorFallback")));
				}
			}
			return response.data;
		}

		const res = response.data;
		// 后端统一返回格式 { code, msg, data }
		if (res.code !== 200) {
			if (res.code === 401) {
				clearSessionAndRedirectToLogin();
			} else if (res.code === 403) {
				showForbiddenToast();
			} else {
				toast.error(res.msg || t("request.errorFallback"));
			}
			return Promise.reject(new RequestError(res.msg || t("request.errorFallback"), res.code));
		}
		return res.data;
	},
	(error) => {
		// 主动取消的请求不弹错误提示
		if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
			return Promise.reject(error);
		}

		const status = error.response?.status;

		if (status === 401) {
			clearSessionAndRedirectToLogin();
		} else if (status === 403) {
			showForbiddenToast();
		} else if (status === 400) {
			toast.error(error.response?.data?.msg || t("request.badRequest"));
		} else if (status === 404) {
			toast.error(t("request.notFound"));
		} else if (status === 500) {
			toast.error(t("request.serverError"), { id: "http-server-error" });
		} else if (error.code === "ECONNABORTED") {
			toast.error(t("request.timeout"), { id: "http-timeout" });
		} else if (error.message === "Network Error" || !error.response) {
			toast.error(t("request.networkError"), { id: "http-network-error" });
		} else {
			toast.error(error.message || t("request.requestFailed"));
		}

		return Promise.reject(error);
	},
);

const request = {
	get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> {
		// 若调用方显式传入 AbortSignal，则不共享 Promise，交由调用方控制生命周期
		if (config?.signal) {
			return service.get(url, config) as unknown as Promise<T>;
		}
		const key = buildRequestKey(url, config);
		const existing = inflightGetRequests.get(key);
		if (existing) {
			return existing as Promise<T>;
		}
		const promise = (service.get(url, config) as unknown as Promise<T>).finally(() => {
			inflightGetRequests.delete(key);
		});
		inflightGetRequests.set(key, promise);
		return promise;
	},
	post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
		return service.post(url, data, config) as unknown as Promise<T>;
	},
	put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
		return service.put(url, data, config) as unknown as Promise<T>;
	},
	delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> {
		return service.delete(url, config) as unknown as Promise<T>;
	},
};

export default request;
