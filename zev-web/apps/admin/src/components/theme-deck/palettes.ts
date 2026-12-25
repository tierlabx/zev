import type { ColorThemePreset } from "@/store/theme-settings";

export interface ColorPaletteCardMeta {
	id: ColorThemePreset;
	code: string;
	nameZh: string;
	nameEn: string;
	moodZh: string;
	moodEn: string;
	swatches: readonly [string, string, string, string];
	cardBg: string;
	cardInk: string;
	accent: string;
	hasVideo?: boolean;
	/** 是否已提供原生 1920×1080（16:9）raea 宽屏高清底图 */
	hasWidescreenAsset?: boolean;
	/** 是否已提供原生 1920×1080（16:9）raea 无缝循环视频 */
	hasWidescreenVideo?: boolean;
	/** 宽屏素材在窄屏/异比例裁剪时的主体锚点（CSS object-position） */
	widescreenFocalPoint?: string;
	/** 竖版原图底部是否含有 PSYPHM 水印栏，用于登录页竖版舞台优雅裁去 */
	hasPortraitWatermark?: boolean;
	/** 是否采用纯矢量程序化渲染（无需外部图片/视频资源，零 404） */
	isProcedural?: boolean;
}

const BASE = import.meta.env.BASE_URL ?? "/";

export function getThemePosterUrl(id: ColorThemePreset): string {
	return `${BASE}themes/${id}.webp`;
}

export function getThemeVideoUrl(id: ColorThemePreset): string {
	return `${BASE}themes/${id}.mp4`;
}

export function getThemeWidescreenPosterUrl(id: ColorThemePreset): string {
	return `${BASE}themes/widescreen/${id}.webp`;
}

export function getThemeWidescreenVideoUrl(id: ColorThemePreset): string {
	return `${BASE}themes/widescreen/${id}.mp4`;
}

/** 15 套全出血插画与动态艺术主题色卡 */
export const COLOR_PALETTE_CARDS: readonly ColorPaletteCardMeta[] = [
	{
		id: "morandi-ink",
		code: "01",
		nameZh: "墨韵月雾",
		nameEn: "Morandi Ink",
		moodZh: "默认 · 银月云亭清透水墨",
		moodEn: "Default · Silver moonlit ink pavilion",
		swatches: ["#F3F4F6", "#DDE0E5", "#627D98", "#181A1F"],
		cardBg: "#1F2A36",
		cardInk: "#F3F6FA",
		accent: "#88A8C8",
		hasWidescreenAsset: true,
		widescreenFocalPoint: "50% 50%",
	},
	{
		id: "dune-terracotta",
		code: "02",
		nameZh: "大漠赤陶",
		nameEn: "Dune Terracotta",
		moodZh: "暖砂日落 · 赤陶沙脊孤影",
		moodEn: "Golden dusk · Sweeping terracotta dunes",
		swatches: ["#EDE1CB", "#D9C8B0", "#C85228", "#2C2118"],
		cardBg: "#332216",
		cardInk: "#FAF1E4",
		accent: "#E88351",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "34% 50%",
	},
	{
		id: "midnight-tide",
		code: "03",
		nameZh: "午夜海潮",
		nameEn: "Midnight Tide",
		moodZh: "深海藏蓝 · 晚霞新月涌浪",
		moodEn: "Deep indigo · Peach twilight swell",
		swatches: ["#07132A", "#23498F", "#6B9BF0", "#F2AB84"],
		cardBg: "#07132A",
		cardInk: "#E8EEFB",
		accent: "#F2AB84",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "36% 50%",
	},
	{
		id: "ember-matrix",
		code: "04",
		nameZh: "余烬矩阵",
		nameEn: "Ember Matrix",
		moodZh: "玄岩峡谷 · 浮空熔岩几何灯",
		moodEn: "Obsidian canyon · Floating ember lanterns",
		swatches: ["#140907", "#7A1F0E", "#E64A19", "#F7B538"],
		cardBg: "#140907",
		cardInk: "#FAE9DC",
		accent: "#F7B538",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "38% 50%",
	},
	{
		id: "sakura-halftone",
		code: "05",
		nameZh: "绯樱网点",
		nameEn: "Sakura Halftone",
		moodZh: "米雾纸感 · 山丘石灯绯樱雨",
		moodEn: "Cream paper · Hilltop shrine cherry bloom",
		swatches: ["#F2ECE4", "#C8B6AE", "#E06395", "#2C2224"],
		cardBg: "#2E2226",
		cardInk: "#FDF4F7",
		accent: "#F28BB4",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "28% 50%",
	},
	{
		id: "abyss-wave",
		code: "06",
		nameZh: "深渊碧浪",
		nameEn: "Abyss Wave",
		moodZh: "幽蓝深渊 · 荧光浮世星海浪",
		moodEn: "Abyssal teal · Bioluminescent crest",
		swatches: ["#031924", "#0C4B5C", "#24B7CC", "#A6F4F9"],
		cardBg: "#031924",
		cardInk: "#DFF7FB",
		accent: "#2FD6E8",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "32% 50%",
	},
	{
		id: "crane-ink",
		code: "07",
		nameZh: "朱砂玄鹤",
		nameEn: "Crane Ink",
		moodZh: "黛青墨松 · 丹顶玄鹤映赤日",
		moodEn: "Ink pine · Vermilion sun & white crane",
		swatches: ["#031514", "#2C4A48", "#E6ECEA", "#EF5A42"],
		cardBg: "#031514",
		cardInk: "#EEF4F1",
		accent: "#EF5A42",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "30% 50%",
	},
	{
		id: "matrix-fern",
		code: "08",
		nameZh: "幽谷蕨影",
		nameEn: "Matrix Fern",
		moodZh: "暗森溪谷 · 霓翠巨蕨与荧光雾",
		moodEn: "Night valley · Bioluminescent emerald ferns",
		swatches: ["#041209", "#17472A", "#45C774", "#B8F2C9"],
		cardBg: "#041209",
		cardInk: "#E2F5E7",
		accent: "#45C774",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "36% 50%",
	},
	{
		id: "acid-flora",
		code: "09",
		nameZh: "波普霓植",
		nameEn: "Acid Flora",
		moodZh: "洋红温室 · 酸性青柠龟背竹",
		moodEn: "Electric magenta · Acid lime monstera",
		swatches: ["#D91B5C", "#8E1240", "#C9F23A", "#FCEBF3"],
		cardBg: "#3D0A20",
		cardInk: "#FFF6FA",
		accent: "#C9F23A",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "30% 50%",
	},
	{
		id: "blossom-giant",
		code: "10",
		nameZh: "花岛巨龟",
		nameEn: "Blossom Giant",
		moodZh: "苍翠风车岛 · 深蓝晴空与樱粉花海",
		moodEn: "Emerald turtle isle · Cobalt sky & petals",
		swatches: ["#041C5C", "#1B6B46", "#63BA46", "#F2B5D4"],
		cardBg: "#0A2B26",
		cardInk: "#EEFCF4",
		accent: "#63BA46",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "34% 50%",
	},
	{
		id: "forest-fireflies",
		code: "11",
		nameZh: "萤火森语",
		nameEn: "Forest of Fireflies",
		moodZh: "幽林夜溪 · 萤火柠光与月银精灵",
		moodEn: "Nocturnal grove · Glowing lime fireflies",
		swatches: ["#040D0B", "#0D4A38", "#1C7C4E", "#D4F857"],
		cardBg: "#040D0B",
		cardInk: "#E7FAEE",
		accent: "#D4F857",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "30% 50%",
	},
	{
		id: "crystal-valley",
		code: "12",
		nameZh: "晶穹花谷",
		nameEn: "Crystal Valley",
		moodZh: "动态奇观 · 冰川晶穹与旷野雏菊",
		moodEn: "Live motion · Glacial arch & daisy meadow",
		swatches: ["#102B3A", "#4FA8BD", "#1F4D26", "#E8D878"],
		cardBg: "#0C212C",
		cardInk: "#E8F8FC",
		accent: "#5EC5DC",
		hasVideo: true,
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "34% 50%",
	},
	{
		id: "monster-pop",
		code: "13",
		nameZh: "波普怪兽节",
		nameEn: "Monster Pop",
		moodZh: "街头潮玩 · 炽金明黄与烈红青绿撞色",
		moodEn: "Street pop art · Marigold, crimson & cyan",
		swatches: ["#FFB800", "#F23827", "#18C2B8", "#B5E61D"],
		cardBg: "#211610",
		cardInk: "#FFF9EC",
		accent: "#FFB800",
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "30% 50%",
	},
	{
		id: "summer-alley",
		code: "14",
		nameZh: "夏巷贩卖机",
		nameEn: "Summer Alley",
		moodZh: "动态街景 · 晴空薄荷墙与朱红贩卖机",
		moodEn: "Live motion · Sunny turquoise anime alley",
		swatches: ["#38B6E8", "#5BB5B0", "#E84232", "#F0AD24"],
		cardBg: "#132B34",
		cardInk: "#F2FBFF",
		accent: "#F0AD24",
		hasVideo: true,
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "32% 50%",
	},
	{
		id: "sky-whale",
		code: "15",
		nameZh: "云海苍鲸",
		nameEn: "Sky Whale",
		moodZh: "动态穹顶 · 蔚蓝云海苍鲸与星夜花原",
		moodEn: "Live motion · Sky whale above cosmos meadow",
		swatches: ["#0B1528", "#122B56", "#4A86C8", "#D6E7F7"],
		cardBg: "#0B1528",
		cardInk: "#EDF5FF",
		accent: "#6DA9EB",
		hasVideo: true,
		hasWidescreenAsset: true,
		hasWidescreenVideo: true,
		widescreenFocalPoint: "32% 50%",
	},
	{
		id: "aether-industrial",
		code: "16",
		nameZh: "深空工业",
		nameEn: "Aether Industrial",
		moodZh: "切角校准 · 极光青蓝全息工业总控",
		moodEn: "Chamfered HUD · Holographic cyan industrial deck",
		swatches: ["#040B16", "#0D2440", "#00F0FF", "#F59E0B"],
		cardBg: "#040B16",
		cardInk: "#E6FAFF",
		accent: "#00F0FF",
		isProcedural: true,
	},
] as const;

export function getPaletteCardMeta(id: ColorThemePreset): ColorPaletteCardMeta {
	return COLOR_PALETTE_CARDS.find((card) => card.id === id) ?? COLOR_PALETTE_CARDS[0];
}
