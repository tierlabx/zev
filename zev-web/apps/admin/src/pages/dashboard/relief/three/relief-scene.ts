import * as THREE from "three";
import { RELIEF_FLOW_EDGES, RELIEF_STATIC_NODES } from "../topology-data";
import type { ProjectedNodePin, ReliefLayerState, ReliefNodeId, ReliefSceneController } from "../types";
import { applyTerrainThemeColors, buildContourLines, buildReliefTerrain, getNodeAnchor3D } from "./relief-geometry";
import { createReliefOverlays } from "./relief-overlays";

const DEFAULT_THETA = -0.34;
const DEFAULT_PHI = 0.94;
const DEFAULT_RADIUS = 8.8;

/**
 * 创建 Zev v2.1 莫兰迪丝绸浮雕 3D 实时交互拓扑沙盘控制器：
 * - 浅色「月雾霜瓷」与深色「墨曜丝绒」零泛黄光影标定
 * - 指数阻尼 koi-camera 镜头、鼠标微视差、点击双向聚焦、真实零态柔幅平复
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
	renderer.toneMappingExposure = initialDark ? 1.06 : 1.02;

	const scene = new THREE.Scene();
	const fog = new THREE.FogExp2(initialDark ? "#111317" : "#eff1f5", initialDark ? 0.046 : 0.04);
	scene.fog = fog;

	const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

	// 莫兰迪美术馆三点雕塑柔光（零默认亮蓝 / 零暖黄偏色）
	const hemiLight = new THREE.HemisphereLight(
		initialDark ? "#eceef2" : "#fafbfd",
		initialDark ? "#111317" : "#c5cad2",
		initialDark ? 0.9 : 1.24,
	);
	const keyLight = new THREE.DirectionalLight(initialDark ? "#e4e8f0" : "#fdfdfe", initialDark ? 1.08 : 1.16);
	keyLight.position.set(-5.2, 7.6, 4.4);

	const rimLight = new THREE.DirectionalLight(initialDark ? "#87a5c2" : "#e8eef4", initialDark ? 0.52 : 0.44);
	rimLight.position.set(5.8, 3.6, -4.8);

	scene.add(hemiLight, keyLight, rimLight);

	// 地形 + 6 阶水墨波浪等高线 + 莫兰迪五色游鱼弧线与节点覆盖层
	const worldGroup = new THREE.Group();
	const terrainMesh = buildReliefTerrain(initialDark);
	const contourLines = buildContourLines(initialDark);
	const overlays = createReliefOverlays(RELIEF_STATIC_NODES, RELIEF_FLOW_EDGES, initialDark);
	worldGroup.add(terrainMesh, contourLines, overlays.group);
	scene.add(worldGroup);

	// 节点 3D 浮标锚点（浮于釉面球核正上方）
	const nodeAnchors = RELIEF_STATIC_NODES.map((node) => ({
		id: node.id,
		basePos: getNodeAnchor3D(node, 0.44),
	}));

	let targetTheta = DEFAULT_THETA;
	let targetPhi = DEFAULT_PHI;
	let targetRadius = DEFAULT_RADIUS;
	let currentTheta = DEFAULT_THETA;
	let currentPhi = DEFAULT_PHI;
	let currentRadius = DEFAULT_RADIUS;
	let targetParallaxX = 0;
	let targetParallaxY = 0;
	let currentParallaxX = 0;
	let currentParallaxY = 0;
	let targetReliefYScale = 1;
	let currentReliefYScale = 1;

	const targetLookAt = new THREE.Vector3(0, 0.22, 0);
	const currentLookAt = new THREE.Vector3(0, 0.22, 0);

	let selectedId: ReliefNodeId | null = null;
	let hoveredId: ReliefNodeId | null = null;
	let isZeroState = false;
	let autoOrbit = true;
	let elapsed = 0;
	let width = Math.max(1, canvas.clientWidth);
	let height = Math.max(1, canvas.clientHeight);
	let userInteracted = false;

	const projectVec = new THREE.Vector3();

	const updateCameraPose = (dt: number) => {
		const clampedDt = Math.min(dt, 0.1);
		const damp = 1 - Math.exp(-7.2 * clampedDt);
		const parallaxDamp = 1 - Math.exp(-5.0 * clampedDt);

		if (autoOrbit && !userInteracted && !selectedId) {
			targetTheta += clampedDt * 0.065;
		}

		currentTheta += (targetTheta - currentTheta) * damp;
		currentPhi += (targetPhi - currentPhi) * damp;
		currentRadius += (targetRadius - currentRadius) * damp;
		currentParallaxX += (targetParallaxX - currentParallaxX) * parallaxDamp;
		currentParallaxY += (targetParallaxY - currentParallaxY) * parallaxDamp;
		currentReliefYScale += (targetReliefYScale - currentReliefYScale) * (1 - Math.exp(-4.2 * clampedDt));
		currentLookAt.lerp(targetLookAt, damp);

		worldGroup.scale.y = currentReliefYScale;

		const theta = currentTheta + currentParallaxX * 0.06;
		const phi = Math.max(0.46, Math.min(1.22, currentPhi + currentParallaxY * 0.04));
		const sinPhi = Math.sin(phi);
		camera.position.set(
			currentLookAt.x + currentRadius * sinPhi * Math.sin(theta),
			currentLookAt.y + currentRadius * Math.cos(phi),
			currentLookAt.z + currentRadius * sinPhi * Math.cos(theta),
		);
		camera.lookAt(currentLookAt);
	};

	const emitProjectedPins = () => {
		camera.updateMatrixWorld();
		const pins: ProjectedNodePin[] = nodeAnchors.map((anchor) => {
			projectVec.set(anchor.basePos.x, anchor.basePos.y * currentReliefYScale, anchor.basePos.z).project(camera);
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
			fog.color.set(isDark ? "#111317" : "#eff1f5");
			fog.density = isDark ? 0.046 : 0.04;
			renderer.toneMappingExposure = isDark ? 1.06 : 1.02;

			hemiLight.color.set(isDark ? "#eceef2" : "#fafbfd");
			hemiLight.groundColor.set(isDark ? "#111317" : "#c5cad2");
			hemiLight.intensity = isDark ? 0.9 : 1.24;

			keyLight.color.set(isDark ? "#e4e8f0" : "#fdfdfe");
			keyLight.intensity = isDark ? 1.08 : 1.16;

			rimLight.color.set(isDark ? "#87a5c2" : "#e8eef4");
			rimLight.intensity = isDark ? 0.52 : 0.44;

			applyTerrainThemeColors(terrainMesh.geometry, isDark);
			const terrainMat = terrainMesh.material as THREE.MeshStandardMaterial;
			terrainMat.roughness = isDark ? 0.36 : 0.42;
			terrainMat.metalness = isDark ? 0.14 : 0.08;

			const contourMat = contourLines.material as THREE.LineBasicMaterial;
			contourMat.color.set(isDark ? "#bfb3a2" : "#2a2e38");
			contourMat.opacity = isDark ? 0.24 : 0.18;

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
				targetLookAt.set(found.basePos.x * 0.28, 0.26, found.basePos.z * 0.28);
			}
		},
		setHoveredNode(id) {
			hoveredId = id;
		},
		setLayers(layers: ReliefLayerState) {
			contourLines.visible = layers.showContours;
			autoOrbit = layers.autoOrbit;
			overlays.setLayers(layers);
		},
		setZeroState(zero) {
			isZeroState = zero;
			targetReliefYScale = zero ? 0.34 : 1;
		},
		orbitBy(dx, dy) {
			userInteracted = true;
			targetTheta -= dx * 0.0055;
			targetPhi = Math.max(0.48, Math.min(1.22, targetPhi - dy * 0.0045));
		},
		setParallax(nx, ny) {
			targetParallaxX = nx;
			targetParallaxY = ny;
		},
		zoomBy(delta) {
			targetRadius = Math.max(5.6, Math.min(11.6, targetRadius + delta));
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
			overlays.update(elapsed, selectedId, hoveredId, isZeroState);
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
