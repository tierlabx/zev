import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// 使用相对路径，确保同一产物同时兼容独立端口根路径 / 与主站 Nginx 子路径 /screen/
	base: process.env.VITE_BASE || "./",
	plugins: [react(), tailwindcss()],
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
