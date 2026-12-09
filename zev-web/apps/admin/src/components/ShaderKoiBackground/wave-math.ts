/**
 * 锦鲤水池 3D 相机与池底平面常量（纯数值模块，零 Three.js 依赖）。
 * 供 StaticKoiFallback 0ms 首帧与 pond-water.ts / koi-scene.ts 共享同一条 S 形海浪曲线，
 * 确保首帧静态底与异步加载的 WebGL 池底像素级对齐且不把 Three.js 打入首屏主包。
 */
export const POND_CAMERA_Z = 14;
export const POND_BED_Z = -1.2;
export const POND_BED_PERSPECTIVE_SCALE = (POND_CAMERA_Z - POND_BED_Z) / POND_CAMERA_Z;

/**
 * 计算海浪在归一化横坐标 nx 处的动态潮波偏移量（与 GLSL oceanWaveOffset 完全同构）
 */
export function evaluateWaveOffset(nx: number, time: number): number {
	return (
		0.044 * Math.sin(nx * 3.1 - time * 1.1) +
		0.024 * Math.sin(nx * 5.6 + time * 0.82 + 1.4) +
		0.011 * Math.cos(nx * 9.2 - time * 1.55)
	);
}

/**
 * 计算归一化屏幕横坐标 nx ∈ [-1, 1] 处的海浪分割线纵坐标 ny ∈ [-1, 1]。
 * TS 仿生边界判定、StaticKoiFallback 静态底与 GLSL 池底着色器共享完全一致的曲线公式，保证像素级对齐。
 * 曲线从左下角优雅 S 形扫向右上角，让右侧登录卡片完全处于浅白水区。
 */
export function evaluateWaveSplitY(nx: number, time: number): number {
	const base = nx * 1.03 + 0.08 + 0.14 * Math.sin(nx * 2.9);
	return base + evaluateWaveOffset(nx, time);
}
