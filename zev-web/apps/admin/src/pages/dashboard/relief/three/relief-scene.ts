import * as THREE from "three";
import { RELIEF_FLOW_EDGES, RELIEF_STATIC_NODES } from "../topology-data";
import type { ProjectedNodePin, ReliefLayerState, ReliefNodeId, ReliefSceneController } from "../types";
import { createReliefTerrain, sampleReliefHeight } from "./relief-geometry";
import { createReliefOverlays, getNodeBeadOffsetY } from "./relief-overlays";

const DEFAULT_THETA = -0.46;
const DEFAULT_PHI = 0.96;
const DEFAULT_RADIUS = 9.0;
const DEFAULT_LOOK_AT_Y = 0.42;

/**
 * 创建 Zev v2.1「无边羽化丝绸经纬网格山峦」3D 实时交互拓扑沙盘控制器：
 * - 浅色清透月雾霜瓷 × 深色深邃墨曜丝绒（无场景灰雾污染，边缘径向羽化消融）
 * - 指数阻尼 koi-camera 镜头、鼠标微视差、360° 拖拽、滚轮缩放、点击双向聚焦、真实零态平缓呼吸
 */
export function createReliefScene(
	canvas: HTMLCanvasElement,
	initialDark: boolean,
	onProjectPins: (pins: ProjectedNodePin[]) => void,
): ReliefSceneController {
	const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
		powerPreference: "high-performance",
	});
	renderer.setPixelRatio(pixelRatio);
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = initialDark ? 1.08 : 1.04;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);

	// 莫兰迪美术馆三点雕塑柔光（主要为釉面金属微珠提供清透镜面高光，丝绸地形由自定义着色器精准调校）
	const hemiLight = new THREE.HemisphereLight(
		initialDark ? "#eceef2" : "#fdfdfe",
		initialDark ? "#181c24" : "#dce0e8",
		initialDark ? 1.15 : 1.38,
	);
	const keyLight = new THREE.DirectionalLight(initialDark ? "#f2f5fa" : "#ffffff", initialDark ? 1.65 : 1.75);
	keyLight.position.set(-4.8, 7.8, 5.2);

	const rimLight = new THREE.DirectionalLight(initialDark ? "#9fb9d4" : "#e8eef4", initialDark ? 0.82 : 0.72);
	rimLight.position.set(5.6, 4.4, -4.6);

	scene.add(hemiLight, keyLight, rimLight);

	// 无边羽化丝绸山峦（曲面 + 32×32 经纬丝绸细网格 + 6 阶柔墨等高线 + 底座柔晕）+ 节点与高拱游鱼飞线
	const worldGroup = new THREE.Group();
	const terrain = createReliefTerrain(initialDark);
	const overlays = createReliefOverlays(RELIEF_STATIC_NODES, RELIEF_FLOW_EDGES, initialDark, pixelRatio);
	worldGroup.add(terrain.group, overlays.group);
	scene.add(worldGroup);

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
	let targetReliefScale = 1;
	let currentReliefScale = 1;

	const targetLookAt = new THREE.Vector3(0, DEFAULT_LOOK_AT_Y, 0);
	const currentLookAt = new THREE.Vector3(0, DEFAULT_LOOK_AT_Y, 0);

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
			targetTheta += clampedDt * 0.068;
		}

		currentTheta += (targetTheta - currentTheta) * damp;
		currentPhi += (targetPhi - currentPhi) * damp;
		currentRadius += (targetRadius - currentRadius) * damp;
		currentParallaxX += (targetParallaxX - currentParallaxX) * parallaxDamp;
		currentParallaxY += (targetParallaxY - currentParallaxY) * parallaxDamp;
		currentReliefScale += (targetReliefScale - currentReliefScale) * (1 - Math.exp(-4.2 * clampedDt));
		currentLookAt.lerp(targetLookAt, damp);

		const theta = currentTheta + currentParallaxX * 0.065;
		const phi = Math.max(0.46, Math.min(1.22, currentPhi + currentParallaxY * 0.042));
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
		const beadOffsetY = getNodeBeadOffsetY(currentReliefScale);
		const pins: ProjectedNodePin[] = RELIEF_STATIC_NODES.map((node) => {
			const surfaceY = sampleReliefHeight(node.pos[0], node.pos[1], currentReliefScale, elapsed);
			projectVec.set(node.pos[0], surfaceY + beadOffsetY + 0.16, node.pos[1]).project(camera);
			const visible = projectVec.z >= -1 && projectVec.z <= 1;
			return {
				id: node.id,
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
		const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
		renderer.setPixelRatio(nextDpr);
		overlays.setPixelRatio(nextDpr);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		renderer.setSize(width, height, false);
	};

	applySize(width, height);
	updateCameraPose(1);
	terrain.update(0, 1);
	overlays.update(0, 1, null, null, false);

	return {
		setTheme(isDark) {
			renderer.toneMappingExposure = isDark ? 1.08 : 1.04;

			hemiLight.color.set(isDark ? "#eceef2" : "#fdfdfe");
			hemiLight.groundColor.set(isDark ? "#181c24" : "#dce0e8");
			hemiLight.intensity = isDark ? 1.15 : 1.38;

			keyLight.color.set(isDark ? "#f2f5fa" : "#ffffff");
			keyLight.intensity = isDark ? 1.65 : 1.75;

			rimLight.color.set(isDark ? "#9fb9d4" : "#e8eef4");
			rimLight.intensity = isDark ? 0.82 : 0.72;

			terrain.setTheme(isDark);
			overlays.setTheme(isDark);
		},
		setSelectedNode(id) {
			selectedId = id;
			if (!id) {
				targetLookAt.set(0, DEFAULT_LOOK_AT_Y, 0);
				return;
			}
			const found = RELIEF_STATIC_NODES.find((item) => item.id === id);
			if (found) {
				targetLookAt.set(found.pos[0] * 0.34, DEFAULT_LOOK_AT_Y + 0.08, found.pos[1] * 0.34);
			}
		},
		setHoveredNode(id) {
			hoveredId = id;
		},
		setLayers(layers: ReliefLayerState) {
			terrain.setShowContours(layers.showContours);
			autoOrbit = layers.autoOrbit;
			overlays.setLayers(layers);
		},
		setZeroState(zero) {
			isZeroState = zero;
			targetReliefScale = zero ? 0.24 : 1;
		},
		triggerPulse(nodeId, channel) {
			overlays.triggerPulse(nodeId, channel);
		},
		orbitBy(dx, dy) {
			userInteracted = true;
			targetTheta -= dx * 0.0058;
			targetPhi = Math.max(0.46, Math.min(1.22, targetPhi - dy * 0.0046));
		},
		setParallax(nx, ny) {
			targetParallaxX = nx;
			targetParallaxY = ny;
		},
		zoomBy(delta) {
			targetRadius = Math.max(5.8, Math.min(12.2, targetRadius + delta));
		},
		resetCamera() {
			userInteracted = false;
			targetTheta = DEFAULT_THETA;
			targetPhi = DEFAULT_PHI;
			targetRadius = DEFAULT_RADIUS;
			targetLookAt.set(0, DEFAULT_LOOK_AT_Y, 0);
		},
		resize(w, h) {
			applySize(w, h);
		},
		step(dt) {
			const clampedDt = Math.min(dt, 0.1);
			elapsed += clampedDt;
			updateCameraPose(clampedDt);
			terrain.update(elapsed, currentReliefScale);
			overlays.update(elapsed, currentReliefScale, selectedId, hoveredId, isZeroState);
		},
		render() {
			renderer.render(scene, camera);
			emitProjectedPins();
		},
		dispose() {
			terrain.dispose();
			overlays.dispose();
			renderer.dispose();
		},
	};
}
