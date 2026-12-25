export type ScreenThemeId =
	| "rumb-phosphor"
	| "deep-aurora"
	| "starship-amber"
	| "quantum-emerald"
	| "pulse-amethyst"
	| "tactical-crimson"
	| "shanghai-night"
	| "park-teal";

export type ScreenFrameMode = "duty" | "showroom";

export interface ScreenThemeMeta {
	id: ScreenThemeId;
	name: string;
	bg: string;
	panel: string;
	accent: string;
	accentSecondary: string;
	accentRgb: string;
	text: string;
	muted: string;
	line: string;
	lineStrong: string;
	warn: string;
	danger: string;
}

/** 8 套工业大屏全局配色方案（涵盖 aether-dv-ui 全部 7 套工业配色 + 荧绿原色） */
export const SCREEN_THEMES: readonly ScreenThemeMeta[] = [
	{
		id: "rumb-phosphor",
		name: "荧绿原色",
		bg: "#050705",
		panel: "rgba(9, 12, 9, 0.8)",
		accent: "#c6d1a8",
		accentSecondary: "#7e9a78",
		accentRgb: "198, 209, 168",
		text: "#e6ecd4",
		muted: "rgba(198, 209, 168, 0.56)",
		line: "rgba(198, 209, 168, 0.2)",
		lineStrong: "rgba(198, 209, 168, 0.52)",
		warn: "#d8c878",
		danger: "#d87a6b",
	},
	{
		id: "deep-aurora",
		name: "深空极光",
		bg: "#040b16",
		panel: "rgba(7, 17, 34, 0.78)",
		accent: "#00f0ff",
		accentSecondary: "#3b82f6",
		accentRgb: "0, 240, 255",
		text: "#e6faff",
		muted: "rgba(125, 228, 245, 0.6)",
		line: "rgba(0, 240, 255, 0.22)",
		lineStrong: "rgba(0, 240, 255, 0.56)",
		warn: "#f5c542",
		danger: "#fb7185",
	},
	{
		id: "starship-amber",
		name: "星舰琥珀",
		bg: "#0d0904",
		panel: "rgba(22, 14, 6, 0.8)",
		accent: "#f59e0b",
		accentSecondary: "#f97316",
		accentRgb: "245, 158, 11",
		text: "#fef3c7",
		muted: "rgba(245, 189, 86, 0.6)",
		line: "rgba(245, 158, 11, 0.22)",
		lineStrong: "rgba(245, 158, 11, 0.56)",
		warn: "#fde047",
		danger: "#fb7185",
	},
	{
		id: "quantum-emerald",
		name: "量子翡翠",
		bg: "#030d0a",
		panel: "rgba(6, 22, 16, 0.8)",
		accent: "#10b981",
		accentSecondary: "#06b6d4",
		accentRgb: "16, 185, 129",
		text: "#d1fae5",
		muted: "rgba(110, 231, 183, 0.6)",
		line: "rgba(16, 185, 129, 0.22)",
		lineStrong: "rgba(16, 185, 129, 0.56)",
		warn: "#eab308",
		danger: "#f43f5e",
	},
	{
		id: "pulse-amethyst",
		name: "脉冲紫晶",
		bg: "#0a0612",
		panel: "rgba(18, 10, 32, 0.8)",
		accent: "#a855f7",
		accentSecondary: "#38bdf8",
		accentRgb: "168, 85, 247",
		text: "#f3e8ff",
		muted: "rgba(216, 180, 254, 0.6)",
		line: "rgba(168, 85, 247, 0.24)",
		lineStrong: "rgba(168, 85, 247, 0.58)",
		warn: "#38bdf8",
		danger: "#fb7185",
	},
	{
		id: "tactical-crimson",
		name: "战术赤红",
		bg: "#120508",
		panel: "rgba(28, 9, 14, 0.82)",
		accent: "#fb7185",
		accentSecondary: "#f43f5e",
		accentRgb: "251, 113, 133",
		text: "#ffe4e6",
		muted: "rgba(253, 164, 175, 0.6)",
		line: "rgba(251, 113, 133, 0.24)",
		lineStrong: "rgba(251, 113, 133, 0.58)",
		warn: "#fbbf24",
		danger: "#ff5c77",
	},
	{
		id: "shanghai-night",
		name: "申城夜蓝",
		bg: "#040914",
		panel: "rgba(8, 17, 34, 0.8)",
		accent: "#38bdf8",
		accentSecondary: "#6366f1",
		accentRgb: "56, 189, 248",
		text: "#e0f2fe",
		muted: "rgba(125, 211, 252, 0.6)",
		line: "rgba(56, 189, 248, 0.22)",
		lineStrong: "rgba(56, 189, 248, 0.56)",
		warn: "#fbbf24",
		danger: "#fb7185",
	},
	{
		id: "park-teal",
		name: "园区青碧",
		bg: "#041114",
		panel: "rgba(7, 25, 30, 0.8)",
		accent: "#14b8a6",
		accentSecondary: "#38bdf8",
		accentRgb: "20, 184, 166",
		text: "#e6fffb",
		muted: "rgba(125, 232, 220, 0.6)",
		line: "rgba(20, 184, 166, 0.24)",
		lineStrong: "rgba(20, 184, 166, 0.58)",
		warn: "#f5c542",
		danger: "#fb7185",
	},
] as const;

export function applyScreenTheme(theme: ScreenThemeMeta): void {
	const root = document.documentElement;
	root.style.setProperty("--dv-bg", theme.bg);
	root.style.setProperty("--dv-panel", theme.panel);
	root.style.setProperty("--dv-accent", theme.accent);
	root.style.setProperty("--dv-accent-2", theme.accentSecondary);
	root.style.setProperty("--dv-accent-rgb", theme.accentRgb);
	root.style.setProperty("--dv-text", theme.text);
	root.style.setProperty("--dv-muted", theme.muted);
	root.style.setProperty("--dv-line", theme.line);
	root.style.setProperty("--dv-line-strong", theme.lineStrong);
	root.style.setProperty("--dv-warn", theme.warn);
	root.style.setProperty("--dv-danger", theme.danger);
}
