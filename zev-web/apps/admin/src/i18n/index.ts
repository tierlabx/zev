import { useCallback, useEffect } from "react";
import type { LocaleSchema } from "@/locales/en-US";
import { zhCN } from "@/locales/zh-CN";
import { type Locale, useLocaleStore } from "@/store/locale";

export type TranslationMessages = Omit<typeof zhCN, "routes">;
type LocaleDictionary = LocaleSchema<typeof zhCN>;

type DotPaths<T> = {
	[K in keyof T & string]: T[K] extends string
		? K
		: T[K] extends Record<string, unknown>
			? `${K}.${DotPaths<T[K]>}`
			: never;
}[keyof T & string];

export type TranslationKey = DotPaths<TranslationMessages>;
export type TranslationParams = Record<string, string | number>;

export const LOCALE_OPTIONS: ReadonlyArray<{ value: Locale; label: string }> = [
	{ value: "zh-CN", label: "简体中文" },
	{ value: "en-US", label: "English" },
];

let enUSDict: LocaleDictionary | null = null;
let enUSLoadPromise: Promise<void> | null = null;

/**
 * 按需异步加载英文词典，避免默认中文首屏打入双语全量包；加载完成后自动通知订阅组件刷新
 */
export function ensureLocaleLoaded(locale: Locale): Promise<void> {
	if (locale !== "en-US" || enUSDict !== null) {
		return Promise.resolve();
	}
	if (!enUSLoadPromise) {
		enUSLoadPromise = import("@/locales/en-US")
			.then((mod) => {
				enUSDict = mod.enUS;
				useLocaleStore.getState().bumpDictVersion();
			})
			.catch(() => {
				enUSLoadPromise = null;
			});
	}
	return enUSLoadPromise;
}

if (typeof window !== "undefined") {
	if (useLocaleStore.getState().locale === "en-US") {
		void ensureLocaleLoaded("en-US");
	}
	useLocaleStore.subscribe((state) => {
		if (state.locale === "en-US") {
			void ensureLocaleLoaded("en-US");
		}
	});
}

function getDictionary(locale: Locale): LocaleDictionary {
	if (locale === "en-US") {
		return enUSDict ?? zhCN;
	}
	return zhCN;
}

type NestedDictionary = { [key: string]: string | NestedDictionary };

function lookupMessage(dict: NestedDictionary, segments: string[]): string | undefined {
	let current: string | NestedDictionary | undefined = dict;
	for (const seg of segments) {
		if (!current || typeof current === "string") {
			return undefined;
		}
		current = current[seg];
	}
	return typeof current === "string" ? current : undefined;
}

function formatMessage(template: string, params?: TranslationParams): string {
	if (!params) return template;
	return template.replace(/\{(\w+)\}/g, (match, key: string) => {
		return key in params ? String(params[key]) : match;
	});
}

/**
 * 按点号路径读取指定语言的翻译文案；缺失时回退到简体中文
 */
export function translate(locale: Locale, key: TranslationKey, params?: TranslationParams): string {
	const segments = key.split(".");
	const activeDict = getDictionary(locale) as unknown as NestedDictionary;
	const fallbackDict = zhCN as unknown as NestedDictionary;
	const template = lookupMessage(activeDict, segments) ?? lookupMessage(fallbackDict, segments) ?? key;
	return formatMessage(template, params);
}

/**
 * 命令式翻译函数，供请求拦截器等非 React 组件场景调用
 */
export function t(key: TranslationKey, params?: TranslationParams): string {
	return translate(useLocaleStore.getState().locale, key, params);
}

/**
 * 根据路由路径映射预置菜单与路由标题；自定义菜单自动回退到后端原始名称
 */
export function translateMenuTitle(
	path: string,
	fallback: string,
	locale: Locale = useLocaleStore.getState().locale,
): string {
	const normalizedPath = path.length > 1 ? path.replace(/\/+$/, "") : path;
	const routeMap: Record<string, string> = getDictionary(locale).routes;
	return routeMap[normalizedPath] ?? fallback;
}

/**
 * 国际化 Hook：订阅当前语言并在切换时提供稳定的翻译回调
 */
export function useI18n() {
	const locale = useLocaleStore((state) => state.locale);
	const dictVersion = useLocaleStore((state) => state.dictVersion);
	const setLocale = useLocaleStore((state) => state.setLocale);

	useEffect(() => {
		if (locale === "en-US") {
			void ensureLocaleLoaded("en-US");
		}
	}, [locale]);

	const translateWithLocale = useCallback(
		(key: TranslationKey, params?: TranslationParams) => {
			void dictVersion;
			return translate(locale, key, params);
		},
		[locale, dictVersion],
	);

	const translateMenu = useCallback(
		(path: string, fallback: string) => {
			void dictVersion;
			return translateMenuTitle(path, fallback, locale);
		},
		[locale, dictVersion],
	);

	return {
		locale,
		setLocale,
		t: translateWithLocale,
		translateMenu,
	};
}
