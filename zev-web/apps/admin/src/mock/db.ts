import type { MenuItem, User } from "@/api/interface/system/user";
import type { DeptTreeNode } from "@/api/system/dept";
import type { DictData, DictType } from "@/api/system/dict";
import type { Role } from "@/api/system/role";

const NOW = "2026-12-22T09:30:00Z";

export interface MockRole extends Role {
	menu_ids: number[];
	dept_ids: number[];
}

export interface MockNotice {
	id: number;
	title: string;
	summary: string;
	content: string;
	type: number;
	level: number;
	isRead: boolean;
	senderName: string;
	createdAt: string;
	status: number;
	link?: string;
}

export interface MockDb {
	nextId: number;
	users: User[];
	roles: MockRole[];
	depts: DeptTreeNode[];
	menus: MenuItem[];
	dictTypes: DictType[];
	dictData: DictData[];
	notices: MockNotice[];
	providers: Record<string, unknown>[];
	agents: Record<string, unknown>[];
	runs: Record<string, unknown>[];
	approvals: Record<string, unknown>[];
	evalDatasets: Record<string, unknown>[];
	storageConfigs: Record<string, unknown>[];
	storageFolders: Record<string, unknown>[];
	storageFiles: Record<string, unknown>[];
	storageTags: Record<string, unknown>[];
}

export const DEMO_MENUS: MenuItem[] = [
	{
		ID: 1,
		parent_id: 0,
		name: "仪表盘",
		path: "/dashboard",
		component: "dashboard/index",
		icon: "LayoutDashboard",
		sort: 1,
		type: "M",
		perms: "dashboard:view",
	},
	{
		ID: 2,
		parent_id: 0,
		name: "AI 对话",
		path: "/ai-chat",
		component: "ai-chat/index",
		icon: "Sparkles",
		sort: 2,
		type: "M",
		perms: "agent:chat:use",
	},
	{
		ID: 10,
		parent_id: 0,
		name: "系统管理",
		path: "/system",
		component: "Layout",
		icon: "Settings",
		sort: 10,
		type: "D",
		perms: "",
		children: [
			{ ID: 11, parent_id: 10, name: "用户管理", path: "/system/user", component: "system/user/index", icon: "Users", sort: 1, type: "M", perms: "system:user:list" },
			{ ID: 12, parent_id: 10, name: "角色管理", path: "/system/role", component: "system/role/index", icon: "ShieldCheck", sort: 2, type: "M", perms: "system:role:list" },
			{ ID: 13, parent_id: 10, name: "菜单管理", path: "/system/menu", component: "system/menu/index", icon: "Menu", sort: 3, type: "M", perms: "system:menu:list" },
			{ ID: 14, parent_id: 10, name: "部门管理", path: "/system/dept", component: "system/dept/index", icon: "Building2", sort: 4, type: "M", perms: "system:dept:list" },
			{ ID: 15, parent_id: 10, name: "字典管理", path: "/system/dict", component: "system/dict/index", icon: "BookOpen", sort: 5, type: "M", perms: "system:dict:list" },
			{ ID: 16, parent_id: 10, name: "通知管理", path: "/system/notice", component: "system/notice/index", icon: "Bell", sort: 6, type: "M", perms: "system:notice:list" },
			{ ID: 17, parent_id: 10, name: "审计日志", path: "/system/log", component: "system/log/index", icon: "ScrollText", sort: 7, type: "M", perms: "system:operlog:list" },
		],
	},
	{
		ID: 20,
		parent_id: 0,
		name: "智能体中心",
		path: "/agent",
		component: "Layout",
		icon: "Bot",
		sort: 20,
		type: "D",
		perms: "",
		children: [
			{ ID: 21, parent_id: 20, name: "模型网关", path: "/agent/provider", component: "agent/provider/index", icon: "Cpu", sort: 1, type: "M", perms: "agent:provider:list" },
			{ ID: 22, parent_id: 20, name: "智能体编排", path: "/agent/workspace", component: "agent/workspace/index", icon: "Workflow", sort: 2, type: "M", perms: "agent:workspace:list" },
			{ ID: 23, parent_id: 20, name: "运行轨迹", path: "/agent/traces", component: "agent/traces/index", icon: "Activity", sort: 3, type: "M", perms: "agent:traces:list" },
			{ ID: 24, parent_id: 20, name: "评测数据集", path: "/agent/evals", component: "agent/evals/index", icon: "FlaskConical", sort: 4, type: "M", perms: "agent:evals:list" },
		],
	},
	{
		ID: 30,
		parent_id: 0,
		name: "文件存储",
		path: "/storage",
		component: "Layout",
		icon: "FolderKanban",
		sort: 30,
		type: "D",
		perms: "",
		children: [
			{ ID: 31, parent_id: 30, name: "文档中心", path: "/storage/files", component: "storage/files/index", icon: "Files", sort: 1, type: "M", perms: "storage:file:list" },
			{ ID: 32, parent_id: 30, name: "存储配置", path: "/storage/config", component: "storage/config/index", icon: "HardDrive", sort: 2, type: "M", perms: "storage:config:list" },
		],
	},
];

export const mockDb: MockDb = {
	nextId: 1000,
	depts: [
		{
			ID: 1,
			CreatedAt: NOW,
			UpdatedAt: NOW,
			parent_id: 0,
			ancestors: "0",
			name: "ZEV 科技集团",
			code: "ZEV",
			leader: "系统管理员",
			phone: "13800000001",
			email: "admin@zev.dev",
			sort: 1,
			status: 0,
			children: [
				{
					ID: 2,
					CreatedAt: NOW,
					UpdatedAt: NOW,
					parent_id: 1,
					ancestors: "0,1",
					name: "研发中心",
					code: "RD",
					leader: "林青",
					phone: "13800000002",
					email: "rd@zev.dev",
					sort: 1,
					status: 0,
					children: [
						{ ID: 3, CreatedAt: NOW, UpdatedAt: NOW, parent_id: 2, ancestors: "0,1,2", name: "后端架构组", code: "RD_BE", leader: "周凡", phone: "13800000003", email: "be@zev.dev", sort: 1, status: 0, children: [] },
						{ ID: 4, CreatedAt: NOW, UpdatedAt: NOW, parent_id: 2, ancestors: "0,1,2", name: "前端工程组", code: "RD_FE", leader: "陈澈", phone: "13800000004", email: "fe@zev.dev", sort: 2, status: 0, children: [] },
					],
				},
				{
					ID: 5,
					CreatedAt: NOW,
					UpdatedAt: NOW,
					parent_id: 1,
					ancestors: "0,1",
					name: "运营中心",
					code: "OPS",
					leader: "王磊",
					phone: "13800000005",
					email: "ops@zev.dev",
					sort: 2,
					status: 0,
					children: [],
				},
			],
		},
	],
	roles: [
		{ ID: 1, CreatedAt: NOW, UpdatedAt: NOW, name: "超级管理员", code: "admin", sort: 1, status: 0, data_scope: 1, desc: "拥有全量系统与 AI Agent 权限", menu_ids: [1, 2, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 24, 30, 31, 32], dept_ids: [] },
		{ ID: 2, CreatedAt: NOW, UpdatedAt: NOW, name: "部门主管", code: "manager", sort: 2, status: 0, data_scope: 4, desc: "本部门及子部门管理权限", menu_ids: [1, 2, 10, 11, 14, 15, 30, 31], dept_ids: [2, 3, 4] },
		{ ID: 3, CreatedAt: NOW, UpdatedAt: NOW, name: "普通用户", code: "user", sort: 3, status: 0, data_scope: 5, desc: "只读演示账号", menu_ids: [1, 10, 11, 14, 15], dept_ids: [] },
	],
	users: [
		{ ID: 1, CreatedAt: NOW, UpdatedAt: NOW, username: "admin", nickname: "系统管理员", email: "admin@zev.dev", avatar: "", dept_id: 1, dept_name: "ZEV 科技集团", role_id: 1, role_ids: [1], status: 0 },
		{ ID: 2, CreatedAt: NOW, UpdatedAt: NOW, username: "manager", nickname: "研发主管", email: "manager@zev.dev", avatar: "", dept_id: 2, dept_name: "研发中心", role_id: 2, role_ids: [2], status: 0 },
		{ ID: 3, CreatedAt: NOW, UpdatedAt: NOW, username: "user", nickname: "测试成员", email: "user@zev.dev", avatar: "", dept_id: 3, dept_name: "后端架构组", role_id: 3, role_ids: [3], status: 0 },
		{ ID: 4, CreatedAt: NOW, UpdatedAt: NOW, username: "chenche", nickname: "陈澈", email: "chenche@zev.dev", avatar: "", dept_id: 4, dept_name: "前端工程组", role_id: 2, role_ids: [2], status: 0 },
	],
	menus: DEMO_MENUS,
	dictTypes: [
		{ ID: 1, CreatedAt: NOW, UpdatedAt: NOW, name: "用户性别", type: "sys_user_sex", status: 0, remark: "用户性别列表" },
		{ ID: 2, CreatedAt: NOW, UpdatedAt: NOW, name: "用户状态", type: "sys_user_status", status: 0, remark: "账号启用/停用状态" },
		{ ID: 3, CreatedAt: NOW, UpdatedAt: NOW, name: "数据权限范围", type: "sys_data_scope", status: 0, remark: "RBAC 5 级数据范围" },
	],
	dictData: [
		{ ID: 1, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_user_sex", label: "男", value: "1", sort: 1, status: 0, remark: "" },
		{ ID: 2, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_user_sex", label: "女", value: "2", sort: 2, status: 0, remark: "" },
		{ ID: 3, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_user_sex", label: "未知", value: "0", sort: 3, status: 0, remark: "" },
		{ ID: 4, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_user_status", label: "正常", value: "0", sort: 1, status: 0, remark: "" },
		{ ID: 5, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_user_status", label: "停用", value: "1", sort: 2, status: 0, remark: "" },
		{ ID: 6, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_data_scope", label: "全部数据", value: "1", sort: 1, status: 0, remark: "" },
		{ ID: 7, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_data_scope", label: "本部门及以下", value: "4", sort: 2, status: 0, remark: "" },
		{ ID: 8, CreatedAt: NOW, UpdatedAt: NOW, dict_type: "sys_data_scope", label: "仅本人", value: "5", sort: 3, status: 0, remark: "" },
	],
	notices: [
		{
			id: 1,
			title: "欢迎体验 Zev 在线演示环境",
			summary: "当前运行在 GitHub Pages 纯前端 Mock 模式，支持增删改查、3D 沙盘遥测与 AI 流式对话体验。",
			content: "当前运行在 GitHub Pages 纯前端 Mock 模式，所有数据保存在浏览器内存中，刷新页面即可重置。支持切换 admin / user 账号体验完整 RBAC 与权限隐藏列。",
			type: 1,
			level: 1,
			isRead: false,
			senderName: "系统管理员",
			createdAt: NOW,
			status: 1,
		},
	],
	providers: [
		{ id: 1, name: "OpenAI Gateway (Demo)", provider_type: "openai", base_url: "https://api.openai.com/v1", default_model: "gpt-4o-mini", models: ["gpt-4o-mini", "gpt-4.1"], timeout_sec: 60, status: 0, remark: "演示模型网关", created_at: NOW },
		{ id: 2, name: "DeepSeek Reasoner (Demo)", provider_type: "openai_compatible", base_url: "https://api.deepseek.com/v1", default_model: "deepseek-chat", models: ["deepseek-chat", "deepseek-reasoner"], timeout_sec: 60, status: 0, remark: "兼容接口演示", created_at: NOW },
	],
	agents: [
		{ id: 1, name: "Zev 架构助手", code: "zev-architect", description: "解答系统架构、部署方式与权限排查问题", provider_id: 1, model: "gpt-4o-mini", system_prompt: "You are Zev Architect.", temperature: 0.4, max_steps: 8, max_tokens: 2048, tool_whitelist: ["system.query_stats"], mcp_servers: [], guardrail_config: { require_approval_tools: [] }, status: 0, created_at: NOW },
		{ id: 2, name: "运维巡检 Agent", code: "zev-ops", description: "实时监控节点遥测与慢 SQL 诊断", provider_id: 2, model: "deepseek-chat", system_prompt: "You are Zev Ops.", temperature: 0.2, max_steps: 6, max_tokens: 2048, tool_whitelist: ["system.query_stats"], mcp_servers: [], guardrail_config: { require_approval_tools: ["system.delete_user"] }, status: 0, created_at: NOW },
	],
	runs: [
		{ id: 101, agent_id: 1, agent_name: "Zev 架构助手", input: "如何单二进制部署 Zev？", output: "配置 WEB_DIST_DIR=./web-dist 启动 zev-server 即可。", status: "completed", total_tokens: 428, latency_ms: 820, created_at: NOW },
	],
	approvals: [],
	evalDatasets: [
		{ id: 1, name: "RBAC 权限边界回归集", description: "验证不同角色权限隔离与只读场景", agent_id: 1, case_count: 6, created_at: NOW },
	],
	storageConfigs: [
		{ id: 1, name: "本地磁盘存储（默认）", driver: "local", bucket: "local", endpoint: "", is_default: true, status: 0, created_at: NOW },
		{ id: 2, name: "RustFS 对象存储", driver: "rustfs", bucket: "zev-files", endpoint: "http://rustfs:9000", is_default: false, status: 0, created_at: NOW },
	],
	storageFolders: [
		{ id: 1, parent_id: 0, name: "架构文档", sort: 1, created_at: NOW },
		{ id: 2, parent_id: 0, name: "视觉素材", sort: 2, created_at: NOW },
	],
	storageFiles: [
		{ id: 1, folder_id: 1, config_id: 1, name: "Zev-Deployment-Guide.pdf", ext: ".pdf", mime_type: "application/pdf", category: "document", size: 1248576, visibility: "public", created_at: NOW },
		{ id: 2, folder_id: 2, config_id: 1, name: "zev-wolf-mascot.png", ext: ".png", mime_type: "image/png", category: "image", size: 328400, visibility: "public", created_at: NOW },
	],
	storageTags: [
		{ id: 1, name: "架构", color: "#3b82f6" },
		{ id: 2, name: "设计稿", color: "#10b981" },
	],
};

export function nextMockId(): number {
	mockDb.nextId += 1;
	return mockDb.nextId;
}
