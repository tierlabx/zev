import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	base: process.env.VITE_BASE || "/",
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			"@": path.resolve(import.meta.dirname, "./src"),
		},
	},
	// 预构建重型懒加载页面依赖，避免开发模式下首次切换菜单触发 Vite 二次依赖优化导致数秒卡顿
	optimizeDeps: {
		include: [
			"react",
			"react-dom",
			"@tanstack/react-router",
			"@tanstack/react-query",
			"@tanstack/react-table",
			"@tanstack/react-virtual",
			"lucide-react",
			"motion/react",
			"recharts",
			"three",
			"react-markdown",
			"remark-gfm",
			"date-fns",
			"sonner",
			"zustand",
			"zod",
			"use-debounce",
		],
	},
	build: {
		rolldownOptions: {
			output: {
				// 聚合碎片化的基础 UI 与动态图标，避免 1700+ 小文件；全量动态图标通过 dynamic import 异步加载不进首屏
				codeSplitting: {
					groups: [
						{
							name: "icons-lucide-lazy",
							test: /[\\/]node_modules[\\/]lucide-react[\\/]dist[\\/]esm[\\/](icons|dynamic|DynamicIcon|dynamicIconImports)/,
							priority: 25,
						},
						{
							name: "vendor-react",
							test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
							priority: 20,
						},
						{
							name: "vendor-motion",
							test: /[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
							priority: 18,
						},
						{
							name: "vendor-tanstack",
							test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
							priority: 16,
						},
						{
							name: "vendor-radix",
							test: /[\\/]node_modules[\\/](@radix-ui|radix-ui)[\\/]/,
							priority: 15,
						},
					],
				},
			},
		},
	},
	server: {
		host: true,
		proxy: {
			"/api": {
				target: process.env.API_URL || "http://localhost:8080",
				changeOrigin: true,
			},
		},
	},
});
