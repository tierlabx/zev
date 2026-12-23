import { QueryClient } from "@tanstack/react-query";
import axios from "axios";

function shouldRetry(failureCount: number, error: unknown): boolean {
	if (failureCount >= 1) return false;
	if (axios.isCancel(error)) return false;

	const status =
		(error as { status?: number; response?: { status?: number } })?.response?.status ??
		(error as { status?: number })?.status;

	// 客户端错误 / 鉴权与权限不足绝不重试，避免重复请求和重复弹窗
	if (status && [400, 401, 403, 404, 422].includes(status)) {
		return false;
	}
	return true;
}

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false, // 默认不在窗口聚焦时重新请求
			retry: shouldRetry,
			staleTime: 5 * 60 * 1000, // 数据 5 分钟内认为是新鲜的，不会自动 refetch
		},
	},
});
