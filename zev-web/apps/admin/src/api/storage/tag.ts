import request from "../request";
import type { StorageTag } from "./types";

export function getTagList(): Promise<StorageTag[]> {
	return request.get("/storage/tag/list");
}

export function createTag(data: { name: string; color?: string }): Promise<StorageTag> {
	return request.post("/storage/tag/create", data);
}

export function updateTag(data: { id: number; name: string; color?: string }): Promise<StorageTag> {
	return request.put("/storage/tag/update", data);
}

export function deleteTag(id: number): Promise<void> {
	return request.delete(`/storage/tag/delete/${id}`);
}

export function bindFileTags(data: {
	file_ids: number[];
	tag_ids: number[];
	mode?: "replace" | "add" | "remove";
}): Promise<void> {
	return request.post("/storage/tag/bind", data);
}
