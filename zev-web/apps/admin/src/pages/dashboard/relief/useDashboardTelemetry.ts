import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { AgentTelemetryEvent } from "@/api/agent";
import { clearSessionAndRedirectToLogin } from "@/router/session";
import { useUserStore } from "@/store";
import type { FlowChannel, ReliefNodeId } from "./types";

interface UseDashboardTelemetryOptions {
	onPulse: (nodeId: ReliefNodeId, channel: FlowChannel, evt?: AgentTelemetryEvent) => void;
}

export interface DashboardTelemetryState {
	connected: boolean;
	pulsingNode: ReliefNodeId | null;
	lastEvent: AgentTelemetryEvent | null;
}

/**
 * 订阅 /api/agent/dashboard/stream 实时 SSE 态势流：
 * - 支持 Authorization Bearer、401 无刷新会话重置、页面不可见自动休眠与指数退避重连
 * - 收到实时事件立即驱动 3D 沙盘节点脉冲与流光加速，并按 1.5s 防抖刷新聚合摘要
 */
export function useDashboardTelemetry({ onPulse }: UseDashboardTelemetryOptions): DashboardTelemetryState {
	const queryClient = useQueryClient();
	const token = useUserStore((state) => state.token);

	const [connected, setConnected] = useState(false);
	const [pulsingNode, setPulsingNode] = useState<ReliefNodeId | null>(null);
	const [lastEvent, setLastEvent] = useState<AgentTelemetryEvent | null>(null);

	const onPulseRef = useRef(onPulse);
	onPulseRef.current = onPulse;

	useEffect(() => {
		if (!token) {
			setConnected(false);
			return;
		}

		let stopped = false;
		let retryAttempt = 0;
		let abortController: AbortController | null = null;
		let reconnectTimer: number | null = null;
		let invalidateTimer: number | null = null;
		let pulseClearTimer: number | null = null;

		const scheduleInvalidate = () => {
			if (invalidateTimer !== null) return;
			invalidateTimer = window.setTimeout(() => {
				invalidateTimer = null;
				void queryClient.invalidateQueries({ queryKey: ["agentDashboardSummary"] });
				void queryClient.invalidateQueries({ queryKey: ["agentPendingApprovals"] });
			}, 1500);
		};

		const handleEvent = (evt: AgentTelemetryEvent) => {
			setLastEvent(evt);
			setPulsingNode(evt.nodeId);
			if (pulseClearTimer !== null) {
				window.clearTimeout(pulseClearTimer);
			}
			pulseClearTimer = window.setTimeout(() => {
				setPulsingNode(null);
			}, 1600);

			onPulseRef.current(evt.nodeId, evt.channel, evt);
			scheduleInvalidate();
		};

		const parseBlock = (block: string) => {
			const lines = block.split(/\r?\n/);
			const dataLines: string[] = [];
			for (const line of lines) {
				if (!line || line.startsWith(":")) continue;
				if (line.startsWith("data:")) {
					dataLines.push(line.slice(5).trimStart());
				}
			}
			if (dataLines.length === 0) return;
			try {
				const parsed = JSON.parse(dataLines.join("\n")) as AgentTelemetryEvent;
				if (parsed.nodeId && parsed.channel) {
					handleEvent(parsed);
				}
			} catch {
				// 忽略非法 JSON 心跳片段
			}
		};

		const connect = async () => {
			if (stopped || document.hidden) return;
			abortController?.abort();
			const ctrl = new AbortController();
			abortController = ctrl;

			try {
				const resp = await fetch("/api/agent/dashboard/stream", {
					method: "GET",
					headers: {
						Accept: "text/event-stream",
						Authorization: `Bearer ${token}`,
					},
					signal: ctrl.signal,
				});

				if (resp.status === 401) {
					clearSessionAndRedirectToLogin();
					return;
				}
				if (!resp.ok || !resp.body) {
					throw new Error(`HTTP ${resp.status}`);
				}

				setConnected(true);
				retryAttempt = 0;

				const reader = resp.body.getReader();
				const decoder = new TextDecoder();
				let buffer = "";

				while (!stopped) {
					const { value, done } = await reader.read();
					if (done) break;
					buffer += decoder.decode(value, { stream: true });
					const blocks = buffer.split(/\r?\n\r?\n/);
					buffer = blocks.pop() ?? "";
					for (const block of blocks) {
						parseBlock(block);
					}
				}
			} catch (err) {
				if (err instanceof Error && err.name === "AbortError") {
					return;
				}
			} finally {
				setConnected(false);
				if (!stopped && !document.hidden) {
					const delayMs = Math.min(15_000, 1500 * 2 ** retryAttempt);
					retryAttempt = Math.min(retryAttempt + 1, 4);
					reconnectTimer = window.setTimeout(() => {
						void connect();
					}, delayMs);
				}
			}
		};

		const handleVisibilityChange = () => {
			if (document.hidden) {
				abortController?.abort();
				setConnected(false);
				if (reconnectTimer !== null) {
					window.clearTimeout(reconnectTimer);
					reconnectTimer = null;
				}
			} else if (!stopped) {
				retryAttempt = 0;
				void connect();
			}
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);
		void connect();

		return () => {
			stopped = true;
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			abortController?.abort();
			if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
			if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
			if (pulseClearTimer !== null) window.clearTimeout(pulseClearTimer);
		};
	}, [token, queryClient]);

	return { connected, pulsingNode, lastEvent };
}
