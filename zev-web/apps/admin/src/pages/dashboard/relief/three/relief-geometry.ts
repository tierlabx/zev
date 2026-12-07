import * as THREE from "three";
import { RELIEF_STATIC_NODES } from "../topology-data";
import type { ReliefNodeItem } from "../types";

export const TERRAIN_WIDTH = 10.6;
export const TERRAIN_DEPTH = 7.8;

/** 确定性 2D 伪随机哈希，保证地形形态稳定可复现 */
function hash2D(ix: number, iz: number): number {
	const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
	return n - Math.floor(n);
}

/** Quintic 平滑值噪声，消除网格棱角 */
function valueNoise2D(x: number, z: number): number {
	const ix = Math.floor(x);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fz = z - iz;

	const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
	const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

	const a = hash2D(ix, iz);
	const b = hash2D(ix + 1, iz);
	const c = hash2D(ix, iz + 1);
	const d = hash2D(ix + 1, iz + 1);

	const ab = a + (b - a) * ux;
	const cd = c + (d - c) * ux;
	return ab + (cd - ab) * uz;
}

/** 四层 FBM + 山脊折线，塑造莫兰迪丝绸雕塑山峦 */
function fbmRidge(x: number, z: number): number {
	let sum = 0;
	let amp = 0.5;
	let freq = 0.58;
	for (let i = 0; i < 4; i++) {
		const n = valueNoise2D(x * freq + i * 7.3, z * freq - i * 4.9);
		const ridge = 1 - Math.abs(n * 2 - 1);
		sum += (n * 0.52 + ridge * ridge * 0.48) * amp;
		freq *= 2.02;
		amp *= 0.48;
	}
	return sum;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
	return t * t * (3 - 2 * t);
}

/**
 * 采样沙盘任意 (x, z) 位置的莫兰迪丝绸地形高度：
 * 结合柔和 FBM 山脊 + 5 枢纽高地隆起 + 东方双波水韵微伏 + 边缘丝滑沉降。
 */
export function sampleReliefHeight(x: number, z: number, reliefScale = 1): number {
	const nx = x / (TERRAIN_WIDTH * 0.47);
	const nz = z / (TERRAIN_DEPTH * 0.47);
	const radial = Math.sqrt(nx * nx + nz * nz);
	const envelope = 1 - smoothstep(0.56, 1.04, radial);
	if (envelope <= 0.001) return 0;

	const baseMountain = fbmRidge(x + 2.1, z - 1.5) * 0.92;

	let nodePeak = 0;
	for (const node of RELIEF_STATIC_NODES) {
		const dx = x - node.pos[0];
		const dz = z - node.pos[1];
		const distSq = dx * dx + dz * dz;
		nodePeak += Math.exp(-distSq * 0.95) * (0.42 * node.peak);
	}

	const silkRipple =
		(Math.sin(x * 1.15) * Math.cos(z * 1.05) * 0.065 + Math.sin((x - z) * 1.45) * 0.035) * (0.4 + 0.6 * reliefScale);

	return ((baseMountain + nodePeak) * reliefScale + silkRipple) * envelope;
}

/**
 * 计算零泛黄莫兰迪丝绸顶点色（DESIGN.md v2.1 严格 B >= G >= R 色温校准）：
 * 浅色：清冷银雾 #C4C9D2 -> 月雾霜瓷 #FBFDFE，山脊极克制混入燕麦铂银微光；
 * 深色：墨曜丝绒 #111317 -> 曜石冷银 #3A404C，山脊泛月银与燕麦铂银微光。
 */
export function applyTerrainThemeColors(geometry: THREE.BufferGeometry, isDark: boolean): void {
	const posAttr = geometry.getAttribute("position");
	let colorAttr = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;

	if (!colorAttr) {
		const colors = new Float32Array(posAttr.count * 3);
		colorAttr = new THREE.BufferAttribute(colors, 3);
		geometry.setAttribute("color", colorAttr);
	}

	const valley = new THREE.Color(isDark ? "#111317" : "#c4c9d2");
	const mid = new THREE.Color(isDark ? "#20242d" : "#e6e9ef");
	const ridge = new THREE.Color(isDark ? "#3a404c" : "#fbfcfe");
	const platinumSheen = new THREE.Color(isDark ? "#bfb3a2" : "#9c8f7e");
	const scratch = new THREE.Color();

	for (let i = 0; i < posAttr.count; i++) {
		const y = posAttr.getY(i);
		const t = Math.max(0, Math.min(1, y / 1.32));
		if (t < 0.46) {
			scratch.lerpColors(valley, mid, t / 0.46);
		} else {
			scratch.lerpColors(mid, ridge, (t - 0.46) / 0.54);
		}
		// 仅在山脊高处混入极克制燕麦铂银微光（<= 10%），严防发黄
		const sheenMix = Math.max(0, Math.min(0.1, (t - 0.58) * 0.24));
		if (sheenMix > 0) {
			scratch.lerp(platinumSheen, sheenMix);
		}
		colorAttr.setXYZ(i, scratch.r, scratch.g, scratch.b);
	}
	colorAttr.needsUpdate = true;
}

/** 构建莫兰迪丝绸浮雕 3D 地形网格（浅色 roughness 0.42 / metalness 0.08；深色 roughness 0.36 / metalness 0.14） */
export function buildReliefTerrain(isDark: boolean, segments = 112): THREE.Mesh {
	const geometry = new THREE.PlaneGeometry(TERRAIN_WIDTH, TERRAIN_DEPTH, segments, segments);
	geometry.rotateX(-Math.PI / 2);

	const posAttr = geometry.getAttribute("position");
	for (let i = 0; i < posAttr.count; i++) {
		const x = posAttr.getX(i);
		const z = posAttr.getZ(i);
		posAttr.setY(i, sampleReliefHeight(x, z, 1));
	}
	geometry.computeVertexNormals();
	applyTerrainThemeColors(geometry, isDark);

	const material = new THREE.MeshStandardMaterial({
		vertexColors: true,
		roughness: isDark ? 0.36 : 0.42,
		metalness: isDark ? 0.14 : 0.08,
	});

	const mesh = new THREE.Mesh(geometry, material);
	mesh.receiveShadow = true;
	return mesh;
}

/**
 * 构建 6 阶水墨波浪等高线（Marching-Squares 插值 + 轻经纬丝线），
 * 替代僵硬直角切片，呈现东方当代水墨浮雕质感。
 */
export function buildContourLines(isDark: boolean, segments = 68): THREE.LineSegments {
	const positions: number[] = [];
	const stepX = TERRAIN_WIDTH / segments;
	const stepZ = TERRAIN_DEPTH / segments;
	const startX = -TERRAIN_WIDTH / 2;
	const startZ = -TERRAIN_DEPTH / 2;

	const gridY = new Float32Array((segments + 1) * (segments + 1));
	const stride = segments + 1;
	for (let iz = 0; iz <= segments; iz++) {
		const z = startZ + iz * stepZ;
		for (let ix = 0; ix <= segments; ix++) {
			const x = startX + ix * stepX;
			gridY[iz * stride + ix] = sampleReliefHeight(x, z, 1);
		}
	}

	// 6 阶水墨等高线
	const levels = [0.16, 0.32, 0.48, 0.66, 0.84, 1.02];
	for (const lv of levels) {
		for (let iz = 0; iz < segments; iz++) {
			const z0 = startZ + iz * stepZ;
			const z1 = z0 + stepZ;
			for (let ix = 0; ix < segments; ix++) {
				const x0 = startX + ix * stepX;
				const x1 = x0 + stepX;

				const yA = gridY[iz * stride + ix] ?? 0;
				const yB = gridY[iz * stride + ix + 1] ?? 0;
				const yC = gridY[(iz + 1) * stride + ix + 1] ?? 0;
				const yD = gridY[(iz + 1) * stride + ix] ?? 0;

				const pts: [number, number][] = [];
				const checkEdge = (ax: number, az: number, ay: number, bx: number, bz: number, by: number) => {
					if ((ay < lv && by >= lv) || (by < lv && ay >= lv)) {
						const t = (lv - ay) / (by - ay);
						pts.push([ax + (bx - ax) * t, az + (bz - az) * t]);
					}
				};

				checkEdge(x0, z0, yA, x1, z0, yB);
				checkEdge(x1, z0, yB, x1, z1, yC);
				checkEdge(x1, z1, yC, x0, z1, yD);
				checkEdge(x0, z1, yD, x0, z0, yA);

				if (pts.length === 2 && pts[0] && pts[1]) {
					positions.push(pts[0][0], lv + 0.015, pts[0][1], pts[1][0], lv + 0.015, pts[1][1]);
				}
			}
		}
	}

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

	const material = new THREE.LineBasicMaterial({
		color: isDark ? "#bfb3a2" : "#2a2e38",
		transparent: true,
		opacity: isDark ? 0.24 : 0.18,
		depthWrite: false,
	});

	return new THREE.LineSegments(geometry, material);
}

/** 获取指定业务节点贴合 3D 地形表面的锚点位置 */
export function getNodeAnchor3D(node: Pick<ReliefNodeItem, "pos">, yOffset = 0.03, reliefScale = 1): THREE.Vector3 {
	const [x, z] = node.pos;
	return new THREE.Vector3(x, sampleReliefHeight(x, z, reliefScale) + yOffset, z);
}
