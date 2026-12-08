import request from "../request";
import type {
	PageResult,
	StorageConfig,
	StorageConfigFormPayload,
	StorageConfigOption,
	StorageConfigPingResult,
} from "./types";

export function getStorageConfigList(params: {
	page: number;
	pageSize: number;
	keyword?: string;
	driver?: string;
}): Promise<PageResult<StorageConfig>> {
	return request.get("/storage/config/list", { params });
}

export function getStorageConfigOptions(): Promise<StorageConfigOption[]> {
	return request.get("/storage/config/options");
}

export function createStorageConfig(data: StorageConfigFormPayload): Promise<StorageConfig> {
	return request.post("/storage/config/create", data);
}

export function updateStorageConfig(data: StorageConfigFormPayload): Promise<StorageConfig> {
	return request.put("/storage/config/update", data);
}

export function deleteStorageConfig(id: number): Promise<void> {
	return request.delete(`/storage/config/delete/${id}`);
}

export function setDefaultStorageConfig(id: number): Promise<void> {
	return request.post(`/storage/config/default/${id}`);
}

export function pingStorageConfig(id: number): Promise<StorageConfigPingResult> {
	return request.post(`/storage/config/ping/${id}`);
}

export function configureStorageCORS(id: number, allowedOrigins?: string[]): Promise<void> {
	return request.post(`/storage/config/cors/${id}`, { allowed_origins: allowedOrigins ?? [] });
}
