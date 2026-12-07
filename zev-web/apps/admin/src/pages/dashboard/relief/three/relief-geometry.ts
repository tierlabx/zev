import * as THREE from "three";
import { RELIEF_STATIC_NODES } from "../topology-data";
import type { ReliefNodeItem } from "../types";

export const TERRAIN_SIZE = 7.4;
export const TERRAIN_HALF = TERRAIN_SIZE * 0.5;
export const SILK_GRID_DIVISIONS = 32;

const CONTOUR_LEVELS = [0.2, 0.4, 0.62, 0.86, 1.12, 1.38] as const;

/** 共享 GLSL 水墨双波偏移函数（与 CPU 侧 sampleSilkWave 严格同公式，保证曲面/经纬网/等高线/节点落点像素级贴合） */
const GLSL_SILK_WAVE = /* glsl */ `
float sampleSilkWave(vec2 xz, float time, float reliefScale) {
	vec2 uv = xz / uTerrainHalf;
	float r2 = dot(uv, uv);
	float radialFade = max(0.0, 1.0 - r2 * 0.72);
	float wave1 = sin(uv.x * 4.4 + time * 0.72) * cos(uv.y * 3.8 - time * 0.54) * 0.135;
	float wave2 = sin((uv.x * 0.7 - uv.y * 0.7) * 6.2 - time * 0.95) * 0.062;
	return (wave1 + wave2) * (0.45 + 0.55 * reliefScale) * radialFade;
}
`;

export interface ReliefTerrainBundle {
	group: THREE.Group;
	update: (time: number, reliefScale: number) => void;
	setTheme: (isDark: boolean) => void;
	setShowContours: (visible: boolean) => void;
	dispose: () => void;
}

/**
 * 采样静态高斯拓扑主峰高度（剔除粗糙高频噪点，还原原型平滑丝绸覆山雕塑感）
 */
export function sampleStaticPeakHeight(x: number, z: number): number {
	const rNorm = Math.hypot(x, z) / TERRAIN_HALF;
	const radialFade = Math.max(0, 1 - rNorm * rNorm * 0.72);
	if (radialFade <= 0.0001) return 0;

	let peakSum = 0;
	for (const node of RELIEF_STATIC_NODES) {
		const dx = x - node.pos[0];
		const dz = z - node.pos[1];
		const distSq = dx * dx + dz * dz;
		peakSum += node.peak * Math.exp(-distSq * 0.82);
	}

	return peakSum * 1.32 * radialFade;
}

/**
 * 东方水墨流体双波偏移（与 GLSL_SILK_WAVE 数学公式完全一致）
 */
export function sampleSilkWave(x: number, z: number, time = 0, reliefScale = 1): number {
	const u = x / TERRAIN_HALF;
	const v = z / TERRAIN_HALF;
	const radialFade = Math.max(0, 1 - (u * u + v * v) * 0.72);
	const wave1 = Math.sin(u * 4.4 + time * 0.72) * Math.cos(v * 3.8 - time * 0.54) * 0.135;
	const wave2 = Math.sin((u * 0.7 - v * 0.7) * 6.2 - time * 0.95) * 0.062;
	return (wave1 + wave2) * (0.45 + 0.55 * reliefScale) * radialFade;
}

/**
 * 采样沙盘任意 (x, z) 在指定时刻与起伏倍率下的丝绸山峦真实高度
 */
export function sampleReliefHeight(x: number, z: number, reliefScale = 1, time = 0): number {
	return sampleStaticPeakHeight(x, z) * reliefScale + sampleSilkWave(x, z, time, reliefScale);
}

/** 获取指定业务节点在当前时刻精确贴合丝绸山体表面的 3D 锚点 */
export function getNodeAnchor3D(
	node: Pick<ReliefNodeItem, "pos">,
	yOffset = 0,
	reliefScale = 1,
	time = 0,
): THREE.Vector3 {
	const [x, z] = node.pos;
	return new THREE.Vector3(x, sampleReliefHeight(x, z, reliefScale, time) + yOffset, z);
}

interface TerrainPalette {
	valley: THREE.Color;
	mid: THREE.Color;
	ridge: THREE.Color;
	highlight: THREE.Color;
	sheen: THREE.Color;
	baseOpacity: number;
	specStrength: number;
	sheenMax: number;
	gridColor: THREE.Color;
	gridBaseAlpha: number;
	contourColor: THREE.Color;
	contourBaseAlpha: number;
	auraInner: THREE.Color;
	auraMid: THREE.Color;
	auraStrength: number;
}

function getTerrainPalette(isDark: boolean): TerrainPalette {
	if (isDark) {
		return {
			valley: new THREE.Color("#15181f"),
			mid: new THREE.Color("#1e232c"),
			ridge: new THREE.Color("#2b313e"),
			highlight: new THREE.Color("#434b5c"),
			sheen: new THREE.Color("#bfb3a2"),
			baseOpacity: 0.92,
			specStrength: 0.26,
			sheenMax: 0.11,
			gridColor: new THREE.Color("#e6eaf2"),
			gridBaseAlpha: 0.075,
			contourColor: new THREE.Color("#bfb3a2"),
			contourBaseAlpha: 0.13,
			auraInner: new THREE.Color("#87a5c2"),
			auraMid: new THREE.Color("#bfb3a2"),
			auraStrength: 0.085,
		};
	}

	return {
		valley: new THREE.Color("#dce0e8"),
		mid: new THREE.Color("#e6e9ef"),
		ridge: new THREE.Color("#fafbfd"),
		highlight: new THREE.Color("#fdfdfe"),
		sheen: new THREE.Color("#9c8f7e"),
		baseOpacity: 0.92,
		specStrength: 0.22,
		sheenMax: 0.08,
		gridColor: new THREE.Color("#2c3240"),
		gridBaseAlpha: 0.1,
		contourColor: new THREE.Color("#323846"),
		contourBaseAlpha: 0.14,
		auraInner: new THREE.Color("#627d98"),
		auraMid: new THREE.Color("#9c8f7e"),
		auraStrength: 0.08,
	};
}

/**
 * 构建径向无边羽化莫兰迪丝绸曲面（ShaderMaterial）：
 * - 依据径向距离 smoothstep 消融至 alpha = 0，彻底消除方形边界
 * - 结合实时法线漫反射 + 微弱丝绸山脊高光，浅色极清透月雾霜白，深色深邃墨曜丝绒
 */
function createSilkSurface(palette: TerrainPalette, segments = 96) {
	const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segments, segments);
	geometry.rotateX(-Math.PI / 2);

	const posAttr = geometry.getAttribute("position");
	const count = posAttr.count;
	const baseHeights = new Float32Array(count);
	const radials = new Float32Array(count);
	const staticSlopes = new Float32Array(count * 2);
	const eps = 0.04;

	for (let i = 0; i < count; i++) {
		const x = posAttr.getX(i);
		const z = posAttr.getZ(i);
		const h = sampleStaticPeakHeight(x, z);
		const hx = sampleStaticPeakHeight(x + eps, z);
		const hz = sampleStaticPeakHeight(x, z + eps);

		posAttr.setY(i, h);
		baseHeights[i] = h;
		radials[i] = Math.hypot(x, z) / TERRAIN_HALF;
		staticSlopes[i * 2] = (hx - h) / eps;
		staticSlopes[i * 2 + 1] = (hz - h) / eps;
	}

	geometry.setAttribute("aBaseHeight", new THREE.BufferAttribute(baseHeights, 1));
	geometry.setAttribute("aRadial", new THREE.BufferAttribute(radials, 1));
	geometry.setAttribute("aStaticSlope", new THREE.BufferAttribute(staticSlopes, 2));

	const uniforms = {
		uTime: { value: 0 },
		uReliefScale: { value: 1 },
		uTerrainHalf: { value: TERRAIN_HALF },
		uValleyColor: { value: palette.valley.clone() },
		uMidColor: { value: palette.mid.clone() },
		uRidgeColor: { value: palette.ridge.clone() },
		uHighlightColor: { value: palette.highlight.clone() },
		uSheenColor: { value: palette.sheen.clone() },
		uBaseOpacity: { value: palette.baseOpacity },
		uSpecStrength: { value: palette.specStrength },
		uSheenMax: { value: palette.sheenMax },
	};

	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: true,
		side: THREE.FrontSide,
		uniforms,
		vertexShader: /* glsl */ `
			attribute float aBaseHeight;
			attribute float aRadial;
			attribute vec2 aStaticSlope;

			uniform float uTime;
			uniform float uReliefScale;
			uniform float uTerrainHalf;

			varying float vRadial;
			varying float vHeight;
			varying vec3 vWorldNormal;
			varying vec3 vWorldPos;

			${GLSL_SILK_WAVE}

			void main() {
				vec2 xz = position.xz;
				float waveC = sampleSilkWave(xz, uTime, uReliefScale);
				float finalY = aBaseHeight * uReliefScale + waveC;

				float eps = 0.05;
				float waveX = sampleSilkWave(xz + vec2(eps, 0.0), uTime, uReliefScale);
				float waveZ = sampleSilkWave(xz + vec2(0.0, eps), uTime, uReliefScale);
				float dydx = aStaticSlope.x * uReliefScale + (waveX - waveC) / eps;
				float dydz = aStaticSlope.y * uReliefScale + (waveZ - waveC) / eps;
				vec3 localNormal = normalize(vec3(-dydx, 1.0, -dydz));

				vec3 displaced = vec3(xz.x, finalY, xz.y);
				vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);

				vRadial = aRadial;
				vHeight = finalY;
				vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
				vWorldPos = worldPosition.xyz;

				gl_Position = projectionMatrix * viewMatrix * worldPosition;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uValleyColor;
			uniform vec3 uMidColor;
			uniform vec3 uRidgeColor;
			uniform vec3 uHighlightColor;
			uniform vec3 uSheenColor;
			uniform float uBaseOpacity;
			uniform float uSpecStrength;
			uniform float uSheenMax;

			varying float vRadial;
			varying float vHeight;
			varying vec3 vWorldNormal;
			varying vec3 vWorldPos;

			void main() {
				float edgeAlpha = 1.0 - smoothstep(0.54, 0.96, vRadial);
				if (edgeAlpha < 0.004) discard;

				vec3 N = normalize(vWorldNormal);
				vec3 L = normalize(vec3(-0.46, 0.80, 0.42));
				vec3 V = normalize(cameraPosition - vWorldPos);
				vec3 H = normalize(L + V);

				float ndl = clamp(dot(N, L), 0.0, 1.0);
				float heightNorm = clamp(vHeight / 1.48, 0.0, 1.0);

				// 清透丝绸漫反射阶梯（平缓山谷保持通透月雾，山脊盈润泛光）
				float shade = clamp(ndl * 0.56 + heightNorm * 0.50 + 0.24, 0.0, 1.0);
				vec3 baseCol = shade < 0.5
					? mix(uValleyColor, uMidColor, shade / 0.5)
					: mix(uMidColor, uRidgeColor, (shade - 0.5) / 0.5);

				// 山脊微弱高光 + 极克制燕麦铂银掠光
				float spec = pow(max(dot(N, H), 0.0), 26.0) * uSpecStrength * (0.45 + heightNorm * 0.55);
				baseCol = mix(baseCol, uHighlightColor, clamp(spec, 0.0, 0.45));

				float sheenMix = clamp((heightNorm - 0.42) * 0.22, 0.0, uSheenMax);
				baseCol = mix(baseCol, uSheenColor, sheenMix);

				float alpha = edgeAlpha * (uBaseOpacity * (0.90 + heightNorm * 0.10));
				gl_FragColor = vec4(baseCol, clamp(alpha, 0.0, 0.96));
			}
		`,
	});

	const mesh = new THREE.Mesh(geometry, material);
	mesh.renderOrder = 1;
	return { mesh, uniforms };
}

/**
 * 构建 32×32 精密经纬丝绸细网格（1:1 复刻设计原型 GRID_N = 32）：
 * 每条经/纬线沿曲面 64 段细分平滑贴合，外圈径向羽化消融至透明，山脊处清晰细腻。
 */
function createSilkGridLines(palette: TerrainPalette, divisions = SILK_GRID_DIVISIONS, subdivisions = 64) {
	const positions: number[] = [];
	const radials: number[] = [];
	const baseHeights: number[] = [];

	const lineStep = TERRAIN_SIZE / divisions;
	const segStep = TERRAIN_SIZE / subdivisions;

	const pushVertex = (x: number, z: number) => {
		const h = sampleStaticPeakHeight(x, z);
		positions.push(x, h, z);
		radials.push(Math.hypot(x, z) / TERRAIN_HALF);
		baseHeights.push(h);
	};

	// 33 条纬线（沿 X 方向延展）
	for (let iz = 0; iz <= divisions; iz++) {
		const z = -TERRAIN_HALF + iz * lineStep;
		for (let s = 0; s < subdivisions; s++) {
			const x0 = -TERRAIN_HALF + s * segStep;
			const x1 = x0 + segStep;
			pushVertex(x0, z);
			pushVertex(x1, z);
		}
	}

	// 33 条经线（沿 Z 方向延展）
	for (let ix = 0; ix <= divisions; ix++) {
		const x = -TERRAIN_HALF + ix * lineStep;
		for (let s = 0; s < subdivisions; s++) {
			const z0 = -TERRAIN_HALF + s * segStep;
			const z1 = z0 + segStep;
			pushVertex(x, z0);
			pushVertex(x, z1);
		}
	}

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute("aRadial", new THREE.Float32BufferAttribute(radials, 1));
	geometry.setAttribute("aBaseHeight", new THREE.Float32BufferAttribute(baseHeights, 1));

	const uniforms = {
		uTime: { value: 0 },
		uReliefScale: { value: 1 },
		uTerrainHalf: { value: TERRAIN_HALF },
		uColor: { value: palette.gridColor.clone() },
		uBaseAlpha: { value: palette.gridBaseAlpha },
	};

	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			attribute float aRadial;
			attribute float aBaseHeight;

			uniform float uTime;
			uniform float uReliefScale;
			uniform float uTerrainHalf;

			varying float vRadial;
			varying float vHeight;

			${GLSL_SILK_WAVE}

			void main() {
				vec2 xz = position.xz;
				float y = aBaseHeight * uReliefScale + sampleSilkWave(xz, uTime, uReliefScale) + 0.009;
				vRadial = aRadial;
				vHeight = y;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(xz.x, y, xz.y, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uBaseAlpha;

			varying float vRadial;
			varying float vHeight;

			void main() {
				float edgeAlpha = 1.0 - smoothstep(0.50, 0.94, vRadial);
				if (edgeAlpha < 0.003) discard;

				float ridgeBoost = clamp(vHeight * 0.145, 0.0, 0.19);
				float alpha = edgeAlpha * (uBaseAlpha + ridgeBoost);
				gl_FragColor = vec4(uColor, alpha);
			}
		`,
	});

	const lines = new THREE.LineSegments(geometry, material);
	lines.renderOrder = 2;
	return { lines, uniforms };
}

/**
 * 构建稀疏清雅 6 阶柔墨等高线（Marching-Squares 精准插值 + 径向羽化消融）
 */
function createContourLines(palette: TerrainPalette, segments = 72) {
	const positions: number[] = [];
	const radials: number[] = [];
	const levelRatios: number[] = [];

	const step = TERRAIN_SIZE / segments;
	const stride = segments + 1;
	const gridY = new Float32Array(stride * stride);

	for (let iz = 0; iz <= segments; iz++) {
		const z = -TERRAIN_HALF + iz * step;
		for (let ix = 0; ix <= segments; ix++) {
			const x = -TERRAIN_HALF + ix * step;
			gridY[iz * stride + ix] = sampleStaticPeakHeight(x, z);
		}
	}

	const maxIndex = Math.max(1, CONTOUR_LEVELS.length - 1);

	CONTOUR_LEVELS.forEach((lv, li) => {
		const ratio = li / maxIndex;
		for (let iz = 0; iz < segments; iz++) {
			const z0 = -TERRAIN_HALF + iz * step;
			const z1 = z0 + step;
			for (let ix = 0; ix < segments; ix++) {
				const x0 = -TERRAIN_HALF + ix * step;
				const x1 = x0 + step;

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
					const [p0x, p0z] = pts[0];
					const [p1x, p1z] = pts[1];
					positions.push(p0x, lv, p0z, p1x, lv, p1z);
					radials.push(Math.hypot(p0x, p0z) / TERRAIN_HALF, Math.hypot(p1x, p1z) / TERRAIN_HALF);
					levelRatios.push(ratio, ratio);
				}
			}
		}
	});

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute("aRadial", new THREE.Float32BufferAttribute(radials, 1));
	geometry.setAttribute("aLevelRatio", new THREE.Float32BufferAttribute(levelRatios, 1));

	const uniforms = {
		uTime: { value: 0 },
		uReliefScale: { value: 1 },
		uTerrainHalf: { value: TERRAIN_HALF },
		uColor: { value: palette.contourColor.clone() },
		uBaseAlpha: { value: palette.contourBaseAlpha },
	};

	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			attribute float aRadial;
			attribute float aLevelRatio;

			uniform float uTime;
			uniform float uReliefScale;
			uniform float uTerrainHalf;

			varying float vRadial;
			varying float vLevelRatio;

			${GLSL_SILK_WAVE}

			void main() {
				vec2 xz = position.xz;
				float y = position.y * uReliefScale + sampleSilkWave(xz, uTime, uReliefScale) + 0.016;
				vRadial = aRadial;
				vLevelRatio = aLevelRatio;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(xz.x, y, xz.y, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uBaseAlpha;

			varying float vRadial;
			varying float vLevelRatio;

			void main() {
				float edgeAlpha = 1.0 - smoothstep(0.56, 0.95, vRadial);
				if (edgeAlpha < 0.003) discard;

				float alpha = edgeAlpha * (uBaseAlpha + vLevelRatio * 0.21);
				gl_FragColor = vec4(uColor, alpha);
			}
		`,
	});

	const lines = new THREE.LineSegments(geometry, material);
	lines.renderOrder = 3;
	return { lines, uniforms };
}

/**
 * 底座极淡莫兰迪空间环境晕影（呼应设计原型中央柔光承托，外缘完全羽化透明）
 */
function createStageBaseAura(palette: TerrainPalette) {
	const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE * 1.24, TERRAIN_SIZE * 1.24, 1, 1);
	geometry.rotateX(-Math.PI / 2);

	const uniforms = {
		uInnerColor: { value: palette.auraInner.clone() },
		uMidColor: { value: palette.auraMid.clone() },
		uStrength: { value: palette.auraStrength },
	};

	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uInnerColor;
			uniform vec3 uMidColor;
			uniform float uStrength;

			varying vec2 vUv;

			void main() {
				float r = length((vUv - 0.5) * 2.0);
				if (r >= 1.0) discard;
				float innerW = 1.0 - smoothstep(0.04, 0.65, r);
				float midW = (1.0 - smoothstep(0.18, 0.98, r)) * 0.5;
				vec3 col = mix(uMidColor, uInnerColor, innerW / max(0.001, innerW + midW));
				float alpha = (innerW * 0.72 + midW * 0.45) * uStrength;
				gl_FragColor = vec4(col, alpha);
			}
		`,
	});

	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.y = -0.14;
	mesh.renderOrder = 0;
	return { mesh, uniforms };
}

/**
 * 构建完整无边羽化丝绸山峦组合：底座柔晕 + 半透明羽化丝绸曲面 + 32×32 经纬丝绸细网格 + 6 阶柔墨等高线
 */
export function createReliefTerrain(initialDark: boolean): ReliefTerrainBundle {
	const palette = getTerrainPalette(initialDark);
	const group = new THREE.Group();

	const baseAura = createStageBaseAura(palette);
	const silkSurface = createSilkSurface(palette);
	const silkGrid = createSilkGridLines(palette);
	const contours = createContourLines(palette);

	group.add(baseAura.mesh, silkSurface.mesh, silkGrid.lines, contours.lines);

	return {
		group,
		update(time, reliefScale) {
			silkSurface.uniforms.uTime.value = time;
			silkSurface.uniforms.uReliefScale.value = reliefScale;
			silkGrid.uniforms.uTime.value = time;
			silkGrid.uniforms.uReliefScale.value = reliefScale;
			contours.uniforms.uTime.value = time;
			contours.uniforms.uReliefScale.value = reliefScale;
		},
		setTheme(isDark) {
			const next = getTerrainPalette(isDark);

			silkSurface.uniforms.uValleyColor.value.copy(next.valley);
			silkSurface.uniforms.uMidColor.value.copy(next.mid);
			silkSurface.uniforms.uRidgeColor.value.copy(next.ridge);
			silkSurface.uniforms.uHighlightColor.value.copy(next.highlight);
			silkSurface.uniforms.uSheenColor.value.copy(next.sheen);
			silkSurface.uniforms.uBaseOpacity.value = next.baseOpacity;
			silkSurface.uniforms.uSpecStrength.value = next.specStrength;
			silkSurface.uniforms.uSheenMax.value = next.sheenMax;

			silkGrid.uniforms.uColor.value.copy(next.gridColor);
			silkGrid.uniforms.uBaseAlpha.value = next.gridBaseAlpha;

			contours.uniforms.uColor.value.copy(next.contourColor);
			contours.uniforms.uBaseAlpha.value = next.contourBaseAlpha;

			baseAura.uniforms.uInnerColor.value.copy(next.auraInner);
			baseAura.uniforms.uMidColor.value.copy(next.auraMid);
			baseAura.uniforms.uStrength.value = next.auraStrength;
		},
		setShowContours(visible) {
			contours.lines.visible = visible;
		},
		dispose() {
			baseAura.mesh.geometry.dispose();
			baseAura.mesh.material.dispose();
			silkSurface.mesh.geometry.dispose();
			silkSurface.mesh.material.dispose();
			silkGrid.lines.geometry.dispose();
			silkGrid.lines.material.dispose();
			contours.lines.geometry.dispose();
			contours.lines.material.dispose();
		},
	};
}
