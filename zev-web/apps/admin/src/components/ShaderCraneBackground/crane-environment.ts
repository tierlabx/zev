import * as THREE from "three";

function createSeededRandom(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 0xffffffff;
	};
}

const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}
`;

/** 1. 深黛青宣纸水墨天空背板（缓慢涌动水墨云气，右侧深邃留白托举登录卡） */
export function createInkSkyBackdrop(): {
	mesh: THREE.Mesh;
	material: THREE.ShaderMaterial;
	dispose: () => void;
} {
	const geo = new THREE.PlaneGeometry(58, 34);
	const mat = new THREE.ShaderMaterial({
		depthWrite: false,
		uniforms: {
			uTime: { value: 0 },
			uExitProgress: { value: 0 },
			uTargetBg: { value: new THREE.Color("#111317") },
		},
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float uTime;
			uniform float uExitProgress;
			uniform vec3 uTargetBg;
			varying vec2 vUv;
			${NOISE_GLSL}
			void main() {
				vec2 uv = vUv;
				vec3 deepInk = vec3(0.012, 0.055, 0.055);
				vec3 jadeMist = vec3(0.065, 0.175, 0.168);
				vec3 paleSage = vec3(0.22, 0.35, 0.33);

				float n1 = fbm(uv * vec2(3.6, 2.2) + vec2(uTime * 0.018, -uTime * 0.006));
				float n2 = fbm(uv * vec2(6.5, 4.0) - vec2(uTime * 0.012, uTime * 0.008));
				float inkWash = smoothstep(0.24, 0.85, n1 * 0.65 + n2 * 0.35);

				// 底部与左下方云气更明亮通透，营造山间晨雾纵深
				float mistBand = smoothstep(0.62, 0.0, uv.y) * 0.72;
				vec3 col = mix(deepInk, jadeMist, inkWash * 0.72 + mistBand * 0.35);
				col = mix(col, paleSage, smoothstep(0.55, 0.96, n2) * mistBand * 0.45);

				// 右侧轻柔暗角压稳，托举登录表单
				float rightFade = smoothstep(0.45, 0.98, uv.x);
				col = mix(col, deepInk * 0.92, rightFade * 0.56);

				// 左上朱砂赤日所在区域的极微暖辉漫射
				float sunDist = length((uv - vec2(0.32, 0.62)) * vec2(1.5, 1.0));
				col += vec3(0.48, 0.14, 0.08) * smoothstep(0.52, 0.0, sunDist) * 0.28;

				// 极细暗角收边
				float vig = length(uv - vec2(0.5));
				col *= 1.0 - smoothstep(0.42, 0.88, vig) * 0.32;

				col = mix(col, uTargetBg, smoothstep(0.15, 1.0, uExitProgress));
				gl_FragColor = vec4(col, 1.0);
			}
		`,
	});
	const mesh = new THREE.Mesh(geo, mat);
	mesh.position.set(0, 0, -18);
	return {
		mesh,
		material: mat,
		dispose: () => {
			geo.dispose();
			mat.dispose();
		},
	};
}

/** 2. 朱砂赤日圆盘（水彩晕染质感 + 柔和日冕光晕 + 淡云掠日） */
export function createVermilionSun(): {
	group: THREE.Group;
	update: (elapsed: number) => void;
	dispose: () => void;
} {
	const group = new THREE.Group();
	group.name = "vermilion-sun";

	const discGeo = new THREE.PlaneGeometry(9.6, 9.6);
	const discMat = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: {
			uTime: { value: 0 },
		},
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float uTime;
			varying vec2 vUv;
			${NOISE_GLSL}
			void main() {
				vec2 p = vUv * 2.0 - 1.0;
				float d = length(p);

				// 柔和大气日冕晕染
				float halo = exp(-d * d * 2.2) * 0.42;

				// 水彩晕染斑驳赤日本体
				float n = fbm(p * 2.6 + vec2(0.0, uTime * 0.015));
				float cloud = fbm(vec2(p.x * 2.2 - uTime * 0.032, p.y * 3.4 + 1.8));
				float edgeWobble = (n - 0.5) * 0.018;
				float discMask = smoothstep(0.68 + edgeWobble, 0.645 + edgeWobble, d);

				vec3 innerRed = vec3(0.99, 0.42, 0.25);
				vec3 vermilion = vec3(0.88, 0.24, 0.15);
				vec3 deepCinnabar = vec3(0.68, 0.15, 0.10);

				vec3 sunCol = mix(innerRed, vermilion, smoothstep(0.0, 0.72, d));
				sunCol = mix(sunCol, deepCinnabar, smoothstep(0.32, 0.85, n) * 0.42);
				// 下半部分轻微染入黛青水墨淡云
				float lowCloud = smoothstep(0.25, -0.78, p.y) * smoothstep(0.38, 0.82, cloud);
				sunCol = mix(sunCol, vec3(0.22, 0.24, 0.24), lowCloud * 0.35);

				vec3 haloCol = vec3(0.92, 0.30, 0.18) * halo * (1.0 - discMask * 0.5);
				float alpha = max(discMask, halo * 0.78);
				if (alpha < 0.01) discard;
				gl_FragColor = vec4(mix(haloCol, sunCol, discMask), alpha);
			}
		`,
	});
	const disc = new THREE.Mesh(discGeo, discMat);
	group.add(disc);

	return {
		group,
		update: (elapsed: number) => {
			discMat.uniforms.uTime.value = elapsed;
		},
		dispose: () => {
			discGeo.dispose();
			discMat.dispose();
		},
	};
}

/** 创建带水墨羽化与松针辐射锯齿的透明松针盘 CanvasTexture（彻底告别塑料飞碟圆盘） */
function createPineCanopyTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 128;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.clearRect(0, 0, 256, 128);
		const rand = createSeededRandom(770319);

		// 底层柔和水墨晕染团
		for (let i = 0; i < 18; i++) {
			const cx = 128 + (rand() - 0.5) * 140;
			const cy = 78 + (rand() - 0.5) * 42;
			const r = 18 + rand() * 24;
			const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
			grad.addColorStop(0, "rgba(6, 16, 16, 0.92)");
			grad.addColorStop(0.65, "rgba(12, 26, 25, 0.58)");
			grad.addColorStop(1, "rgba(12, 26, 25, 0)");
			ctx.fillStyle = grad;
			ctx.beginPath();
			ctx.arc(cx, cy, r, 0, Math.PI * 2);
			ctx.fill();
		}

		// 辐射状国画松针笔触（扇形簇）
		const clusters = 9;
		for (let c = 0; c < clusters; c++) {
			const ox = 42 + (c / (clusters - 1)) * 172 + (rand() - 0.5) * 18;
			const oy = 76 + (rand() - 0.5) * 28;
			const needles = 28;
			for (let n = 0; n < needles; n++) {
				const angle = -Math.PI + (n / (needles - 1)) * Math.PI + (rand() - 0.5) * 0.14;
				const len = 18 + rand() * 26;
				const shade = 6 + Math.floor(rand() * 14);
				ctx.strokeStyle = `rgba(${shade}, ${shade + 12}, ${shade + 12}, ${0.72 + rand() * 0.28})`;
				ctx.lineWidth = 1.2 + rand() * 1.4;
				ctx.beginPath();
				ctx.moveTo(ox, oy);
				ctx.lineTo(ox + Math.cos(angle) * len, oy + Math.sin(angle) * len * 0.78);
				ctx.stroke();
			}
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** 构造单棵东方苍劲盘曲墨松（弯曲变截面树干 + 虬枝 + 水墨松针辐射簇云片） */
function buildInkPineTree(
	rand: () => number,
	trunkPoints: THREE.Vector3[],
	baseRadius: number,
	crownScale: number,
	barkMat: THREE.MeshStandardMaterial,
	needleMat: THREE.MeshBasicMaterial,
	padGeo: THREE.BufferGeometry,
	disposables: { geos: THREE.BufferGeometry[] },
): THREE.Group {
	const tree = new THREE.Group();
	const curve = new THREE.CatmullRomCurve3(trunkPoints);
	const trunkGeo = new THREE.TubeGeometry(curve, 18, baseRadius, 7, false);
	const pos = trunkGeo.getAttribute("position") as THREE.BufferAttribute;
	const uv = trunkGeo.getAttribute("uv") as THREE.BufferAttribute;
	const center = new THREE.Vector3();
	const vert = new THREE.Vector3();
	for (let i = 0; i < pos.count; i++) {
		const t = uv.getX(i);
		curve.getPointAt(Math.min(1, Math.max(0, t)), center);
		vert.fromBufferAttribute(pos, i).sub(center);
		const taper = Math.max(0.18, 1.0 - t * 0.8);
		vert.multiplyScalar(taper).add(center);
		pos.setXYZ(i, vert.x, vert.y, vert.z);
	}
	pos.needsUpdate = true;
	trunkGeo.computeVertexNormals();
	disposables.geos.push(trunkGeo);
	tree.add(new THREE.Mesh(trunkGeo, barkMat));

	const branchAnchors = [0.46, 0.64, 0.82, 0.98];
	for (let i = 0; i < branchAnchors.length; i++) {
		const anchorT = branchAnchors[i];
		const anchorPt = curve.getPointAt(anchorT);
		const offsetX = (i % 2 === 0 ? -1 : 1) * (0.55 + rand() * 0.85) * crownScale;
		const offsetY = (0.14 + rand() * 0.34) * crownScale;
		const padPt = new THREE.Vector3(anchorPt.x + offsetX, anchorPt.y + offsetY, anchorPt.z + (rand() - 0.5) * 0.35);

		const bCurve = new THREE.CatmullRomCurve3([
			anchorPt,
			new THREE.Vector3(anchorPt.x + offsetX * 0.52, anchorPt.y + offsetY * 0.25, anchorPt.z),
			padPt,
		]);
		const bGeo = new THREE.TubeGeometry(bCurve, 6, baseRadius * (0.34 - i * 0.04), 5, false);
		disposables.geos.push(bGeo);
		tree.add(new THREE.Mesh(bGeo, barkMat));

		// 双层错落交叉的透明水墨松针簇片，远近都有锐利针叶剪影
		for (let layer = 0; layer < 2; layer++) {
			const pad = new THREE.Mesh(padGeo, needleMat);
			pad.position.set(
				padPt.x + (rand() - 0.5) * 0.42 * crownScale,
				padPt.y + (layer * 0.22 + 0.14) * crownScale,
				padPt.z + layer * 0.12,
			);
			const s = (1.65 + rand() * 0.95 - layer * 0.35) * crownScale;
			pad.scale.set(s * 1.18, s * 0.68, 1);
			pad.rotation.z = (rand() - 0.5) * 0.14;
			tree.add(pad);
		}
	}

	return tree;
}

/** 3. 三层 3D 东方墨松林海（前景苍劲迎客松 + 水墨辐射针叶簇 + 远景淡入黛青云雾） */
export function createInkPineForest(): {
	group: THREE.Group;
	update: (elapsed: number) => void;
	dispose: () => void;
} {
	const group = new THREE.Group();
	group.name = "ink-pine-forest";
	const disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] } = {
		geos: [],
		mats: [],
		texs: [],
	};
	const rand = createSeededRandom(190707);

	const canopyTex = createPineCanopyTexture();
	disposables.texs.push(canopyTex);
	const padGeo = new THREE.PlaneGeometry(1.6, 0.9);
	disposables.geos.push(padGeo);

	const fgBarkMat = new THREE.MeshStandardMaterial({ color: 0x070d0d, roughness: 0.94, metalness: 0.02 });
	const midBarkMat = new THREE.MeshStandardMaterial({ color: 0x0d1e1d, roughness: 0.96, metalness: 0.01 });
	const fgNeedleMat = new THREE.MeshBasicMaterial({
		map: canopyTex,
		color: 0xffffff,
		transparent: true,
		depthWrite: false,
		opacity: 0.98,
	});
	const midNeedleMat = new THREE.MeshBasicMaterial({
		map: canopyTex,
		color: 0x6f9490,
		transparent: true,
		depthWrite: false,
		opacity: 0.72,
	});
	const farNeedleMat = new THREE.MeshBasicMaterial({
		map: canopyTex,
		color: 0x5c807c,
		transparent: true,
		depthWrite: false,
		opacity: 0.42,
	});
	disposables.mats.push(fgBarkMat, midBarkMat, fgNeedleMat, midNeedleMat, farNeedleMat);

	const swayTrees: Array<{ obj: THREE.Group; phase: number; amp: number }> = [];

	// 左下前景 2 棵高辨识度盘曲古松
	const heroLeft = buildInkPineTree(
		rand,
		[
			new THREE.Vector3(-8.4, -5.8, 2.2),
			new THREE.Vector3(-7.4, -4.1, 2.0),
			new THREE.Vector3(-6.2, -3.1, 1.8),
			new THREE.Vector3(-4.9, -2.2, 1.6),
		],
		0.22,
		1.15,
		fgBarkMat,
		fgNeedleMat,
		padGeo,
		disposables,
	);
	group.add(heroLeft);
	swayTrees.push({ obj: heroLeft, phase: 0.2, amp: 0.012 });

	const heroLow = buildInkPineTree(
		rand,
		[
			new THREE.Vector3(-4.4, -5.9, 1.5),
			new THREE.Vector3(-3.6, -4.6, 1.4),
			new THREE.Vector3(-2.5, -3.8, 1.3),
			new THREE.Vector3(-1.7, -3.0, 1.2),
		],
		0.17,
		0.96,
		fgBarkMat,
		fgNeedleMat,
		padGeo,
		disposables,
	);
	group.add(heroLow);
	swayTrees.push({ obj: heroLow, phase: 1.7, amp: 0.014 });

	// 中景错落松林（5 棵）
	const midCoords: Array<[number, number, number, number]> = [
		[-1.2, -5.4, -3.2, 0.92],
		[0.9, -5.6, -3.8, 1.0],
		[3.2, -5.9, -4.4, 0.85],
		[-6.0, -5.2, -2.6, 0.88],
		[5.6, -6.1, -5.2, 0.78],
	];
	for (let i = 0; i < midCoords.length; i++) {
		const [x, y, z, scale] = midCoords[i];
		const t = buildInkPineTree(
			rand,
			[
				new THREE.Vector3(x, y, z),
				new THREE.Vector3(x + (rand() - 0.5) * 0.6, y + 1.4 * scale, z),
				new THREE.Vector3(x + (rand() - 0.5) * 0.9, y + 2.8 * scale, z),
			],
			0.13 * scale,
			scale,
			midBarkMat,
			midNeedleMat,
			padGeo,
			disposables,
		);
		group.add(t);
		swayTrees.push({ obj: t, phase: i * 1.1, amp: 0.008 });
	}

	// 远景缥缈黛青松影（6 棵）
	for (let i = 0; i < 6; i++) {
		const x = -5.5 + i * 2.7 + (rand() - 0.5) * 0.9;
		const z = -8.5 - rand() * 3.0;
		const scale = 0.65 + rand() * 0.35;
		const t = buildInkPineTree(
			rand,
			[
				new THREE.Vector3(x, -6.2, z),
				new THREE.Vector3(x + (rand() - 0.5) * 0.4, -4.5 + rand() * 0.7, z),
				new THREE.Vector3(x + (rand() - 0.5) * 0.7, -3.1 + rand() * 0.9, z),
			],
			0.1 * scale,
			scale,
			midBarkMat,
			farNeedleMat,
			padGeo,
			disposables,
		);
		group.add(t);
	}

	return {
		group,
		update: (elapsed: number) => {
			for (const s of swayTrees) {
				s.obj.rotation.z = Math.sin(elapsed * 0.55 + s.phase) * s.amp;
			}
		},
		dispose: () => {
			for (const g of disposables.geos) g.dispose();
			for (const m of disposables.mats) m.dispose();
			for (const t of disposables.texs) t.dispose();
		},
	};
}

/** 4. 流动水墨云雾带 + 朱砂红/米白飞白墨点粒子 */
export function createInkMistAndEmbers(): {
	group: THREE.Group;
	update: (elapsed: number) => void;
	dispose: () => void;
} {
	const group = new THREE.Group();
	const geos: THREE.BufferGeometry[] = [];
	const mats: THREE.Material[] = [];

	// 3 层软边缘流动水墨云纱（贯穿底部松林之间）
	const mistGeo = new THREE.PlaneGeometry(34, 7.6);
	geos.push(mistGeo);
	const mistConfigs = [
		{ y: -3.2, z: -6.2, speed: 0.032, opacity: 0.36, tint: "#6e918d" },
		{ y: -3.9, z: -1.8, speed: -0.024, opacity: 0.32, tint: "#547673" },
		{ y: -4.4, z: 2.8, speed: 0.04, opacity: 0.24, tint: "#3f605d" },
	];
	for (const cfg of mistConfigs) {
		const mat = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: {
				uTime: { value: 0 },
				uSpeed: { value: cfg.speed },
				uOpacity: { value: cfg.opacity },
				uTint: { value: new THREE.Color(cfg.tint) },
			},
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: /* glsl */ `
				uniform float uTime;
				uniform float uSpeed;
				uniform float uOpacity;
				uniform vec3 uTint;
				varying vec2 vUv;
				${NOISE_GLSL}
				void main() {
					float n = fbm(vec2(vUv.x * 4.2 + uTime * uSpeed, vUv.y * 2.4));
					float verticalFade = sin(vUv.y * 3.14159265);
					float horizFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
					float alpha = smoothstep(0.28, 0.82, n) * verticalFade * horizFade * uOpacity;
					gl_FragColor = vec4(uTint, alpha);
				}
			`,
		});
		const mesh = new THREE.Mesh(mistGeo, mat);
		mesh.position.set(0, cfg.y, cfg.z);
		group.add(mesh);
		mats.push(mat);
	}

	// 朱砂与宣纸白星尘/飞白墨点
	const rand = createSeededRandom(202699);
	const count = 64;
	const positions = new Float32Array(count * 3);
	const colors = new Float32Array(count * 3);
	const sizes = new Float32Array(count);
	const phases = new Float32Array(count);
	const red = new THREE.Color("#f0654a");
	const white = new THREE.Color("#f2eee5");

	for (let i = 0; i < count; i++) {
		positions[i * 3] = (rand() - 0.56) * 20;
		positions[i * 3 + 1] = (rand() - 0.45) * 10;
		positions[i * 3 + 2] = -6 + rand() * 9;
		const c = rand() > 0.45 ? red : white;
		colors[i * 3] = c.r;
		colors[i * 3 + 1] = c.g;
		colors[i * 3 + 2] = c.b;
		sizes[i] = 2.5 + rand() * 5.0;
		phases[i] = rand() * Math.PI * 2;
	}

	const ptGeo = new THREE.BufferGeometry();
	ptGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
	ptGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
	ptGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
	ptGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
	geos.push(ptGeo);

	const ptMat = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		vertexColors: true,
		uniforms: {
			uTime: { value: 0 },
		},
		vertexShader: /* glsl */ `
			attribute float aSize;
			attribute float aPhase;
			varying vec3 vColor;
			varying float vAlpha;
			uniform float uTime;
			void main() {
				vColor = color;
				vec3 p = position;
				p.y += sin(uTime * 0.45 + aPhase) * 0.25;
				p.x += cos(uTime * 0.3 + aPhase) * 0.16;
				vAlpha = 0.35 + 0.55 * sin(uTime * 1.1 + aPhase);
				vec4 mv = modelViewMatrix * vec4(p, 1.0);
				gl_PointSize = aSize * (16.0 / max(1.0, -mv.z));
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */ `
			varying vec3 vColor;
			varying float vAlpha;
			void main() {
				float d = length(gl_PointCoord - vec2(0.5));
				if (d > 0.5) discard;
				float glow = smoothstep(0.5, 0.08, d);
				gl_FragColor = vec4(vColor, glow * vAlpha);
			}
		`,
	});
	mats.push(ptMat);
	group.add(new THREE.Points(ptGeo, ptMat));

	return {
		group,
		update: (elapsed: number) => {
			for (const m of mats) {
				if (m instanceof THREE.ShaderMaterial && m.uniforms.uTime) {
					m.uniforms.uTime.value = elapsed;
				}
			}
		},
		dispose: () => {
			for (const g of geos) g.dispose();
			for (const m of mats) m.dispose();
		},
	};
}
