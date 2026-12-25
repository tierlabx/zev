import { Activity } from "@zev/ui/components/animate-ui/icons/activity";
import { Bell } from "@zev/ui/components/animate-ui/icons/bell";
import { BookOpen } from "@zev/ui/components/animate-ui/icons/book-open";
import { FileText } from "@zev/ui/components/animate-ui/icons/file-text";
import { Layers } from "@zev/ui/components/animate-ui/icons/layers";
import { LayoutDashboard } from "@zev/ui/components/animate-ui/icons/layout-dashboard";
import { LogIn } from "@zev/ui/components/animate-ui/icons/log-in";
import { Mail } from "@zev/ui/components/animate-ui/icons/mail";
import { MessageSquare } from "@zev/ui/components/animate-ui/icons/message-square";
import { Settings } from "@zev/ui/components/animate-ui/icons/settings";
import { ShieldCheck } from "@zev/ui/components/animate-ui/icons/shield-check";
import { Users } from "@zev/ui/components/animate-ui/icons/users";
import {
	Bot,
	Building2,
	Cloud,
	Cpu,
	Database,
	FlaskConical,
	FolderOpen,
	HardDrive,
	Sparkles,
	Terminal,
} from "lucide-react";
import { type ComponentType, createElement, useEffect, useState } from "react";

/**
 * 菜单图标组件类型：
 * Animate UI 动画图标与 lucide 动态/静态图标都只依赖 className，
 * 统一成同一签名后，侧边栏无需关心图标是否可动画。
 */
export type MenuIcon = ComponentType<{ className?: string }>;

/**
 * 后端菜单 icon 字段到精选图标组件的映射表
 * 优先使用 Animate UI 动画图标（父级 AnimateIcon 悬停时播放）
 */
const iconMap: Record<string, MenuIcon> = {
	setting: Settings,
	settings: Settings,
	user: Users,
	users: Users,
	peoples: Users,
	"tree-table": Layers,
	bell: Bell,
	building: Building2,
	database: Database,
	dict: BookOpen,
	mail: Mail,
	"message-square": MessageSquare,
	"scroll-text": FileText,
	"log-in": LogIn,
	dashboard: LayoutDashboard,
	home: LayoutDashboard,
	shield: ShieldCheck,
	file: FileText,
	bot: Bot,
	cpu: Cpu,
	layers: Layers,
	terminal: Terminal,
	activity: Activity,
	flask: FlaskConical,
	sparkles: Sparkles,
	"hard-drive": HardDrive,
	"folder-open": FolderOpen,
	cloud: Cloud,
};

export interface MenuIconOption {
	name: string;
	icon: MenuIcon;
}

/** 精选常用图标（优先内置 Animate UI 动画图标） */
export const MENU_ICON_OPTIONS: readonly MenuIconOption[] = [
	{ name: "dashboard", icon: LayoutDashboard },
	{ name: "sparkles", icon: Sparkles },
	{ name: "bot", icon: Bot },
	{ name: "cpu", icon: Cpu },
	{ name: "layers", icon: Layers },
	{ name: "terminal", icon: Terminal },
	{ name: "activity", icon: Activity },
	{ name: "flask", icon: FlaskConical },
	{ name: "setting", icon: Settings },
	{ name: "user", icon: Users },
	{ name: "shield", icon: ShieldCheck },
	{ name: "building", icon: Building2 },
	{ name: "dict", icon: BookOpen },
	{ name: "bell", icon: Bell },
	{ name: "mail", icon: Mail },
	{ name: "message-square", icon: MessageSquare },
	{ name: "scroll-text", icon: FileText },
	{ name: "log-in", icon: LogIn },
	{ name: "database", icon: Database },
	{ name: "hard-drive", icon: HardDrive },
	{ name: "folder-open", icon: FolderOpen },
	{ name: "cloud", icon: Cloud },
];

type DynamicModule = typeof import("lucide-react/dynamic");
type LucideIconName = keyof DynamicModule["dynamicIconImports"];

let dynamicModCache: DynamicModule | null = null;
let dynamicModPromise: Promise<DynamicModule | null> | null = null;
const dynamicComponentCache = new Map<string, MenuIcon>();

export function loadLucideDynamicModule(): Promise<DynamicModule | null> {
	if (dynamicModCache) return Promise.resolve(dynamicModCache);
	if (!dynamicModPromise) {
		dynamicModPromise = import("lucide-react/dynamic")
			.then((mod) => {
				dynamicModCache = mod;
				return mod;
			})
			.catch(() => {
				dynamicModPromise = null;
				return null;
			});
	}
	return dynamicModPromise;
}

export async function loadAllLucideIconNames(): Promise<string[]> {
	const mod = await loadLucideDynamicModule();
	if (!mod) return [];
	return Object.keys(mod.dynamicIconImports).sort();
}

function toKebabCase(value: string): string {
	return value
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/([a-zA-Z])([0-9])/g, "$1-$2")
		.toLowerCase();
}

function renderIconFallback() {
	return createElement("span", { className: "inline-block size-4 rounded-sm bg-muted/60 shrink-0" });
}

function LazyLucideMenuIcon({ iconName, className }: { iconName: string; className?: string }) {
	const [mod, setMod] = useState<DynamicModule | null>(dynamicModCache);

	useEffect(() => {
		if (mod) return;
		let cancelled = false;
		void loadLucideDynamicModule().then((loaded) => {
			if (!cancelled && loaded) {
				setMod(loaded);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [mod]);

	const resolvedName =
		mod && iconName in mod.dynamicIconImports
			? iconName
			: mod && toKebabCase(iconName) in mod.dynamicIconImports
				? toKebabCase(iconName)
				: null;

	if (!mod || !resolvedName) {
		return renderIconFallback();
	}
	return createElement(mod.DynamicIcon, {
		name: resolvedName as LucideIconName,
		className,
		fallback: renderIconFallback,
	});
}

function renderBoundLazyIcon(iconName: string, props: { className?: string }) {
	return createElement(LazyLucideMenuIcon, { iconName, className: props.className });
}

/**
 * 根据后端菜单 icon 字段名获取对应的图标组件：
 * 1. 优先命中内置精选/动画图标表（兼容大小写与 PascalCase/kebab-case，零额外分包开销）
 * 2. 否则返回按需异步加载全量 lucide-react/dynamic 的缓存图标组件
 */
export function getMenuIcon(iconName: string): MenuIcon {
	const key = iconName?.trim();
	if (!key) return Settings;
	const lowerKey = key.toLowerCase();
	const kebabKey = toKebabCase(key);
	const builtin = iconMap[key] ?? iconMap[lowerKey] ?? iconMap[kebabKey];
	if (builtin) return builtin;

	const cached = dynamicComponentCache.get(kebabKey);
	if (cached) return cached;

	const bound = renderBoundLazyIcon.bind(null, kebabKey) as MenuIcon;
	dynamicComponentCache.set(kebabKey, bound);
	return bound;
}
