import type { MenuItem, UserInfo } from "@/api/interface/system/user";
import { mockDb, nextMockId } from "../db";
import { type MockRouter, mockFail } from "../router";

const CAPTCHA_SVG =
	"data:image/svg+xml;utf8," +
	encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="38" viewBox="0 0 110 38"><rect width="110" height="38" rx="6" fill="#f1f5f9"/><text x="55" y="25" text-anchor="middle" font-family="monospace" font-size="18" font-weight="700" letter-spacing="4" fill="#334155">ZEV8</text></svg>`,
	);

function resolveUserByToken(token: string) {
	const match = /^mock-token-(\d+)$/.exec(token);
	const userId = match ? Number(match[1]) : 1;
	return mockDb.users.find((u) => u.ID === userId) ?? mockDb.users[0];
}

function filterMenusByIds(menus: MenuItem[], allowedIds: Set<number>): MenuItem[] {
	const out: MenuItem[] = [];
	for (const menu of menus) {
		const children = menu.children ? filterMenusByIds(menu.children, allowedIds) : undefined;
		if (allowedIds.has(menu.ID) || (children && children.length > 0)) {
			out.push({ ...menu, children });
		}
	}
	return out;
}

function collectPerms(menus: MenuItem[], acc: string[] = []): string[] {
	for (const m of menus) {
		if (m.perms) acc.push(m.perms);
		if (m.children) collectPerms(m.children, acc);
	}
	return acc;
}

export function registerAuthHandlers(router: MockRouter) {
	router.get("/system/captcha", () => ({
		captcha_id: "mock-captcha-zev8",
		captcha_img: CAPTCHA_SVG,
		expire_after: 300,
	}));

	router.post("/system/login", ({ body }) => {
		const payload = (body ?? {}) as { username?: string };
		const username = (payload.username ?? "admin").trim().toLowerCase();
		const user = mockDb.users.find((u) => u.username.toLowerCase() === username) ?? mockDb.users[0];
		if (!user) return mockFail("用户不存在", 400);

		const role = mockDb.roles.find((r) => r.ID === user.role_id) ?? mockDb.roles[0];
		return {
			token: `mock-token-${user.ID}`,
			nickname: user.nickname,
			avatar: user.avatar,
			role_id: user.role_id,
			role_name: role?.name ?? "超级管理员",
		};
	});

	router.post("/system/register", ({ body }) => {
		const payload = (body ?? {}) as { username?: string; nickname?: string; email?: string; avatar?: string };
		const id = nextMockId();
		const now = new Date().toISOString();
		const created = {
			ID: id,
			CreatedAt: now,
			UpdatedAt: now,
			username: payload.username || `guest_${id}`,
			nickname: payload.nickname || payload.username || "演示用户",
			email: payload.email || `guest_${id}@zev.dev`,
			avatar: payload.avatar || "",
			dept_id: 3,
			dept_name: "后端架构组",
			role_id: 3,
			role_ids: [3],
			status: 0,
		};
		mockDb.users.push(created);
		return {
			token: `mock-token-${created.ID}`,
			nickname: created.nickname,
			avatar: created.avatar,
			role_id: 3,
			role_name: "普通用户",
		};
	});

	router.post("/system/user/logout", () => null);

	router.get("/system/user/info", ({ token }): UserInfo => {
		const user = resolveUserByToken(token);
		const role = mockDb.roles.find((r) => r.ID === user.role_id) ?? mockDb.roles[0];
		const isSuper = role.ID === 1 || role.code === "admin";
		const menus = isSuper ? mockDb.menus : filterMenusByIds(mockDb.menus, new Set(role.menu_ids));
		const permissions = isSuper ? ["*"] : collectPerms(menus);

		return {
			id: user.ID,
			username: user.username,
			nickname: user.nickname,
			avatar: user.avatar,
			email: user.email,
			dept_id: user.dept_id,
			dept_name: user.dept_name ?? "",
			role_id: user.role_id,
			role_ids: user.role_ids ?? [user.role_id],
			roles: [role.code],
			role_name: role.name,
			role_code: role.code,
			data_scope: role.data_scope,
			permissions,
			menus,
		};
	});

	router.get("/system/user/online", () => {
		const list = mockDb.users.map((u) => {
			const role = mockDb.roles.find((r) => r.ID === u.role_id);
			return {
				id: u.ID,
				username: u.username,
				nickname: u.nickname,
				avatar: u.avatar,
				role_name: role?.name ?? "",
				last_active_at: new Date().toISOString(),
			};
		});
		return { list, total: list.length };
	});

	router.put("/system/user/profile", ({ token, body }) => {
		const user = resolveUserByToken(token);
		const patch = (body ?? {}) as { nickname?: string; email?: string; avatar?: string };
		if (patch.nickname !== undefined) user.nickname = patch.nickname;
		if (patch.email !== undefined) user.email = patch.email;
		if (patch.avatar !== undefined) user.avatar = patch.avatar;
		return user;
	});

	router.post("/system/user/avatar", ({ token }) => {
		const user = resolveUserByToken(token);
		return { avatar: user.avatar };
	});

	router.put("/system/user/password", () => null);
}
