import type {
	ChangePasswordParams,
	UpdateProfileParams,
	UserFormPayload,
	UserListParams,
	UserListResponse,
} from "../dto/system/user";
import type { User, UserInfo } from "../interface/system/user";
import request from "../request";

export type { User, UserFormPayload };

export const getUserList = (params: UserListParams) => {
	return request.get<UserListResponse>("/system/user/list", { params });
};

export const createUser = (data: UserFormPayload) => {
	return request.post("/system/user/create", data);
};

export const updateUser = (data: UserFormPayload) => {
	return request.put("/system/user/update", data);
};

export const deleteUser = (id: number) => {
	return request.delete(`/system/user/delete/${id}`);
};

export const assignUserRoles = (id: number, roleIds: number[]) => {
	return request.post(`/system/user/role/${id}`, {
		role_id: roleIds[0] ?? 0,
		role_ids: roleIds,
	});
};

export const assignUserRole = (id: number, roleId: number) => {
	return assignUserRoles(id, [roleId]);
};

export const updateProfile = (data: UpdateProfileParams) => {
	return request.put<UserInfo>("/system/user/profile", data);
};

export const uploadUserAvatar = (file: Blob, fileName = "avatar.webp") => {
	const formData = new FormData();
	formData.append("file", file, fileName);
	return request.post<{ url: string }>("/system/user/avatar", formData, {
		timeout: 30000,
	});
};

export const changePassword = (data: ChangePasswordParams) => {
	return request.put("/system/user/password", data);
};

export interface OnlineUserItem {
	id: number;
	username: string;
	nickname: string;
	avatar: string;
	role_name: string;
	last_active_at: string;
}

export interface OnlineUsersResponse {
	list: OnlineUserItem[];
	total: number;
}

export const getOnlineUsers = () => {
	return request.get<OnlineUsersResponse>("/system/user/online");
};
