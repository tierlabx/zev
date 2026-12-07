import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { FireworksBackground } from "@zev/ui/components/animate-ui/backgrounds/fireworks";
import { useTheme } from "next-themes";

// 莫兰迪柔沙银 / 雾霾蓝灰 / 烟青鼠尾草 / 浅月雾灰（低饱和、不抢导航文字对比度）
const LIGHT_MORANDI_COLORS = ["#9c8f7e", "#627d98", "#62877b", "#9ca2ae"];
const DARK_MORANDI_COLORS = ["#bfb3a2", "#87a5c2", "#84ada0", "#b3b8c2"];

/**
 * 侧边栏莫兰迪微光氛围层：
 * 校准为低饱和柔沙银/雾灰微粒，峰值不透明度严格受控（浅色 <= 0.30、深色 <= 0.36）；
 * 内置 IntersectionObserver 离屏休眠、document.visibilitychange 失焦休眠与 useShouldReduceMotion 静态降级。
 */
export function SidebarFireworksBackground({ collapsed = false }: { collapsed?: boolean }) {
	const { resolvedTheme } = useTheme();
	const reduce = useShouldReduceMotion();
	const colors = resolvedTheme === "dark" ? DARK_MORANDI_COLORS : LIGHT_MORANDI_COLORS;

	if (reduce) {
		return (
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 z-0 opacity-25 dark:opacity-30"
				style={{
					backgroundImage:
						"radial-gradient(circle at 24% 28%, var(--color-morandi-sand) 0%, transparent 48%), radial-gradient(circle at 78% 72%, var(--color-morandi-mist) 0%, transparent 52%)",
				}}
			/>
		);
	}

	return (
		<FireworksBackground
			aria-hidden="true"
			population={collapsed ? 0.14 : 0.24}
			color={colors}
			fireworkSpeed={{ min: 4, max: 6.5 }}
			fireworkSize={{ min: 1.2, max: 2 }}
			particleSpeed={collapsed ? { min: 0.6, max: 1.6 } : { min: 0.9, max: 2.6 }}
			particleSize={{ min: 0.9, max: 1.8 }}
			className="pointer-events-none absolute inset-0 z-0 opacity-[0.28] dark:opacity-[0.34]"
		/>
	);
}
