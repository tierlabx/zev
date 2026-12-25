import type { DeptTreeNode } from "@/api/system/dept";
import { mockDb, nextMockId } from "../db";
import type { MockRouter } from "../router";

function paginate<T>(items: T[], query: Record<string, string>) {
	const page = Math.max(1, Number(query.page ?? 1));
	const pageSize = Math.max(1, Number(query.pageSize ?? 10));
	const start = (page - 1) * pageSize;
	return { list: items.slice(start, start + pageSize), total: items.length };
}

function findDeptName(nodes: DeptTreeNode[], id: number): string {
	for (const node of nodes) {
		if (node.ID === id) return node.name;
		if (node.children) {
			const found = findDeptName(node.children, id);
			if (found) return found;
		}
	}
	return "";
}

export function registerSystemHandlers(router: MockRouter) {
	// 仪表盘统计
	router.get("/system/dashboard/stats", () => ({
		heartbeats: Array.from({ length: 12 }, (_, idx) => ({
			hour: `${String(idx * 2).padStart(2, "0")}:00`,
			total: 120 + ((idx * 37) % 180),
			failed: idx % 5 === 0 ? 2 : 0,
		})),
		health: {
			apiUsage: 34,
			dbResponse: 99.8,
			dbLatency: 6.4,
			memoryUsage: 42,
			cpuUsage: 18,
		},
	}));

	// 用户管理 CRUD
	router.get("/system/user/list", ({ query }) => {
		const kw = (query.keyword ?? "").trim().toLowerCase();
		const deptId = Number(query.deptId ?? 0);
		const roleId = Number(query.roleId ?? 0);
		const status = query.status;

		const filtered = mockDb.users.filter((u) => {
			if (kw && !`${u.username} ${u.nickname} ${u.email}`.toLowerCase().includes(kw)) return false;
			if (deptId > 0 && u.dept_id !== deptId) return false;
			if (roleId > 0 && u.role_id !== roleId && !u.role_ids?.includes(roleId)) return false;
			if (status !== undefined && status !== "" && String(u.status) !== status) return false;
			return true;
		});
		return paginate(filtered, query);
	});

	router.post("/system/user/create", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const id = nextMockId();
		const now = new Date().toISOString();
		const deptId = Number(p.dept_id ?? 1);
		const roleId = Number(p.role_id ?? 3);
		const created = {
			ID: id,
			CreatedAt: now,
			UpdatedAt: now,
			username: String(p.username ?? `user_${id}`),
			nickname: String(p.nickname ?? ""),
			email: String(p.email ?? ""),
			avatar: "",
			dept_id: deptId,
			dept_name: findDeptName(mockDb.depts, deptId),
			role_id: roleId,
			role_ids: [roleId],
			status: Number(p.status ?? 0),
		};
		mockDb.users.unshift(created);
		return created;
	});

	router.put("/system/user/update", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const id = Number(p.id ?? p.ID ?? 0);
		const user = mockDb.users.find((u) => u.ID === id);
		if (user) {
			if (p.nickname !== undefined) user.nickname = String(p.nickname);
			if (p.email !== undefined) user.email = String(p.email);
			if (p.status !== undefined) user.status = Number(p.status);
			if (p.dept_id !== undefined) {
				user.dept_id = Number(p.dept_id);
				user.dept_name = findDeptName(mockDb.depts, user.dept_id);
			}
			user.UpdatedAt = new Date().toISOString();
		}
		return user ?? null;
	});

	router.delete("/system/user/delete/:id", ({ params }) => {
		const id = Number(params.id);
		mockDb.users = mockDb.users.filter((u) => u.ID !== id);
		return null;
	});

	router.post("/system/user/role/:id", ({ params, body }) => {
		const id = Number(params.id);
		const p = (body ?? {}) as { role_ids?: number[]; role_id?: number };
		const user = mockDb.users.find((u) => u.ID === id);
		if (user) {
			const rids = p.role_ids?.length ? p.role_ids : p.role_id ? [p.role_id] : (user.role_ids ?? [3]);
			user.role_ids = rids;
			user.role_id = rids[0];
		}
		return null;
	});

	// 角色管理
	router.get("/system/role/list", ({ query }) => {
		const kw = (query.keyword ?? "").trim().toLowerCase();
		const filtered = kw
			? mockDb.roles.filter((r) => r.name.toLowerCase().includes(kw) || r.code.toLowerCase().includes(kw))
			: mockDb.roles;
		return paginate(filtered, query);
	});

	router.post("/system/role/create", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const now = new Date().toISOString();
		const created = {
			ID: nextMockId(),
			CreatedAt: now,
			UpdatedAt: now,
			name: String(p.name ?? "新角色"),
			code: String(p.code ?? "custom"),
			sort: Number(p.sort ?? 10),
			status: Number(p.status ?? 0),
			data_scope: 5,
			desc: String(p.desc ?? p.remark ?? ""),
			menu_ids: [1],
			dept_ids: [],
		};
		mockDb.roles.push(created);
		return created;
	});

	router.put("/system/role/update", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const id = Number(p.id ?? p.ID ?? 0);
		const role = mockDb.roles.find((r) => r.ID === id);
		if (role) {
			if (p.name !== undefined) role.name = String(p.name);
			if (p.code !== undefined) role.code = String(p.code);
			if (p.status !== undefined) role.status = Number(p.status);
			if (p.desc !== undefined || p.remark !== undefined) role.desc = String(p.desc ?? p.remark ?? "");
		}
		return role ?? null;
	});

	router.delete("/system/role/delete/:id", ({ params }) => {
		const id = Number(params.id);
		mockDb.roles = mockDb.roles.filter((r) => r.ID !== id);
		return null;
	});

	router.get("/system/role/menus/:id", ({ params }) => {
		const role = mockDb.roles.find((r) => r.ID === Number(params.id));
		return role?.menu_ids ?? [];
	});

	router.post("/system/role/menus/:id", ({ params, body }) => {
		const role = mockDb.roles.find((r) => r.ID === Number(params.id));
		const p = (body ?? {}) as { menu_ids?: number[] };
		if (role && p.menu_ids) role.menu_ids = p.menu_ids;
		return null;
	});

	router.get("/system/role/datascope/:id", ({ params }) => {
		const role = mockDb.roles.find((r) => r.ID === Number(params.id));
		return { data_scope: role?.data_scope ?? 5, dept_ids: role?.dept_ids ?? [] };
	});

	router.put("/system/role/datascope/:id", ({ params, body }) => {
		const role = mockDb.roles.find((r) => r.ID === Number(params.id));
		const p = (body ?? {}) as { data_scope?: number; dept_ids?: number[] };
		if (role) {
			if (p.data_scope !== undefined) role.data_scope = p.data_scope;
			if (p.dept_ids !== undefined) role.dept_ids = p.dept_ids;
		}
		return null;
	});

	// 部门与菜单树
	const updateTreeNodeSort = <T extends { ID: number; sort: number; children?: T[] }>(
		nodes: T[],
		patch: Partial<T> & { ID?: number },
	): boolean => {
		for (const node of nodes) {
			if (node.ID === patch.ID) {
				Object.assign(node, patch);
				nodes.sort((a, b) => a.sort - b.sort);
				return true;
			}
			if (node.children && updateTreeNodeSort(node.children, patch)) {
				return true;
			}
		}
		return false;
	};

	router.get("/system/dept/tree", () => mockDb.depts);
	router.get("/system/dept/options", () => mockDb.depts);
	router.put("/system/dept/update", ({ body }) => {
		const patch = (body ?? {}) as { ID?: number; sort?: number };
		if (patch.ID) updateTreeNodeSort(mockDb.depts, patch);
		return null;
	});
	router.get("/system/menu/tree", () => mockDb.menus);
	router.get("/system/menu/list", () => mockDb.menus);
	router.put("/system/menu/update", ({ body }) => {
		const patch = (body ?? {}) as { ID?: number; sort?: number };
		if (patch.ID) updateTreeNodeSort(mockDb.menus, patch);
		return null;
	});
	router.get("/system/menu/perms", () => [
		"dashboard:view",
		"system:user:list",
		"system:role:list",
		"system:menu:list",
		"system:dept:list",
		"system:dict:list",
		"agent:chat:use",
		"storage:file:list",
	]);

	// 字典管理
	router.get("/system/dict/type/list", ({ query }) => {
		const kw = (query.keyword ?? "").trim().toLowerCase();
		const filtered = kw
			? mockDb.dictTypes.filter((d) => d.name.toLowerCase().includes(kw) || d.type.toLowerCase().includes(kw))
			: mockDb.dictTypes;
		return paginate(filtered, query);
	});

	router.get("/system/dict/data/list", ({ query }) => paginate(mockDb.dictData, query));

	router.post("/system/dict/type/create", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const now = new Date().toISOString();
		const created = {
			ID: nextMockId(),
			CreatedAt: now,
			UpdatedAt: now,
			name: String(p.name ?? ""),
			type: String(p.type ?? ""),
			status: Number(p.status ?? 0),
			remark: String(p.remark ?? ""),
		};
		mockDb.dictTypes.push(created);
		return created;
	});

	router.delete("/system/dict/type/delete/:id", ({ params }) => {
		mockDb.dictTypes = mockDb.dictTypes.filter((d) => d.ID !== Number(params.id));
		return null;
	});

	router.post("/system/dict/data/create", ({ body }) => {
		const p = (body ?? {}) as Record<string, unknown>;
		const now = new Date().toISOString();
		const created = {
			ID: nextMockId(),
			CreatedAt: now,
			UpdatedAt: now,
			dict_type: String(p.dict_type ?? ""),
			label: String(p.label ?? ""),
			value: String(p.value ?? ""),
			sort: Number(p.sort ?? 1),
			status: Number(p.status ?? 0),
			remark: String(p.remark ?? ""),
		};
		mockDb.dictData.push(created);
		return created;
	});

	router.delete("/system/dict/data/delete/:id", ({ params }) => {
		mockDb.dictData = mockDb.dictData.filter((d) => d.ID !== Number(params.id));
		return null;
	});

	// 通知与消息
	router.get("/system/notice/unread-count", () => ({
		total: mockDb.notices.filter((n) => !n.isRead).length,
	}));
	router.get("/system/notice/list", () => mockDb.notices.slice(0, 6));
	router.get("/system/notice/my", ({ query }) => paginate(mockDb.notices, query));
	router.get("/system/notice/my/:id", ({ params }) => mockDb.notices.find((n) => n.id === Number(params.id)) ?? null);
	router.put("/system/notice/read/:id", ({ params }) => {
		const n = mockDb.notices.find((item) => item.id === Number(params.id));
		if (n) n.isRead = true;
		return null;
	});
	router.put("/system/notice/read-all", () => {
		for (const n of mockDb.notices) n.isRead = true;
		return null;
	});
	router.get("/system/notice/manage/list", ({ query }) => paginate(mockDb.notices, query));
	router.get("/system/notice/sent", ({ query }) => paginate([], query));
	router.get("/system/notice/receivers", () =>
		mockDb.users.map((u) => ({ id: u.ID, username: u.username, nickname: u.nickname })),
	);

	// 审计日志
	router.get("/system/log/stats", () => ({ operTotal: 128, loginTotal: 42, failedTotal: 1 }));
	router.get("/system/log/oper/list", () => ({ list: [], total: 0 }));
	router.get("/system/log/login/list", () => ({ list: [], total: 0 }));
}
