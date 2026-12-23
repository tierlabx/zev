import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface MockRequestContext {
	method: HttpMethod;
	path: string;
	params: Record<string, string>;
	query: Record<string, string>;
	body: unknown;
	token: string;
	config: InternalAxiosRequestConfig;
}

export interface MockHandlerResult {
	code?: number;
	msg?: string;
	data?: unknown;
	httpStatus?: number;
}

export type MockHandler = (ctx: MockRequestContext) => unknown | Promise<unknown>;

interface RouteEntry {
	method: HttpMethod;
	pattern: string;
	regex: RegExp;
	paramNames: string[];
	handler: MockHandler;
}

function compilePattern(pattern: string): { regex: RegExp; paramNames: string[] } {
	const paramNames: string[] = [];
	const normalized = pattern.startsWith("/") ? pattern : `/${pattern}`;
	const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/:([a-zA-Z0-9_]+)/g, (_, name: string) => {
		paramNames.push(name);
		return "([^/]+)";
	});
	return { regex: new RegExp(`^${escaped}$`), paramNames };
}

function parseQuery(url: string, configParams?: Record<string, unknown>): Record<string, string> {
	const query: Record<string, string> = {};
	const qIndex = url.indexOf("?");
	if (qIndex >= 0) {
		const sp = new URLSearchParams(url.slice(qIndex + 1));
		sp.forEach((v, k) => {
			query[k] = v;
		});
	}
	if (configParams && typeof configParams === "object") {
		for (const [k, v] of Object.entries(configParams)) {
			if (v !== undefined && v !== null) {
				query[k] = String(v);
			}
		}
	}
	return query;
}

function parseBody(raw: unknown): unknown {
	if (typeof raw === "string") {
		try {
			return JSON.parse(raw);
		} catch {
			return raw;
		}
	}
	return raw;
}

function isEnvelope(val: unknown): val is MockHandlerResult {
	return Boolean(val && typeof val === "object" && ("code" in val || "httpStatus" in val));
}

export function mockFail(msg: string, code = 400, httpStatus = 200): MockHandlerResult {
	return { code, msg, data: null, httpStatus };
}

export class MockRouter {
	private routes: RouteEntry[] = [];
	private latencyMs: number;

	constructor(latencyMs = 50) {
		this.latencyMs = latencyMs;
	}

	private register(method: HttpMethod, pattern: string, handler: MockHandler) {
		const { regex, paramNames } = compilePattern(pattern);
		this.routes.push({ method, pattern, regex, paramNames, handler });
		return this;
	}

	get(pattern: string, handler: MockHandler) {
		return this.register("GET", pattern, handler);
	}

	post(pattern: string, handler: MockHandler) {
		return this.register("POST", pattern, handler);
	}

	put(pattern: string, handler: MockHandler) {
		return this.register("PUT", pattern, handler);
	}

	delete(pattern: string, handler: MockHandler) {
		return this.register("DELETE", pattern, handler);
	}

	toAxiosAdapter(): AxiosAdapter {
		return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
			const method = (config.method ?? "GET").toUpperCase() as HttpMethod;
			const rawUrl = config.url ?? "/";
			const pathname = rawUrl.split("?")[0].replace(/^\/api/, "") || "/";
			const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
			const query = parseQuery(rawUrl, config.params as Record<string, unknown> | undefined);
			const authHeader = String(config.headers?.Authorization ?? config.headers?.authorization ?? "");
			const token = authHeader.replace(/^Bearer\s+/i, "").trim();

			if (this.latencyMs > 0) {
				await new Promise((resolve) => window.setTimeout(resolve, this.latencyMs));
			}

			for (const entry of this.routes) {
				if (entry.method !== method) continue;
				const match = entry.regex.exec(normalizedPath);
				if (!match) continue;

				const params: Record<string, string> = {};
				entry.paramNames.forEach((name, idx) => {
					params[name] = decodeURIComponent(match[idx + 1] ?? "");
				});

				const rawResult = await entry.handler({
					method,
					path: normalizedPath,
					params,
					query,
					body: parseBody(config.data),
					token,
					config,
				});

				const envelope = isEnvelope(rawResult)
					? {
							code: rawResult.code ?? 200,
							msg: rawResult.msg ?? "success",
							data: rawResult.data ?? null,
						}
					: { code: 200, msg: "success", data: rawResult ?? null };

				const status = isEnvelope(rawResult) && rawResult.httpStatus ? rawResult.httpStatus : 200;

				return {
					data: envelope,
					status,
					statusText: status === 200 ? "OK" : "Error",
					headers: { "content-type": "application/json" },
					config,
				};
			}

			return {
				data: { code: 200, msg: "ok", data: null },
				status: 200,
				statusText: "OK",
				headers: { "content-type": "application/json" },
				config,
			};
		};
	}
}
