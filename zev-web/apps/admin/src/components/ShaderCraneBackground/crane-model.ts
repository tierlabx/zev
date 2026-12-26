import * as THREE from "three";
import type { CraneModelHandle } from "./crane-types";

/** 确定性伪随机生成器，保证每次加载宣纸羽丝肌理一致 */
function createSeededRandom(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 0xffffffff;
	};
}

/** 放样截面站定义（沿曲线变化椭圆横截面与顶点色） */
interface LoftStation {
	pos: THREE.Vector3;
	rx: number;
	rz: number;
	color: THREE.Color;
}

/**
 * 沿给定 3D 截面站序列构建流线型椭圆放样几何体（平行输运避免折弯扭曲）。
 */
function createTaperedLoftGeometry(stations: readonly LoftStation[], radialSegments = 18): THREE.BufferGeometry {
	const count = stations.length;
	const stride = radialSegments + 1;
	const positions = new Float32Array(count * stride * 3);
	const colors = new Float32Array(count * stride * 3);
	const uvs = new Float32Array(count * stride * 2);
	const indices: number[] = [];

	const tangent = new THREE.Vector3();
	const prevTangent = new THREE.Vector3();
	const normal = new THREE.Vector3();
	const binormal = new THREE.Vector3();
	const upRef = new THREE.Vector3(0, 1, 0);
	const rotQuat = new THREE.Quaternion();
	const point = new THREE.Vector3();

	for (let i = 0; i < count; i++) {
		const cur = stations[i];
		if (i === 0) {
			tangent.subVectors(stations[1].pos, cur.pos).normalize();
			if (Math.abs(tangent.dot(upRef)) > 0.92) {
				upRef.set(0, 0, 1);
			}
			binormal.crossVectors(tangent, upRef).normalize();
			normal.crossVectors(binormal, tangent).normalize();
		} else {
			prevTangent.copy(tangent);
			if (i < count - 1) {
				tangent.subVectors(stations[i + 1].pos, stations[i - 1].pos).normalize();
			} else {
				tangent.subVectors(cur.pos, stations[i - 1].pos).normalize();
			}
			rotQuat.setFromUnitVectors(prevTangent, tangent);
			normal.applyQuaternion(rotQuat).normalize();
			binormal.crossVectors(tangent, normal).normalize();
		}

		const v = i / Math.max(1, count - 1);
		for (let j = 0; j < stride; j++) {
			const u = j / radialSegments;
			const theta = u * Math.PI * 2;
			const cosT = Math.cos(theta);
			const sinT = Math.sin(theta);

			point
				.copy(cur.pos)
				.addScaledVector(normal, cosT * cur.rx)
				.addScaledVector(binormal, sinT * cur.rz);
			const idx = i * stride + j;
			positions[idx * 3] = point.x;
			positions[idx * 3 + 1] = point.y;
			positions[idx * 3 + 2] = point.z;

			colors[idx * 3] = cur.color.r;
			colors[idx * 3 + 1] = cur.color.g;
			colors[idx * 3 + 2] = cur.color.b;

			uvs[idx * 2] = u;
			uvs[idx * 2 + 1] = v;

			if (i < count - 1 && j < radialSegments) {
				const a = idx;
				const b = idx + 1;
				const c = idx + stride;
				const d = c + 1;
				indices.push(a, c, b, b, c, d);
			}
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
	geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
	geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}

interface FeatherGeometryOptions {
	length: number;
	width: number;
	bowZ: number;
	baseColorHex: string;
	tipColorHex: string;
	/** 颜色开始向梢部过渡的比例 */
	tipStartRatio?: number;
	/** 羽根宽度比例（防止多片重叠时出现细颈空隙） */
	baseWidthRatio?: number;
	/** 羽尖圆润指数（越大越圆钝厚实，越小越修长尖锐） */
	tipRoundness?: number;
	/** 沿羽轴轻微弯曲偏移（+Y 为前弯，-Y 为后掠） */
	sweepY?: number;
}

/**
 * 构建单根弧面羽毛片（XY 平面内展宽，+X 为羽尖方向，Z 为微弧厚度），
 * 支持圆钝次级飞羽与修长微弯初级飞羽两种解剖形态。
 */
function createSculptedFeatherGeometry(opts: FeatherGeometryOptions): THREE.BufferGeometry {
	const {
		length,
		width,
		bowZ,
		baseColorHex,
		tipColorHex,
		tipStartRatio = 0.62,
		baseWidthRatio = 0.72,
		tipRoundness = 0.55,
		sweepY = 0,
	} = opts;
	const segsL = 12;
	const segsW = 4;
	const cols = segsW + 1;
	const positions: number[] = [];
	const colors: number[] = [];
	const uvs: number[] = [];
	const indices: number[] = [];

	const baseColor = new THREE.Color(baseColorHex);
	const tipColor = new THREE.Color(tipColorHex);
	const mixColor = new THREE.Color();

	for (let i = 0; i <= segsL; i++) {
		const t = i / segsL;
		// 根部饱满，中段平稳，梢部按 tipRoundness 圆润或修长收锋
		const endCap = Math.max(0, 1 - t ** (1.0 + tipRoundness * 2.2)) ** 0.55;
		const widthFactor = THREE.MathUtils.lerp(baseWidthRatio, 1.0, Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5));
		const halfW = width * 0.5 * widthFactor * endCap;
		const archZ = Math.sin(t * Math.PI) * bowZ;
		const bendY = t * t * sweepY;
		const colorT = THREE.MathUtils.smoothstep(t, tipStartRatio, Math.min(0.99, tipStartRatio + 0.28));
		mixColor.copy(baseColor).lerp(tipColor, colorT);

		for (let j = 0; j <= segsW; j++) {
			const s = j / segsW;
			const yOffset = (s - 0.5) * 2 * halfW + bendY;
			// 中轴微隆模拟羽轴立体感
			const ridgeZ = (1 - Math.abs(s - 0.5) * 2) * width * 0.065 * (1 - t * 0.4);
			positions.push(t * length, yOffset, archZ + ridgeZ);
			colors.push(mixColor.r, mixColor.g, mixColor.b);
			uvs.push(s, t);
		}
	}

	for (let i = 0; i < segsL; i++) {
		for (let j = 0; j < segsW; j++) {
			const a = i * cols + j;
			const b = a + 1;
			const c = a + cols;
			const d = c + 1;
			indices.push(a, b, c, b, d, c);
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
	geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	return geo;
}

/**
 * 构建单个丹顶鹤雕塑翅膀。
 * 局部坐标（无镜像翻面）：
 *   - 原点为肩关节
 *   - +Y 为翼展伸展方向（从肩到腕再到翼梢）
 *   - -X 为前缘（朝向鹤首方向）
 *   - +X 为后缘（朝向尾羽方向）
 *   - +Z 为面向镜头侧
 */
function buildSculptedWing(
	side: "near" | "far",
	whiteMat: THREE.MeshStandardMaterial,
	covertMat: THREE.MeshStandardMaterial,
	inkMat: THREE.MeshStandardMaterial,
	disposables: { geos: THREE.BufferGeometry[] },
): { root: THREE.Group; outerPivot: THREE.Group } {
	const isNear = side === "near";
	const zSign = isNear ? 1 : -1;
	const root = new THREE.Group();
	root.name = `crane-wing-${isNear ? "l" : "r"}`;

	// 1. 修长前缘翼臂放样体（提供肩→腕的真实圆润厚度，告别薄纸片）
	const armGeo = createTaperedLoftGeometry(
		[
			{ pos: new THREE.Vector3(-0.08, 0.0, 0.04 * zSign), rx: 0.14, rz: 0.12, color: new THREE.Color("#f5f3ee") },
			{ pos: new THREE.Vector3(-0.18, 0.52, 0.05 * zSign), rx: 0.12, rz: 0.1, color: new THREE.Color("#f8f6f2") },
			{ pos: new THREE.Vector3(-0.22, 1.04, 0.04 * zSign), rx: 0.095, rz: 0.08, color: new THREE.Color("#f9f7f3") },
			{ pos: new THREE.Vector3(-0.14, 1.5, 0.02 * zSign), rx: 0.068, rz: 0.056, color: new THREE.Color("#f3f0ea") },
		],
		12,
	);
	disposables.geos.push(armGeo);
	root.add(new THREE.Mesh(armGeo, whiteMat));

	// 2. 流线型白色内翼主面（前缘略直、后缘从肩宽平滑收窄至腕部，非圆盾）
	const segsU = 10;
	const segsV = 12;
	const iwPos: number[] = [];
	const iwCol: number[] = [];
	const iwUv: number[] = [];
	const iwIdx: number[] = [];
	for (let j = 0; j <= segsV; j++) {
		const v = j / segsV;
		const y = v * 1.54;
		// 前缘随手臂微微向左弧凸，后缘宽厚连贯并向腕部自然收窄
		const leadX = -0.1 - Math.sin(v * Math.PI * 0.85) * 0.14;
		const trailX = 0.58 * (1 - v * 0.36) + Math.sin(v * Math.PI) * 0.08;
		const bowZ = zSign * Math.sin(v * Math.PI) * 0.07;
		for (let i = 0; i <= segsU; i++) {
			const u = i / segsU;
			const x = THREE.MathUtils.lerp(leadX, trailX, u);
			const camberZ = zSign * Math.sin(u * Math.PI) * 0.065 * (1 - v * 0.3);
			iwPos.push(x, y, bowZ + camberZ);
			// 前缘雪白明亮，靠近后缘覆羽区柔和过渡到冷宣纸灰白
			const shade = 0.99 - u * 0.11;
			iwCol.push(shade, shade * 0.995, shade * 0.985);
			iwUv.push(u, v);
		}
	}
	const iwCols = segsU + 1;
	for (let j = 0; j < segsV; j++) {
		for (let i = 0; i < segsU; i++) {
			const a = j * iwCols + i;
			const b = a + 1;
			const c = a + iwCols;
			const d = c + 1;
			iwIdx.push(a, c, b, b, c, d);
		}
	}
	const innerGeo = new THREE.BufferGeometry();
	innerGeo.setAttribute("position", new THREE.Float32BufferAttribute(iwPos, 3));
	innerGeo.setAttribute("color", new THREE.Float32BufferAttribute(iwCol, 3));
	innerGeo.setAttribute("uv", new THREE.Float32BufferAttribute(iwUv, 2));
	innerGeo.setIndex(iwIdx);
	innerGeo.computeVertexNormals();
	disposables.geos.push(innerGeo);
	root.add(new THREE.Mesh(innerGeo, whiteMat));

	// 3. 白色大覆羽叠层（在黑色次级飞羽根部形成柔美水墨羽阶层次）
	const covertGeo = createSculptedFeatherGeometry({
		length: 0.62,
		width: 0.28,
		bowZ: 0.025 * zSign,
		baseColorHex: "#f7f5f0",
		tipColorHex: "#cfc9be",
		tipStartRatio: 0.72,
		baseWidthRatio: 0.85,
		tipRoundness: 0.9,
	});
	disposables.geos.push(covertGeo);
	for (let i = 0; i < 8; i++) {
		const t = i / 7;
		const f = new THREE.Mesh(covertGeo, covertMat);
		const anchorX = 0.04 + (1 - t) * 0.14;
		f.position.set(anchorX, 0.14 + t * 1.24, zSign * (0.045 + i * 0.004));
		f.rotation.z = -0.22 - t * 0.18;
		f.scale.set(0.95 - t * 0.18, 1, 1);
		root.add(f);
	}

	// 4. 墨黑次级飞羽带（11 根宽而圆钝的黑羽紧密叠瓦排列，绝不尖锐成刺）
	const secGeo = createSculptedFeatherGeometry({
		length: 0.82,
		width: 0.34,
		bowZ: 0.022 * zSign,
		baseColorHex: "#1c2222",
		tipColorHex: "#0f1414",
		tipStartRatio: 0.35,
		baseWidthRatio: 0.92,
		tipRoundness: 1.05,
		sweepY: -0.04,
	});
	disposables.geos.push(secGeo);
	for (let i = 0; i < 11; i++) {
		const t = i / 10;
		const f = new THREE.Mesh(secGeo, inkMat);
		// 根部深深埋在白色大覆羽之下，外露连续厚实的墨黑后缘裙带
		f.position.set(0.32 - t * 0.1, 0.06 + t * 1.38, zSign * (-0.015 - i * 0.003));
		f.rotation.z = -0.18 - t * 0.16;
		const lenScale = 0.88 + Math.sin(t * Math.PI) * 0.24;
		f.scale.set(lenScale, 1, 1);
		root.add(f);
	}

	// 5. 外翼腕关节 + 9 根修长优雅的白色初级飞羽（顺前缘自然展开，梢部轻盈分指）
	const outerPivot = new THREE.Group();
	outerPivot.name = `${root.name}-outer`;
	outerPivot.position.set(-0.1, 1.44, 0.02 * zSign);
	root.add(outerPivot);

	const primWhiteGeo = createSculptedFeatherGeometry({
		length: 1.56,
		width: 0.23,
		bowZ: 0.05 * zSign,
		baseColorHex: "#fbf9f4",
		tipColorHex: "#d6d1c6",
		tipStartRatio: 0.78,
		baseWidthRatio: 0.82,
		tipRoundness: 0.34,
		sweepY: -0.08,
	});
	const primTipInkGeo = createSculptedFeatherGeometry({
		length: 1.24,
		width: 0.25,
		bowZ: 0.035 * zSign,
		baseColorHex: "#f4f1ea",
		tipColorHex: "#202727",
		tipStartRatio: 0.68,
		baseWidthRatio: 0.88,
		tipRoundness: 0.58,
		sweepY: -0.06,
	});
	disposables.geos.push(primWhiteGeo, primTipInkGeo);

	for (let i = 0; i < 9; i++) {
		const t = i / 8;
		const isInner = i >= 6;
		const f = new THREE.Mesh(isInner ? primTipInkGeo : primWhiteGeo, whiteMat);
		// 从腕关节前缘向后缘微弧排布，形成顺畅完整的鸟翼轮廓
		f.position.set(-0.04 + t * 0.34, t * 0.02 - i * 0.022, zSign * (0.03 - i * 0.005));
		// 最外根顺前缘指向远方 (1.42 rad)，依次平滑后掠，避免放射炸开
		f.rotation.z = 1.42 - t * 1.18;
		const lenScale = i < 2 ? 0.96 + i * 0.08 : 1.04 - (t - 0.16) * 0.42;
		f.scale.set(Math.max(0.62, lenScale), 1, 1);
		outerPivot.add(f);
	}

	return { root, outerPivot };
}

/** 程序化细腻宣纸羽纹 CanvasTexture */
function createPlumageCanvasTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 256;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#f9f7f2";
		ctx.fillRect(0, 0, 256, 256);

		const rand = createSeededRandom(202607);
		// 细腻斜向羽枝笔触
		ctx.strokeStyle = "rgba(38, 48, 48, 0.085)";
		ctx.lineWidth = 1;
		for (let i = 0; i < 190; i++) {
			const x = rand() * 256;
			const y = rand() * 256;
			const len = 18 + rand() * 42;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + (rand() - 0.5) * 14, y + len);
			ctx.stroke();
		}
		// 宣纸微粒噪点
		for (let i = 0; i < 550; i++) {
			const alpha = 0.012 + rand() * 0.025;
			ctx.fillStyle = rand() > 0.45 ? `rgba(255,255,255,${alpha})` : `rgba(24,34,34,${alpha})`;
			ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	return tex;
}

/** 为材质注入极细工笔水墨轮廓暗边 + 极克制微暖边缘光（保持雪白玉润，绝不发粉） */
function attachInkRimShader(mat: THREE.MeshStandardMaterial, rimColorHex: string, rimStrength: number): void {
	const rimColor = new THREE.Color(rimColorHex);
	mat.onBeforeCompile = (shader) => {
		shader.uniforms.uInkRimColor = { value: rimColor };
		shader.uniforms.uInkRimStrength = { value: rimStrength };
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
				uniform vec3 uInkRimColor;
				uniform float uInkRimStrength;`,
			)
			.replace(
				"#include <dithering_fragment>",
				`vec3 vDir = normalize(vViewPosition);
				float fres = pow(1.0 - max(dot(normalize(vNormal), vDir), 0.0), 3.0);
				float inkEdge = smoothstep(0.68, 0.92, fres) * 0.42;
				gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.06, 0.08, 0.08), inkEdge);
				gl_FragColor.rgb += uInkRimColor * fres * uInkRimStrength;
				#include <dithering_fragment>`,
			);
	};
}

/**
 * 单图程序化重建丹顶玄鹤 3D 模型工厂（严格对齐 widescreen/crane-ink.webp 屏幕正向坐标）：
 * 局部坐标：鹤首朝 -X（左），鹤尾朝 +X（右），背朝 +Y（上），+Z 正对镜头。
 */
export function createRedCrownedCraneModel(): CraneModelHandle {
	const disposables: {
		geos: THREE.BufferGeometry[];
		mats: THREE.Material[];
		texs: THREE.Texture[];
	} = { geos: [], mats: [], texs: [] };

	const root = new THREE.Group();
	root.name = "crane-root";
	const parts: Record<string, THREE.Object3D> = { "crane-root": root };

	const plumageTex = createPlumageCanvasTexture();
	disposables.texs.push(plumageTex);

	const bodyMat = new THREE.MeshStandardMaterial({
		color: 0xffffff,
		vertexColors: true,
		map: plumageTex,
		emissive: 0x2a2d2b,
		emissiveIntensity: 0.34,
		roughness: 0.78,
		metalness: 0.01,
	});
	attachInkRimShader(bodyMat, "#ffd5c4", 0.09);

	const featherWhiteMat = new THREE.MeshStandardMaterial({
		color: 0xffffff,
		vertexColors: true,
		map: plumageTex,
		emissive: 0x303331,
		emissiveIntensity: 0.38,
		roughness: 0.74,
		metalness: 0.01,
		side: THREE.DoubleSide,
	});
	attachInkRimShader(featherWhiteMat, "#ffd8c8", 0.1);

	const covertWhiteMat = new THREE.MeshStandardMaterial({
		color: 0xffffff,
		vertexColors: true,
		map: plumageTex,
		emissive: 0x242826,
		emissiveIntensity: 0.28,
		roughness: 0.8,
		metalness: 0.01,
		side: THREE.DoubleSide,
	});
	attachInkRimShader(covertWhiteMat, "#c9d4d0", 0.06);

	const featherInkMat = new THREE.MeshStandardMaterial({
		color: 0x151a1a,
		roughness: 0.72,
		metalness: 0.04,
		side: THREE.DoubleSide,
	});
	attachInkRimShader(featherInkMat, "#e25840", 0.1);

	const crownMat = new THREE.MeshStandardMaterial({
		color: 0xe6291e,
		emissive: 0x9a130b,
		emissiveIntensity: 0.65,
		roughness: 0.48,
		metalness: 0.04,
	});

	const beakMat = new THREE.MeshStandardMaterial({
		color: 0xc5bfa3,
		emissive: 0x27261f,
		emissiveIntensity: 0.3,
		roughness: 0.44,
		metalness: 0.08,
	});

	const legMat = new THREE.MeshStandardMaterial({
		color: 0x161a1a,
		roughness: 0.56,
		metalness: 0.12,
	});

	const eyeMat = new THREE.MeshStandardMaterial({
		color: 0x0a0d0d,
		roughness: 0.12,
		metalness: 0.24,
	});

	disposables.mats.push(bodyMat, featherWhiteMat, covertWhiteMat, featherInkMat, crownMat, beakMat, legMat, eyeMat);

	const whiteCol = new THREE.Color("#faf8f3");
	const softWhiteCol = new THREE.Color("#e8e4da");
	const inkCol = new THREE.Color("#151a1a");

	// 1. 修长优雅的流线白鹤躯干（右侧尾部 → 中腹饱满 → 左侧前胸微昂）
	const torsoGeo = createTaperedLoftGeometry(
		[
			{ pos: new THREE.Vector3(0.92, -0.02, 0), rx: 0.095, rz: 0.1, color: softWhiteCol },
			{ pos: new THREE.Vector3(0.56, -0.14, 0), rx: 0.21, rz: 0.21, color: whiteCol },
			{ pos: new THREE.Vector3(0.08, -0.24, 0), rx: 0.32, rz: 0.28, color: whiteCol },
			{ pos: new THREE.Vector3(-0.38, -0.16, 0), rx: 0.29, rz: 0.25, color: whiteCol },
			{ pos: new THREE.Vector3(-0.74, 0.02, 0), rx: 0.19, rz: 0.17, color: whiteCol },
			{ pos: new THREE.Vector3(-0.98, 0.14, 0), rx: 0.12, rz: 0.11, color: whiteCol },
		],
		20,
	);
	disposables.geos.push(torsoGeo);
	const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
	torsoMesh.name = "crane-torso";
	root.add(torsoMesh);
	parts["crane-torso"] = torsoMesh;

	// 2. 柔美 S 形修长鹤颈（白胸 → 略沉再优雅昂首 → 墨黑喉颈）
	const neckPivot = new THREE.Group();
	neckPivot.name = "crane-neck";
	neckPivot.position.set(-0.84, 0.08, 0);
	root.add(neckPivot);
	parts["crane-neck"] = neckPivot;

	const neckGeo = createTaperedLoftGeometry(
		[
			{ pos: new THREE.Vector3(0.0, 0.0, 0), rx: 0.135, rz: 0.115, color: whiteCol },
			{ pos: new THREE.Vector3(-0.3, -0.05, 0), rx: 0.095, rz: 0.086, color: softWhiteCol },
			{ pos: new THREE.Vector3(-0.6, 0.09, 0), rx: 0.074, rz: 0.068, color: inkCol },
			{ pos: new THREE.Vector3(-0.9, 0.32, 0), rx: 0.068, rz: 0.064, color: inkCol },
			{ pos: new THREE.Vector3(-1.14, 0.48, 0), rx: 0.078, rz: 0.074, color: inkCol },
		],
		16,
	);
	disposables.geos.push(neckGeo);
	neckPivot.add(new THREE.Mesh(neckGeo, bodyMat));

	// 3. 头部 + 醒目朱砂丹顶冠 + 白颊羽斑 + 尖锐淡青灰长喙（朝 -X）
	const headGroup = new THREE.Group();
	headGroup.name = "crane-head";
	headGroup.position.set(-1.16, 0.49, 0);
	neckPivot.add(headGroup);
	parts["crane-head"] = headGroup;

	const skullGeo = new THREE.SphereGeometry(0.125, 18, 14);
	skullGeo.scale(1.3, 0.88, 0.82);
	disposables.geos.push(skullGeo);
	headGroup.add(new THREE.Mesh(skullGeo, featherInkMat));

	// 丹顶鹤标志性雪白面颊
	const cheekGeo = new THREE.SphereGeometry(0.082, 14, 12);
	cheekGeo.scale(1.35, 0.62, 0.46);
	disposables.geos.push(cheekGeo);
	const cheekNear = new THREE.Mesh(cheekGeo, bodyMat);
	cheekNear.position.set(0.04, 0.004, 0.072);
	const cheekFar = cheekNear.clone();
	cheekFar.position.z = -0.072;
	headGroup.add(cheekNear, cheekFar);

	// 鲜艳朱砂红顶冠（略微突出头顶，保证在红日边缘清晰可辨）
	const crownGeo = new THREE.SphereGeometry(0.078, 16, 12);
	crownGeo.scale(1.24, 0.52, 0.78);
	disposables.geos.push(crownGeo);
	const crownMesh = new THREE.Mesh(crownGeo, crownMat);
	crownMesh.name = "crane-crown";
	crownMesh.position.set(-0.01, 0.095, 0);
	headGroup.add(crownMesh);
	parts["crane-crown"] = crownMesh;

	const eyeGeo = new THREE.SphereGeometry(0.022, 10, 10);
	disposables.geos.push(eyeGeo);
	const eyeNear = new THREE.Mesh(eyeGeo, eyeMat);
	eyeNear.position.set(-0.075, 0.018, 0.088);
	const eyeFar = eyeNear.clone();
	eyeFar.position.z = -0.088;
	headGroup.add(eyeNear, eyeFar);

	const beakGeo = new THREE.ConeGeometry(0.048, 0.62, 10);
	beakGeo.rotateZ(Math.PI / 2); // 尖端指向 -X（左）
	beakGeo.scale(1, 0.78, 0.56);
	disposables.geos.push(beakGeo);
	const beakMesh = new THREE.Mesh(beakGeo, beakMat);
	beakMesh.name = "crane-beak";
	beakMesh.position.set(-0.39, -0.012, 0);
	headGroup.add(beakMesh);
	parts["crane-beak"] = beakMesh;

	// 4. 双翼（近翼向右上方高扬直插青夜，远翼从颈背上方腾起向左上方舒展）
	const wingNear = buildSculptedWing("near", featherWhiteMat, covertWhiteMat, featherInkMat, disposables);
	wingNear.root.position.set(0.02, 0.14, 0.2);
	root.add(wingNear.root);
	parts["crane-wing-l"] = wingNear.root;

	const wingFar = buildSculptedWing("far", featherWhiteMat, covertWhiteMat, featherInkMat, disposables);
	wingFar.root.position.set(-0.28, 0.18, -0.2);
	wingFar.root.scale.setScalar(0.84);
	root.add(wingFar.root);
	parts["crane-wing-r"] = wingFar.root;

	// 5. 柔和圆润扇形白尾羽（朝 +X）
	const tailGroup = new THREE.Group();
	tailGroup.name = "crane-tail";
	tailGroup.position.set(0.84, -0.03, 0);
	root.add(tailGroup);
	parts["crane-tail"] = tailGroup;

	const tailFeatherGeo = createSculptedFeatherGeometry({
		length: 0.62,
		width: 0.24,
		bowZ: 0.025,
		baseColorHex: "#f7f5f0",
		tipColorHex: "#cbc5ba",
		tipStartRatio: 0.72,
		baseWidthRatio: 0.8,
		tipRoundness: 0.88,
	});
	disposables.geos.push(tailFeatherGeo);
	for (let i = -3; i <= 3; i++) {
		const f = new THREE.Mesh(tailFeatherGeo, featherWhiteMat);
		f.rotation.z = -0.18 + i * 0.13;
		f.position.y = -Math.abs(i) * 0.015;
		f.position.z = i * 0.009;
		tailGroup.add(f);
	}

	// 6. 与躯干后腹无缝衔接的修长墨黑双腿（向右下方斜伸）
	const createLeg = (side: "l" | "r", zOffset: number) => {
		const leg = new THREE.Group();
		leg.name = `crane-leg-${side}`;
		leg.position.set(0.5, -0.16, zOffset);

		const shaftLen = 1.98;
		const angle = 1.04; // 向 +X, -Y（右下方）斜伸
		const shaftGeo = new THREE.CylinderGeometry(0.022, 0.016, shaftLen, 8);
		shaftGeo.translate(0, -shaftLen / 2, 0);
		disposables.geos.push(shaftGeo);
		const shaft = new THREE.Mesh(shaftGeo, legMat);
		shaft.rotation.z = angle;
		leg.add(shaft);

		const ankleX = Math.sin(angle) * shaftLen;
		const ankleY = -Math.cos(angle) * shaftLen;
		const ankleGroup = new THREE.Group();
		ankleGroup.position.set(ankleX, ankleY, 0);
		leg.add(ankleGroup);

		const toeGeo = new THREE.ConeGeometry(0.014, 0.25, 6);
		toeGeo.translate(0, -0.125, 0);
		disposables.geos.push(toeGeo);
		for (let t = -1; t <= 1; t++) {
			const toe = new THREE.Mesh(toeGeo, legMat);
			toe.rotation.z = angle + t * 0.2;
			toe.rotation.y = t * 0.14;
			ankleGroup.add(toe);
		}
		return leg;
	};

	const legNear = createLeg("l", 0.08);
	const legFar = createLeg("r", -0.08);
	legFar.rotation.z = 0.095; // 两腿微张错开，清晰呈现双鹤足剪影
	root.add(legNear, legFar);
	parts["crane-leg-l"] = legNear;
	parts["crane-leg-r"] = legFar;

	// 正向微仰姿态（鹤首朝左上方，近翼右上高扬，远翼左上优雅舒展，绝不做镜像翻转）
	root.rotation.set(0.03, 0.06, -0.14);

	const update = (elapsed: number, pointerOffsetX: number, pointerOffsetY: number) => {
		const flap = elapsed * 1.12;
		const wave = Math.sin(flap);
		const lag = Math.sin(flap - 0.55);

		// 近翼向右上方舒展高扬
		wingNear.root.rotation.z = -0.78 + wave * 0.1;
		wingNear.root.rotation.x = 0.1 + wave * 0.09;
		wingNear.outerPivot.rotation.z = -0.14 + lag * 0.1;

		// 远翼从颈背上方腾起向左上方展开，留出清晰鹤首负空间
		wingFar.root.rotation.z = 0.5 + wave * 0.08;
		wingFar.root.rotation.x = -0.1 - wave * 0.08;
		wingFar.outerPivot.rotation.z = 0.12 + lag * 0.08;

		root.position.y = Math.sin(flap + 0.5) * 0.11;
		torsoMesh.rotation.z = wave * 0.015;

		neckPivot.rotation.z = Math.sin(flap * 0.75) * 0.022 - pointerOffsetY * 0.07;
		neckPivot.rotation.y = pointerOffsetX * 0.06;
		headGroup.rotation.z = pointerOffsetY * 0.04;

		tailGroup.rotation.z = -lag * 0.035;
		legNear.rotation.z = Math.sin(flap - 0.8) * 0.025;
		legFar.rotation.z = 0.095 + Math.sin(flap - 0.6) * 0.025;
	};

	const dispose = () => {
		for (const g of disposables.geos) g.dispose();
		for (const m of disposables.mats) m.dispose();
		for (const t of disposables.texs) t.dispose();
	};

	return { group: root, parts, update, dispose };
}
