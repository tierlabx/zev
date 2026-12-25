import { create } from "zustand";
import { persist } from "zustand/middleware";

export type LoginTransitionPreset = "ink-surge" | "camera-dive";

export type ColorThemePreset =
	| "morandi-ink"
	| "dune-terracotta"
	| "midnight-tide"
	| "ember-matrix"
	| "sakura-halftone"
	| "abyss-wave"
	| "crane-ink"
	| "matrix-fern"
	| "acid-flora"
	| "blossom-giant"
	| "forest-fireflies"
	| "crystal-valley"
	| "monster-pop"
	| "summer-alley"
	| "sky-whale"
	| "aether-industrial";

export type SidebarStylePreset = "classic" | "floating" | "dual" | "header-dark";
export type RadiusStylePreset = "sharp" | "soft" | "squircle" | "brutal";
export type SurfaceStylePreset = "silk" | "glass" | "wireframe" | "brutal";
export type TagsStylePreset = "pill" | "underline" | "sharp";
export type LoginStylePreset = "glass-float" | "editorial-sharp" | "split-ribbon" | "brutal-poster";

export const DEFAULT_LOGIN_TRANSITION: LoginTransitionPreset = "ink-surge";
export const DEFAULT_COLOR_THEME: ColorThemePreset = "morandi-ink";
export const DEFAULT_SIDEBAR_STYLE: SidebarStylePreset = "classic";
export const DEFAULT_RADIUS_STYLE: RadiusStylePreset = "squircle";
export const DEFAULT_SURFACE_STYLE: SurfaceStylePreset = "silk";
export const DEFAULT_TAGS_STYLE: TagsStylePreset = "pill";
export const DEFAULT_LOGIN_STYLE: LoginStylePreset = "glass-float";

export const LOGIN_TRANSITION_PRESETS: readonly LoginTransitionPreset[] = ["ink-surge", "camera-dive"] as const;

export const COLOR_THEME_PRESETS: readonly ColorThemePreset[] = [
	"morandi-ink",
	"dune-terracotta",
	"midnight-tide",
	"ember-matrix",
	"sakura-halftone",
	"abyss-wave",
	"crane-ink",
	"matrix-fern",
	"acid-flora",
	"blossom-giant",
	"forest-fireflies",
	"crystal-valley",
	"monster-pop",
	"summer-alley",
	"sky-whale",
	"aether-industrial",
] as const;

export const SIDEBAR_STYLE_PRESETS: readonly SidebarStylePreset[] = [
	"classic",
	"floating",
	"dual",
	"header-dark",
] as const;

export const RADIUS_STYLE_PRESETS: readonly RadiusStylePreset[] = ["sharp", "soft", "squircle", "brutal"] as const;

export const SURFACE_STYLE_PRESETS: readonly SurfaceStylePreset[] = ["silk", "glass", "wireframe", "brutal"] as const;

export const TAGS_STYLE_PRESETS: readonly TagsStylePreset[] = ["pill", "underline", "sharp"] as const;

export const LOGIN_STYLE_PRESETS: readonly LoginStylePreset[] = [
	"glass-float",
	"editorial-sharp",
	"split-ribbon",
	"brutal-poster",
] as const;

export interface ThemeSettingsValues {
	loginTransition: LoginTransitionPreset;
	colorTheme: ColorThemePreset;
	sidebarStyle: SidebarStylePreset;
	radiusStyle: RadiusStylePreset;
	surfaceStyle: SurfaceStylePreset;
	tagsStyle: TagsStylePreset;
	loginStyle: LoginStylePreset;
}

/** 15 套色卡对应的完整主题设计包配方（配色 + 侧栏 + 圆角/零圆角 + 表面材质 + 标签栏 + 登录页风格 + 过场） */
export const THEME_PACK_PRESETS: Record<ColorThemePreset, Omit<ThemeSettingsValues, "colorTheme">> = {
	"morandi-ink": {
		sidebarStyle: "classic",
		radiusStyle: "squircle",
		surfaceStyle: "silk",
		tagsStyle: "pill",
		loginStyle: "glass-float",
		loginTransition: "ink-surge",
	},
	"dune-terracotta": {
		sidebarStyle: "floating",
		radiusStyle: "squircle",
		surfaceStyle: "silk",
		tagsStyle: "pill",
		loginStyle: "split-ribbon",
		loginTransition: "ink-surge",
	},
	"midnight-tide": {
		sidebarStyle: "header-dark",
		radiusStyle: "soft",
		surfaceStyle: "glass",
		tagsStyle: "underline",
		loginStyle: "glass-float",
		loginTransition: "camera-dive",
	},
	"ember-matrix": {
		sidebarStyle: "dual",
		radiusStyle: "sharp",
		surfaceStyle: "wireframe",
		tagsStyle: "sharp",
		loginStyle: "editorial-sharp",
		loginTransition: "camera-dive",
	},
	"sakura-halftone": {
		sidebarStyle: "floating",
		radiusStyle: "squircle",
		surfaceStyle: "glass",
		tagsStyle: "pill",
		loginStyle: "split-ribbon",
		loginTransition: "ink-surge",
	},
	"abyss-wave": {
		sidebarStyle: "dual",
		radiusStyle: "soft",
		surfaceStyle: "glass",
		tagsStyle: "underline",
		loginStyle: "glass-float",
		loginTransition: "camera-dive",
	},
	"crane-ink": {
		sidebarStyle: "header-dark",
		radiusStyle: "sharp",
		surfaceStyle: "wireframe",
		tagsStyle: "underline",
		loginStyle: "editorial-sharp",
		loginTransition: "ink-surge",
	},
	"matrix-fern": {
		sidebarStyle: "dual",
		radiusStyle: "sharp",
		surfaceStyle: "wireframe",
		tagsStyle: "sharp",
		loginStyle: "editorial-sharp",
		loginTransition: "camera-dive",
	},
	"acid-flora": {
		sidebarStyle: "floating",
		radiusStyle: "brutal",
		surfaceStyle: "brutal",
		tagsStyle: "sharp",
		loginStyle: "brutal-poster",
		loginTransition: "camera-dive",
	},
	"blossom-giant": {
		sidebarStyle: "floating",
		radiusStyle: "soft",
		surfaceStyle: "silk",
		tagsStyle: "pill",
		loginStyle: "split-ribbon",
		loginTransition: "ink-surge",
	},
	"forest-fireflies": {
		sidebarStyle: "dual",
		radiusStyle: "soft",
		surfaceStyle: "glass",
		tagsStyle: "underline",
		loginStyle: "glass-float",
		loginTransition: "camera-dive",
	},
	"crystal-valley": {
		sidebarStyle: "header-dark",
		radiusStyle: "squircle",
		surfaceStyle: "glass",
		tagsStyle: "pill",
		loginStyle: "glass-float",
		loginTransition: "camera-dive",
	},
	"monster-pop": {
		sidebarStyle: "classic",
		radiusStyle: "brutal",
		surfaceStyle: "brutal",
		tagsStyle: "sharp",
		loginStyle: "brutal-poster",
		loginTransition: "camera-dive",
	},
	"summer-alley": {
		sidebarStyle: "floating",
		radiusStyle: "squircle",
		surfaceStyle: "silk",
		tagsStyle: "pill",
		loginStyle: "split-ribbon",
		loginTransition: "ink-surge",
	},
	"sky-whale": {
		sidebarStyle: "dual",
		radiusStyle: "soft",
		surfaceStyle: "glass",
		tagsStyle: "underline",
		loginStyle: "glass-float",
		loginTransition: "camera-dive",
	},
	"aether-industrial": {
		sidebarStyle: "dual",
		radiusStyle: "sharp",
		surfaceStyle: "wireframe",
		tagsStyle: "sharp",
		loginStyle: "editorial-sharp",
		loginTransition: "camera-dive",
	},
};

const VALID_LOGIN_TRANSITIONS = new Set<string>(LOGIN_TRANSITION_PRESETS);
const VALID_COLOR_THEMES = new Set<string>(COLOR_THEME_PRESETS);
const VALID_SIDEBAR_STYLES = new Set<string>(SIDEBAR_STYLE_PRESETS);
const VALID_RADIUS_STYLES = new Set<string>(RADIUS_STYLE_PRESETS);
const VALID_SURFACE_STYLES = new Set<string>(SURFACE_STYLE_PRESETS);
const VALID_TAGS_STYLES = new Set<string>(TAGS_STYLE_PRESETS);
const VALID_LOGIN_STYLES = new Set<string>(LOGIN_STYLE_PRESETS);

export function sanitizeLoginTransition(value: unknown): LoginTransitionPreset {
	return typeof value === "string" && VALID_LOGIN_TRANSITIONS.has(value)
		? (value as LoginTransitionPreset)
		: DEFAULT_LOGIN_TRANSITION;
}

export function sanitizeColorTheme(value: unknown): ColorThemePreset {
	return typeof value === "string" && VALID_COLOR_THEMES.has(value) ? (value as ColorThemePreset) : DEFAULT_COLOR_THEME;
}

export function sanitizeSidebarStyle(value: unknown): SidebarStylePreset {
	return typeof value === "string" && VALID_SIDEBAR_STYLES.has(value)
		? (value as SidebarStylePreset)
		: DEFAULT_SIDEBAR_STYLE;
}

export function sanitizeRadiusStyle(value: unknown): RadiusStylePreset {
	return typeof value === "string" && VALID_RADIUS_STYLES.has(value)
		? (value as RadiusStylePreset)
		: DEFAULT_RADIUS_STYLE;
}

export function sanitizeSurfaceStyle(value: unknown): SurfaceStylePreset {
	return typeof value === "string" && VALID_SURFACE_STYLES.has(value)
		? (value as SurfaceStylePreset)
		: DEFAULT_SURFACE_STYLE;
}

export function sanitizeTagsStyle(value: unknown): TagsStylePreset {
	return typeof value === "string" && VALID_TAGS_STYLES.has(value) ? (value as TagsStylePreset) : DEFAULT_TAGS_STYLE;
}

export function sanitizeLoginStyle(value: unknown): LoginStylePreset {
	return typeof value === "string" && VALID_LOGIN_STYLES.has(value) ? (value as LoginStylePreset) : DEFAULT_LOGIN_STYLE;
}

export type ArtStylePreset = "ink-editorial" | "cel-storybook" | "luminous-glass" | "pop-comic" | "cyber-terminal";

/** 15 套主题卡对应的 5 大视觉画风引擎映射 */
export const THEME_ART_STYLE_MAP: Record<ColorThemePreset, ArtStylePreset> = {
	"morandi-ink": "ink-editorial",
	"dune-terracotta": "ink-editorial",
	"sakura-halftone": "ink-editorial",
	"crane-ink": "ink-editorial",
	"blossom-giant": "cel-storybook",
	"summer-alley": "cel-storybook",
	"midnight-tide": "luminous-glass",
	"abyss-wave": "luminous-glass",
	"forest-fireflies": "luminous-glass",
	"crystal-valley": "luminous-glass",
	"sky-whale": "luminous-glass",
	"acid-flora": "pop-comic",
	"monster-pop": "pop-comic",
	"ember-matrix": "cyber-terminal",
	"matrix-fern": "cyber-terminal",
	"aether-industrial": "cyber-terminal",
};

/** 将全景主题设计包属性统一同步到 document.documentElement，驱动 CSS Token 与全局几何/材质/画风形态 */
export function applyThemeSettingsToDocument(
	values: Pick<ThemeSettingsValues, "colorTheme" | "radiusStyle" | "surfaceStyle" | "tagsStyle" | "loginStyle">,
) {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (values.colorTheme === DEFAULT_COLOR_THEME) {
		root.removeAttribute("data-color-theme");
	} else {
		root.dataset.colorTheme = values.colorTheme;
	}
	root.dataset.artStyle = THEME_ART_STYLE_MAP[values.colorTheme] ?? "ink-editorial";
	root.dataset.radiusStyle = values.radiusStyle;
	root.dataset.surfaceStyle = values.surfaceStyle;
	root.dataset.tagsStyle = values.tagsStyle;
	root.dataset.loginStyle = values.loginStyle;
}

/** 兼容旧调用入口 */
export function applyColorThemeToDocument(preset: ColorThemePreset) {
	if (typeof document === "undefined") return;
	if (preset === DEFAULT_COLOR_THEME) {
		document.documentElement.removeAttribute("data-color-theme");
	} else {
		document.documentElement.dataset.colorTheme = preset;
	}
	document.documentElement.dataset.artStyle = THEME_ART_STYLE_MAP[preset] ?? "ink-editorial";
}

export const DEFAULT_THEME_SETTINGS: ThemeSettingsValues = {
	loginTransition: DEFAULT_LOGIN_TRANSITION,
	colorTheme: DEFAULT_COLOR_THEME,
	sidebarStyle: DEFAULT_SIDEBAR_STYLE,
	radiusStyle: DEFAULT_RADIUS_STYLE,
	surfaceStyle: DEFAULT_SURFACE_STYLE,
	tagsStyle: DEFAULT_TAGS_STYLE,
	loginStyle: DEFAULT_LOGIN_STYLE,
};

export interface ThemeSettingsState extends ThemeSettingsValues {
	setLoginTransition: (preset: LoginTransitionPreset) => void;
	setColorTheme: (preset: ColorThemePreset) => void;
	applyThemePack: (preset: ColorThemePreset) => void;
	setSidebarStyle: (preset: SidebarStylePreset) => void;
	setRadiusStyle: (preset: RadiusStylePreset) => void;
	setSurfaceStyle: (preset: SurfaceStylePreset) => void;
	setTagsStyle: (preset: TagsStylePreset) => void;
	setLoginStyle: (preset: LoginStylePreset) => void;
	resetThemeSettings: () => void;
}

export const THEME_SETTINGS_STORAGE_KEY = "zev:theme-settings";

function sanitizeAll(raw: Partial<ThemeSettingsValues>): ThemeSettingsValues {
	return {
		loginTransition: sanitizeLoginTransition(raw.loginTransition),
		colorTheme: sanitizeColorTheme(raw.colorTheme),
		sidebarStyle: sanitizeSidebarStyle(raw.sidebarStyle),
		radiusStyle: sanitizeRadiusStyle(raw.radiusStyle),
		surfaceStyle: sanitizeSurfaceStyle(raw.surfaceStyle),
		tagsStyle: sanitizeTagsStyle(raw.tagsStyle),
		loginStyle: sanitizeLoginStyle(raw.loginStyle),
	};
}

export const useThemeSettingsStore = create<ThemeSettingsState>()(
	persist(
		(set, get) => ({
			...DEFAULT_THEME_SETTINGS,
			setLoginTransition: (preset) => set({ loginTransition: sanitizeLoginTransition(preset) }),
			setColorTheme: (preset) => {
				const clean = sanitizeColorTheme(preset);
				applyColorThemeToDocument(clean);
				set({ colorTheme: clean });
			},
			applyThemePack: (preset) => {
				const clean = sanitizeColorTheme(preset);
				const pack = THEME_PACK_PRESETS[clean];
				const next: ThemeSettingsValues = {
					colorTheme: clean,
					...pack,
				};
				applyThemeSettingsToDocument(next);
				set(next);
			},
			setSidebarStyle: (preset) => set({ sidebarStyle: sanitizeSidebarStyle(preset) }),
			setRadiusStyle: (preset) => {
				const clean = sanitizeRadiusStyle(preset);
				const s = get();
				applyThemeSettingsToDocument({
					colorTheme: s.colorTheme,
					radiusStyle: clean,
					surfaceStyle: s.surfaceStyle,
					tagsStyle: s.tagsStyle,
					loginStyle: s.loginStyle,
				});
				set({ radiusStyle: clean });
			},
			setSurfaceStyle: (preset) => {
				const clean = sanitizeSurfaceStyle(preset);
				const s = get();
				applyThemeSettingsToDocument({
					colorTheme: s.colorTheme,
					radiusStyle: s.radiusStyle,
					surfaceStyle: clean,
					tagsStyle: s.tagsStyle,
					loginStyle: s.loginStyle,
				});
				set({ surfaceStyle: clean });
			},
			setTagsStyle: (preset) => {
				const clean = sanitizeTagsStyle(preset);
				const s = get();
				applyThemeSettingsToDocument({
					colorTheme: s.colorTheme,
					radiusStyle: s.radiusStyle,
					surfaceStyle: s.surfaceStyle,
					tagsStyle: clean,
					loginStyle: s.loginStyle,
				});
				set({ tagsStyle: clean });
			},
			setLoginStyle: (preset) => {
				const clean = sanitizeLoginStyle(preset);
				const s = get();
				applyThemeSettingsToDocument({
					colorTheme: s.colorTheme,
					radiusStyle: s.radiusStyle,
					surfaceStyle: s.surfaceStyle,
					tagsStyle: s.tagsStyle,
					loginStyle: clean,
				});
				set({ loginStyle: clean });
			},
			resetThemeSettings: () => {
				applyThemeSettingsToDocument(DEFAULT_THEME_SETTINGS);
				set({ ...DEFAULT_THEME_SETTINGS });
			},
		}),
		{
			name: THEME_SETTINGS_STORAGE_KEY,
			version: 3,
			partialize: (state) => ({
				loginTransition: state.loginTransition,
				colorTheme: state.colorTheme,
				sidebarStyle: state.sidebarStyle,
				radiusStyle: state.radiusStyle,
				surfaceStyle: state.surfaceStyle,
				tagsStyle: state.tagsStyle,
				loginStyle: state.loginStyle,
			}),
			migrate: (persistedState) => {
				const raw = (persistedState ?? {}) as Partial<ThemeSettingsValues>;
				return sanitizeAll(raw);
			},
			merge: (persistedState, currentState) => {
				const raw = (persistedState ?? {}) as Partial<ThemeSettingsValues>;
				return {
					...currentState,
					...sanitizeAll(raw),
				};
			},
			onRehydrateStorage: () => (state) => {
				if (state) {
					applyThemeSettingsToDocument(state);
				}
			},
		},
	),
);

if (typeof document !== "undefined") {
	applyThemeSettingsToDocument(useThemeSettingsStore.getState());
}
