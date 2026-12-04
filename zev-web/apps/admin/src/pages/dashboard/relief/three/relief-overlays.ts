import * as THREE from "three";
import type { ReliefFlowEdge, ReliefLayerState, ReliefNodeId, ReliefNodeItem, SemanticTone } from "../types";
import { getNodeAnchor3D, sampleReliefHeight } from "./relief-geometry";

interface FlowLineEntry {
	edge: ReliefFlowEdge;
	line: THREE.Line;
	material: THREE.LineBasicMaterial;
	curve: THREE.QuadraticBezierCurve3;
	pulseMesh: THREE.Mesh;
	pulseMaterial: THREE.MeshBasicMaterial;
	phase: number;
	speed: number;
}

interface NodeBeaconEntry {
	node: ReliefNodeItem;
	innerRing: THREE.Mesh;
	innerMaterial: THREE.MeshBasicMaterial;
	outerRing: THREE.Mesh;
	outerMaterial: THREE.MeshBasicMaterial;
	clusterPoints: THREE.Points;
	clusterMaterial: THREE.PointsMaterial;
}

export interface ReliefOverlaysHandle {
	group: THREE.Group;
	update: (elapsed: number, selectedId: ReliefNodeId | null, hoveredId: ReliefNodeId | null) => void;
	setTheme: (isDark: boolean) => void;
	setLayers: (layers: ReliefLayerState) => void;
	dispose: () => void;
}

/** 与 ZEV index.css 语义色板一致的 3D 渲染色值 */
function getToneHex(tone: SemanticTone, isDark: boolean): string {
	switch (tone) {
		case "primary":
			return isDark ? "#60a5fa" : "#2563eb";
		case "info":
			return isDark ? "#22d3ee" : "#0891b2";
		case "success":
			return isDark ? "#34d399" : "#10b981";
		case "warning":
			return isDark ? "#fbbf24" : "#f59e0b";
	}
}

/** 生成柔和圆形粒子纹理，避免方形像素点 */
function createSoftDotTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 64;
	canvas.height = 64;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
		grad.addColorStop(0, "rgba(255,255,255,1)");
		grad.addColorStop(0.42, "rgba(255,255,255,0.75)");
		grad.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 64, 64);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.needsUpdate = true;
	return texture;
}

/** 伪随机序列，保证粒子集群分布稳定可复现 */
function seededUnit(seed: number): number {
	const x = Math.sin(seed * 91.3458) * 47453.5453;
	return x - Math.floor(x);
}

/**
 * 构建 3D 沙盘覆盖层：节点脉冲光环、密度粒子集群、贝塞尔弧形飞线与流动脉冲微粒。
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
	const sharedPulseGeometry = new THREE.SphereGeometry(0.036, 12, 12);
	const sharedInnerRingGeo = new THREE.RingGeometry(0.08, 0.14, 32);
	sharedInnerRingGeo.rotateX(-Math.PI / 2);
	const sharedOuterRingGeo = new THREE.RingGeometry(0.16, 0.24, 32);
	sharedOuterRingGeo.rotateX(-Math.PI / 2);

	const nodeMap = new Map<ReliefNodeId, ReliefNodeItem>();
	for (const node of nodes) {
		nodeMap.set(node.id, node);
	}

	const beacons: NodeBeaconEntry[] = nodes.map((node, nodeIdx) => {
		const anchor = getNodeAnchor3D(node, 0.025);
		const colorHex = getToneHex(node.tone, initialDark);

		const innerMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.72,
			side: THREE.DoubleSide,
			depthWrite: false,
		});
		const innerRing = new THREE.Mesh(sharedInnerRingGeo, innerMaterial);
		innerRing.position.copy(anchor);

		const outerMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.26,
			side: THREE.DoubleSide,
			depthWrite: false,
		});
		const outerRing = new THREE.Mesh(sharedOuterRingGeo, outerMaterial);
		outerRing.position.copy(anchor);

		beaconsGroup.add(innerRing, outerRing);

		// 在每个业务节点脚下构造高斯分布的密度粒子集群
		const clusterPositions = new Float32Array(node.clusterCount * 3);
		for (let i = 0; i < node.clusterCount; i++) {
			const angle = seededUnit((nodeIdx + 1) * 1000 + i * 3) * Math.PI * 2;
			const spread = seededUnit((nodeIdx + 1) * 1000 + i * 3 + 1) ** 0.72 * 0.62;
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
			size: 0.11,
			transparent: true,
			opacity: 0.85,
			depthWrite: false,
			sizeAttenuation: true,
		});
		const clusterPoints = new THREE.Points(clusterGeo, clusterMaterial);
		clustersGroup.add(clusterPoints);

		return {
			node,
			innerRing,
			innerMaterial,
			outerRing,
			outerMaterial,
			clusterPoints,
			clusterMaterial,
		};
	});

	const flowEntries: FlowLineEntry[] = [];
	edges.forEach((edge, idx) => {
		const fromNode = nodeMap.get(edge.from);
		const toNode = nodeMap.get(edge.to);
		if (!fromNode || !toNode) return;

		const start = getNodeAnchor3D(fromNode, 0.04);
		const end = getNodeAnchor3D(toNode, 0.04);
		const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
		mid.y = Math.max(start.y, end.y) + edge.arcHeight;

		const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
		const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
		const colorHex = getToneHex(edge.tone, initialDark);

		const material = new THREE.LineBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.54,
			depthWrite: false,
		});
		const line = new THREE.Line(lineGeo, material);

		const pulseMaterial = new THREE.MeshBasicMaterial({
			color: colorHex,
			transparent: true,
			opacity: 0.92,
		});
		const pulseMesh = new THREE.Mesh(sharedPulseGeometry, pulseMaterial);
		flowsGroup.add(line, pulseMesh);

		flowEntries.push({
			edge,
			line,
			material,
			curve,
			pulseMesh,
			pulseMaterial,
			phase: (idx * 0.23) % 1,
			speed: 0.18 + edge.weight * 0.14,
		});
	});

	const tmpPoint = new THREE.Vector3();

	return {
		group,
		update(elapsed, selectedId, hoveredId) {
			const focusId = hoveredId ?? selectedId;

			// 更新节点脉冲光环与粒子集群高亮
			beacons.forEach((entry, i) => {
				const isFocused = focusId === entry.node.id;
				const dim = focusId !== null && !isFocused;
				const pulse = 1 + Math.sin(elapsed * 2.4 + i * 0.9) * 0.16;

				entry.outerRing.scale.setScalar(isFocused ? pulse * 1.25 : pulse);
				entry.innerRing.scale.setScalar(isFocused ? 1.22 : 1);
				entry.innerMaterial.opacity = dim ? 0.35 : isFocused ? 0.95 : 0.72;
				entry.outerMaterial.opacity = dim ? 0.1 : isFocused ? 0.45 : 0.24;
				entry.clusterMaterial.opacity = dim ? 0.28 : isFocused ? 0.98 : 0.82;
				entry.clusterMaterial.size = isFocused ? 0.135 : 0.11;
			});

			// 更新 3D 贝塞尔弧形飞线高亮与流光脉冲位置
			for (const entry of flowEntries) {
				const connected = focusId !== null && (entry.edge.from === focusId || entry.edge.to === focusId);
				const dim = focusId !== null && !connected;

				entry.material.opacity = dim ? 0.12 : connected ? 0.92 : 0.52;
				entry.pulseMaterial.opacity = dim ? 0.16 : 0.96;

				const t = (elapsed * entry.speed + entry.phase) % 1;
				entry.curve.getPoint(t, tmpPoint);
				entry.pulseMesh.position.copy(tmpPoint);
				const scale = connected ? 1.3 : dim ? 0.65 : 1;
				entry.pulseMesh.scale.setScalar(scale);
			}
		},
		setTheme(isDark) {
			for (const entry of beacons) {
				const hex = getToneHex(entry.node.tone, isDark);
				entry.innerMaterial.color.set(hex);
				entry.outerMaterial.color.set(hex);
				entry.clusterMaterial.color.set(hex);
			}
			for (const entry of flowEntries) {
				const hex = getToneHex(entry.edge.tone, isDark);
				entry.material.color.set(hex);
				entry.pulseMaterial.color.set(hex);
			}
		},
		setLayers(layers) {
			flowsGroup.visible = layers.showFlows;
			clustersGroup.visible = layers.showClusters;
		},
		dispose() {
			dotTexture.dispose();
			sharedPulseGeometry.dispose();
			sharedInnerRingGeo.dispose();
			sharedOuterRingGeo.dispose();
			for (const entry of beacons) {
				entry.innerMaterial.dispose();
				entry.outerMaterial.dispose();
				entry.clusterPoints.geometry.dispose();
				entry.clusterMaterial.dispose();
			}
			for (const entry of flowEntries) {
				entry.line.geometry.dispose();
				entry.material.dispose();
				entry.pulseMaterial.dispose();
			}
		},
	};
}
