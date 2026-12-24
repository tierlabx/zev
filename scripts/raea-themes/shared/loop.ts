/**
 * ZEV 主题背景 raea 渲染公共常量与确定性无缝循环工具
 * 所有动画均通过 loopPhase / loopWave / createParticleSeeds 保持帧纯与 6 秒首尾无缝循环
 */

export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 24;
export const DURATION_FRAMES = 144;
export const LOOP_SECONDS = DURATION_FRAMES / FPS; // 6.0s
export const TAU = Math.PI * 2;

/** 当前帧在 [0, 1) 内的归一化进度 */
export function loopUnit(frame: number): number {
	const wrapped = ((frame % DURATION_FRAMES) + DURATION_FRAMES) % DURATION_FRAMES;
	return wrapped / DURATION_FRAMES;
}

/** 当前帧在 [0, 2π) 内的循环相位（弧度） */
export function loopPhase(frame: number): number {
	return loopUnit(frame) * TAU;
}

/** 整周期正弦波：cycles 必须为整数，保证第 0 帧与第 144 帧完全连续 */
export function loopWave(frame: number, cycles = 1, offset = 0): number {
	return Math.sin(loopPhase(frame) * cycles + offset);
}

/** 整周期余弦波 */
export function loopCos(frame: number, cycles = 1, offset = 0): number {
	return Math.cos(loopPhase(frame) * cycles + offset);
}

/** 确定性伪随机哈希，返回 [0, 1) */
export function hash01(seed: number): number {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
	return x - Math.floor(x);
}

export interface ParticleSeed {
	id: number;
	u: number;
	v: number;
	w: number;
	phase: number;
	scale: number;
	speedCycles: number;
	tilt: number;
	huePick: number;
}

/** 模块顶层生成稳定的粒子种子数组，避免帧间闪烁 */
export function createParticleSeeds(count: number, salt: number): ParticleSeed[] {
	return Array.from({ length: count }, (_, i) => {
		const b = salt * 1000 + i * 17.31;
		return {
			id: i,
			u: hash01(b + 1.1),
			v: hash01(b + 2.3),
			w: hash01(b + 3.7),
			phase: hash01(b + 5.1) * TAU,
			scale: 0.55 + hash01(b + 7.9) * 0.9,
			speedCycles: 1 + Math.floor(hash01(b + 11.3) * 2),
			tilt: hash01(b + 13.7) * TAU,
			huePick: hash01(b + 19.1),
		};
	});
}

/** 在 [a, b] 范围内按 t ∈ [0, 1] 线性插值 */
export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

/** 夹紧数值 */
export function clamp(val: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, val));
}

/** 弧度转换 */
export function deg(degrees: number): number {
	return (degrees * Math.PI) / 180;
}
