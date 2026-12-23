import type {
	AvatarAction,
	AvatarChannel,
	AvatarClip,
	AvatarEase,
	AvatarExpression,
	AvatarKey,
	ExpressionPreset,
} from "./types";

export const EXPRESSION_PRESETS: Record<AvatarExpression, ExpressionPreset> = {
	neutral: { lid: 1, bend: 0, cut: 0, eyeScale: 1, tiltBias: 0 },
	curious: { lid: 1, bend: 0, cut: 0, eyeScale: 1.04, tiltBias: -7 },
	happy: { lid: 0.94, bend: 0.95, cut: 0, eyeScale: 1, tiltBias: 3 },
	wink: { lid: 1, bend: 0.15, cut: 0, rightWink: 1, eyeScale: 1, tiltBias: 5 },
	sleepy: { lid: 0.36, bend: 0, cut: 0, eyeScale: 0.95, tiltBias: -3 },
	focused: { lid: 0.64, bend: 0, cut: 0.25, eyeScale: 0.92, tiltBias: 0 },
	angry: { lid: 0.84, bend: 0, cut: 0.95, eyeScale: 0.96, tiltBias: 0 },
	surprised: { lid: 1, bend: 0, cut: 0, eyeScale: 1.24, tiltBias: 0 },
};

export const BUILTIN_CLIPS: Record<AvatarAction, AvatarClip> = {
	blink: {
		layer: "blink",
		tracks: {
			lid: [
				[0, "from"],
				[0.065, 0, "in"],
				[0.105, 0, "linear"],
				[0.19, "base", "out"],
			],
		},
	},
	nod: {
		layer: "action",
		tracks: {
			pitch: [
				[0, 0],
				[0.11, 13, "out"],
				[0.24, -3, "inOut"],
				[0.36, 7, "inOut"],
				[0.52, 0, "out"],
			],
			y: [
				[0, 0],
				[0.11, 0.04, "out"],
				[0.24, -0.015, "inOut"],
				[0.36, 0.02, "inOut"],
				[0.52, 0, "out"],
			],
			sy: [
				[0, 0],
				[0.11, -0.045, "out"],
				[0.24, 0.015, "inOut"],
				[0.52, 0, "out"],
			],
		},
	},
	shake: {
		layer: "action",
		tracks: {
			yaw: [
				[0, 0],
				[0.09, -15, "out"],
				[0.2, 15, "inOut"],
				[0.31, -10, "inOut"],
				[0.42, 7, "inOut"],
				[0.56, 0, "out"],
			],
			roll: [
				[0, 0],
				[0.09, -4, "out"],
				[0.2, 4, "inOut"],
				[0.31, -2.5, "inOut"],
				[0.56, 0, "out"],
			],
		},
	},
	happy: {
		layer: "action",
		tracks: {
			lid: [
				[0, "from"],
				[0.07, 0.25, "in"],
				[0.16, 0.94, "out"],
				[0.72, 0.94, "linear"],
				[0.86, "base", "inOut"],
			],
			bend: [
				[0, "from"],
				[0.14, 1, "outBack"],
				[0.72, 1, "linear"],
				[0.86, "base", "inOut"],
			],
			y: [
				[0, 0],
				[0.14, -0.06, "outBack"],
				[0.28, 0.018, "inOut"],
				[0.42, -0.028, "out"],
				[0.6, 0, "inOut"],
			],
			roll: [
				[0, 0],
				[0.16, 6, "outBack"],
				[0.44, -4, "inOut"],
				[0.72, 0, "out"],
			],
		},
	},
	angry: {
		layer: "action",
		tracks: {
			cut: [
				[0, "from"],
				[0.1, 1, "out"],
				[0.65, 1, "linear"],
				[0.82, "base", "inOut"],
			],
			pitch: [
				[0, 0],
				[0.12, 8, "out"],
				[0.65, 6, "linear"],
				[0.82, 0, "out"],
			],
			x: [
				[0, 0],
				[0.06, -0.028, "out"],
				[0.12, 0.028, "inOut"],
				[0.18, -0.018, "inOut"],
				[0.24, 0, "out"],
			],
		},
	},
};

export interface SpringValue {
	value: number;
	velocity: number;
}

/** 半隐式欧拉弹簧步进 */
export function stepSpring(state: SpringValue, target: number, stiffness: number, damping: number, dt: number): void {
	const force = (target - state.value) * stiffness;
	const accel = force - state.velocity * damping;
	state.velocity += accel * dt;
	state.value += state.velocity * dt;
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/** 缓动函数 */
export function applyEase(t: number, ease: AvatarEase = "inOut"): number {
	const x = clamp(t, 0, 1);
	switch (ease) {
		case "linear":
			return x;
		case "in":
			return x * x * x;
		case "out":
			return 1 - (1 - x) ** 3;
		case "outBack": {
			const c1 = 1.70158;
			const c3 = c1 + 1;
			return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
		}
		default:
			return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
	}
}

export interface ActiveClip {
	clip: AvatarClip;
	elapsed: number;
	duration: number;
	fromValues: Partial<Record<AvatarChannel, number>>;
	resolve: () => void;
}

export function getClipDuration(clip: AvatarClip): number {
	let maxTime = 0;
	for (const keys of Object.values(clip.tracks)) {
		if (!keys || keys.length === 0) continue;
		const last = keys[keys.length - 1];
		if (last && last[0] > maxTime) {
			maxTime = last[0];
		}
	}
	return maxTime;
}

function resolveKeyValue(
	raw: number | "base" | "from",
	channel: AvatarChannel,
	base: Record<AvatarChannel, number>,
	from: Partial<Record<AvatarChannel, number>>,
): number {
	if (raw === "base") return base[channel];
	if (raw === "from") return from[channel] ?? base[channel];
	return raw;
}

export function sampleClipTrack(
	keys: AvatarKey[],
	time: number,
	channel: AvatarChannel,
	base: Record<AvatarChannel, number>,
	from: Partial<Record<AvatarChannel, number>>,
): number {
	if (keys.length === 0) return base[channel];
	const first = keys[0];
	if (!first || time <= first[0]) {
		return resolveKeyValue(first ? first[1] : "base", channel, base, from);
	}
	const last = keys[keys.length - 1];
	if (!last || time >= last[0]) {
		return resolveKeyValue(last ? last[1] : "base", channel, base, from);
	}
	for (let i = 0; i < keys.length - 1; i += 1) {
		const a = keys[i];
		const b = keys[i + 1];
		if (!a || !b) continue;
		if (time >= a[0] && time <= b[0]) {
			const span = Math.max(0.0001, b[0] - a[0]);
			const progress = applyEase((time - a[0]) / span, b[2] ?? "inOut");
			const va = resolveKeyValue(a[1], channel, base, from);
			const vb = resolveKeyValue(b[1], channel, base, from);
			return va + (vb - va) * progress;
		}
	}
	return base[channel];
}

/**
 * 将鼠标相对头像中心的像素偏移平滑饱和映射为目标视线角 [yaw, pitch]（度）。
 * 越靠近中心越精准正视，越远平滑饱和到 ±maxYaw / ±maxPitch，避免僵硬截断。
 */
export function pointerToGaze(dx: number, dy: number, radiusPx: number, maxYaw = 24, maxPitch = 16): [number, number] {
	const scale = Math.max(radiusPx, 120);
	const nx = Math.tanh(dx / scale);
	const ny = Math.tanh(dy / scale);
	return [nx * maxYaw, ny * maxPitch];
}
