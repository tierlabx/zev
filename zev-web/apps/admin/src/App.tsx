import { AnimateUIProvider } from "@animate-ui/react/provider";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@zev/ui/components/sonner";
import { MotionConfig } from "motion/react";
import { ThemeProvider, useTheme } from "next-themes";
import { useEffect } from "react";
import { queryClient } from "@/api/queryClient";
import { applyThemeSettingsToDocument, useThemeSettingsStore } from "@/store/theme-settings";

/**
 * 将当前明暗模式与全景主题设计包属性同步到 DOM，使浏览器原生控件与全局 Token 实时联动
 */
function ThemeMetaSync() {
	const { theme } = useTheme();
	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const radiusStyle = useThemeSettingsStore((state) => state.radiusStyle);
	const surfaceStyle = useThemeSettingsStore((state) => state.surfaceStyle);
	const tagsStyle = useThemeSettingsStore((state) => state.tagsStyle);
	const loginStyle = useThemeSettingsStore((state) => state.loginStyle);

	useEffect(() => {
		const meta = document.querySelector('meta[name="color-scheme"]');
		if (!meta) return;
		meta.setAttribute("content", theme === "dark" || theme === "light" ? theme : "light dark");
	}, [theme]);

	useEffect(() => {
		applyThemeSettingsToDocument({ colorTheme, radiusStyle, surfaceStyle, tagsStyle, loginStyle });
	}, [colorTheme, radiusStyle, surfaceStyle, tagsStyle, loginStyle]);

	return null;
}

function App({ children }: { children: React.ReactNode }) {
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
				<ThemeMetaSync />
				<AnimateUIProvider>
					<MotionConfig reducedMotion="user">
						<Toaster position="top-center" />
						{children}
					</MotionConfig>
				</AnimateUIProvider>
			</ThemeProvider>
		</QueryClientProvider>
	);
}

export default App;
