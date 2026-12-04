import * as THREE from "three";
import { RELIEF_NODES } from "../showcase-data";
import type { ReliefNodeItem } from "../types";

export const TERRAIN_WIDTH = 10.6;
export const TERRAIN_DEPTH = 7.8;

/** 确定性 2D 伪随机哈希，保证每次渲染地形形态一致 */
function hash2D(ix: number, iz: number): number {
	const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
	return n - Math.floor(n);
}

/** 平滑值噪声（Quintic 插值消除网格棱角） */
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

/** 四层 FBM 与脊线组合，塑造白陶微缩山脊质感 */
function fbmRidge(x: number, z: number): number {
	let sum = 0;
	let amp = 0.52;
	let freq = 0.62;
	for (let i = 0; i < 4; i++) {
		const n = valueNoise2D(x * freq + i * 7.3, z * freq - i * 4.9);
		const ridge = 1 - Math.abs(n * 2 - 1);
		sum += (n * 0.55 + ridge * ridge * 0.45) * amp;
		freq *= 2.05;
		amp *= 0.48;
	}
	return sum;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
	return t * t * (3 - 2 * t);
}

/**
 * 采样沙盘任意 (x, z) 位置的地形高度：
 * 结合连续 FBM 山脊 + 6 个业务枢纽高地隆起 + 四周平滑边缘沉降。
 */
export function sampleReliefHeight(x: number, z: number): number {
	const nx = x / (TERRAIN_WIDTH * 0.46);
	const nz = z / (TERRAIN_DEPTH * 0.46);
	const radial = Math.sqrt(nx * nx + nz * nz);
	const envelope = 1 - smoothstep(0.58, 1.04, radial);
	if (envelope <= 0.001) return 0;

	const baseMountain = fbmRidge(x + 2.4, z - 1.8) * 1.18;

	// 让核心业务节点天然坐落于柔和的地形高地上
	let nodePeak = 0;
	for (const node of RELIEF_NODES) {
		const dx = x - node.pos[0];
		const dz = z - node.pos[1];
		const distSq = dx * dx + dz * dz;
		nodePeak += Math.exp(-distSq * 1.15) * (0.34 + node.activeShare * 0.006);
	}

	return (baseMountain + nodePeak) * envelope;
}

/** 计算白陶高度顶点色并原地写回颜色缓冲区 */
export function applyTerrainThemeColors(geometry: THREE.BufferGeometry, isDark: boolean): void {
	const posAttr = geometry.getAttribute("position");
	let colorAttr = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;

	if (!colorAttr) {
		const colors = new Float32Array(posAttr.count * 3);
		colorAttr = new THREE.BufferAttribute(colors, 3);
		geometry.setAttribute("color", colorAttr);
	}

	// 亮色：冷瓷谷底 -> 纯净白陶山脊；暗色：深石板谷底 -> 冷炭灰高地
	const valley = new THREE.Color(isDark ? "#111a2c" : "#dde5f1");
	const mid = new THREE.Color(isDark ? "#1d2a42" : "#f0f4fa");
	const peak = new THREE.Color(isDark ? "#334666" : "#ffffff");
	const scratch = new THREE.Color();

	for (let i = 0; i < posAttr.count; i++) {
		const y = posAttr.getY(i);
		const t = Math.max(0, Math.min(1, y / 1.35));
		if (t < 0.45) {
			scratch.lerpColors(valley, mid, t / 0.45);
		} else {
			scratch.lerpColors(mid, peak, (t - 0.45) / 0.55);
		}
		colorAttr.setXYZ(i, scratch.r, scratch.g, scratch.b);
	}
	colorAttr.needsUpdate = true;
}

/** 构建高精度 3D 白陶浮雕地形网格 */
export function buildReliefTerrain(isDark: boolean, segments = 112): THREE.Mesh {
	const geometry = new THREE.PlaneGeometry(TERRAIN_WIDTH, TERRAIN_DEPTH, segments, segments);
	geometry.rotateX(-Math.PI / 2);

	const posAttr = geometry.getAttribute("position");
	for (let i = 0; i < posAttr.count; i++) {
		const x = posAttr.getX(i);
		const z = posAttr.getZ(i);
		posAttr.setY(i, sampleReliefHeight(x, z));
	}
	geometry.computeVertexNormals();
	applyTerrainThemeColors(geometry, isDark);

	const material = new THREE.MeshStandardMaterial({
		vertexColors: true,
		roughness: isDark ? 0.78 : 0.86,
		metalness: isDark ? 0.14 : 0.04,
	});

	const mesh = new THREE.Mesh(geometry, material);
	mesh.receiveShadow = true;
	return mesh;
}

/** 构建贴合地形起伏的极细微等高线切片网格，强化建筑白模高级感 */
export function buildContourLines(isDark: boolean, segments = 68): THREE.LineSegments {
	const positions: number[] = [];
	const stepX = TERRAIN_WIDTH / segments;
	const stepZ = TERRAIN_DEPTH / segments;
	const startX = -TERRAIN_WIDTH / 2;
	const startZ = -TERRAIN_DEPTH / 2;

	// 沿 Z 方向抽取稀疏平行微地形线（间隔 2 行），保留呼吸留白
	for (let iz = 0; iz <= segments; iz += 2) {
		const z = startZ + iz * stepZ;
		for (let ix = 0; ix < segments; ix++) {
			const x1 = startX + ix * stepX;
			const x2 = x1 + stepX;
			const y1 = sampleReliefHeight(x1, z);
			const y2 = sampleReliefHeight(x2, z);
			if (y1 <= 0.02 && y2 <= 0.02) continue;
			positions.push(x1, y1 + 0.012, z, x2, y2 + 0.012, z);
		}
	}

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

	const material = new THREE.LineBasicMaterial({
		color: isDark ? "#4b6285" : "#9fb0c8",
		transparent: true,
		opacity: isDark ? 0.24 : 0.2,
		depthWrite: false,
	});

	return new THREE.LineSegments(geometry, material);
}

/** 获取指定业务节点贴合 3D 地形表面的锚点位置 */
export function getNodeAnchor3D(node: ReliefNodeItem, yOffset = 0.03): THREE.Vector3 {
	const [x, z] = node.pos;
	return new THREE.Vector3(x, sampleReliefHeight(x, z) + yOffset, z);
}
