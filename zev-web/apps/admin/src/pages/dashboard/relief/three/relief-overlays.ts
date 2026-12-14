import * as THREE from "three";
import type {
	FlowChannel,
	MorandiTone,
	ReliefFlowEdge,
	ReliefLayerState,
	ReliefNodeId,
	ReliefNodeItem,
	VisibleFlowsMap,
} from "../types";
import { sampleReliefHeight } from "./relief-geometry";

const ARC_SEGMENTS = 56;
const KOI_FISH_PER_EDGE = 2;
const KOI_TAIL_SEGMENTS = 18;
const KOI_TAIL_SPAN = 0.19;

/** 返回精致金属微珠相对丝绸山体落点的垂直托举高度 */
export function getNodeBeadOffsetY(reliefScale: number): number {
	return 0.24 + 0.18 * Math.max(0, Math.min(1, reliefScale));
}

interface FlowLineEntry {
	edge: ReliefFlowEdge;
	line: THREE.Line<THREE.BufferGeometry, THREE.ShaderMaterial>;
	positionAttr: THREE.BufferAttribute;
	uniforms: {
		uColor: { value: THREE.Color };
		uOpacity: { value: number };
	};
	curve: THREE.QuadraticBezierCurve3;
	start: THREE.Vector3;
	mid: THREE.Vector3;
	end: THREE.Vector3;
	fish: {
		phase: number;
		speed: number;
		pointOffset: number;
	}[];
}

interface NodeBeaconEntry {
	node: ReliefNodeItem;
	group: THREE.Group;
	stem: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
	stemUniforms: {
		uColor: { value: THREE.Color };
		uOpacity: { value: number };
	};
	touchpoint: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
	bead: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
	focusHalo: THREE.Sprite;
	focusHaloMaterial: THREE.SpriteMaterial;
	focusRipple: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
	rippleUniforms: {
		uColor: { value: THREE.Color };
		uRadius: { value: number };
		uOpacity: { value: number };
		uScale: { value: number };
	};
}

export interface ReliefOverlaysHandle {
	group: THREE.Group;
	update: (
		elapsed: number,
		reliefScale: number,
		selectedId: ReliefNodeId | null,
		hoveredId: ReliefNodeId | null,
		isZeroState: boolean,
	) => void;
	triggerPulse: (nodeId: ReliefNodeId, channel: FlowChannel) => void;
	setTheme: (isDark: boolean) => void;
	setLayers: (layers: ReliefLayerState) => void;
	setPixelRatio: (pixelRatio: number) => void;
	dispose: () => void;
}

/** 严格对齐 DESIGN.md v2.1 莫兰迪 5 支清雅语义与拓扑能量色 */
export function getMorandiHex(tone: MorandiTone, isDark: boolean): string {
	switch (tone) {
		case "mist":
			return isDark ? "#87a5c2" : "#627d98";
		case "sand":
			return isDark ? "#bfb3a2" : "#9c8f7e";
		case "sage":
			return isDark ? "#84ada0" : "#62877b";
		case "plum":
			return isDark ? "#a29aba" : "#7f7796";
		case "clay":
			return isDark ? "#d18b8b" : "#b26a6a";
	}
}

/** 生成细腻多层径向柔光晕纹理，用于节点悬停/选中焦点微光 */
function createSoftHaloTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 128;
	canvas.height = 128;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
		grad.addColorStop(0, "rgba(255,255,255,0.92)");
		grad.addColorStop(0.28, "rgba(255,255,255,0.44)");
		grad.addColorStop(0.62, "rgba(255,255,255,0.12)");
		grad.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 128, 128);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.needsUpdate = true;
	return texture;
}

/**
 * 构建极细垂直锚线 ShaderMaterial（底部融入丝绸山体，顶部衔接微珠球核）
 */
function createStemMaterial(colorHex: string) {
	const uniforms = {
		uColor: { value: new THREE.Color(colorHex) },
		uOpacity: { value: 0.65 },
	};
	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			varying float vY;
			void main() {
				vY = uv.y;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uOpacity;
			varying float vY;
			void main() {
				float grad = mix(0.14, 1.0, smoothstep(0.0, 0.85, vY));
				gl_FragColor = vec4(uColor, grad * uOpacity);
			}
		`,
	});
	return { material, uniforms };
}

/**
 * 构建微珠悬停/选中时的单圈 Billboard 抗锯齿扩散涟漪
 */
function createFocusRippleMaterial(colorHex: string) {
	const uniforms = {
		uColor: { value: new THREE.Color(colorHex) },
		uRadius: { value: 0.4 },
		uOpacity: { value: 0 },
		uScale: { value: 0.52 },
	};
	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			uniform float uScale;
			varying vec2 vUv;
			void main() {
				vUv = uv;
				vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
				mvCenter.xy += position.xy * uScale;
				gl_Position = projectionMatrix * mvCenter;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uRadius;
			uniform float uOpacity;
			varying vec2 vUv;
			void main() {
				float r = length((vUv - 0.5) * 2.0);
				float ring = smoothstep(0.055, 0.0, abs(r - uRadius));
				float alpha = ring * uOpacity;
				if (alpha < 0.004) discard;
				gl_FragColor = vec4(uColor, alpha);
			}
		`,
	});
	return { material, uniforms };
}

/**
 * 构建莫兰迪 3D 拓扑覆盖层（1:1 对齐设计原型无杂讯高定质感）：
 * - 拆除地面厚重平面双环与杂乱散点，重铸「极细垂直锚线 + 精致高光釉面金属微珠球核」
 * - 仅悬停或选中节点时，在微珠周围绽放轻柔聚焦光晕与单圈扩散涟漪
 * - 高拱舒展的 3D 贝塞尔飞线 + 头部明亮柔晕与 18 节丝滑渐隐拖尾的莫兰迪“游鱼”脉冲粒子
 */
export function createReliefOverlays(
	nodes: readonly ReliefNodeItem[],
	edges: readonly ReliefFlowEdge[],
	initialDark: boolean,
	initialPixelRatio = 1,
): ReliefOverlaysHandle {
	const group = new THREE.Group();
	const beaconsGroup = new THREE.Group();
	const flowsGroup = new THREE.Group();
	group.add(beaconsGroup, flowsGroup);

	const haloTexture = createSoftHaloTexture();

	// 共享轻量几何体
	const sharedStemGeo = new THREE.CylinderGeometry(0.0048, 0.0056, 1, 8, 1, true);
	sharedStemGeo.translate(0, 0.5, 0);

	const sharedTouchpointGeo = new THREE.CircleGeometry(0.022, 16);
	sharedTouchpointGeo.rotateX(-Math.PI / 2);

	const sharedBeadGeo = new THREE.SphereGeometry(0.058, 28, 28);
	const sharedRippleGeo = new THREE.PlaneGeometry(1, 1);

	const nodeMap = new Map<ReliefNodeId, ReliefNodeItem>();
	for (const node of nodes) {
		nodeMap.set(node.id, node);
	}

	let isDarkTheme = initialDark;
	let currentVisibleFlows: VisibleFlowsMap = {
		agent: true,
		tool: true,
		event: true,
		error: true,
	};

	const beacons: NodeBeaconEntry[] = nodes.map((node) => {
		const colorHex = getMorandiHex(node.tone, initialDark);
		const isCore = node.id === "core";
		const stemH = getNodeBeadOffsetY(1);
		const groundY = sampleReliefHeight(node.pos[0], node.pos[1], 1, 0);

		const nodeGroup = new THREE.Group();
		nodeGroup.position.set(node.pos[0], groundY, node.pos[1]);

		// 极细垂直锚线（底部柔和衔接山体，顶部精准托起微珠）
		const { material: stemMaterial, uniforms: stemUniforms } = createStemMaterial(colorHex);
		const stem = new THREE.Mesh(sharedStemGeo, stemMaterial);
		stem.scale.y = stemH;
		stem.renderOrder = 4;

		// 极克制山体落点微点（标记垂直锚线精准落点，无厚重圆环）
		const touchpointMat = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.36,
			depthWrite: false,
		});
		const touchpoint = new THREE.Mesh(sharedTouchpointGeo, touchpointMat);
		touchpoint.position.y = 0.012;
		touchpoint.renderOrder = 4;

		// 精致小巧、具高光釉面质感的莫兰迪金属微珠球核
		const beadMaterial = new THREE.MeshPhysicalMaterial({
			color: colorHex,
			emissive: colorHex,
			emissiveIntensity: initialDark ? 0.28 : 0.12,
			roughness: 0.16,
			metalness: 0.36,
			clearcoat: 1.0,
			clearcoatRoughness: 0.05,
			reflectivity: 0.95,
		});
		const bead = new THREE.Mesh(sharedBeadGeo, beadMaterial);
		bead.position.y = stemH;
		bead.scale.setScalar(isCore ? 1.16 : 0.96);
		bead.renderOrder = 6;

		// 聚焦柔光晕（常态隐藏，仅悬停或选中时在微珠周围轻柔绽放）
		const focusHaloMaterial = new THREE.SpriteMaterial({
			map: haloTexture,
			color: colorHex,
			transparent: true,
			opacity: 0,
			depthWrite: false,
		});
		const focusHalo = new THREE.Sprite(focusHaloMaterial);
		focusHalo.position.y = stemH;
		focusHalo.scale.setScalar(0.46);
		focusHalo.visible = false;
		focusHalo.renderOrder = 5;

		// 单圈轻柔扩散涟漪（常态隐藏，仅悬停或选中时绕微珠绽放）
		const { material: rippleMaterial, uniforms: rippleUniforms } = createFocusRippleMaterial(colorHex);
		const focusRipple = new THREE.Mesh(sharedRippleGeo, rippleMaterial);
		focusRipple.position.y = stemH;
		focusRipple.visible = false;
		focusRipple.renderOrder = 5;

		nodeGroup.add(touchpoint, stem, focusHalo, focusRipple, bead);
		beaconsGroup.add(nodeGroup);

		return {
			node,
			group: nodeGroup,
			stem,
			stemUniforms,
			touchpoint,
			bead,
			focusHalo,
			focusHaloMaterial,
			focusRipple,
			rippleUniforms,
		};
	});

	// 构建高弧度 3D 贝塞尔飞线 + 合批游鱼彗尾粒子池
	const flowEntries: FlowLineEntry[] = [];
	const validEdges: { edge: ReliefFlowEdge; fromNode: ReliefNodeItem; toNode: ReliefNodeItem }[] = [];
	for (const edge of edges) {
		const fromNode = nodeMap.get(edge.from);
		const toNode = nodeMap.get(edge.to);
		if (fromNode && toNode) {
			validEdges.push({ edge, fromNode, toNode });
		}
	}

	const totalKoiPoints = validEdges.length * KOI_FISH_PER_EDGE * KOI_TAIL_SEGMENTS;
	const koiPositions = new Float32Array(totalKoiPoints * 3);
	const koiColors = new Float32Array(totalKoiPoints * 3);
	const koiTailFracs = new Float32Array(totalKoiPoints);
	const koiAlphas = new Float32Array(totalKoiPoints);

	let cursor = 0;
	const scratchColor = new THREE.Color();

	validEdges.forEach(({ edge, fromNode, toNode }, idx) => {
		const colorHex = getMorandiHex(edge.tone, initialDark);
		scratchColor.set(colorHex);

		const start = new THREE.Vector3(fromNode.pos[0], 0, fromNode.pos[1]);
		const end = new THREE.Vector3(toNode.pos[0], 0, toNode.pos[1]);
		const mid = new THREE.Vector3();
		const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

		const linePositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
		const lineTs = new Float32Array(ARC_SEGMENTS + 1);
		for (let s = 0; s <= ARC_SEGMENTS; s++) {
			lineTs[s] = s / ARC_SEGMENTS;
		}
		const positionAttr = new THREE.BufferAttribute(linePositions, 3);
		const lineGeo = new THREE.BufferGeometry();
		lineGeo.setAttribute("position", positionAttr);
		lineGeo.setAttribute("aT", new THREE.BufferAttribute(lineTs, 1));

		const uniforms = {
			uColor: { value: new THREE.Color(colorHex) },
			uOpacity: { value: initialDark ? 0.42 : 0.48 },
		};
		const lineMat = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms,
			vertexShader: /* glsl */ `
				attribute float aT;
				varying float vT;
				void main() {
					vT = aT;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: /* glsl */ `
				uniform vec3 uColor;
				uniform float uOpacity;
				varying float vT;
				void main() {
					float endFade = smoothstep(0.0, 0.07, vT) * smoothstep(1.0, 0.93, vT);
					gl_FragColor = vec4(uColor, endFade * uOpacity);
				}
			`,
		});

		const line = new THREE.Line(lineGeo, lineMat);
		line.renderOrder = 4;
		flowsGroup.add(line);

		const fish: FlowLineEntry["fish"] = [];
		for (let f = 0; f < KOI_FISH_PER_EDGE; f++) {
			const pointOffset = cursor;
			for (let s = 0; s < KOI_TAIL_SEGMENTS; s++) {
				const pi = cursor;
				koiTailFracs[pi] = s / (KOI_TAIL_SEGMENTS - 1);
				koiColors[pi * 3] = scratchColor.r;
				koiColors[pi * 3 + 1] = scratchColor.g;
				koiColors[pi * 3 + 2] = scratchColor.b;
				koiAlphas[pi] = 0;
				cursor++;
			}
			fish.push({
				phase: (idx * 0.23 + f * 0.51) % 1,
				speed: 0.14 + (idx % 3) * 0.024,
				pointOffset,
			});
		}

		flowEntries.push({
			edge,
			line,
			positionAttr,
			uniforms,
			curve,
			start,
			mid,
			end,
			fish,
		});
	});

	const koiGeo = new THREE.BufferGeometry();
	const koiPosAttr = new THREE.BufferAttribute(koiPositions, 3);
	const koiColorAttr = new THREE.BufferAttribute(koiColors, 3);
	const koiAlphaAttr = new THREE.BufferAttribute(koiAlphas, 1);
	koiGeo.setAttribute("position", koiPosAttr);
	koiGeo.setAttribute("aColor", koiColorAttr);
	koiGeo.setAttribute("aTailFrac", new THREE.BufferAttribute(koiTailFracs, 1));
	koiGeo.setAttribute("aAlpha", koiAlphaAttr);

	const koiUniforms = {
		uPixelRatio: { value: initialPixelRatio },
		uIsDark: { value: initialDark ? 1 : 0 },
	};

	const koiMaterial = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: koiUniforms,
		vertexShader: /* glsl */ `
			attribute vec3 aColor;
			attribute float aTailFrac;
			attribute float aAlpha;

			uniform float uPixelRatio;

			varying vec3 vColor;
			varying float vTailFrac;
			varying float vAlpha;

			void main() {
				vColor = aColor;
				vTailFrac = aTailFrac;
				vAlpha = aAlpha;

				vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
				float profile = pow(max(0.0, 1.0 - aTailFrac), 1.32);
				float isHead = step(aTailFrac, 0.04);
				float baseSize = mix(15.0 * profile + 3.2, 27.0, isHead);
				float dist = max(1.0, -mvPosition.z);

				gl_PointSize = clamp((baseSize * uPixelRatio * 6.4) / dist, 1.5, 48.0);
				gl_Position = projectionMatrix * mvPosition;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float uIsDark;

			varying vec3 vColor;
			varying float vTailFrac;
			varying float vAlpha;

			void main() {
				if (vAlpha < 0.004) discard;
				float d = length((gl_PointCoord - 0.5) * 2.0);
				if (d > 1.0) discard;

				float isHead = 1.0 - smoothstep(0.0, 0.14, vTailFrac);

				// 游鱼头部明亮柔晕 + 鱼身顺滑高斯渐隐拖尾
				float softHalo = exp(-d * d * mix(4.6, 3.2, isHead));
				float brightCore = exp(-d * d * 15.0) * isHead;
				vec3 headCoreCol = mix(vec3(0.99, 0.99, 1.0), vec3(0.95, 0.97, 1.0), uIsDark);
				vec3 col = mix(vColor, headCoreCol, clamp(brightCore * mix(0.68, 0.92, uIsDark), 0.0, 0.95));

				float alpha = (softHalo * mix(0.86, 0.96, isHead) + brightCore * 0.45) * vAlpha;
				gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
			}
		`,
	});

	const koiPoints = new THREE.Points(koiGeo, koiMaterial);
	koiPoints.frustumCulled = false;
	koiPoints.renderOrder = 7;
	flowsGroup.add(koiPoints);

	const tmpPoint = new THREE.Vector3();
	const beadWorldY = new Map<ReliefNodeId, number>();
	const pulseMap = new Map<ReliefNodeId, number>();
	const channelBoostMap = new Map<FlowChannel, number>();
	const channelPhaseOffset = new Map<FlowChannel, number>();
	let lastElapsed = 0;

	return {
		group,
		triggerPulse(nodeId, channel) {
			pulseMap.set(nodeId, 1);
			channelBoostMap.set(channel, 1);
		},
		update(elapsed, reliefScale, selectedId, hoveredId, isZeroState) {
			const dt = Math.max(0, Math.min(0.1, elapsed - lastElapsed));
			lastElapsed = elapsed;
			const decay = Math.exp(-1.7 * dt);

			for (const [id, val] of pulseMap) {
				const next = val * decay;
				if (next < 0.01) pulseMap.delete(id);
				else pulseMap.set(id, next);
			}
			for (const [ch, val] of channelBoostMap) {
				const prevOffset = channelPhaseOffset.get(ch) ?? 0;
				channelPhaseOffset.set(ch, prevOffset + dt * val * 0.42);
				const next = val * decay;
				if (next < 0.01) channelBoostMap.delete(ch);
				else channelBoostMap.set(ch, next);
			}

			const focusId = hoveredId ?? selectedId;
			const stemH = getNodeBeadOffsetY(reliefScale);

			// 1. 精致垂直锚线 + 釉面金属微珠实时贴合起伏山体，聚焦或实时脉冲时绽放柔光晕与单圈涟漪
			for (const entry of beacons) {
				const isCore = entry.node.id === "core";
				const isFocused = focusId === entry.node.id;
				const pulseStrength = pulseMap.get(entry.node.id) ?? 0;
				const dim = focusId !== null && !isFocused && pulseStrength < 0.05;

				const groundY = sampleReliefHeight(entry.node.pos[0], entry.node.pos[1], reliefScale, elapsed);
				entry.group.position.set(entry.node.pos[0], groundY, entry.node.pos[1]);
				beadWorldY.set(entry.node.id, groundY + stemH);

				entry.stem.scale.y = stemH;
				entry.stemUniforms.uOpacity.value = dim ? 0.22 : isFocused ? 0.92 : Math.min(0.95, 0.62 + pulseStrength * 0.3);
				entry.touchpoint.material.opacity = dim ? 0.14 : isFocused ? 0.56 : Math.min(0.6, 0.34 + pulseStrength * 0.24);

				entry.bead.position.y = stemH;
				const baseBeadScale = isCore ? 1.16 : 0.96;
				entry.bead.scale.setScalar(baseBeadScale * (isFocused ? 1.24 : 1 + pulseStrength * 0.22));
				entry.bead.material.emissiveIntensity =
					(isDarkTheme ? (isFocused ? 0.58 : dim ? 0.14 : 0.28) : isFocused ? 0.34 : dim ? 0.06 : 0.12) +
					pulseStrength * 0.42;

				// 聚焦态或实时脉冲态：轻柔光晕 + 单圈扩散涟漪
				if (isFocused || pulseStrength > 0.02) {
					const activeWeight = isFocused ? 1 : pulseStrength;
					entry.focusHalo.visible = true;
					entry.focusHalo.position.y = stemH;
					const haloBreath = 1 + Math.sin(elapsed * 3.0) * 0.08;
					entry.focusHalo.scale.setScalar((isCore ? 0.52 : 0.44) * haloBreath * (0.92 + pulseStrength * 0.24));
					entry.focusHaloMaterial.opacity = (isDarkTheme ? 0.56 : 0.44) * activeWeight;

					const pulse = isFocused ? (elapsed * 0.72) % 1 : 1 - pulseStrength;
					entry.focusRipple.visible = true;
					entry.focusRipple.position.y = stemH;
					entry.rippleUniforms.uScale.value = (isCore ? 0.62 : 0.52) * (1 + pulseStrength * 0.18);
					entry.rippleUniforms.uRadius.value = 0.26 + pulse * 0.7;
					entry.rippleUniforms.uOpacity.value = (1 - pulse) ** 1.25 * (isDarkTheme ? 0.78 : 0.68) * activeWeight;
				} else {
					entry.focusHalo.visible = false;
					entry.focusHaloMaterial.opacity = 0;
					entry.focusRipple.visible = false;
					entry.rippleUniforms.uOpacity.value = 0;
				}
			}

			// 2. 高弧度 3D 贝塞尔空间飞线 + 莫兰迪游鱼渐隐彗尾脉冲粒子
			koiPoints.visible = !isZeroState;

			for (const entry of flowEntries) {
				const channelVisible = currentVisibleFlows[entry.edge.channel];
				const boost = channelBoostMap.get(entry.edge.channel) ?? 0;
				const extraPhase = channelPhaseOffset.get(entry.edge.channel) ?? 0;
				const active = channelVisible && (!isZeroState || boost > 0.05);
				entry.line.visible = active;

				if (!active) {
					for (const koi of entry.fish) {
						for (let s = 0; s < KOI_TAIL_SEGMENTS; s++) {
							koiAlphas[koi.pointOffset + s] = 0;
						}
					}
					continue;
				}

				const fromNode = nodeMap.get(entry.edge.from);
				const toNode = nodeMap.get(entry.edge.to);
				if (!fromNode || !toNode) continue;

				const y0 = beadWorldY.get(fromNode.id) ?? stemH;
				const y1 = beadWorldY.get(toNode.id) ?? stemH;

				entry.start.set(fromNode.pos[0], y0, fromNode.pos[1]);
				entry.end.set(toNode.pos[0], y1, toNode.pos[1]);

				const distXZ = Math.hypot(entry.start.x - entry.end.x, entry.start.z - entry.end.z);
				// 高拱飘逸弧顶，呼应原型舒展交错的空中飞线
				const arcLift = 0.72 + distXZ * 0.28 + entry.edge.arcHeight * 0.44;
				entry.mid.set(
					(entry.start.x + entry.end.x) * 0.5,
					Math.max(y0, y1) + arcLift,
					(entry.start.z + entry.end.z) * 0.5,
				);

				const posArr = entry.positionAttr.array as Float32Array;
				for (let s = 0; s <= ARC_SEGMENTS; s++) {
					entry.curve.getPoint(s / ARC_SEGMENTS, tmpPoint);
					posArr[s * 3] = tmpPoint.x;
					posArr[s * 3 + 1] = tmpPoint.y;
					posArr[s * 3 + 2] = tmpPoint.z;
				}
				entry.positionAttr.needsUpdate = true;

				const connected = focusId !== null && (entry.edge.from === focusId || entry.edge.to === focusId);
				const dim = focusId !== null && !connected && boost < 0.05;
				const dimMul = dim ? 0.18 : 1;

				entry.uniforms.uOpacity.value = Math.min(
					0.96,
					((connected ? 0.84 : isDarkTheme ? 0.42 : 0.48) + boost * 0.34) * dimMul,
				);

				// 沿高拱弧线更新每尾游鱼的 18 节渐隐彗尾粒子
				for (const koi of entry.fish) {
					const headT = (koi.phase + elapsed * koi.speed + extraPhase) % 1;
					for (let s = 0; s < KOI_TAIL_SEGMENTS; s++) {
						const pi = koi.pointOffset + s;
						const frac = s / (KOI_TAIL_SEGMENTS - 1);
						const t = headT - frac * KOI_TAIL_SPAN;
						if (t < 0 || t > 1) {
							koiAlphas[pi] = 0;
							continue;
						}
						entry.curve.getPoint(t, tmpPoint);
						koiPositions[pi * 3] = tmpPoint.x;
						koiPositions[pi * 3 + 1] = tmpPoint.y;
						koiPositions[pi * 3 + 2] = tmpPoint.z;

						// 鱼头明亮、向尾尖按书法笔锋自然收隐，两端进出微珠平滑淡入淡出
						const endSmooth = Math.min(1, t / 0.06, (1 - t) / 0.06);
						const tailProfile = (1 - frac) ** 1.42;
						koiAlphas[pi] = Math.min(1, tailProfile * endSmooth * (connected || boost > 0.1 ? 1 : 0.92) * dimMul);
					}
				}
			}

			if (!isZeroState || channelBoostMap.size > 0) {
				koiPosAttr.needsUpdate = true;
				koiAlphaAttr.needsUpdate = true;
			}
		},
		setTheme(isDark) {
			isDarkTheme = isDark;
			koiUniforms.uIsDark.value = isDark ? 1 : 0;

			for (const entry of beacons) {
				const hex = getMorandiHex(entry.node.tone, isDark);
				entry.stemUniforms.uColor.value.set(hex);
				entry.touchpoint.material.color.set(hex);
				entry.bead.material.color.set(hex);
				entry.bead.material.emissive.set(hex);
				entry.bead.material.emissiveIntensity = isDark ? 0.28 : 0.12;
				entry.focusHaloMaterial.color.set(hex);
				entry.rippleUniforms.uColor.value.set(hex);
			}

			for (const entry of flowEntries) {
				const hex = getMorandiHex(entry.edge.tone, isDark);
				entry.uniforms.uColor.value.set(hex);
				scratchColor.set(hex);
				for (const koi of entry.fish) {
					for (let s = 0; s < KOI_TAIL_SEGMENTS; s++) {
						const pi = koi.pointOffset + s;
						koiColors[pi * 3] = scratchColor.r;
						koiColors[pi * 3 + 1] = scratchColor.g;
						koiColors[pi * 3 + 2] = scratchColor.b;
					}
				}
			}
			koiColorAttr.needsUpdate = true;
		},
		setLayers(layers) {
			currentVisibleFlows = layers.visibleFlows;
		},
		setPixelRatio(pixelRatio) {
			koiUniforms.uPixelRatio.value = pixelRatio;
		},
		dispose() {
			haloTexture.dispose();
			sharedStemGeo.dispose();
			sharedTouchpointGeo.dispose();
			sharedBeadGeo.dispose();
			sharedRippleGeo.dispose();
			for (const entry of beacons) {
				entry.stem.material.dispose();
				entry.touchpoint.material.dispose();
				entry.bead.material.dispose();
				entry.focusHaloMaterial.dispose();
				entry.focusRipple.material.dispose();
			}
			for (const entry of flowEntries) {
				entry.line.geometry.dispose();
				entry.line.material.dispose();
			}
			koiGeo.dispose();
			koiMaterial.dispose();
		},
	};
}
