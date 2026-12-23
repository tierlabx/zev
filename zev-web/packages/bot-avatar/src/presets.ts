import type {
	AvatarCustomSpec,
	AvatarExpression,
	AvatarMaterial,
	AvatarPreset,
	AvatarShape,
	AvatarState,
	ParsedAvatarSource,
} from "./types";

/** 12 支精选色盘：前 6 支为 ZEV 莫兰迪高定色，后 6 支为 Bloub 活力精选色 */
export const AVATAR_COLORS: Array<{ hex: string; name: string; nameEn: string }> = [
	{ hex: "#1F232B", name: "墨曜", nameEn: "Obsidian" },
	{ hex: "#9C8F7E", name: "燕麦铂银", nameEn: "Sand" },
	{ hex: "#627D98", name: "雾霾蓝灰", nameEn: "Mist" },
	{ hex: "#62877B", name: "烟青鼠尾", nameEn: "Sage" },
	{ hex: "#7F7796", name: "暮雾灰紫", nameEn: "Plum" },
	{ hex: "#B26A6A", name: "灰玫瑰陶", nameEn: "Clay" },
	{ hex: "#8B5CF6", name: "鸢尾紫", nameEn: "Violet" },
	{ hex: "#5B8DEF", name: "晴空蓝", nameEn: "Sky" },
	{ hex: "#52B788", name: "森雾绿", nameEn: "Mint" },
	{ hex: "#E58E3C", name: "琥珀橙", nameEn: "Amber" },
	{ hex: "#C85A9E", name: "浆果粉", nameEn: "Berry" },
	{ hex: "#D8D5CC", name: "暖霜瓷", nameEn: "Porcelain" },
];

export const DEFAULT_MASCOT_SPEC: AvatarCustomSpec = {
	shape: "squircle",
	material: "plush",
	color: "#2A2F3A",
	expression: "neutral",
	state: "idle",
};

const VALID_SHAPES = new Set<AvatarShape>([
	"circle",
	"pebble",
	"squircle",
	"pill",
	"triangle",
	"hexagon",
	"cloud",
	"drop",
	"square",
	"diamond",
	"pentagon",
	"ghost",
	"scallop",
	"octopus",
]);

const VALID_MATERIALS = new Set<AvatarMaterial>(["flat", "plush"]);

const VALID_EXPRESSIONS = new Set<AvatarExpression>([
	"neutral",
	"curious",
	"happy",
	"wink",
	"sleepy",
	"focused",
	"angry",
	"surprised",
]);

const VALID_STATES = new Set<AvatarState>([
	"idle",
	"thinking",
	"wink",
	"wide",
	"alert",
	"notify",
	"exclaim",
	"sleep",
	"egg",
	"hexagon",
	"play",
	"orbit",
	"burst",
	"comet",
	"swirl",
]);

export function buildPresetAvatarUri(id: string): string {
	return `zev-avatar://preset/${id}`;
}

export function serializeCustomAvatarUri(spec: AvatarCustomSpec): string {
	const params = new URLSearchParams();
	params.set("shape", spec.shape);
	params.set("material", spec.material);
	params.set("color", spec.color.replace("#", "").toUpperCase());
	if (spec.expression && spec.expression !== "neutral") {
		params.set("expr", spec.expression);
	}
	if (spec.state && spec.state !== "idle") {
		params.set("state", spec.state);
	}
	return `zev-avatar://custom?${params.toString()}`;
}

/** 16 个高审美内置预设（8 毛绒 + 8 扁平，ID 与后端 Go 常量表 100% 对齐） */
export const BUILTIN_AVATAR_PRESETS: AvatarPreset[] = [
	{
		id: "plush-squircle-plum",
		label: "暮紫绒方",
		labelEn: "Plum Squircle",
		shape: "squircle",
		material: "plush",
		color: "#7F7796",
		expression: "curious",
		state: "idle",
		uri: buildPresetAvatarUri("plush-squircle-plum"),
	},
	{
		id: "plush-circle-mist",
		label: "雾蓝绒球",
		labelEn: "Mist Ball",
		shape: "circle",
		material: "plush",
		color: "#627D98",
		expression: "neutral",
		state: "idle",
		uri: buildPresetAvatarUri("plush-circle-mist"),
	},
	{
		id: "plush-ghost-ink",
		label: "墨曜绒灵",
		labelEn: "Obsidian Ghost",
		shape: "ghost",
		material: "plush",
		color: "#1F232B",
		expression: "curious",
		state: "idle",
		uri: buildPresetAvatarUri("plush-ghost-ink"),
	},
	{
		id: "plush-cloud-sage",
		label: "烟青云绒",
		labelEn: "Sage Cloud",
		shape: "cloud",
		material: "plush",
		color: "#62877B",
		expression: "happy",
		state: "idle",
		uri: buildPresetAvatarUri("plush-cloud-sage"),
	},
	{
		id: "plush-pebble-violet",
		label: "鸢尾布鲁",
		labelEn: "Violet Pebble",
		shape: "pebble",
		material: "plush",
		color: "#8B5CF6",
		expression: "curious",
		state: "idle",
		uri: buildPresetAvatarUri("plush-pebble-violet"),
	},
	{
		id: "plush-diamond-sand",
		label: "铂银菱绒",
		labelEn: "Sand Diamond",
		shape: "diamond",
		material: "plush",
		color: "#9C8F7E",
		expression: "neutral",
		state: "idle",
		uri: buildPresetAvatarUri("plush-diamond-sand"),
	},
	{
		id: "plush-octopus-clay",
		label: "陶红章鱼",
		labelEn: "Clay Octopus",
		shape: "octopus",
		material: "plush",
		color: "#B26A6A",
		expression: "happy",
		state: "idle",
		uri: buildPresetAvatarUri("plush-octopus-clay"),
	},
	{
		id: "plush-scallop-sky",
		label: "晴空贝绒",
		labelEn: "Sky Scallop",
		shape: "scallop",
		material: "plush",
		color: "#5B8DEF",
		expression: "neutral",
		state: "idle",
		uri: buildPresetAvatarUri("plush-scallop-sky"),
	},
	{
		id: "flat-squircle-ink",
		label: "墨曜漩涡",
		labelEn: "Ink Swirl",
		shape: "squircle",
		material: "flat",
		color: "#1F232B",
		expression: "neutral",
		state: "swirl",
		uri: buildPresetAvatarUri("flat-squircle-ink"),
	},
	{
		id: "flat-hexagon-mist",
		label: "雾蓝六棱",
		labelEn: "Mist Hex",
		shape: "hexagon",
		material: "flat",
		color: "#627D98",
		expression: "focused",
		state: "idle",
		uri: buildPresetAvatarUri("flat-hexagon-mist"),
	},
	{
		id: "flat-ghost-plum",
		label: "暮紫幽灵",
		labelEn: "Plum Ghost",
		shape: "ghost",
		material: "flat",
		color: "#7F7796",
		expression: "curious",
		state: "idle",
		uri: buildPresetAvatarUri("flat-ghost-plum"),
	},
	{
		id: "flat-triangle-sage",
		label: "烟青三角",
		labelEn: "Sage Prism",
		shape: "triangle",
		material: "flat",
		color: "#62877B",
		expression: "happy",
		state: "idle",
		uri: buildPresetAvatarUri("flat-triangle-sage"),
	},
	{
		id: "flat-drop-sand",
		label: "铂银水滴",
		labelEn: "Sand Drop",
		shape: "drop",
		material: "flat",
		color: "#9C8F7E",
		expression: "neutral",
		state: "idle",
		uri: buildPresetAvatarUri("flat-drop-sand"),
	},
	{
		id: "flat-pentagon-violet",
		label: "鸢尾星轨",
		labelEn: "Violet Orbit",
		shape: "pentagon",
		material: "flat",
		color: "#8B5CF6",
		expression: "curious",
		state: "orbit",
		uri: buildPresetAvatarUri("flat-pentagon-violet"),
	},
	{
		id: "flat-pill-mint",
		label: "森雾胶囊",
		labelEn: "Mint Pill",
		shape: "pill",
		material: "flat",
		color: "#52B788",
		expression: "happy",
		state: "idle",
		uri: buildPresetAvatarUri("flat-pill-mint"),
	},
	{
		id: "flat-cloud-berry",
		label: "浆果云团",
		labelEn: "Berry Cloud",
		shape: "cloud",
		material: "flat",
		color: "#C85A9E",
		expression: "wink",
		state: "idle",
		uri: buildPresetAvatarUri("flat-cloud-berry"),
	},
];

const PRESET_MAP = new Map(BUILTIN_AVATAR_PRESETS.map((item) => [item.id, item]));

export function findPresetById(id: string): AvatarPreset | undefined {
	return PRESET_MAP.get(id);
}

export function pickRandomPreset(excludeUri?: string): AvatarPreset {
	const pool = excludeUri ? BUILTIN_AVATAR_PRESETS.filter((item) => item.uri !== excludeUri) : BUILTIN_AVATAR_PRESETS;
	const list = pool.length > 0 ? pool : BUILTIN_AVATAR_PRESETS;
	const idx = Math.floor(Math.random() * list.length);
	const picked = list[idx] ?? BUILTIN_AVATAR_PRESETS[0];
	if (!picked) {
		throw new Error("No built-in avatar presets configured");
	}
	return picked;
}

/** 计算给定 Hex 背景色对应的自适应高对比眼部色（浅底用墨曜，深底用奶白） */
export function resolveEyeColor(hex: string): string {
	const cleaned = hex.replace("#", "").trim();
	if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return "#FAFBFD";
	const r = Number.parseInt(cleaned.slice(0, 2), 16);
	const g = Number.parseInt(cleaned.slice(2, 4), 16);
	const b = Number.parseInt(cleaned.slice(4, 6), 16);
	const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
	return lum > 0.72 ? "#181A1F" : "#FAFBFD";
}

function normalizeHex(raw: string | null, fallback: string): string {
	if (!raw) return fallback;
	const cleaned = raw.trim().replace(/^#/, "");
	if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
		return `#${cleaned.toUpperCase()}`;
	}
	return fallback;
}

function parseClampedParam(raw: string | null, min: number, max: number): number | undefined {
	if (!raw) return undefined;
	const num = Number(raw);
	if (!Number.isFinite(num)) return undefined;
	return Math.min(max, Math.max(min, num));
}

/** 解析统一头像字符串为渲染描述符 */
export function parseAvatarSource(src?: string | null): ParsedAvatarSource {
	const trimmed = src?.trim() ?? "";
	if (!trimmed) {
		return { kind: "default", spec: DEFAULT_MASCOT_SPEC };
	}

	if (trimmed.startsWith("zev-avatar://preset/")) {
		const id = trimmed.slice("zev-avatar://preset/".length).split(/[?#]/)[0] ?? "";
		const preset = PRESET_MAP.get(id);
		if (preset) {
			return {
				kind: "preset",
				presetId: preset.id,
				spec: {
					shape: preset.shape,
					material: preset.material,
					color: preset.color,
					expression: preset.expression,
					state: preset.state,
				},
			};
		}
		return { kind: "default", spec: DEFAULT_MASCOT_SPEC };
	}

	if (trimmed.startsWith("zev-avatar://custom")) {
		const qIdx = trimmed.indexOf("?");
		const params = new URLSearchParams(qIdx >= 0 ? trimmed.slice(qIdx + 1) : "");
		const rawShape = params.get("shape") as AvatarShape | null;
		const rawMat = params.get("material") as AvatarMaterial | null;
		const rawExpr = params.get("expr") as AvatarExpression | null;
		const rawState = params.get("state") as AvatarState | null;
		return {
			kind: "custom",
			spec: {
				shape: rawShape && VALID_SHAPES.has(rawShape) ? rawShape : DEFAULT_MASCOT_SPEC.shape,
				material: rawMat && VALID_MATERIALS.has(rawMat) ? rawMat : DEFAULT_MASCOT_SPEC.material,
				color: normalizeHex(params.get("color"), DEFAULT_MASCOT_SPEC.color),
				expression: rawExpr && VALID_EXPRESSIONS.has(rawExpr) ? rawExpr : "neutral",
				state: rawState && VALID_STATES.has(rawState) ? rawState : "idle",
			},
		};
	}

	// 普通图片 URL：支持通过 ?depth=0.38&fx=0.5&fy=0.45 持久化 2.5D 调节参数
	let depth: number | undefined;
	let focusX: number | undefined;
	let focusY: number | undefined;
	const qIdx = trimmed.indexOf("?");
	if (qIdx >= 0 && !trimmed.startsWith("data:")) {
		const queryStr = trimmed.slice(qIdx + 1).split("#")[0] ?? "";
		const params = new URLSearchParams(queryStr);
		depth = parseClampedParam(params.get("depth"), 0.1, 0.6);
		focusX = parseClampedParam(params.get("fx"), 0.1, 0.9);
		focusY = parseClampedParam(params.get("fy"), 0.1, 0.9);
	}

	return {
		kind: "image",
		url: trimmed,
		depth,
		focusX,
		focusY,
	};
}

/** 校验用户输入的头像值是否合法 */
export function isValidAvatarValue(raw: string): boolean {
	const value = raw.trim();
	if (!value) return true;
	if (value.length > 255) return false;
	if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/")) {
		return true;
	}
	if (value.startsWith("zev-avatar://preset/")) {
		const id = value.slice("zev-avatar://preset/".length).split(/[?#]/)[0] ?? "";
		return PRESET_MAP.has(id);
	}
	if (value.startsWith("zev-avatar://custom?")) {
		return /^[a-zA-Z0-9:/?&=._#-]+$/.test(value);
	}
	return false;
}
