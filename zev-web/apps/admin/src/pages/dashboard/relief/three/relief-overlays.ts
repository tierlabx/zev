import * as THREE from "three";
import type {
	MorandiTone,
	ReliefFlowEdge,
	ReliefLayerState,
	ReliefNodeId,
	ReliefNodeItem,
	VisibleFlowsMap,
} from "../types";
import { getNodeAnchor3D, sampleReliefHeight } from "./relief-geometry";

const KOI_TAIL_SEGMENTS = 6;
const KOI_FISH_PER_EDGE = 2;

interface KoiFishEntry {
	phase: number;
	speed: number;
	segments: THREE.Mesh[];
	materials: THREE.MeshBasicMaterial[];
}

interface FlowLineEntry {
	edge: ReliefFlowEdge;
	group: THREE.Group;
	line: THREE.Line;
	material: THREE.LineBasicMaterial;
	curve: THREE.QuadraticBezierCurve3;
	fish: KoiFishEntry[];
}

interface NodeBeaconEntry {
	node: ReliefNodeItem;
	group: THREE.Group;
	innerRing: THREE.Mesh;
	innerMaterial: THREE.MeshBasicMaterial;
	outerRing: THREE.Mesh;
	outerMaterial: THREE.MeshBasicMaterial;
	rippleRing: THREE.Mesh;
	rippleMaterial: THREE.MeshBasicMaterial;
	pillar: THREE.Mesh;
	pillarMaterial: THREE.MeshBasicMaterial;
	orb: THREE.Mesh;
	orbMaterial: THREE.MeshStandardMaterial;
	clusterPoints: THREE.Points;
	clusterMaterial: THREE.PointsMaterial;
}

export interface ReliefOverlaysHandle {
	group: THREE.Group;
	update: (
		elapsed: number,
		selectedId: ReliefNodeId | null,
		hoveredId: ReliefNodeId | null,
		isZeroState: boolean,
	) => void;
	setTheme: (isDark: boolean) => void;
	setLayers: (layers: ReliefLayerState) => void;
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

/** 生成柔和圆形粒子纹理，避免方形像素块 */
function createSoftDotTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 64;
	canvas.height = 64;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
		grad.addColorStop(0, "rgba(255,255,255,1)");
		grad.addColorStop(0.45, "rgba(255,255,255,0.72)");
		grad.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 64, 64);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.needsUpdate = true;
	return texture;
}

/** 确定性伪随机序列 */
function seededUnit(seed: number): number {
	const x = Math.sin(seed * 91.3458) * 47453.5453;
	return x - Math.floor(x);
}

/**
 * 构建莫兰迪 3D 拓扑覆盖层：
 * - 立体节点底座双同心光环 + 扩散水波涟漪 + 垂直能量光柱 + 温润釉面球核 + 密度粒子簇
 * - 3D 贝塞尔空间弧线 + 莫兰迪五色“游鱼”渐隐彗尾脉冲粒子（呼应双锦鲤美学）
 */
export function createReliefOverlays(
	nodes: readonly ReliefNodeItem[],
	edges: readonly ReliefFlowEdge[],
	initialDark: boolean,
): ReliefOverlaysHandle {
	const group = new THREE.Group();
	const flowsGroup = new THREE.Group();
	const clustersGroup = new THREE.Group();
	const beaconsGroup = new THREE.Group();
	group.add(beaconsGroup, clustersGroup, flowsGroup);

	const dotTexture = createSoftDotTexture();
	const sharedKoiGeo = new THREE.SphereGeometry(0.036, 10, 10);
	const sharedOrbGeo = new THREE.SphereGeometry(0.088, 18, 18);
	const sharedPillarGeo = new THREE.CylinderGeometry(0.011, 0.018, 0.28, 10);
	const sharedInnerRingGeo = new THREE.RingGeometry(0.11, 0.145, 36);
	sharedInnerRingGeo.rotateX(-Math.PI / 2);
	const sharedOuterRingGeo = new THREE.RingGeometry(0.21, 0.245, 42);
	sharedOuterRingGeo.rotateX(-Math.PI / 2);
	const sharedRippleRingGeo = new THREE.RingGeometry(0.23, 0.255, 42);
	sharedRippleRingGeo.rotateX(-Math.PI / 2);

	const nodeMap = new Map<ReliefNodeId, ReliefNodeItem>();
	for (const node of nodes) {
		nodeMap.set(node.id, node);
	}

	let currentVisibleFlows: VisibleFlowsMap = {
		agent: true,
		tool: true,
		event: true,
		error: true,
	};

	const beacons: NodeBeaconEntry[] = nodes.map((node, nodeIdx) => {
		const anchor = getNodeAnchor3D(node, 0.025);
		const colorHex = getMorandiHex(node.tone, initialDark);
		const isCore = node.id === "core";

		const nodeGroup = new THREE.Group();
		nodeGroup.position.copy(anchor);

		const innerMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.72,
			side: THREE.DoubleSide,
			depthWrite: false,
		});
		const innerRing = new THREE.Mesh(sharedInnerRingGeo, innerMaterial);
		innerRing.scale.setScalar(isCore ? 1.24 : 1);

		const outerMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.36,
			side: THREE.DoubleSide,
			depthWrite: false,
		});
		const outerRing = new THREE.Mesh(sharedOuterRingGeo, outerMaterial);
		outerRing.scale.setScalar(isCore ? 1.24 : 1);

		const rippleMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0,
			side: THREE.DoubleSide,
			depthWrite: false,
		});
		const rippleRing = new THREE.Mesh(sharedRippleRingGeo, rippleMaterial);

		const pillarMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.52,
			depthWrite: false,
		});
		const pillar = new THREE.Mesh(sharedPillarGeo, pillarMaterial);
		pillar.position.y = 0.14;

		const orbMaterial = new THREE.MeshStandardMaterial({
			color: colorHex,
			emissive: colorHex,
			emissiveIntensity: initialDark ? 0.34 : 0.18,
			roughness: 0.28,
			metalness: 0.18,
		});
		const orb = new THREE.Mesh(sharedOrbGeo, orbMaterial);
		orb.position.y = 0.3;
		orb.scale.setScalar(isCore ? 1.18 : 0.94);

		nodeGroup.add(innerRing, outerRing, rippleRing, pillar, orb);
		beaconsGroup.add(nodeGroup);

		// 节点脚下高斯微粒晕簇
		const clusterPositions = new Float32Array(node.clusterCount * 3);
		for (let i = 0; i < node.clusterCount; i++) {
			const angle = seededUnit((nodeIdx + 1) * 1000 + i * 3) * Math.PI * 2;
			const spread = seededUnit((nodeIdx + 1) * 1000 + i * 3 + 1) ** 0.72 * 0.66;
			const px = node.pos[0] + Math.cos(angle) * spread;
			const pz = node.pos[1] + Math.sin(angle) * spread;
			const py = sampleReliefHeight(px, pz) + 0.04 + seededUnit(i * 17) * 0.05;
			clusterPositions[i * 3] = px;
			clusterPositions[i * 3 + 1] = py;
			clusterPositions[i * 3 + 2] = pz;
		}
		const clusterGeo = new THREE.BufferGeometry();
		clusterGeo.setAttribute("position", new THREE.BufferAttribute(clusterPositions, 3));
		const clusterMaterial = new THREE.PointsMaterial({
			color: colorHex,
			map: dotTexture,
			size: 0.095,
			transparent: true,
			opacity: 0.68,
			depthWrite: false,
			sizeAttenuation: true,
		});
		const clusterPoints = new THREE.Points(clusterGeo, clusterMaterial);
		clustersGroup.add(clusterPoints);

		return {
			node,
			group: nodeGroup,
			innerRing,
			innerMaterial,
			outerRing,
			outerMaterial,
			rippleRing,
			rippleMaterial,
			pillar,
			pillarMaterial,
			orb,
			orbMaterial,
			clusterPoints,
			clusterMaterial,
		};
	});

	const flowEntries: FlowLineEntry[] = [];
	edges.forEach((edge, idx) => {
		const fromNode = nodeMap.get(edge.from);
		const toNode = nodeMap.get(edge.to);
		if (!fromNode || !toNode) return;

		const start = getNodeAnchor3D(fromNode, 0.32);
		const end = getNodeAnchor3D(toNode, 0.32);
		const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
		mid.y = Math.max(start.y, end.y) + edge.arcHeight;

		const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
		const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
		const colorHex = getMorandiHex(edge.tone, initialDark);

		const edgeGroup = new THREE.Group();

		const material = new THREE.LineBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: initialDark ? 0.42 : 0.48,
			depthWrite: false,
		});
		const line = new THREE.Line(lineGeo, material);
		edgeGroup.add(line);

		// 每条弧线配备 2 尾莫兰迪游鱼渐隐拖尾粒子
		const fish: KoiFishEntry[] = [];
		for (let f = 0; f < KOI_FISH_PER_EDGE; f++) {
			const segments: THREE.Mesh[] = [];
			const materials: THREE.MeshBasicMaterial[] = [];
			for (let s = 0; s < KOI_TAIL_SEGMENTS; s++) {
				const segMat = new THREE.MeshBasicMaterial({
					color: s === 0 && initialDark ? "#f2f5fa" : colorHex,
					transparent: true,
					opacity: 0.9,
					depthWrite: false,
				});
				const segMesh = new THREE.Mesh(sharedKoiGeo, segMat);
				edgeGroup.add(segMesh);
				segments.push(segMesh);
				materials.push(segMat);
			}
			fish.push({
				phase: (idx * 0.23 + f * 0.51) % 1,
				speed: 0.145 + (idx % 3) * 0.025,
				segments,
				materials,
			});
		}

		flowsGroup.add(edgeGroup);
		flowEntries.push({
			edge,
			group: edgeGroup,
			line,
			material,
			curve,
			fish,
		});
	});

	const tmpPoint = new THREE.Vector3();

	return {
		group,
		update(elapsed, selectedId, hoveredId, isZeroState) {
			const focusId = hoveredId ?? selectedId;

			// 1. 节点立体底座双环、水波涟漪与球核脉动
			beacons.forEach((entry, i) => {
				const isCore = entry.node.id === "core";
				const isFocused = focusId === entry.node.id;
				const dim = focusId !== null && !isFocused;
				const baseScale = isCore ? 1.24 : 1;
				const breath = 1 + Math.sin(elapsed * 2.1 + i * 0.85) * 0.09;

				entry.innerRing.scale.setScalar(baseScale * (isFocused ? 1.18 : 1));
				entry.outerRing.scale.setScalar(baseScale * (isFocused ? breath * 1.2 : breath));
				entry.innerMaterial.opacity = dim ? 0.3 : isFocused ? 0.94 : 0.72;
				entry.outerMaterial.opacity = dim ? 0.14 : isFocused ? 0.56 : 0.34;
				entry.pillarMaterial.opacity = dim ? 0.18 : isFocused ? 0.86 : 0.5;
				entry.orb.scale.setScalar((isCore ? 1.18 : 0.94) * (isFocused ? 1.22 : 1));
				entry.clusterMaterial.opacity = dim ? 0.2 : isFocused ? 0.88 : isZeroState ? 0.26 : 0.62;

				// 核心节点或当前聚焦节点展现水波扩散涟漪
				if ((isFocused || isCore) && !isZeroState) {
					const pulse = (elapsed * 0.55 + (isCore ? 0 : 0.32)) % 1;
					entry.rippleRing.visible = true;
					entry.rippleRing.scale.setScalar(baseScale * (0.9 + pulse * 1.55));
					entry.rippleMaterial.opacity = (1 - pulse) * (isFocused ? 0.55 : 0.28) * (dim ? 0.3 : 1);
				} else {
					entry.rippleRing.visible = false;
				}
			});

			// 2. 空间弧线与游鱼彗尾脉冲粒子（真实零态时隐藏游鱼粒子，保持静谧待机）
			for (const entry of flowEntries) {
				const channelVisible = currentVisibleFlows[entry.edge.channel];
				entry.group.visible = channelVisible && !isZeroState;
				if (!entry.group.visible) continue;

				const connected = focusId !== null && (entry.edge.from === focusId || entry.edge.to === focusId);
				const dim = focusId !== null && !connected;
				const dimMul = dim ? 0.22 : 1;

				entry.material.opacity = (connected ? 0.84 : 0.45) * dimMul;

				for (const koi of entry.fish) {
					const headT = (koi.phase + elapsed * koi.speed) % 1;
					const tailStep = 0.022;
					for (let s = 0; s < koi.segments.length; s++) {
						const segMesh = koi.segments[s];
						const segMat = koi.materials[s];
						if (!segMesh || !segMat) continue;
						const t = headT - s * tailStep;
						if (t < 0 || t > 1) {
							segMesh.visible = false;
							continue;
						}
						segMesh.visible = true;
						entry.curve.getPoint(t, tmpPoint);
						segMesh.position.copy(tmpPoint);
						const frac = s / koi.segments.length;
						const profile = (1 - frac) ** 1.45;
						segMesh.scale.setScalar(Math.max(0.28, profile * (connected ? 1.25 : 0.95)));
						segMat.opacity = profile * 0.92 * dimMul;
					}
				}
			}
		},
		setTheme(isDark) {
			for (const entry of beacons) {
				const hex = getMorandiHex(entry.node.tone, isDark);
				entry.innerMaterial.color.set(hex);
				entry.outerMaterial.color.set(hex);
				entry.rippleMaterial.color.set(hex);
				entry.pillarMaterial.color.set(hex);
				entry.orbMaterial.color.set(hex);
				entry.orbMaterial.emissive.set(hex);
				entry.orbMaterial.emissiveIntensity = isDark ? 0.34 : 0.18;
				entry.clusterMaterial.color.set(hex);
			}
			for (const entry of flowEntries) {
				const hex = getMorandiHex(entry.edge.tone, isDark);
				entry.material.color.set(hex);
				for (const koi of entry.fish) {
					koi.materials.forEach((mat, idx) => {
						mat.color.set(idx === 0 && isDark ? "#f2f5fa" : hex);
					});
				}
			}
		},
		setLayers(layers) {
			clustersGroup.visible = layers.showClusters;
			currentVisibleFlows = layers.visibleFlows;
		},
		dispose() {
			dotTexture.dispose();
			sharedKoiGeo.dispose();
			sharedOrbGeo.dispose();
			sharedPillarGeo.dispose();
			sharedInnerRingGeo.dispose();
			sharedOuterRingGeo.dispose();
			sharedRippleRingGeo.dispose();
			for (const entry of beacons) {
				entry.innerMaterial.dispose();
				entry.outerMaterial.dispose();
				entry.rippleMaterial.dispose();
				entry.pillarMaterial.dispose();
				entry.orbMaterial.dispose();
				entry.clusterPoints.geometry.dispose();
				entry.clusterMaterial.dispose();
			}
			for (const entry of flowEntries) {
				entry.line.geometry.dispose();
				entry.material.dispose();
				for (const koi of entry.fish) {
					for (const mat of koi.materials) {
						mat.dispose();
					}
				}
			}
		},
	};
}
