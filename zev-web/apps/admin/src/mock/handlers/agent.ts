import { mockDb } from "../db";
import type { MockRouter } from "../router";

export function registerAgentHandlers(router: MockRouter) {
	router.get("/agent/dashboard/summary", () => ({
		activeAgents: mockDb.agents.length,
		totalRuns24h: 186,
		successRate: 98.4,
		avgLatencyMs: 740,
		pendingApprovals: mockDb.approvals.length,
		tokenUsage24h: 128400,
		recentRuns: mockDb.runs,
	}));

	router.get("/agent/provider/list", () => ({
		list: mockDb.providers,
		total: mockDb.providers.length,
	}));

	router.get("/agent/provider/options", () =>
		mockDb.providers.map((p) => ({
			id: p.id,
			name: p.name,
			default_model: p.default_model,
			models: p.models,
		})),
	);

	router.get("/agent/provider/presets", () => [
		{ name: "OpenAI", provider_type: "openai", base_url: "https://api.openai.com/v1", default_model: "gpt-4o-mini" },
		{
			name: "DeepSeek",
			provider_type: "openai_compatible",
			base_url: "https://api.deepseek.com/v1",
			default_model: "deepseek-chat",
		},
	]);

	router.post("/agent/provider/ping/:id", () => ({
		reachable: true,
		latency_ms: 88,
		message: "Mock Gateway Reachable",
	}));

	router.get("/agent/definition/list", () => ({
		list: mockDb.agents,
		total: mockDb.agents.length,
	}));

	router.get("/agent/definition/options", () =>
		mockDb.agents.map((a) => ({
			id: a.id,
			name: a.name,
			code: a.code,
			description: a.description,
			model: a.model,
		})),
	);

	router.get("/agent/definition/tools", () => ({
		tools: [
			{ name: "system.query_stats", description: "查询系统运行指标与健康状态", risk_level: "low" },
			{ name: "system.delete_user", description: "删除指定用户（需人工审批）", risk_level: "high" },
		],
	}));

	router.get("/agent/run/list", () => ({ list: mockDb.runs, total: mockDb.runs.length }));
	router.get("/agent/run/heartbeats", () => []);
	router.get("/agent/approval/list", () => ({ list: mockDb.approvals, total: mockDb.approvals.length }));
	router.get("/agent/approval/pending-count", () => ({ count: mockDb.approvals.length }));
	router.get("/agent/eval/dataset/list", () => ({ list: mockDb.evalDatasets, total: mockDb.evalDatasets.length }));
	router.get("/agent/eval/case/list", () => ({ list: [], total: 0 }));
	router.get("/agent/eval/run/list", () => ({ list: [], total: 0 }));
}
