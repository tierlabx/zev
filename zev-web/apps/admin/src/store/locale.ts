import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Locale = "zh-CN" | "en-US";

interface LocaleState {
	locale: Locale;
	/** 异步语言包就绪版本号，用于在按需加载完成后触发订阅组件刷新 */
	dictVersion: number;
	setLocale: (locale: Locale) => void;
	bumpDictVersion: () => void;
}

/**
 * 将当前语言同步至 html[lang]，确保屏幕阅读器及浏览器原生表单格式识别一致
 */
export function syncDocumentLang(locale: Locale) {
	if (typeof document !== "undefined") {
		document.documentElement.lang = locale;
	}
}

export const useLocaleStore = create<LocaleState>()(
	persist(
		(set) => ({
			locale: "zh-CN",
			dictVersion: 0,
			setLocale: (locale) => {
				syncDocumentLang(locale);
				set({ locale });
			},
			bumpDictVersion: () => set((state) => ({ dictVersion: state.dictVersion + 1 })),
		}),
		{
			name: "locale-store",
			partialize: (state) => ({ locale: state.locale }),
			onRehydrateStorage: () => (state) => {
				if (state?.locale) {
					syncDocumentLang(state.locale);
				}
			},
		},
	),
);
