const SSE_PATHS = {
	notice: "/api/system/notice/stream",
	dashboard: "/api/agent/dashboard/stream",
	agentRun: "/api/agent/run/stream",
} as const;

let installed = false;

function createSseResponse(
	setup: (enqueue: (chunk: string) => void, close: () => void, signal?: AbortSignal) => void,
	signal?: AbortSignal,
): Response {
	const encoder = new TextEncoder();
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let closed = false;
			const close = () => {
				if (closed) return;
				closed = true;
				try {
					controller.close();
				} catch {
					// 流已关闭时忽略
				}
			};
			const enqueue = (chunk: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					closed = true;
				}
			};
			if (signal) {
				signal.addEventListener("abort", close, { once: true });
			}
			setup(enqueue, close, signal);
		},
	});

	return new Response(stream, {
		status: 200,
		headers: {
			"Content-Type": "text/event-stream; charset=utf-8",
			"Cache-Control": "no-cache",
		},
	});
}

function handleDashboardStream(signal?: AbortSignal): Response {
	const nodes = ["gateway", "agent", "tool", "storage", "db"] as const;
	const channels = ["agent", "tool", "event"] as const;
	return createSseResponse((enqueue, close) => {
		enqueue(": connected\n\n");
		let idx = 0;
		const timer = window.setInterval(() => {
			const payload = {
				nodeId: nodes[idx % nodes.length],
				channel: channels[idx % channels.length],
				timestamp: new Date().toISOString(),
			};
			idx += 1;
			enqueue(`data: ${JSON.stringify(payload)}\n\n`);
		}, 4200);
		signal?.addEventListener(
			"abort",
			() => {
				window.clearInterval(timer);
				close();
			},
			{ once: true },
		);
	}, signal);
}

function handleNoticeStream(signal?: AbortSignal): Response {
	return createSseResponse((enqueue, close) => {
		enqueue(": connected\n\n");
		const timer = window.setInterval(() => {
			enqueue(": ping\n\n");
		}, 25_000);
		signal?.addEventListener(
			"abort",
			() => {
				window.clearInterval(timer);
				close();
			},
			{ once: true },
		);
	}, signal);
}

function handleAgentRunStream(bodyRaw: BodyInit | null | undefined, signal?: AbortSignal): Response {
	let userInput = "";
	if (typeof bodyRaw === "string") {
		try {
			const parsed = JSON.parse(bodyRaw) as { input?: string };
			userInput = parsed.input ?? "";
		} catch {
			userInput = "";
		}
	}

	const reply = [
		`收到你的问题：**${userInput || "系统演示"}**。\n\n`,
		"当前页面运行在 **GitHub Pages 纯前端 Mock 模式**，已完整模拟：\n",
		"- Axios 传输层自定义 Adapter（零侵入业务代码）\n",
		"- SSE 流式输出与 3D 沙盘实时脉冲遥测\n",
		"- RBAC 权限切换（可退出后使用 `admin` 或 `user` 体验不同菜单与操作列）\n\n",
		"如需体验真实模型推理与 PostgreSQL 持久化，可通过 Docker Compose 或单二进制一键启动后端。",
	];

	return createSseResponse((enqueue, close) => {
		enqueue(`data: ${JSON.stringify({ type: "run_started", run_id: Date.now() })}\n\n`);
		let i = 0;
		const timer = window.setInterval(() => {
			if (i < reply.length) {
				enqueue(`data: ${JSON.stringify({ type: "token", content: reply[i] })}\n\n`);
				i += 1;
				return;
			}
			window.clearInterval(timer);
			enqueue(
				`data: ${JSON.stringify({
					type: "run_completed",
					usage: { prompt_tokens: 48, completion_tokens: 96, total_tokens: 144 },
				})}\n\n`,
			);
			close();
		}, 120);

		signal?.addEventListener(
			"abort",
			() => {
				window.clearInterval(timer);
				close();
			},
			{ once: true },
		);
	}, signal);
}

/**
 * 仅拦截 3 条 SSE 流式端点，其余 fetch 请求原样透传，避免污染全局网络行为。
 */
export function installMockFetch() {
	if (installed || typeof window === "undefined") return;
	installed = true;

	const nativeFetch = window.fetch.bind(window);
	window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
		const pathname = url.split("?")[0];

		if (pathname === SSE_PATHS.notice) {
			return handleNoticeStream(init?.signal ?? undefined);
		}
		if (pathname === SSE_PATHS.dashboard) {
			return handleDashboardStream(init?.signal ?? undefined);
		}
		if (pathname === SSE_PATHS.agentRun) {
			return handleAgentRunStream(init?.body, init?.signal ?? undefined);
		}

		return nativeFetch(input, init);
	};
}
