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
}

/** 严格对应 F:\03_OpenSource\色卡 的 9 套点阵/半调艺术色卡 */
export const COLOR_PALETTE_CARDS: readonly ColorPaletteCardMeta[] = [
	{
		id: "morandi-ink",
		code: "01",
		nameZh: "墨韵月雾",
		nameEn: "Morandi Ink",
		moodZh: "默认 · 零泛黄清透黑白灰",
		moodEn: "Default · Cool silver mist & obsidian",
		swatches: ["#F3F4F6", "#DDE0E5", "#627D98", "#181A1F"],
		cardBg: "#E6EAE6",
		cardInk: "#181A1F",
		accent: "#627D98",
	},
	{
		id: "dune-terracotta",
		code: "02",
		nameZh: "大漠赤陶",
		nameEn: "Dune Terracotta",
		moodZh: "暖砂宣纸 · 赤陶流沙肌理",
		moodEn: "Warm parchment & terracotta dunes",
		swatches: ["#EDE1CB", "#D9C8B0", "#C85228", "#2C2118"],
		cardBg: "#EFE3CE",
		cardInk: "#2C2118",
		accent: "#C85228",
	},
	{
		id: "midnight-tide",
		code: "03",
		nameZh: "午夜海潮",
		nameEn: "Midnight Tide",
		moodZh: "深海藏蓝 · 晚霞扫描线波纹",
		moodEn: "Deep indigo & peach scanline tide",
		swatches: ["#07132A", "#23498F", "#6B9BF0", "#F2AB84"],
		cardBg: "#07132A",
		cardInk: "#E8EEFB",
		accent: "#F2AB84",
	},
	{
		id: "ember-matrix",
		code: "04",
		nameZh: "余烬矩阵",
		nameEn: "Ember Matrix",
		moodZh: "焦墨底盘 · 熔岩像素微光",
		moodEn: "Charcoal void & pixel ember glow",
		swatches: ["#140907", "#7A1F0E", "#E64A19", "#F7B538"],
		cardBg: "#120907",
		cardInk: "#FAE9DC",
		accent: "#F57A29",
	},
	{
		id: "sakura-halftone",
		code: "05",
		nameZh: "绯樱网点",
		nameEn: "Sakura Halftone",
		moodZh: "米雾纸感 · 复古印刷半调樱",
		moodEn: "Cream paper & halftone cherry bloom",
		swatches: ["#F2ECE4", "#C8B6AE", "#E06395", "#2C2224"],
		cardBg: "#F2ECE4",
		cardInk: "#2C2224",
		accent: "#D14D82",
	},
	{
		id: "abyss-wave",
		code: "06",
		nameZh: "深渊碧浪",
		nameEn: "Abyss Wave",
		moodZh: "幽蓝深渊 · 浮世像素巨浪",
		moodEn: "Abyssal teal & cyan pixel crest",
		swatches: ["#031924", "#0C4B5C", "#24B7CC", "#A6F4F9"],
		cardBg: "#031924",
		cardInk: "#DFF7FB",
		accent: "#2FD6E8",
	},
	{
		id: "crane-ink",
		code: "07",
		nameZh: "朱砂玄鹤",
		nameEn: "Crane Ink",
		moodZh: "黛青墨底 · 飞鹤朱砂横线",
		moodEn: "Dark ink pine & vermilion crane",
		swatches: ["#031514", "#2C4A48", "#E6ECEA", "#EF5A42"],
		cardBg: "#031514",
		cardInk: "#EEF4F1",
		accent: "#EF5A42",
	},
	{
		id: "matrix-fern",
		code: "08",
		nameZh: "幽谷蕨影",
		nameEn: "Matrix Fern",
		moodZh: "暗森终端 · 字符霓翠苔影",
		moodEn: "Forest dark & ASCII emerald fern",
		swatches: ["#041209", "#17472A", "#45C774", "#B8F2C9"],
		cardBg: "#041209",
		cardInk: "#E2F5E7",
		accent: "#45C774",
	},
	{
		id: "acid-flora",
		code: "09",
		nameZh: "波普霓植",
		nameEn: "Acid Flora",
		moodZh: "洋红撞色 · 酸性青柠龟背竹",
		moodEn: "Electric magenta & acid lime flora",
		swatches: ["#D91B5C", "#8E1240", "#C9F23A", "#FCEBF3"],
		cardBg: "#D91B5C",
		cardInk: "#FFF6FA",
		accent: "#C9F23A",
	},
] as const;

export function getPaletteCardMeta(id: ColorThemePreset): ColorPaletteCardMeta {
	return COLOR_PALETTE_CARDS.find((card) => card.id === id) ?? COLOR_PALETTE_CARDS[0];
}
