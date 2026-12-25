export type ScreenPageId = "industrial" | "ai-cluster" | "rumb";

export interface ScreenThemeMeta {
	id: ScreenPageId;
	name: string;
	bg: string;
	bgGrad: string;
	panel: string;
	panelSoft: string;
	accent: string;
	accentSecondary: string;
	accentRgb: string;
	green: string;
	warn: string;
	danger: string;
	text: string;
	muted: string;
	line: string;
	lineStrong: string;
}

/**
 * 每块大屏绑定专属固定高定配色（移除自由换肤，确保色彩层级与 3D 材质光效高度统一）：
 * - industrial：对标恒神智慧能碳驾驶舱（极深海军蓝黑 × 电光青 × 天蓝 × 翡翠绿）
 * - ai-cluster：融合柳杉「园区青碧 × 申城极光」（玄青暗底 × 极光青碧 × 钴蓝）
 * - rumb：保留原版 rumb 0.2.0 暗黑荧灰绿终端美学
 */
export const SCREEN_FIXED_THEMES: Record<ScreenPageId, ScreenThemeMeta> = {
	industrial: {
		id: "industrial",
		name: "工业能碳深海青",
		bg: "#020B1C",
		bgGrad: "linear-gradient(180deg, #020B1C 0%, #051633 52%, #071F43 100%)",
		panel: "rgba(4, 20, 46, 0.72)",
		panelSoft: "rgba(7, 29, 64, 0.48)",
		accent: "#00D8FF",
		accentSecondary: "#38BDF8",
		accentRgb: "0, 216, 255",
		green: "#10E5A0",
		warn: "#F5B731",
		danger: "#FF4D6D",
		text: "#EFF6FF",
		muted: "#8EBCE8",
		line: "rgba(56, 178, 255, 0.2)",
		lineStrong: "rgba(0, 216, 255, 0.56)",
	},
	"ai-cluster": {
		id: "ai-cluster",
		name: "智算极光青碧",
		bg: "#031018",
		bgGrad: "linear-gradient(180deg, #031018 0%, #051B28 54%, #072638 100%)",
		panel: "rgba(5, 24, 38, 0.74)",
		panelSoft: "rgba(8, 34, 52, 0.5)",
		accent: "#00F5D4",
		accentSecondary: "#3B82F6",
		accentRgb: "0, 245, 212",
		green: "#10E5A0",
		warn: "#F59E0B",
		danger: "#FB7185",
		text: "#ECFEFF",
		muted: "#7FC7D9",
		line: "rgba(0, 245, 212, 0.18)",
		lineStrong: "rgba(0, 245, 212, 0.52)",
	},
	rumb: {
		id: "rumb",
		name: "机械之眼荧绿",
		bg: "#050705",
		bgGrad: "radial-gradient(ellipse 80% 70% at 50% 50%, #0A0E0A 0%, #050705 70%, #030403 100%)",
		panel: "rgba(9, 13, 9, 0.8)",
		panelSoft: "rgba(15, 20, 15, 0.58)",
		accent: "#C6D1A8",
		accentSecondary: "#7E9A78",
		accentRgb: "198, 209, 168",
		green: "#9CC98A",
		warn: "#D8C878",
		danger: "#D87A6B",
		text: "#E6ECD4",
		muted: "rgba(198, 209, 168, 0.58)",
		line: "rgba(198, 209, 168, 0.2)",
		lineStrong: "rgba(198, 209, 168, 0.52)",
	},
};

export function applyScreenTheme(theme: ScreenThemeMeta): void {
	const root = document.documentElement;
	root.style.setProperty("--dv-bg", theme.bg);
	root.style.setProperty("--dv-bg-grad", theme.bgGrad);
	root.style.setProperty("--dv-panel", theme.panel);
	root.style.setProperty("--dv-panel-soft", theme.panelSoft);
	root.style.setProperty("--dv-accent", theme.accent);
	root.style.setProperty("--dv-accent-2", theme.accentSecondary);
	root.style.setProperty("--dv-accent-rgb", theme.accentRgb);
	root.style.setProperty("--dv-green", theme.green);
	root.style.setProperty("--dv-warn", theme.warn);
	root.style.setProperty("--dv-danger", theme.danger);
	root.style.setProperty("--dv-text", theme.text);
	root.style.setProperty("--dv-muted", theme.muted);
	root.style.setProperty("--dv-line", theme.line);
	root.style.setProperty("--dv-line-strong", theme.lineStrong);
}
