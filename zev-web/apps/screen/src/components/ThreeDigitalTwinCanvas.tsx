import { Box, Eye, Layers, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type TwinMode = "industrial" | "ai-cluster";
export type TwinRenderStyle = "solid" | "wireframe";

export interface TwinZoneMeta {
	id: string;
	code: string;
	label: string;
	tone: "normal" | "warn" | "danger" | "green";
	pos: [number, number, number];
	camOffset: [number, number, number];
	metric: string;
}

const INDUSTRIAL_ZONES: readonly TwinZoneMeta[] = [
	{
		id: "poly",
		code: "01",
		label: "聚合车间",
		tone: "normal",
		pos: [-6.8, 3.0, -3.2],
		camOffset: [9.8, 8.2, 11.2],
		metric: "0.78 MW",
	},
	{
		id: "spin",
		code: "02",
		label: "原丝纺丝",
		tone: "normal",
		pos: [-1.4, 3.6, -1.8],
		camOffset: [9.6, 8.4, 11.8],
		metric: "1.12 MW",
	},
	{
		id: "oxid",
		code: "03",
		label: "梯度预氧",
		tone: "warn",
		pos: [4.2, 3.3, -2.5],
		camOffset: [10.4, 8.6, 11.4],
		metric: "1.64 MW",
	},
	{
		id: "carb",
		code: "04",
		label: "高温碳化",
		tone: "danger",
		pos: [5.4, 3.8, 2.8],
		camOffset: [10.6, 8.4, 11.6],
		metric: "2.28 MW",
	},
	{
		id: "wind",
		code: "05",
		label: "表面卷绕",
		tone: "normal",
		pos: [-0.4, 2.9, 3.2],
		camOffset: [9.2, 7.6, 11.2],
		metric: "0.44 MW",
	},
	{
		id: "util",
		code: "06",
		label: "绿电公辅",
		tone: "green",
		pos: [-7.2, 3.2, 2.9],
		camOffset: [10.8, 8.8, 12.2],
		metric: "+412 kW",
	},
] as const;

const AI_CLUSTER_ZONES: readonly TwinZoneMeta[] = [
	{
		id: "pod-a",
		code: "A1",
		label: "推理集群 A1",
		tone: "green",
		pos: [-5.8, 3.1, -2.6],
		camOffset: [7.5, 6.2, 8.5],
		metric: "14.8k tok/s",
	},
	{
		id: "pod-b",
		code: "A2",
		label: "预训练集群 B2",
		tone: "warn",
		pos: [0.0, 3.8, -0.4],
		camOffset: [8.4, 6.8, 9.8],
		metric: "94% · 78°C",
	},
	{
		id: "pod-c",
		code: "A3",
		label: "RAG 检索岛",
		tone: "normal",
		pos: [5.6, 2.9, -2.6],
		camOffset: [7.5, 6.0, 8.6],
		metric: "22ms P95",
	},
	{
		id: "pod-d",
		code: "B1",
		label: "Agent 调度核",
		tone: "normal",
		pos: [-5.6, 2.9, 2.8],
		camOffset: [7.6, 6.0, 8.6],
		metric: "18 Active",
	},
	{
		id: "pod-e",
		code: "B2",
		label: "液冷 CDU 站",
		tone: "green",
		pos: [5.6, 3.0, 2.8],
		camOffset: [7.8, 6.2, 8.8],
		metric: "PUE 1.12",
	},
] as const;

const TONE_COLOR_MAP: Record<TwinZoneMeta["tone"], string> = {
	normal: "#00D8FF",
	warn: "#F5B731",
	danger: "#FF4D6D",
	green: "#10E5A0",
};

interface ThreeDigitalTwinCanvasProps {
	mode: TwinMode;
	focusedZoneId: string | null;
	onSelectZone: (id: string) => void;
	autoPatrol: boolean;
	onTogglePatrol: () => void;
	expanded: boolean;
	onToggleExpand: () => void;
}

interface BuildingHandle {
	mesh: THREE.Mesh;
	edges: THREE.LineSegments;
	solidMat: THREE.MeshStandardMaterial;
	wireMat: THREE.MeshBasicMaterial;
	edgeMat: THREE.LineBasicMaterial;
}

/** 创建带工程边缘线框的工业体块，支持实体/线框双态零开销瞬切 */
function addIndustrialBlock(
	group: THREE.Group,
	registry: BuildingHandle[],
	x: number,
	y: number,
	z: number,
	w: number,
	h: number,
	d: number,
	solidColor: number,
	edgeColor: number,
) {
	const geo = new THREE.BoxGeometry(w, h, d);
	const solidMat = new THREE.MeshStandardMaterial({
		color: solidColor,
		metalness: 0.45,
		roughness: 0.42,
		emissive: solidColor,
		emissiveIntensity: 0.14,
	});
	const wireMat = new THREE.MeshBasicMaterial({
		color: 0x05284c,
		transparent: true,
		opacity: 0.24,
		depthWrite: false,
	});
	const mesh = new THREE.Mesh(geo, solidMat);
	mesh.position.set(x, y + h / 2, z);

	const edgesGeo = new THREE.EdgesGeometry(geo);
	const edgeMat = new THREE.LineBasicMaterial({
		color: edgeColor,
		transparent: true,
		opacity: 0.36,
	});
	const edges = new THREE.LineSegments(edgesGeo, edgeMat);
	mesh.add(edges);

	group.add(mesh);
	registry.push({ mesh, edges, solidMat, wireMat, edgeMat });
	return mesh;
}

/** 添加圆柱储罐或冷却塔 */
function addCylinderUnit(
	group: THREE.Group,
	registry: BuildingHandle[],
	x: number,
	z: number,
	rTop: number,
	rBot: number,
	h: number,
	solidColor: number,
	edgeColor: number,
) {
	const geo = new THREE.CylinderGeometry(rTop, rBot, h, 20);
	const solidMat = new THREE.MeshStandardMaterial({
		color: solidColor,
		metalness: 0.55,
		roughness: 0.35,
		emissive: solidColor,
		emissiveIntensity: 0.16,
	});
	const wireMat = new THREE.MeshBasicMaterial({
		color: 0x062f58,
		transparent: true,
		opacity: 0.22,
		depthWrite: false,
	});
	const mesh = new THREE.Mesh(geo, solidMat);
	mesh.position.set(x, h / 2, z);

	const edgesGeo = new THREE.EdgesGeometry(geo, 22);
	const edgeMat = new THREE.LineBasicMaterial({
		color: edgeColor,
		transparent: true,
		opacity: 0.4,
	});
	const edges = new THREE.LineSegments(edgesGeo, edgeMat);
	mesh.add(edges);

	group.add(mesh);
	registry.push({ mesh, edges, solidMat, wireMat, edgeMat });
}

/** 构建发光流体管廊/飞线与沿着曲线流动的能量粒子 */
function addFlowTube(
	group: THREE.Group,
	particles: Array<{ mesh: THREE.Mesh; curve: THREE.Curve<THREE.Vector3>; speed: number; offset: number }>,
	points: THREE.Vector3[],
	color: number,
	radius: number,
	speed: number,
	pulseCount: number,
) {
	const curve = new THREE.CatmullRomCurve3(points);
	const tubeGeo = new THREE.TubeGeometry(curve, 36, radius, 6, false);
	const tubeMat = new THREE.MeshBasicMaterial({
		color,
		transparent: true,
		opacity: 0.52,
	});
	const tube = new THREE.Mesh(tubeGeo, tubeMat);
	group.add(tube);

	const dotGeo = new THREE.SphereGeometry(radius * 1.48, 10, 10);
	const dotMat = new THREE.MeshBasicMaterial({ color });
	const haloGeo = new THREE.SphereGeometry(radius * 2.5, 10, 10);
	const haloMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false });
	for (let i = 0; i < pulseCount; i++) {
		const dot = new THREE.Mesh(dotGeo, dotMat);
		const halo = new THREE.Mesh(haloGeo, haloMat);
		dot.add(halo);
		group.add(dot);
		particles.push({ mesh: dot, curve, speed, offset: i / pulseCount });
	}
}

/**
 * 真 Three.js WebGL2 工业数字孪生 3D 沙盘：
 * - 1:1 复刻恒神智慧能碳厂区（多跨厂房、储罐群、光伏阵列、4 条发光管廊）与柳杉液冷智算机房（48 座呼吸灯机柜 + 弧形飞线）
 * - 支持一键「实体模型 / 线框模式」双态切换、平滑飞镜聚焦、DOM 标牌零重渲染投影与全屏展开 3D
 */
export function ThreeDigitalTwinCanvas({
	mode,
	focusedZoneId,
	onSelectZone,
	autoPatrol,
	onTogglePatrol,
	expanded,
	onToggleExpand,
}: ThreeDigitalTwinCanvasProps) {
	const mountRef = useRef<HTMLDivElement | null>(null);
	const badgeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
	const sizeRef = useRef({ width: 800, height: 460 });
	const [renderStyle, setRenderStyle] = useState<TwinRenderStyle>("solid");
	const renderStyleRef = useRef<TwinRenderStyle>("solid");
	const focusedZoneRef = useRef<string | null>(focusedZoneId);
	const flyTargetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
	const buildingRegistryRef = useRef<BuildingHandle[]>([]);
	const gridRef = useRef<{ main: THREE.GridHelper; sub: THREE.GridHelper } | null>(null);
	const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

	const zones = mode === "industrial" ? INDUSTRIAL_ZONES : AI_CLUSTER_ZONES;
	const accentHex = mode === "industrial" ? 0x00d8ff : 0x00f5d4;

	useEffect(() => {
		focusedZoneRef.current = focusedZoneId;
		if (!focusedZoneId) return;
		const z = zones.find((item) => item.id === focusedZoneId);
		if (!z) return;
		flyTargetRef.current = {
			target: new THREE.Vector3(z.pos[0], 1.1, z.pos[2]),
			pos: new THREE.Vector3(z.pos[0] + z.camOffset[0], z.camOffset[1], z.pos[2] + z.camOffset[2]),
		};
	}, [focusedZoneId, zones]);

	const applyRenderStyle = useCallback(
		(next: TwinRenderStyle) => {
			setRenderStyle(next);
			renderStyleRef.current = next;
			const isWire = next === "wireframe";
			for (const b of buildingRegistryRef.current) {
				b.mesh.material = isWire ? b.wireMat : b.solidMat;
				b.edgeMat.opacity = isWire ? 0.92 : 0.34;
				b.edgeMat.color.setHex(isWire ? accentHex : mode === "industrial" ? 0x4cc9ff : 0x2dd4bf);
			}
			if (gridRef.current) {
				const mainMat = gridRef.current.main.material as THREE.Material;
				const subMat = gridRef.current.sub.material as THREE.Material;
				mainMat.opacity = isWire ? 0.42 : 0.2;
				subMat.opacity = isWire ? 0.2 : 0.08;
			}
			if (groundMatRef.current) {
				groundMatRef.current.opacity = isWire ? 0.14 : 0.88;
			}
		},
		[accentHex, mode],
	);

	const handleResetCamera = useCallback(() => {
		flyTargetRef.current = {
			target: new THREE.Vector3(0, 0.6, 0),
			pos: mode === "industrial" ? new THREE.Vector3(18.5, 14.5, 20.5) : new THREE.Vector3(16.8, 13.0, 18.8),
		};
	}, [mode]);

	// ResizeObserver 缓存容器尺寸，杜绝帧循环同步读取布局属性
	useEffect(() => {
		const el = mountRef.current;
		if (!el) return;
		const observer = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (rect && rect.width > 0 && rect.height > 0) {
				sizeRef.current = { width: rect.width, height: rect.height };
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		const container = mountRef.current;
		if (!container) return;

		const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
		const scene = new THREE.Scene();
		const bgColor = mode === "industrial" ? 0x020b1c : 0x031018;
		scene.fog = new THREE.FogExp2(bgColor, 0.022);

		const initW = Math.max(320, container.clientWidth || sizeRef.current.width);
		const initH = Math.max(240, container.clientHeight || sizeRef.current.height);
		sizeRef.current = { width: initW, height: initH };

		const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 140);
		camera.position.set(
			mode === "industrial" ? 18.5 : 16.8,
			mode === "industrial" ? 14.5 : 13.0,
			mode === "industrial" ? 20.5 : 18.8,
		);

		let renderer: THREE.WebGLRenderer | null = null;
		try {
			renderer = new THREE.WebGLRenderer({
				antialias: true,
				alpha: true,
				powerPreference: "high-performance",
			});
		} catch {
			return;
		}
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		renderer.setSize(initW, initH);
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.15;
		renderer.domElement.style.display = "block";
		renderer.domElement.style.width = "100%";
		renderer.domElement.style.height = "100%";
		container.innerHTML = "";
		container.appendChild(renderer.domElement);

		const controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = true;
		controls.dampingFactor = 0.06;
		controls.maxPolarAngle = Math.PI * 0.46;
		controls.minPolarAngle = 0.25;
		controls.minDistance = 8;
		controls.maxDistance = 42;
		controls.target.set(0, 0.6, 0);
		controls.addEventListener("start", () => {
			flyTargetRef.current = null;
		});

		// 灯光体系：冷蓝半球环境光 + 顶部冷白主光 + 电光青侧轮廓光
		const hemiLight = new THREE.HemisphereLight(mode === "industrial" ? 0x6ecbff : 0x5eead4, 0x051428, 1.35);
		scene.add(hemiLight);

		const dirLight = new THREE.DirectionalLight(0xdff4ff, 1.85);
		dirLight.position.set(12, 22, 10);
		scene.add(dirLight);

		const rimLight = new THREE.DirectionalLight(accentHex, 1.2);
		rimLight.position.set(-14, 10, -12);
		scene.add(rimLight);

		// 地面与双层工程坐标网格
		const groundGeo = new THREE.PlaneGeometry(58, 58);
		const groundMat = new THREE.MeshStandardMaterial({
			color: mode === "industrial" ? 0x061932 : 0x041824,
			metalness: 0.35,
			roughness: 0.82,
			transparent: true,
			opacity: 0.88,
		});
		groundMatRef.current = groundMat;
		const ground = new THREE.Mesh(groundGeo, groundMat);
		ground.rotation.x = -Math.PI / 2;
		ground.position.y = -0.02;
		scene.add(ground);

		const mainGrid = new THREE.GridHelper(46, 23, accentHex, mode === "industrial" ? 0x164a78 : 0x0f5156);
		(mainGrid.material as THREE.Material).transparent = true;
		(mainGrid.material as THREE.Material).opacity = 0.22;
		mainGrid.position.y = 0.0;
		scene.add(mainGrid);

		const subGrid = new THREE.GridHelper(46, 92, 0x0e375f, 0x0c2b4a);
		(subGrid.material as THREE.Material).transparent = true;
		(subGrid.material as THREE.Material).opacity = 0.09;
		subGrid.position.y = -0.005;
		scene.add(subGrid);
		gridRef.current = { main: mainGrid, sub: subGrid };

		// 扩散雷达脉冲光环
		const pulseRingGeo = new THREE.RingGeometry(0.95, 1.0, 64);
		const pulseRingMat = new THREE.MeshBasicMaterial({
			color: accentHex,
			transparent: true,
			opacity: 0.42,
			side: THREE.DoubleSide,
		});
		const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
		pulseRing.rotation.x = -Math.PI / 2;
		pulseRing.position.y = 0.03;
		scene.add(pulseRing);

		const worldGroup = new THREE.Group();
		scene.add(worldGroup);
		const registry: BuildingHandle[] = [];
		const flowParticles: Array<{ mesh: THREE.Mesh; curve: THREE.Curve<THREE.Vector3>; speed: number; offset: number }> =
			[];
		const pulseStrips: THREE.MeshBasicMaterial[] = [];

		if (mode === "industrial") {
			// 园区主底盘描边矩形
			const basePad = new THREE.LineSegments(
				new THREE.EdgesGeometry(new THREE.BoxGeometry(19.6, 0.16, 11.4)),
				new THREE.LineBasicMaterial({ color: 0x00d8ff, transparent: true, opacity: 0.45 }),
			);
			basePad.position.y = 0.08;
			worldGroup.add(basePad);

			// 01 聚合车间
			addIndustrialBlock(worldGroup, registry, -6.8, 0, -3.2, 3.6, 2.1, 3.2, 0x16395c, 0x4cc9ff);
			addIndustrialBlock(worldGroup, registry, -6.8, 2.1, -3.2, 2.2, 0.55, 2.0, 0x1f4f7d, 0x7dd3fc);

			// 02 原丝纺丝（多跨连体主厂房）
			addIndustrialBlock(worldGroup, registry, -1.4, 0, -1.8, 5.2, 2.5, 4.4, 0x18426b, 0x4cc9ff);
			for (let i = -2; i <= 2; i++) {
				addIndustrialBlock(worldGroup, registry, -1.4 + i * 0.96, 2.5, -1.8, 0.62, 0.35, 3.8, 0x205a8c, 0x38bdf8);
			}

			// 03 梯度预氧（氧化炉阵列 + 双尾气塔）
			addIndustrialBlock(worldGroup, registry, 4.2, 0, -2.5, 4.2, 2.3, 3.4, 0x1c4166, 0x4cc9ff);
			addCylinderUnit(worldGroup, registry, 5.6, -3.6, 0.28, 0.38, 4.2, 0x28567e, 0xf5b731);
			addCylinderUnit(worldGroup, registry, 4.7, -3.6, 0.24, 0.34, 3.7, 0x28567e, 0x4cc9ff);

			// 04 高温碳化（高温炉 + 警示灯边）
			addIndustrialBlock(worldGroup, registry, 5.4, 0, 2.8, 4.0, 2.7, 3.2, 0x23385b, 0xff6b81);
			addIndustrialBlock(worldGroup, registry, 5.4, 2.7, 2.8, 2.8, 0.52, 1.4, 0x2c4b75, 0xff4d6d);
			// 屋顶高亮散热光条
			const hotBarMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.9 });
			const hotBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.16), hotBarMat);
			hotBar.position.set(5.4, 3.26, 2.8);
			worldGroup.add(hotBar);
			pulseStrips.push(hotBarMat);

			// 05 表面卷绕精密厂房 + 屋顶光伏板阵列
			addIndustrialBlock(worldGroup, registry, -0.4, 0, 3.2, 4.8, 1.9, 3.0, 0x183c63, 0x4cc9ff);
			const pvMat = new THREE.MeshStandardMaterial({
				color: 0x0ea5e9,
				emissive: 0x0284c7,
				emissiveIntensity: 0.45,
				metalness: 0.78,
				roughness: 0.22,
			});
			for (let r = 0; r < 2; r++) {
				for (let c = 0; c < 4; c++) {
					const pv = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.8), pvMat);
					pv.position.set(-1.9 + c * 1.04, 2.02, 2.68 + r * 1.02);
					pv.rotation.x = 0.22;
					worldGroup.add(pv);
				}
			}

			// 06 绿电公辅（6 座圆柱储罐群 + 双冷却塔）
			const tankPos = [
				[-8.2, 1.9],
				[-6.9, 1.9],
				[-5.6, 1.9],
				[-8.2, 3.3],
				[-6.9, 3.3],
				[-5.6, 3.3],
			];
			for (const [tx, tz] of tankPos) {
				addCylinderUnit(worldGroup, registry, tx, tz, 0.46, 0.48, 1.75, 0x1d4d73, 0x10e5a0);
			}
			addCylinderUnit(worldGroup, registry, -4.4, 3.2, 0.48, 0.72, 2.35, 0x194366, 0x4cc9ff);

			// 4 类发光流体管廊（纤维物料流 / DMSO 循环 / 高压蒸汽 / 绿电微网）
			addFlowTube(
				worldGroup,
				flowParticles,
				[
					new THREE.Vector3(-5.0, 1.2, -3.0),
					new THREE.Vector3(-3.8, 1.2, -2.2),
					new THREE.Vector3(-1.4, 1.2, -1.8),
					new THREE.Vector3(2.2, 1.2, -2.2),
					new THREE.Vector3(4.2, 1.2, -2.5),
				],
				0x00d8ff,
				0.075,
				0.18,
				3,
			);
			addFlowTube(
				worldGroup,
				flowParticles,
				[
					new THREE.Vector3(4.2, 0.9, -0.8),
					new THREE.Vector3(4.6, 0.9, 1.0),
					new THREE.Vector3(5.4, 0.9, 2.8),
					new THREE.Vector3(1.8, 0.9, 3.2),
					new THREE.Vector3(-0.4, 0.9, 3.2),
				],
				0xf5b731,
				0.07,
				0.21,
				3,
			);
			addFlowTube(
				worldGroup,
				flowParticles,
				[
					new THREE.Vector3(-5.6, 1.1, 2.2),
					new THREE.Vector3(-3.2, 1.1, 1.2),
					new THREE.Vector3(-1.4, 1.1, 0.2),
					new THREE.Vector3(2.4, 1.1, 0.8),
					new THREE.Vector3(5.4, 1.1, 2.2),
				],
				0x38bdf8,
				0.065,
				0.15,
				2,
			);
			addFlowTube(
				worldGroup,
				flowParticles,
				[new THREE.Vector3(-6.9, 0.75, 2.8), new THREE.Vector3(-4.0, 0.75, 3.2), new THREE.Vector3(-0.4, 0.75, 3.2)],
				0x10e5a0,
				0.07,
				0.24,
				2,
			);
		} else {
			// ai-cluster：6 岛共 48 座高密度液冷 GPU 机柜 + 中央 InfiniBand 核心塔 + 弧形飞线
			const basePad = new THREE.LineSegments(
				new THREE.EdgesGeometry(new THREE.BoxGeometry(17.8, 0.14, 10.6)),
				new THREE.LineBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.45 }),
			);
			basePad.position.y = 0.07;
			worldGroup.add(basePad);

			const rackIslandCenters: Array<[number, number, number]> = [
				[-5.8, -2.6, 0x00f5d4],
				[5.6, -2.6, 0x3b82f6],
				[-5.6, 2.8, 0x00f5d4],
				[5.6, 2.8, 0x10e5a0],
			];
			for (const [ix, iz, ledColor] of rackIslandCenters) {
				const stripMat = new THREE.MeshBasicMaterial({ color: ledColor, transparent: true, opacity: 0.9 });
				pulseStrips.push(stripMat);
				for (let r = 0; r < 2; r++) {
					for (let c = 0; c < 4; c++) {
						const rx = ix - 1.35 + c * 0.9;
						const rz = iz - 0.75 + r * 1.5;
						addIndustrialBlock(worldGroup, registry, rx, 0, rz, 0.62, 2.05, 0.95, 0x0d2b44, ledColor);
						const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.05), stripMat);
						strip.position.set(rx, 1.05, rz + 0.5);
						worldGroup.add(strip);
					}
				}
			}

			// 中央核心脊交换塔 + 预训练主阵列（16 座高柜）
			addIndustrialBlock(worldGroup, registry, 0, 0, -0.4, 3.8, 0.25, 3.6, 0x0f3754, 0x00f5d4);
			const coreMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.92 });
			pulseStrips.push(coreMat);
			for (let r = 0; r < 2; r++) {
				for (let c = 0; c < 4; c++) {
					const rx = -1.2 + c * 0.8;
					const rz = -1.2 + r * 1.6;
					addIndustrialBlock(worldGroup, registry, rx, 0.25, rz, 0.56, 2.65, 0.82, 0x16395c, 0x38bdf8);
					const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.05), coreMat);
					strip.position.set(rx, 1.55, rz + 0.43);
					worldGroup.add(strip);
				}
			}

			// 高空弧形 RDMA 发光飞线
			const arcTargets: Array<[number, number, number, number]> = [
				[-5.8, -2.6, 0, -0.4],
				[5.6, -2.6, 0, -0.4],
				[-5.6, 2.8, 0, -0.4],
				[5.6, 2.8, 0, -0.4],
			];
			for (let i = 0; i < arcTargets.length; i++) {
				const [x1, z1, x2, z2] = arcTargets[i];
				addFlowTube(
					worldGroup,
					flowParticles,
					[
						new THREE.Vector3(x1, 2.15, z1),
						new THREE.Vector3((x1 + x2) * 0.5, 4.6 + (i % 2) * 0.8, (z1 + z2) * 0.5),
						new THREE.Vector3(x2, 3.0, z2),
					],
					i % 2 === 0 ? 0x00f5d4 : 0x3b82f6,
					0.06,
					0.28 + i * 0.04,
					2,
				);
			}
			// 外环横向协同飞线
			addFlowTube(
				worldGroup,
				flowParticles,
				[new THREE.Vector3(-5.8, 2.0, -2.6), new THREE.Vector3(0, 3.8, -4.4), new THREE.Vector3(5.6, 2.0, -2.6)],
				0x10e5a0,
				0.048,
				0.22,
				2,
			);
			addFlowTube(
				worldGroup,
				flowParticles,
				[new THREE.Vector3(-5.6, 2.0, 2.8), new THREE.Vector3(0, 3.6, 4.6), new THREE.Vector3(5.6, 2.0, 2.8)],
				0x38bdf8,
				0.048,
				0.22,
				2,
			);
		}

		buildingRegistryRef.current = registry;
		// 若当前保持线框模式则同步应用
		if (renderStyleRef.current === "wireframe") {
			applyRenderStyle("wireframe");
		}

		const tempVec = new THREE.Vector3();
		let rafId = 0;
		let elapsed = 0;
		let lastNow = performance.now();

		const renderLoop = (now: number) => {
			rafId = window.requestAnimationFrame(renderLoop);
			const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
			lastNow = now;

			if (document.hidden) return;
			const { width, height } = sizeRef.current;
			const canvas = renderer.domElement;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			if (Math.abs(canvas.width - width * dpr) > 2 || Math.abs(canvas.height - height * dpr) > 2) {
				camera.aspect = width / height;
				camera.updateProjectionMatrix();
				renderer.setSize(width, height);
			}

			if (!reduceMotion) {
				elapsed += dt;
				// 雷达扩散环
				const ringPhase = (elapsed * 0.28) % 1;
				const scale = 2.0 + ringPhase * 11.5;
				pulseRing.scale.set(scale, scale, 1);
				pulseRingMat.opacity = (1 - ringPhase) * 0.34;

				// 流体/飞线光点沿曲线穿梭
				for (const p of flowParticles) {
					const t = (elapsed * p.speed + p.offset) % 1;
					p.curve.getPointAt(t, p.mesh.position);
				}

				// 机柜/高温指示条轻柔呼吸
				for (let i = 0; i < pulseStrips.length; i++) {
					pulseStrips[i].opacity = 0.62 + 0.35 * Math.sin(elapsed * 2.8 + i * 1.4);
				}

				// 无飞镜目标且未聚焦时轻微环绕呼吸旋转
				if (!flyTargetRef.current && autoPatrol) {
					controls.autoRotate = true;
					controls.autoRotateSpeed = 0.45;
				} else {
					controls.autoRotate = false;
				}
			}

			// 相机平滑阻尼飞镜聚焦目标区域
			if (flyTargetRef.current) {
				camera.position.lerp(flyTargetRef.current.pos, 0.065);
				controls.target.lerp(flyTargetRef.current.target, 0.075);
				if (
					camera.position.distanceTo(flyTargetRef.current.pos) < 0.12 &&
					controls.target.distanceTo(flyTargetRef.current.target) < 0.08
				) {
					flyTargetRef.current = null;
				}
			}

			controls.update();
			renderer.render(scene, camera);

			// 零 React 重渲染：直接通过 transform 将 3D 锚点投影到 DOM 浮动标牌
			for (const zone of zones) {
				const el = badgeRefs.current.get(zone.id);
				if (!el) continue;
				tempVec.set(zone.pos[0], zone.pos[1], zone.pos[2]);
				tempVec.project(camera);
				const visible = tempVec.z < 1 && tempVec.x > -1.08 && tempVec.x < 1.08 && tempVec.y > -1.08 && tempVec.y < 1.08;
				if (!visible) {
					el.style.opacity = "0";
					el.style.pointerEvents = "none";
				} else {
					const sx = (tempVec.x * 0.5 + 0.5) * width;
					const sy = (-tempVec.y * 0.5 + 0.5) * height;
					el.style.opacity = "1";
					el.style.pointerEvents = "auto";
					el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
				}
			}
		};

		rafId = window.requestAnimationFrame(renderLoop);

		return () => {
			window.cancelAnimationFrame(rafId);
			controls.dispose();
			for (const b of registry) {
				b.mesh.geometry.dispose();
				b.solidMat.dispose();
				b.wireMat.dispose();
				b.edges.geometry.dispose();
				b.edgeMat.dispose();
			}
			renderer.dispose();
		};
	}, [mode, accentHex, zones, autoPatrol, applyRenderStyle]);

	const legendItems =
		mode === "industrial"
			? [
					{ label: "纤维物料流", color: "#00D8FF" },
					{ label: "DMSO循环", color: "#F5B731" },
					{ label: "高压蒸汽", color: "#38BDF8" },
					{ label: "绿电微网", color: "#10E5A0" },
				]
			: [
					{ label: "RDMA 飞线", color: "#00F5D4" },
					{ label: "模型路由", color: "#3B82F6" },
					{ label: "液冷回路", color: "#10E5A0" },
				];

	return (
		<div className="relative flex h-full min-h-[260px] w-full flex-col overflow-hidden border border-[var(--dv-line)] bg-[#020b1c]/45">
			{/* 顶部精巧悬浮工具栏（复刻 cockpit 实体模型 / 线框模式 + 管线图例 + 巡检/复位/展开） */}
			<div className="pointer-events-none absolute inset-x-2.5 top-2 z-20 flex flex-wrap items-center justify-between gap-2">
				<div className="pointer-events-auto flex items-center gap-1.5">
					<div className="flex items-center border border-[var(--dv-line-strong)] bg-[#020e22]/85 p-0.5 backdrop-blur-xs">
						<button
							type="button"
							onClick={() => applyRenderStyle("solid")}
							className="inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 text-[10px] transition-colors"
							style={{
								backgroundColor: renderStyle === "solid" ? "var(--dv-accent)" : "transparent",
								color: renderStyle === "solid" ? "#02111F" : "var(--dv-muted)",
								fontWeight: renderStyle === "solid" ? 600 : 400,
							}}
						>
							<Box className="h-3 w-3" />
							实体模型
						</button>
						<button
							type="button"
							onClick={() => applyRenderStyle("wireframe")}
							className="inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 text-[10px] transition-colors"
							style={{
								backgroundColor: renderStyle === "wireframe" ? "var(--dv-accent)" : "transparent",
								color: renderStyle === "wireframe" ? "#02111F" : "var(--dv-muted)",
								fontWeight: renderStyle === "wireframe" ? 600 : 400,
							}}
						>
							<Layers className="h-3 w-3" />
							线框模式
						</button>
					</div>
					<span className="dv-mono hidden border border-[var(--dv-line)] bg-[#020e22]/75 px-2 py-1 text-[9.5px] text-[var(--dv-muted)] sm:inline-flex">
						WebGL2 · 实时渲染
					</span>
				</div>

				<div className="pointer-events-auto flex items-center gap-1.5">
					<div className="hidden items-center gap-2.5 border border-[var(--dv-line)] bg-[#020e22]/75 px-2.5 py-1 text-[9.5px] text-[var(--dv-muted)] xl:flex">
						{legendItems.map((leg) => (
							<span key={leg.label} className="inline-flex items-center gap-1">
								<span className="h-1.5 w-3 rounded-full" style={{ backgroundColor: leg.color }} />
								{leg.label}
							</span>
						))}
					</div>
					<button
						type="button"
						onClick={onTogglePatrol}
						className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line)] bg-[#020e22]/85 px-2 py-1 text-[10px] transition-colors hover:border-[var(--dv-line-strong)]"
						style={{ color: autoPatrol ? "var(--dv-green)" : "var(--dv-muted)" }}
					>
						<Eye className="h-3 w-3" />
						巡检
					</button>
					<button
						type="button"
						onClick={handleResetCamera}
						title="复位视角"
						className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line)] bg-[#020e22]/85 px-2 py-1 text-[10px] text-[var(--dv-muted)] hover:border-[var(--dv-line-strong)] hover:text-[var(--dv-text)]"
					>
						<RotateCcw className="h-3 w-3" />
						复位
					</button>
					<button
						type="button"
						onClick={onToggleExpand}
						title={expanded ? "还原驾驶舱" : "展开 3D 沙盘"}
						className="inline-flex cursor-pointer items-center gap-1 border border-[var(--dv-line-strong)] bg-[#020e22]/85 px-2 py-1 text-[10px] text-[var(--dv-accent)] hover:bg-[rgba(var(--dv-accent-rgb),0.16)]"
					>
						{expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
						<span>{expanded ? "收起" : "展开3D"}</span>
					</button>
				</div>
			</div>

			{/* Three.js WebGL2 画布挂载容器 */}
			<div ref={mountRef} className="relative h-full w-full flex-1" />

			{/* 3D 空间投影浮动车间/机房标牌（直接操作 transform，0 React 重渲染） */}
			<div className="pointer-events-none absolute inset-0 overflow-hidden">
				{zones.map((zone) => {
					const active = focusedZoneId === zone.id;
					const dotColor = TONE_COLOR_MAP[zone.tone];
					return (
						<button
							key={zone.id}
							ref={(el) => {
								if (el) badgeRefs.current.set(zone.id, el);
								else badgeRefs.current.delete(zone.id);
							}}
							type="button"
							onClick={() => onSelectZone(zone.id)}
							className="absolute top-0 left-0 flex cursor-pointer flex-col items-center opacity-0 transition-opacity duration-200"
						>
							<div
								className="flex items-center gap-1.5 border px-2 py-1 text-[10px] backdrop-blur-xs transition-colors"
								style={{
									backgroundColor: active ? "rgba(0, 32, 64, 0.94)" : "rgba(2, 16, 36, 0.82)",
									borderColor: active ? dotColor : "rgba(var(--dv-accent-rgb), 0.36)",
									boxShadow: active ? `0 0 14px ${dotColor}55` : "0 4px 12px rgba(0,0,0,0.4)",
								}}
							>
								<span
									className="h-1.5 w-1.5 shrink-0 rounded-full"
									style={{ backgroundColor: dotColor, boxShadow: `0 0 6px ${dotColor}` }}
								/>
								<span className="dv-mono text-[9px] text-[var(--dv-muted)]">[{zone.code}]</span>
								<span className="whitespace-nowrap font-medium text-[var(--dv-text)]">{zone.label}</span>
								<span className="dv-num hidden text-[9.5px] font-semibold xl:inline" style={{ color: dotColor }}>
									{zone.metric}
								</span>
							</div>
							<span className="h-3 w-px" style={{ backgroundColor: `${dotColor}99` }} />
							<span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor }} />
						</button>
					);
				})}
			</div>

			{/* 底部轻量操作提示 */}
			<span className="pointer-events-none absolute right-2.5 bottom-2 z-10 text-[9px] text-[var(--dv-muted)]/75">
				左键拖拽旋转 · 滚轮缩放 · 点击标牌飞镜聚焦
			</span>
		</div>
	);
}
