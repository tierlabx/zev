import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// 使用相对路径，确保同一产物同时兼容独立端口根路径 / 与主站 Nginx 子路径 /screen/
	base: process.env.VITE_BASE || "./",
	plugins: [react(), tailwindcss()],
	optimizeDeps: {
		include: ["three", "three/examples/jsm/controls/OrbitControls.js"],
	},
	build: {
		rolldownOptions: {
			output: {
				codeSplitting: {
					groups: [
						{
							name: "vendor-three",
							test: /[\\/]node_modules[\\/]three[\\/]/,
							priority: 25,
						},
						{
							name: "vendor-react",
							test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
							priority: 20,
						},
					],
				},
			},
		},
	},
	server: {
		host: true,
		port: 5174,
		proxy: {
			"/api": {
				target: process.env.API_URL || "http://localhost:8080",
				changeOrigin: true,
			},
		},
	},
});
