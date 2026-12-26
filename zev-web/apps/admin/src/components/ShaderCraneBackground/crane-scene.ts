import * as THREE from "three";
import {
	createInkMistAndEmbers,
	createInkPineForest,
	createInkSkyBackdrop,
	createVermilionSun,
} from "./crane-environment";
import { createRedCrownedCraneModel } from "./crane-model";
import type { CraneSceneController, CraneSceneOptions, KoiExitMode } from "./crane-types";

const BASE_CAM_Z = 12.6;
const EXIT_DURATION: Record<KoiExitMode, number> = {
	"ink-surge": 0.72,
	"camera-dive": 0.78,
};

/**
 * 构建纯程序化 3D「朱砂玄鹤」登录页背景场景（img2threejs 单图重建）：
 * - 左偏黄金视觉区锚定：朱砂赤日 + 展翼翱翔的丹顶玄鹤 + 三层盘曲墨松
 * - 鼠标柔和 3D 视差与鹤首凝视响应（悬停登录卡时自动收敛）
 * - 支持 ink-surge / camera-dive 登录成功双态退出过场与异常回滚
 */
export function createCraneInkScene(canvas: HTMLCanvasElement, options: CraneSceneOptions = {}): CraneSceneController {
	const initW = canvas.clientWidth || canvas.width || 1280;
	const initH = canvas.clientHeight || canvas.height || 720;
	let aspect = options.aspect ?? initW / Math.max(1, initH);

	const renderer =
		options.renderer ??
		new THREE.WebGLRenderer({
			canvas,
			antialias: true,
			alpha: false,
			powerPreference: "high-performance",
		});
	renderer.setPixelRatio(
		options.pixelRatio ?? (typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1),
	);
	renderer.setSize(initW, initH, false);
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.06;

	const scene = new THREE.Scene();
	scene.background = new THREE.Color("#031514");
	scene.fog = new THREE.FogExp2("#081d1c", 0.036);

	const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 100);
	camera.position.set(0, 0, BASE_CAM_Z);

	// 灯光层次：冷黛青半球环境光 + 前侧清亮宣纸主光 + 柔和朱砂背光轮廓
	const hemiLight = new THREE.HemisphereLight(0xd9e6e2, 0x0b1d1c, 1.25);
	scene.add(hemiLight);

	const keyLight = new THREE.DirectionalLight(0xf9fbf9, 2.35);
	keyLight.position.set(4.5, 6.2, 11.5);
	scene.add(keyLight);

	const sunBackLight = new THREE.PointLight(0xff7a5c, 1.45, 22, 1.6);
	sunBackLight.position.set(-4.0, 1.5, -3.4);
	scene.add(sunBackLight);

	const rimLight = new THREE.DirectionalLight(0x8bc2ba, 0.78);
	rimLight.position.set(-8, 1, 4);
	scene.add(rimLight);

	// 组装场景主体
	const sky = createInkSkyBackdrop();
	const sun = createVermilionSun();
	const forest = createInkPineForest();
	const mist = createInkMistAndEmbers();
	const crane = createRedCrownedCraneModel();

	const heroStage = new THREE.Group();
	heroStage.name = "crane-hero-stage";
	heroStage.add(sun.group, crane.group);
	scene.add(sky.mesh, forest.group, heroStage, mist.group);

	// 按视口宽高比锚定主体（宽屏左偏，窄屏向上抬升避免被登录卡片遮挡）
	const layoutHeroByAspect = () => {
		const isWide = aspect >= 1.25;
		const heroX = isWide ? -3.4 : -0.35;
		const heroY = isWide ? 0.45 : 2.15;
		heroStage.position.set(heroX, heroY, 0);
		sun.group.position.set(-0.2, 0.1, -4.6);
		sunBackLight.position.set(heroX - 0.25, heroY + 0.3, -3.4);
		crane.group.position.set(0.32, -0.05, 0.8);
		crane.group.scale.setScalar(isWide ? 0.94 : 0.78);
		forest.group.position.x = isWide ? 0.0 : 1.8;
	};
	layoutHeroByAspect();

	let elapsed = options.initialTime ?? 0;
	let pointerX = 0;
	let pointerY = 0;
	let smoothPx = 0;
	let smoothPy = 0;
	let exitMode: KoiExitMode | null = null;
	let exitElapsed = 0;
	let exitProgress = 0;
	const targetBg = new THREE.Color("#111317");

	const setPointerNormalized = (nx: number, ny: number, overCard: boolean) => {
		if (overCard) {
			pointerX = 0;
			pointerY = 0;
			return;
		}
		pointerX = (nx - 0.5) * 2;
		pointerY = (0.5 - ny) * 2;
	};

	const clearPointer = () => {
		pointerX = 0;
		pointerY = 0;
	};

	const triggerExit = (mode: KoiExitMode, targetBgHex: string) => {
		exitMode = mode;
		exitElapsed = 0;
		exitProgress = 0;
		targetBg.set(targetBgHex);
		sky.material.uniforms.uTargetBg.value.copy(targetBg);
	};

	const resetExit = () => {
		exitMode = null;
		exitElapsed = 0;
		exitProgress = 0;
		sky.material.uniforms.uExitProgress.value = 0;
	};

	const step = (rawDt: number) => {
		const dt = Math.min(0.05, Math.max(0.001, rawDt));
		elapsed += dt;

		// 阻尼平滑鼠标视差
		const ease = 1 - Math.exp(-dt * 4.5);
		smoothPx += (pointerX - smoothPx) * ease;
		smoothPy += (pointerY - smoothPy) * ease;

		if (exitMode) {
			exitElapsed += dt;
			exitProgress = Math.min(1, exitElapsed / EXIT_DURATION[exitMode]);
		}

		// 相机视差与双态退出过场
		const divePush = exitMode === "camera-dive" ? exitProgress * exitProgress * 6.8 : 0;
		camera.position.x = smoothPx * 0.62;
		camera.position.y = smoothPy * 0.36 + (exitMode === "camera-dive" ? exitProgress * 0.45 : 0);
		camera.position.z = BASE_CAM_Z - divePush;
		camera.lookAt(smoothPx * 0.14 - (aspect >= 1.15 ? 0.25 : 0), smoothPy * 0.1 + 0.1, 0);

		sky.material.uniforms.uTime.value = elapsed;
		sky.material.uniforms.uExitProgress.value = exitProgress;
		sun.update(elapsed);
		forest.update(elapsed);
		mist.update(elapsed);
		crane.update(elapsed, smoothPx, smoothPy);
	};

	const render = () => {
		renderer.render(scene, camera);
	};

	const resize = (width: number, height: number) => {
		if (width <= 0 || height <= 0) return;
		aspect = width / height;
		camera.aspect = aspect;
		camera.updateProjectionMatrix();
		renderer.setSize(width, height, false);
		layoutHeroByAspect();
	};

	const dispose = () => {
		sky.dispose();
		sun.dispose();
		forest.dispose();
		mist.dispose();
		crane.dispose();
		renderer.dispose();
	};

	return {
		step,
		render,
		resize,
		setPointerNormalized,
		clearPointer,
		triggerExit,
		resetExit,
		dispose,
	};
}
