import type { AvatarShape } from "./types";

export interface AvatarShapeMeta {
	id: AvatarShape;
	label: string;
	labelEn: string;
}

/** 14 种几何身体形状元数据（顺序对齐 Bloub） */
export const AVATAR_SHAPES: AvatarShapeMeta[] = [
	{ id: "circle", label: "圆形", labelEn: "Circle" },
	{ id: "pebble", label: "鹅卵石", labelEn: "Pebble" },
	{ id: "squircle", label: "超椭圆", labelEn: "Squircle" },
	{ id: "pill", label: "胶囊", labelEn: "Pill" },
	{ id: "triangle", label: "三角", labelEn: "Triangle" },
	{ id: "hexagon", label: "六边形", labelEn: "Hexagon" },
	{ id: "cloud", label: "云朵", labelEn: "Cloud" },
	{ id: "drop", label: "水滴", labelEn: "Drop" },
	{ id: "square", label: "方砖", labelEn: "Square" },
	{ id: "diamond", label: "菱形", labelEn: "Diamond" },
	{ id: "pentagon", label: "五边形", labelEn: "Pentagon" },
	{ id: "ghost", label: "幽灵", labelEn: "Ghost" },
	{ id: "scallop", label: "贝壳", labelEn: "Scallop" },
	{ id: "octopus", label: "章鱼", labelEn: "Octopus" },
];

/** 供 WebGL 片元着色器使用的形状编号映射 */
export const SHAPE_INDEX: Record<AvatarShape, number> = {
	circle: 0,
	pebble: 1,
	squircle: 2,
	pill: 3,
	triangle: 4,
	hexagon: 5,
	cloud: 6,
	drop: 7,
	square: 8,
	diamond: 9,
	pentagon: 10,
	ghost: 11,
	scallop: 12,
	octopus: 13,
};

/**
 * 14 种几何形状的 SVG Path（统一 viewBox="0 0 120 120"，中心 (60, 60)，最大外接半径 ≤ 46）。
 * 留出充足内边距以确保圆形容器裁剪与轨道/毛绒边缘特效不溢出。
 */
export const SHAPE_PATHS: Record<AvatarShape, string> = {
	// 圆形
	circle: "M 60 18 A 42 42 0 1 1 59.99 18 Z",
	// 鹅卵石（柔和有机不对称卵形）
	pebble: "M 60 19 C 83 18, 102 35, 101 58 C 100 84, 81 101, 56 100 C 31 99, 17 82, 19 56 C 21 33, 39 20, 60 19 Z",
	// 超椭圆（Bloub 标志性 Squircle）
	squircle: "M 60 17 C 90 17, 103 30, 103 60 C 103 90, 90 103, 60 103 C 30 103, 17 90, 17 60 C 17 30, 30 17, 60 17 Z",
	// 胶囊（横向饱满椭圆胶囊）
	pill: "M 42 29 L 78 29 A 31 31 0 0 1 78 91 L 42 91 A 31 31 0 0 1 42 29 Z",
	// 圆角三角
	triangle: "M 52.8 24.4 Q 60 12.2 67.2 24.4 L 98.4 78.6 Q 105.6 91 91.2 91 L 28.8 91 Q 14.4 91 21.6 78.6 Z",
	// 圆角六边形
	hexagon:
		"M 52.5 21.5 Q 60 17.2 67.5 21.5 L 90.8 35 Q 98.2 39.3 98.2 47.9 L 98.2 72.1 Q 98.2 80.7 90.8 85 L 67.5 98.5 Q 60 102.8 52.5 98.5 L 29.2 85 Q 21.8 80.7 21.8 72.1 L 21.8 47.9 Q 21.8 39.3 29.2 35 Z",
	// 云朵
	cloud:
		"M 34 86 C 21 86, 15 74, 21 63 C 19 49, 28 38, 41 39 C 46 25, 65 21, 76 31 C 89 29, 100 39, 98 52 C 107 60, 104 79, 90 85 C 84 87, 74 87, 60 87 C 46 87, 38 86, 34 86 Z",
	// 水滴
	drop: "M 60 16 C 65 26, 95 50, 95 70 C 95 89, 79 103, 60 103 C 41 103, 25 89, 25 70 C 25 50, 55 26, 60 16 Z",
	// 圆角方砖
	square: "M 34 21 L 86 21 Q 99 21 99 34 L 99 86 Q 99 99 86 99 L 34 99 Q 21 99 21 86 L 21 34 Q 21 21 34 21 Z",
	// 圆角菱形
	diamond:
		"M 52.2 21.5 Q 60 13.8 67.8 21.5 L 98.5 52.2 Q 106.2 60 98.5 67.8 L 67.8 98.5 Q 60 106.2 52.2 98.5 L 21.5 67.8 Q 13.8 60 21.5 52.2 Z",
	// 圆角五边形
	pentagon:
		"M 52.4 20.6 Q 60 15.2 67.6 20.6 L 94.6 40.3 Q 102.2 45.8 99.3 54.8 L 89 86.5 Q 86.1 95.5 76.7 95.5 L 43.3 95.5 Q 33.9 95.5 31 86.5 L 20.7 54.8 Q 17.8 45.8 25.4 40.3 Z",
	// 幽灵（顶部圆润 + 底部柔波浪）
	ghost:
		"M 25 56 C 25 32, 40 17, 60 17 C 80 17, 95 32, 95 56 L 95 92 C 95 99, 88 102, 83 96 C 78 90, 72 90, 68 96 C 64 102, 56 102, 52 96 C 48 90, 42 90, 37 96 C 32 102, 25 99, 25 92 Z",
	// 贝壳（上部半圆花边 + 底部平缓）
	scallop:
		"M 19 82 C 16 70, 21 57, 29 52 C 29 38, 41 28, 52 30 C 57 20, 71 20, 76 30 C 87 28, 97 38, 95 52 C 103 58, 106 71, 101 82 C 96 92, 84 95, 60 95 C 36 95, 24 92, 19 82 Z",
	// 章鱼（圆顶头 + 底部短圆触手）
	octopus:
		"M 26 55 C 26 32, 41 18, 60 18 C 79 18, 94 32, 94 55 C 94 64, 92 71, 90 76 L 97 85 C 101 91, 94 98, 88 94 L 78 86 C 75 94, 67 99, 60 94 C 53 99, 45 94, 42 86 L 32 94 C 26 98, 19 91, 23 85 L 30 76 C 28 71, 26 64, 26 55 Z",
};
