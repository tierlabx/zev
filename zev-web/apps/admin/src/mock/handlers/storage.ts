import { mockDb } from "../db";
import type { MockRouter } from "../router";

export function registerStorageHandlers(router: MockRouter) {
	router.get("/storage/config/list", () => ({
		list: mockDb.storageConfigs,
		total: mockDb.storageConfigs.length,
	}));

	router.get("/storage/config/options", () =>
		mockDb.storageConfigs.map((c) => ({
			id: c.id,
			name: c.name,
			driver: c.driver,
			is_default: c.is_default,
		})),
	);

	router.post("/storage/config/ping/:id", () => ({
		reachable: true,
		latency_ms: 12,
		message: "Mock Storage OK",
	}));

	router.get("/storage/folder/tree", () => mockDb.storageFolders);
	router.get("/storage/tag/list", () => mockDb.storageTags);

	router.get("/storage/file/list", ({ query }) => {
		const folderId = Number(query.folderId ?? 0);
		const kw = (query.keyword ?? "").trim().toLowerCase();
		const filtered = mockDb.storageFiles.filter((f) => {
			if (folderId > 0 && Number(f.folder_id) !== folderId) return false;
			if (
				kw &&
				!String(f.name ?? "")
					.toLowerCase()
					.includes(kw)
			)
				return false;
			return true;
		});
		return { list: filtered, total: filtered.length };
	});
}
