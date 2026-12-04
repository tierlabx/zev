import * as THREE from "three";
import { RELIEF_FLOW_EDGES, RELIEF_NODES } from "../showcase-data";
import type { ProjectedNodePin, ReliefLayerState, ReliefNodeId, ReliefSceneController } from "../types";
import { applyTerrainThemeColors, buildContourLines, buildReliefTerrain, getNodeAnchor3D } from "./relief-geometry";
import { createReliefOverlays } from "./relief-overlays";

const DEFAULT_THETA = -0.26;
const DEFAULT_PHI = 0.92;
const DEFAULT_RADIUS = 8.4;

/**
 * 创建 ZEV 3D 白陶浮雕沙盘场景控制器，支持亮/暗主题实时切换、阻尼相机与 3D→2D 铭牌投影。
 */
export function createReliefScene(
	canvas: HTMLCanvasElement,
	initialDark: boolean,
	onProjectPins: (pins: ProjectedNodePin[]) => void,
): ReliefSceneController {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
		powerPreference: "high-performance",
	});
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = initialDark ? 1.08 : 1.02;

	const scene = new THREE.Scene();
	const fog = new THREE.FogExp2(initialDark ? "#0f172a" : "#f4f7fc", 0.048);
	scene.fog = fog;

	const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

	// 三点雕塑柔光：精准刻画白陶山脊起伏与柔和阴影
	const hemiLight = new THREE.HemisphereLight(
		initialDark ? "#93c5fd" : "#ffffff",
		initialDark ? "#0f172a" : "#cbd5e1",
		initialDark ? 0.88 : 1.28,
	);
	const keyLight = new THREE.DirectionalLight(initialDark ? "#e2e8f0" : "#ffffff", initialDark ? 1.05 : 1.15);
	keyLight.position.set(-5.5, 7.5, 4.2);

	const rimLight = new THREE.DirectionalLight(initialDark ? "#38bdf8" : "#dbeafe", initialDark ? 0.62 : 0.45);
	rimLight.position.set(6.0, 3.8, -5.0);

	scene.add(hemiLight, keyLight, rimLight);

	// 地形主体 + 等高微线 + 粒子与飞线叠加层
	const terrainMesh = buildReliefTerrain(initialDark);
	const contourLines = buildContourLines(initialDark);
	const overlays = createReliefOverlays(RELIEF_NODES, RELIEF_FLOW_EDGES, initialDark);
	scene.add(terrainMesh, contourLines, overlays.group);

	// 预先计算每个节点的 3D 浮标锚点（在地形高地之上微抬 0.24 单位）
	const nodeAnchors = RELIEF_NODES.map((node) => ({
		id: node.id,
		pos: getNodeAnchor3D(node, 0.24),
	}));

	let targetTheta = DEFAULT_THETA;
	let targetPhi = DEFAULT_PHI;
	let targetRadius = DEFAULT_RADIUS;
	let currentTheta = DEFAULT_THETA;
	let currentPhi = DEFAULT_PHI;
	let currentRadius = DEFAULT_RADIUS;

	const targetLookAt = new THREE.Vector3(0, 0.22, 0);
	const currentLookAt = new THREE.Vector3(0, 0.22, 0);

	let selectedId: ReliefNodeId | null = null;
	let hoveredId: ReliefNodeId | null = null;
	let elapsed = 0;
	let width = Math.max(1, canvas.clientWidth);
	let height = Math.max(1, canvas.clientHeight);
	let userInteracted = false;

	const projectVec = new THREE.Vector3();

	const updateCameraPose = (dt: number) => {
		const damp = 1 - Math.exp(-7.5 * Math.min(dt, 0.1));

		// 未拖拽且未聚焦具体节点时维持极轻柔的呼吸感微幅巡游
		const idleOffset = !userInteracted && !selectedId ? Math.sin(elapsed * 0.22) * 0.08 : 0;

		currentTheta += (targetTheta + idleOffset - currentTheta) * damp;
		currentPhi += (targetPhi - currentPhi) * damp;
		currentRadius += (targetRadius - currentRadius) * damp;
		currentLookAt.lerp(targetLookAt, damp);

		const sinPhi = Math.sin(currentPhi);
		camera.position.set(
			currentLookAt.x + currentRadius * sinPhi * Math.sin(currentTheta),
			currentLookAt.y + currentRadius * Math.cos(currentPhi),
			currentLookAt.z + currentRadius * sinPhi * Math.cos(currentTheta),
		);
		camera.lookAt(currentLookAt);
	};

	const emitProjectedPins = () => {
		camera.updateMatrixWorld();
		const pins: ProjectedNodePin[] = nodeAnchors.map((anchor) => {
			projectVec.copy(anchor.pos).project(camera);
			const visible = projectVec.z >= -1 && projectVec.z <= 1;
			return {
				id: anchor.id,
				x: (projectVec.x * 0.5 + 0.5) * width,
				y: (-projectVec.y * 0.5 + 0.5) * height,
				visible,
				depth: projectVec.z,
			};
		});
		onProjectPins(pins);
	};

	const applySize = (w: number, h: number) => {
		width = Math.max(1, w);
		height = Math.max(1, h);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		renderer.setSize(width, height, false);
	};

	applySize(width, height);
	updateCameraPose(1);

	return {
		setTheme(isDark) {
			fog.color.set(isDark ? "#0f172a" : "#f4f7fc");
			renderer.toneMappingExposure = isDark ? 1.08 : 1.02;

			hemiLight.color.set(isDark ? "#93c5fd" : "#ffffff");
			hemiLight.groundColor.set(isDark ? "#0f172a" : "#cbd5e1");
			hemiLight.intensity = isDark ? 0.88 : 1.28;

			keyLight.color.set(isDark ? "#e2e8f0" : "#ffffff");
			keyLight.intensity = isDark ? 1.05 : 1.15;

			rimLight.color.set(isDark ? "#38bdf8" : "#dbeafe");
			rimLight.intensity = isDark ? 0.62 : 0.45;

			applyTerrainThemeColors(terrainMesh.geometry, isDark);
			const terrainMat = terrainMesh.material as THREE.MeshStandardMaterial;
			terrainMat.roughness = isDark ? 0.78 : 0.86;
			terrainMat.metalness = isDark ? 0.14 : 0.04;

			const contourMat = contourLines.material as THREE.LineBasicMaterial;
			contourMat.color.set(isDark ? "#4b6285" : "#9fb0c8");
			contourMat.opacity = isDark ? 0.24 : 0.2;

			overlays.setTheme(isDark);
		},
		setSelectedNode(id) {
			selectedId = id;
			if (!id) {
				targetLookAt.set(0, 0.22, 0);
				return;
			}
			const found = nodeAnchors.find((item) => item.id === id);
			if (found) {
				// 柔和偏移 28% 朝向选中节点，既突出焦点又不把沙盘甩出两侧浮卡之外
				targetLookAt.set(found.pos.x * 0.28, 0.28, found.pos.z * 0.28);
			}
		},
		setHoveredNode(id) {
			hoveredId = id;
		},
		setLayers(layers: ReliefLayerState) {
			overlays.setLayers(layers);
		},
		orbitBy(dx, dy) {
			userInteracted = true;
			targetTheta -= dx * 0.0055;
			targetPhi = Math.max(0.48, Math.min(1.24, targetPhi - dy * 0.0045));
		},
		zoomBy(delta) {
			targetRadius = Math.max(5.4, Math.min(11.4, targetRadius + delta));
		},
		resetCamera() {
			userInteracted = false;
			targetTheta = DEFAULT_THETA;
			targetPhi = DEFAULT_PHI;
			targetRadius = DEFAULT_RADIUS;
			targetLookAt.set(0, 0.22, 0);
		},
		resize(w, h) {
			applySize(w, h);
		},
		step(dt) {
			elapsed += Math.min(dt, 0.1);
			updateCameraPose(dt);
			overlays.update(elapsed, selectedId, hoveredId);
		},
		render() {
			renderer.render(scene, camera);
			emitProjectedPins();
		},
		dispose() {
			terrainMesh.geometry.dispose();
			(terrainMesh.material as THREE.Material).dispose();
			contourLines.geometry.dispose();
			(contourLines.material as THREE.Material).dispose();
			overlays.dispose();
			renderer.dispose();
		},
	};
}
