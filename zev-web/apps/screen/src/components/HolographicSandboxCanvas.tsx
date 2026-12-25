import { RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScreenThemeMeta } from "../themes";

export type SandboxSceneId =
	"smart-park" | "smart-energy" | "ai-compute" | "smart-city" | "aerospace" | "cyber-defense";

interface SandboxMarker {
	id: string;
	x: number;
	y: number;
	z: number;
	label: string;
	metric: string;
	status: "normal" | "warn";
	detail: string;
}

interface SandboxBlock {
	x: number;
	y: number;
	w: number;
	d: number;
	h: number;
	tone: "primary" | "secondary" | "warn";
}

interface SandboxSceneConfig {
	id: SandboxSceneId;
	name: string;
	subtitle: string;
	blocks: readonly SandboxBlock[];
	links: readonly [number, number][];
	markers: readonly SandboxMarker[];
}

export const SANDBOX_SCENES: readonly SandboxSceneConfig[] = [
	{
		id: "smart-park",
		name: "智慧园区",
		subtitle: "A–D 楼宇能耗与安防孪生",
		blocks: [
			{ x: 0, y: 0, w: 0.9, d: 0.9, h: 2.1, tone: "primary" },
			{ x: -1.65, y: -0.7, w: 0.72, d: 0.65, h: 1.2, tone: "secondary" },
			{ x: 1.6, y: -0.65, w: 0.75, d: 0.72, h: 1.45, tone: "primary" },
			{ x: -1.4, y: 1.15, w: 0.65, d: 0.6, h: 0.9, tone: "warn" },
			{ x: 1.35, y: 1.25, w: 0.7, d: 0.6, h: 1.1, tone: "secondary" },
		],
		links: [
			[0, 1],
			[0, 2],
			[0, 3],
			[0, 4],
			[1, 3],
		],
		markers: [
			{
				id: "pk-main",
				x: 0,
				y: 0,
				z: 2.35,
				label: "能源主控塔",
				metric: "1,248 kW",
				status: "normal",
				detail: "园区核心微电网中枢，当前负荷率 68%，光伏直供比例 41%。",
			},
			{
				id: "pk-solar",
				x: 1.6,
				y: -0.65,
				z: 1.72,
				label: "B2 光伏屋顶",
				metric: "+412 kW",
				status: "normal",
				detail: "单晶硅阵列实时发电效率 21.4%，逆变器无异常。",
			},
			{
				id: "pk-stor",
				x: -1.4,
				y: 1.15,
				z: 1.16,
				label: "C1 储能站",
				metric: "SOC 76%",
				status: "warn",
				detail: "峰谷套利放电准备中，电芯最高温度 34.2℃。",
			},
		],
	},
	{
		id: "smart-energy",
		name: "智慧能源",
		subtitle: "风光储荷多网协同调度",
		blocks: [
			{ x: 0, y: 0, w: 1.0, d: 0.75, h: 1.55, tone: "primary" },
			{ x: -1.7, y: 0.1, w: 0.65, d: 0.65, h: 2.0, tone: "secondary" },
			{ x: 1.7, y: 0.1, w: 0.85, d: 0.55, h: 0.85, tone: "warn" },
			{ x: -0.7, y: -1.4, w: 0.55, d: 0.55, h: 1.15, tone: "primary" },
			{ x: 0.85, y: 1.35, w: 0.72, d: 0.55, h: 1.0, tone: "secondary" },
		],
		links: [
			[0, 1],
			[0, 2],
			[0, 3],
			[0, 4],
			[2, 4],
		],
		markers: [
			{
				id: "en-grid",
				x: 0,
				y: 0,
				z: 1.85,
				label: "220kV 变电站",
				metric: "PF 0.98",
				status: "normal",
				detail: "三相电压平衡，谐波畸变率 1.6%，母线运行平稳。",
			},
			{
				id: "en-wind",
				x: -1.7,
				y: 0.1,
				z: 2.28,
				label: "1# 风电升压塔",
				metric: "684 kW",
				status: "normal",
				detail: "实时风速 7.8 m/s，叶片偏航角追踪最优迎风面。",
			},
			{
				id: "en-bat",
				x: 1.7,
				y: 0.1,
				z: 1.12,
				label: "液冷储能舱",
				metric: "2.4 MWh",
				status: "warn",
				detail: "空调冷却阀开启至 62%，计划 18:00 进入高峰顶峰放电。",
			},
		],
	},
	{
		id: "ai-compute",
		name: "智算集群",
		subtitle: "液冷 GPU 机柜与 RDMA 拓扑",
		blocks: [
			{ x: -1.3, y: -0.8, w: 0.58, d: 0.85, h: 1.75, tone: "primary" },
			{ x: 0, y: -0.8, w: 0.58, d: 0.85, h: 1.95, tone: "primary" },
			{ x: 1.3, y: -0.8, w: 0.58, d: 0.85, h: 1.7, tone: "secondary" },
			{ x: -1.3, y: 0.85, w: 0.58, d: 0.85, h: 1.55, tone: "secondary" },
			{ x: 0, y: 0.85, w: 0.58, d: 0.85, h: 2.05, tone: "warn" },
			{ x: 1.3, y: 0.85, w: 0.58, d: 0.85, h: 1.65, tone: "primary" },
		],
		links: [
			[0, 1],
			[1, 2],
			[3, 4],
			[4, 5],
			[0, 3],
			[1, 4],
			[2, 5],
		],
		markers: [
			{
				id: "ai-pod-b",
				x: 0,
				y: -0.8,
				z: 2.22,
				label: "POD-A2 推理集群",
				metric: "14.8k tok/s",
				status: "normal",
				detail: "8×H200 全互联，FP8 量化吞吐利用率 84%，无显存溢出。",
			},
			{
				id: "ai-pod-e",
				x: 0,
				y: 0.85,
				z: 2.3,
				label: "POD-B2 训练节点",
				metric: "78℃ · 94%",
				status: "warn",
				detail: "大模型微调任务 Running，二次侧液冷流速自动提升 12%。",
			},
			{
				id: "ai-net",
				x: 1.3,
				y: -0.8,
				z: 1.98,
				label: "InfiniBand 交换机",
				metric: "386 Gbps",
				status: "normal",
				detail: "AllReduce 延迟 1.8µs，重传丢包率 0.000%。",
			},
		],
	},
	{
		id: "smart-city",
		name: "智慧城市",
		subtitle: "核心区交通与数字底座",
		blocks: [
			{ x: 0, y: -0.2, w: 0.72, d: 0.72, h: 2.45, tone: "primary" },
			{ x: -1.1, y: -0.9, w: 0.65, d: 0.65, h: 1.45, tone: "secondary" },
			{ x: 1.05, y: -0.75, w: 0.65, d: 0.65, h: 1.85, tone: "primary" },
			{ x: -1.45, y: 0.85, w: 0.6, d: 0.6, h: 1.05, tone: "secondary" },
			{ x: 1.45, y: 0.9, w: 0.65, d: 0.65, h: 1.25, tone: "warn" },
			{ x: 0.1, y: 1.25, w: 0.58, d: 0.58, h: 1.35, tone: "secondary" },
		],
		links: [
			[0, 1],
			[0, 2],
			[0, 5],
			[1, 3],
			[2, 4],
		],
		markers: [
			{
				id: "ct-hub",
				x: 0,
				y: -0.2,
				z: 2.7,
				label: "城市大脑中枢",
				metric: "99.98%",
				status: "normal",
				detail: "汇接 12,480 路物联感知节点，信号配时实时自优化。",
			},
			{
				id: "ct-cross",
				x: 1.45,
				y: 0.9,
				z: 1.5,
				label: "东环枢纽路口",
				metric: "拥堵指数 1.6",
				status: "warn",
				detail: "晚高峰潮汐车道即将切换，建议延长东西绿灯周期 14s。",
			},
		],
	},
	{
		id: "aerospace",
		name: "航天测控",
		subtitle: "近地轨道星链与测控站",
		blocks: [
			{ x: 0, y: 0, w: 0.85, d: 0.85, h: 1.65, tone: "primary" },
			{ x: -1.65, y: 0.4, w: 0.55, d: 0.55, h: 0.9, tone: "secondary" },
			{ x: 1.65, y: -0.4, w: 0.55, d: 0.55, h: 1.1, tone: "secondary" },
			{ x: 0.25, y: -1.5, w: 0.48, d: 0.48, h: 1.25, tone: "warn" },
		],
		links: [
			[0, 1],
			[0, 2],
			[0, 3],
		],
		markers: [
			{
				id: "ae-core",
				x: 0,
				y: 0,
				z: 1.9,
				label: "主测控天线阵",
				metric: "SNR 28.4 dB",
				status: "normal",
				detail: "锁定 LEO-07 遥测信标，仰角 42.6°，下行速率 1.2 Gbps。",
			},
			{
				id: "ae-rel",
				x: 0.25,
				y: -1.5,
				z: 1.5,
				label: "中继校验站",
				metric: "时差 14ns",
				status: "warn",
				detail: "电离层闪烁轻微扰动，已切换双频自适应抗干扰。",
			},
		],
	},
	{
		id: "cyber-defense",
		name: "网络安全",
		subtitle: "零信任边界与态势防御",
		blocks: [
			{ x: 0, y: 0, w: 0.95, d: 0.95, h: 1.85, tone: "primary" },
			{ x: -1.55, y: -1.0, w: 0.55, d: 0.55, h: 1.1, tone: "secondary" },
			{ x: 1.55, y: -1.0, w: 0.55, d: 0.55, h: 1.1, tone: "secondary" },
			{ x: -1.55, y: 1.0, w: 0.55, d: 0.55, h: 1.05, tone: "warn" },
			{ x: 1.55, y: 1.0, w: 0.55, d: 0.55, h: 1.2, tone: "primary" },
		],
		links: [
			[0, 1],
			[0, 2],
			[0, 3],
			[0, 4],
			[1, 2],
			[3, 4],
		],
		markers: [
			{
				id: "cy-waf",
				x: 0,
				y: 0,
				z: 2.12,
				label: "零信任网关核心",
				metric: "拦截 1,428/h",
				status: "normal",
				detail: "mTLS 全链路双向鉴权正常，无越权横向移动告警。",
			},
			{
				id: "cy-honey",
				x: -1.55,
				y: 1.0,
				z: 1.32,
				label: "高交互蜜罐区",
				metric: "3 活跃探测",
				status: "warn",
				detail: "捕获异常端口扫描来源，已自动下发边缘封禁策略。",
			},
		],
	},
] as const;

interface HolographicSandboxCanvasProps {
	sceneId: SandboxSceneId;
	onSelectScene: (id: SandboxSceneId) => void;
	theme: ScreenThemeMeta;
	paused: boolean;
}

/**
 * 轻量化交互式 3D 全息数字孪生沙盘（Canvas 2D 等距透视投影，零 Three.js 重依赖）：
 * 支持鼠标拖拽旋转视角、滚轮缩放、点击 3D 标记点弹出实时遥测浮卡与 6 大场景切换。
 */
export function HolographicSandboxCanvas({ sceneId, onSelectScene, theme, paused }: HolographicSandboxCanvasProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const sizeRef = useRef({ width: 520, height: 320 });
	const viewRef = useRef({ yaw: 0.65, pitch: 0.58, zoom: 1.0 });
	const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0, moved: false });
	const projectedMarkersRef = useRef<Array<{ marker: SandboxMarker; sx: number; sy: number }>>([]);
	const [selectedMarkerState, setSelectedMarkerState] = useState<{
		sceneId: SandboxSceneId;
		marker: SandboxMarker;
	} | null>(null);
	const selectedMarker = selectedMarkerState?.sceneId === sceneId ? selectedMarkerState.marker : null;
	const [zoomLabel, setZoomLabel] = useState(100);

	const activeScene = SANDBOX_SCENES.find((s) => s.id === sceneId) ?? SANDBOX_SCENES[0];

	const resetView = useCallback(() => {
		viewRef.current = { yaw: 0.65, pitch: 0.58, zoom: 1.0 };
		setZoomLabel(100);
		setSelectedMarkerState(null);
	}, []);

	// ResizeObserver 缓存尺寸，避免 rAF 帧循环读取 DOM 导致回流
	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const observer = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) return;
			const { width, height } = entry.contentRect;
			if (width > 0 && height > 0) {
				sizeRef.current = { width, height };
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
		let rafId = 0;
		let lastTime = performance.now();
		let phase = 0;

		const project = (x: number, y: number, z: number, cx: number, cy: number, scale: number) => {
			const { yaw, pitch } = viewRef.current;
			const cosY = Math.cos(yaw);
			const sinY = Math.sin(yaw);
			const rx = x * cosY - y * sinY;
			const ry = x * sinY + y * cosY;
			const sx = cx + rx * scale;
			const sy = cy + (ry * Math.sin(pitch) - z * Math.cos(pitch)) * scale;
			return { sx, sy, depth: ry };
		};

		const drawFrame = (now: number) => {
			const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
			lastTime = now;

			if (!document.hidden && !paused && !reduceMotion) {
				phase += dt;
				if (!dragRef.current.dragging) {
					viewRef.current.yaw += dt * 0.12;
				}
			}

			const { width, height } = sizeRef.current;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const targetW = Math.round(width * dpr);
			const targetH = Math.round(height * dpr);
			if (canvas.width !== targetW || canvas.height !== targetH) {
				canvas.width = targetW;
				canvas.height = targetH;
			}
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, width, height);

			const cx = width * 0.5;
			const cy = height * 0.56;
			const baseScale = Math.min(width, height) * 0.165 * viewRef.current.zoom;

			// 背景全息辐射光晕
			const halo = ctx.createRadialGradient(cx, cy - baseScale * 0.4, 8, cx, cy, baseScale * 3.4);
			halo.addColorStop(0, `rgba(${theme.accentRgb}, 0.2)`);
			halo.addColorStop(0.55, `rgba(${theme.accentRgb}, 0.05)`);
			halo.addColorStop(1, "rgba(0,0,0,0)");
			ctx.fillStyle = halo;
			ctx.fillRect(0, 0, width, height);

			// 3D 底座网格
			const gridHalf = 2.6;
			ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.14)`;
			ctx.lineWidth = 1;
			for (let g = -2; g <= 2; g += 0.65) {
				const p1 = project(g, -gridHalf, 0, cx, cy, baseScale);
				const p2 = project(g, gridHalf, 0, cx, cy, baseScale);
				ctx.beginPath();
				ctx.moveTo(p1.sx, p1.sy);
				ctx.lineTo(p2.sx, p2.sy);
				ctx.stroke();

				const q1 = project(-gridHalf, g, 0, cx, cy, baseScale);
				const q2 = project(gridHalf, g, 0, cx, cy, baseScale);
				ctx.beginPath();
				ctx.moveTo(q1.sx, q1.sy);
				ctx.lineTo(q2.sx, q2.sy);
				ctx.stroke();
			}

			// 扫描外环椭圆（由 3D 点投影得出）
			ctx.save();
			ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.34)`;
			ctx.lineWidth = 1.2;
			ctx.setLineDash([8, 6]);
			ctx.beginPath();
			const ringR = 2.72;
			for (let i = 0; i <= 48; i++) {
				const a = (i / 48) * Math.PI * 2 + phase * 0.25;
				const p = project(Math.cos(a) * ringR, Math.sin(a) * ringR, 0.02, cx, cy, baseScale);
				if (i === 0) ctx.moveTo(p.sx, p.sy);
				else ctx.lineTo(p.sx, p.sy);
			}
			ctx.stroke();
			ctx.restore();

			// 按深度排序建筑立方体
			const sortedBlocks = [...activeScene.blocks].sort((a, b) => {
				const da = project(a.x, a.y, 0, cx, cy, baseScale).depth;
				const db = project(b.x, b.y, 0, cx, cy, baseScale).depth;
				return da - db;
			});

			const colorForTone = (tone: SandboxBlock["tone"]) => {
				if (tone === "warn") return theme.warn;
				if (tone === "secondary") return theme.accentSecondary;
				return theme.accent;
			};

			// 绘制楼宇/设备脉冲连线
			for (const [ia, ib] of activeScene.links) {
				const a = activeScene.blocks[ia];
				const b = activeScene.blocks[ib];
				if (!a || !b) continue;
				const pa = project(a.x, a.y, a.h * 0.68, cx, cy, baseScale);
				const pb = project(b.x, b.y, b.h * 0.68, cx, cy, baseScale);
				const midX = (pa.sx + pb.sx) * 0.5;
				const midY = (pa.sy + pb.sy) * 0.5 - 26;

				ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.36)`;
				ctx.lineWidth = 1.1;
				ctx.beginPath();
				ctx.moveTo(pa.sx, pa.sy);
				ctx.quadraticCurveTo(midX, midY, pb.sx, pb.sy);
				ctx.stroke();

				// 沿曲线飞行的能量数据包
				const t = (phase * 0.45 + ia * 0.27) % 1;
				const omt = 1 - t;
				const px = omt * omt * pa.sx + 2 * omt * t * midX + t * t * pb.sx;
				const py = omt * omt * pa.sy + 2 * omt * t * midY + t * t * pb.sy;
				ctx.fillStyle = theme.accent;
				ctx.beginPath();
				ctx.arc(px, py, 2.5, 0, Math.PI * 2);
				ctx.fill();
			}

			// 绘制 3D 线框发光建筑体
			for (const b of sortedBlocks) {
				const hw = b.w * 0.5;
				const hd = b.d * 0.5;
				const pts = [
					project(b.x - hw, b.y - hd, 0, cx, cy, baseScale),
					project(b.x + hw, b.y - hd, 0, cx, cy, baseScale),
					project(b.x + hw, b.y + hd, 0, cx, cy, baseScale),
					project(b.x - hw, b.y + hd, 0, cx, cy, baseScale),
					project(b.x - hw, b.y - hd, b.h, cx, cy, baseScale),
					project(b.x + hw, b.y - hd, b.h, cx, cy, baseScale),
					project(b.x + hw, b.y + hd, b.h, cx, cy, baseScale),
					project(b.x - hw, b.y + hd, b.h, cx, cy, baseScale),
				];
				const stroke = colorForTone(b.tone);

				// 选择最靠前的两个侧面绘制半透明填充
				const faces: Array<[number, number, number, number, string]> = [
					[0, 1, 5, 4, "0.10"],
					[1, 2, 6, 5, "0.18"],
					[2, 3, 7, 6, "0.15"],
					[3, 0, 4, 7, "0.11"],
				];
				faces.sort((f1, f2) => {
					const d1 = (pts[f1[0]].depth + pts[f1[1]].depth) * 0.5;
					const d2 = (pts[f2[0]].depth + pts[f2[1]].depth) * 0.5;
					return d1 - d2;
				});

				for (const [i0, i1, i2, i3, alpha] of faces.slice(2)) {
					ctx.fillStyle = stroke;
					ctx.globalAlpha = Number(alpha);
					ctx.beginPath();
					ctx.moveTo(pts[i0].sx, pts[i0].sy);
					ctx.lineTo(pts[i1].sx, pts[i1].sy);
					ctx.lineTo(pts[i2].sx, pts[i2].sy);
					ctx.lineTo(pts[i3].sx, pts[i3].sy);
					ctx.closePath();
					ctx.fill();
					ctx.globalAlpha = 0.72;
					ctx.strokeStyle = stroke;
					ctx.lineWidth = 1;
					ctx.stroke();
				}

				// 顶面高亮盖板
				ctx.globalAlpha = 0.28;
				ctx.fillStyle = stroke;
				ctx.beginPath();
				ctx.moveTo(pts[4].sx, pts[4].sy);
				ctx.lineTo(pts[5].sx, pts[5].sy);
				ctx.lineTo(pts[6].sx, pts[6].sy);
				ctx.lineTo(pts[7].sx, pts[7].sy);
				ctx.closePath();
				ctx.fill();

				ctx.globalAlpha = 0.95;
				ctx.strokeStyle = stroke;
				ctx.lineWidth = 1.25;
				ctx.stroke();
				ctx.globalAlpha = 1;
			}

			// 绘制可点击 3D 锚点标记
			const nextMarkers: Array<{ marker: SandboxMarker; sx: number; sy: number }> = [];
			for (const marker of activeScene.markers) {
				const p = project(marker.x, marker.y, marker.z, cx, cy, baseScale);
				const base = project(marker.x, marker.y, marker.z - 0.28, cx, cy, baseScale);
				const color = marker.status === "warn" ? theme.warn : theme.accent;
				const pulse = 0.65 + 0.35 * Math.sin(phase * 3.2 + marker.x);

				ctx.strokeStyle = color;
				ctx.lineWidth = 1;
				ctx.globalAlpha = 0.55;
				ctx.beginPath();
				ctx.moveTo(base.sx, base.sy);
				ctx.lineTo(p.sx, p.sy);
				ctx.stroke();

				ctx.globalAlpha = 0.32 * pulse;
				ctx.fillStyle = color;
				ctx.beginPath();
				ctx.arc(p.sx, p.sy, 11 + pulse * 4, 0, Math.PI * 2);
				ctx.fill();

				ctx.globalAlpha = 1;
				ctx.fillStyle = color;
				ctx.beginPath();
				ctx.arc(p.sx, p.sy, 4.2, 0, Math.PI * 2);
				ctx.fill();

				// 简洁铭牌标签
				ctx.font = "10px 'JetBrains Mono', ui-monospace, monospace";
				const text = `${marker.label} · ${marker.metric}`;
				const tw = ctx.measureText(text).width + 12;
				const lx = p.sx + 9;
				const ly = p.sy - 11;
				ctx.fillStyle = "rgba(3, 10, 20, 0.84)";
				ctx.fillRect(lx, ly, tw, 18);
				ctx.strokeStyle = color;
				ctx.lineWidth = 0.8;
				ctx.strokeRect(lx, ly, tw, 18);
				ctx.fillStyle = theme.text;
				ctx.fillText(text, lx + 6, ly + 12.5);

				nextMarkers.push({ marker, sx: p.sx, sy: p.sy });
			}
			projectedMarkersRef.current = nextMarkers;

			rafId = window.requestAnimationFrame(drawFrame);
		};

		rafId = window.requestAnimationFrame(drawFrame);
		return () => window.cancelAnimationFrame(rafId);
	}, [activeScene, paused, theme]);

	const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
		dragRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY, moved: false };
		e.currentTarget.setPointerCapture(e.pointerId);
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (!dragRef.current.dragging) return;
		const dx = e.clientX - dragRef.current.lastX;
		const dy = e.clientY - dragRef.current.lastY;
		if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
		dragRef.current.lastX = e.clientX;
		dragRef.current.lastY = e.clientY;
		viewRef.current.yaw += dx * 0.008;
		viewRef.current.pitch = Math.max(0.28, Math.min(1.18, viewRef.current.pitch + dy * 0.006));
	};

	const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
		const wasDrag = dragRef.current.moved;
		dragRef.current.dragging = false;
		if (wasDrag) return;
		const rect = e.currentTarget.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;
		const hit = projectedMarkersRef.current.find((m) => Math.hypot(m.sx - px, m.sy - py) <= 22);
		setSelectedMarkerState(hit ? { sceneId, marker: hit.marker } : null);
	};

	const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
		const next = Math.max(0.7, Math.min(1.65, viewRef.current.zoom - e.deltaY * 0.001));
		viewRef.current.zoom = next;
		setZoomLabel(Math.round(next * 100));
	};

	return (
		<div
			ref={containerRef}
			className="relative flex h-full min-h-[260px] w-full flex-col overflow-hidden border border-[var(--dv-line)] bg-[rgba(var(--dv-accent-rgb),0.02)]"
		>
			{/* 顶部沙盘标题与操作提示 */}
			<div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex items-center justify-between gap-2">
				<div className="flex flex-col">
					<span className="text-[11px] font-semibold tracking-[0.14em] text-[var(--dv-accent)] uppercase">
						3D 全息沙盘 · {activeScene.name}
					</span>
					<span className="text-[9.5px] text-[var(--dv-muted)]">{activeScene.subtitle}</span>
				</div>
				<div className="pointer-events-auto flex items-center gap-2 text-[9.5px] text-[var(--dv-muted)]">
					<span className="hidden tabular-nums sm:inline">拖拽旋转 · 滚轮 {zoomLabel}%</span>
					<button
						type="button"
						onClick={resetView}
						title="复位视角"
						aria-label="复位沙盘视角"
						className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line)] bg-[var(--dv-panel)] px-1.5 py-0.5 text-[var(--dv-muted)] hover:border-[var(--dv-line-strong)] hover:text-[var(--dv-text)]"
					>
						<RotateCcw className="h-3 w-3" />
						复位
					</button>
				</div>
			</div>

			{/* 交互式 3D Canvas */}
			<canvas
				ref={canvasRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onWheel={handleWheel}
				className="h-full w-full flex-1 cursor-grab active:cursor-grabbing"
				aria-label={`${activeScene.name} 3D 全息数字孪生沙盘`}
			/>

			{/* 点击 3D 标记点弹出的实时遥测浮卡 */}
			{selectedMarker ? (
				<div className="absolute top-14 right-3 z-20 w-56 border border-[var(--dv-line-strong)] bg-[var(--dv-bg)]/95 p-3 shadow-xl backdrop-blur-xs">
					<div className="flex items-start justify-between gap-2">
						<div>
							<p className="text-[11px] font-semibold text-[var(--dv-text)]">{selectedMarker.label}</p>
							<p
								className="mt-0.5 text-[13px] font-bold tabular-nums"
								style={{ color: selectedMarker.status === "warn" ? "var(--dv-warn)" : "var(--dv-accent)" }}
							>
								{selectedMarker.metric}
							</p>
						</div>
						<button
							type="button"
							onClick={() => setSelectedMarkerState(null)}
							aria-label="关闭标记详情"
							className="cursor-pointer text-[var(--dv-muted)] hover:text-[var(--dv-text)]"
						>
							<X className="h-3.5 w-3.5" />
						</button>
					</div>
					<p className="mt-1.5 text-[10px] leading-relaxed text-[var(--dv-muted)]">{selectedMarker.detail}</p>
				</div>
			) : null}

			{/* 底部 6 大 3D 沙盘场景切换胶囊条 */}
			<div className="relative z-10 flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-[var(--dv-line)] bg-[var(--dv-panel)]/85 px-2 py-1.5">
				{SANDBOX_SCENES.map((scene) => {
					const active = scene.id === sceneId;
					return (
						<button
							key={scene.id}
							type="button"
							onClick={() => onSelectScene(scene.id)}
							className="cursor-pointer border px-2 py-0.5 text-[10px] tracking-[0.06em] transition-colors"
							style={{
								borderColor: active ? "var(--dv-accent)" : "var(--dv-line)",
								color: active ? "var(--dv-accent)" : "var(--dv-muted)",
								backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "transparent",
							}}
						>
							{scene.name}
						</button>
					);
				})}
			</div>
		</div>
	);
}
