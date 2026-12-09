import { create } from "zustand";
import { persist } from "zustand/middleware";

export type LoginTransitionPreset = "ink-surge" | "camera-dive";

export const DEFAULT_LOGIN_TRANSITION: LoginTransitionPreset = "ink-surge";

export const LOGIN_TRANSITION_PRESETS: readonly LoginTransitionPreset[] = ["ink-surge", "camera-dive"] as const;

const VALID_LOGIN_TRANSITIONS = new Set<string>(LOGIN_TRANSITION_PRESETS);

/**
 * 校验并清洗持久化读出的登录过场预设（历史存留的 minimal-ripple 等未知值自动回退至 ink-surge）
 */
export function sanitizeLoginTransition(value: unknown): LoginTransitionPreset {
	if (typeof value === "string" && VALID_LOGIN_TRANSITIONS.has(value)) {
		return value as LoginTransitionPreset;
	}
	return DEFAULT_LOGIN_TRANSITION;
}

/**
 * 可持久化的主题偏好配置项（独立切片，便于后续无侵入追加密度、动效节奏等模块）
 */
export interface ThemeSettingsValues {
	loginTransition: LoginTransitionPreset;
}

export const DEFAULT_THEME_SETTINGS: ThemeSettingsValues = {
	loginTransition: DEFAULT_LOGIN_TRANSITION,
};

export interface ThemeSettingsState extends ThemeSettingsValues {
	setLoginTransition: (preset: LoginTransitionPreset) => void;
	resetThemeSettings: () => void;
}

export const THEME_SETTINGS_STORAGE_KEY = "zev:theme-settings";

export const useThemeSettingsStore = create<ThemeSettingsState>()(
	persist(
		(set) => ({
			...DEFAULT_THEME_SETTINGS,
			setLoginTransition: (preset) => set({ loginTransition: sanitizeLoginTransition(preset) }),
			resetThemeSettings: () => set({ ...DEFAULT_THEME_SETTINGS }),
		}),
		{
			name: THEME_SETTINGS_STORAGE_KEY,
			version: 1,
			partialize: (state) => ({
				loginTransition: state.loginTransition,
			}),
			migrate: (persistedState) => {
				const raw = (persistedState ?? {}) as Partial<ThemeSettingsValues>;
				return {
					loginTransition: sanitizeLoginTransition(raw.loginTransition),
				};
			},
			merge: (persistedState, currentState) => {
				const raw = (persistedState ?? {}) as Partial<ThemeSettingsValues>;
				return {
					...currentState,
					loginTransition: sanitizeLoginTransition(raw.loginTransition),
				};
			},
		},
	),
);
