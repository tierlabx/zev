import request from "../request";
import type { StorageFolderNode } from "./types";

export function getFolderTree(): Promise<StorageFolderNode[]> {
	return request.get("/storage/folder/tree");
}

export function createFolder(data: { parent_id: number; name: string; sort?: number }): Promise<StorageFolderNode> {
	return request.post("/storage/folder/create", data);
}

export function updateFolder(data: { id: number; name: string; sort?: number }): Promise<StorageFolderNode> {
	return request.put("/storage/folder/update", data);
}

export function moveFolder(data: { id: number; parent_id: number }): Promise<void> {
	return request.put("/storage/folder/move", data);
}

export function deleteFolder(id: number): Promise<void> {
	return request.delete(`/storage/folder/delete/${id}`);
}
