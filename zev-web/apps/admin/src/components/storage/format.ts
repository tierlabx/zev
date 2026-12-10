import { FileArchive, FileAudio, FileCode2, File as FileIcon, FileImage, FileText, FileVideo } from "lucide-react";
import type { ComponentType } from "react";
import type { FileCategory, StorageFileItem } from "@/api/storage";

export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
	const units = ["B", "KB", "MB", "GB", "TB"];
	const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
	const val = bytes / 1024 ** idx;
	return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds?: number): string {
	if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "";
	const total = Math.max(1, Math.round(seconds));
	const hrs = Math.floor(total / 3600);
	const mins = Math.floor((total % 3600) / 60);
	const secs = total % 60;
	const pad = (n: number) => String(n).padStart(2, "0");
	if (hrs > 0) {
		return `${hrs}:${pad(mins)}:${pad(secs)}`;
	}
	return `${pad(mins)}:${pad(secs)}`;
}

export function getCategoryIcon(category: FileCategory): ComponentType<{ className?: string }> {
	switch (category) {
		case "image":
			return FileImage;
		case "video":
			return FileVideo;
		case "audio":
			return FileAudio;
		case "document":
			return FileText;
		case "archive":
			return FileArchive;
		case "code":
			return FileCode2;
		default:
			return FileIcon;
	}
}

export function isPdfFile(file: StorageFileItem): boolean {
	return file.ext.toLowerCase() === ".pdf" || file.mime_type.toLowerCase().includes("pdf");
}

const TEXT_PREVIEW_EXTS = new Set([
	".txt",
	".md",
	".json",
	".yaml",
	".yml",
	".xml",
	".csv",
	".log",
	".go",
	".ts",
	".tsx",
	".js",
	".jsx",
	".py",
	".sql",
	".sh",
	".css",
	".html",
	".toml",
	".env",
]);

export function isTextPreviewable(file: StorageFileItem): boolean {
	const ext = file.ext.toLowerCase();
	if (TEXT_PREVIEW_EXTS.has(ext)) return true;
	const mime = file.mime_type.toLowerCase();
	return mime.startsWith("text/") || mime.includes("json") || mime.includes("xml") || mime.includes("javascript");
}

export function isMarkdownFile(file: StorageFileItem): boolean {
	return file.ext.toLowerCase() === ".md" || file.mime_type.toLowerCase().includes("markdown");
}

export const TAG_COLOR_CLASSES: Record<string, string> = {
	zinc: "bg-zinc-500/12 text-zinc-700 dark:text-zinc-300 border-zinc-500/25",
	stone: "bg-stone-500/12 text-stone-700 dark:text-stone-300 border-stone-500/25",
	slate: "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/25",
	blue: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25",
	emerald: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
	amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
	rose: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
};

export function getTagClass(color: string): string {
	return TAG_COLOR_CLASSES[color] ?? TAG_COLOR_CLASSES.zinc;
}

export function triggerDownload(url: string, fileName: string): void {
	const a = document.createElement("a");
	a.href = url;
	a.download = fileName;
	a.rel = "noopener noreferrer";
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}
