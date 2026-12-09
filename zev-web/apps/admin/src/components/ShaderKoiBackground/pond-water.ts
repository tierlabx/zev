import * as THREE from "three";
import { evaluateWaveSplitY, POND_BED_Z } from "./wave-math";

export { evaluateWaveSplitY };

export const MAX_RIPPLES = 16;

/**
 * 将 #RRGGBB 十六进制颜色直接解析为 sRGB 归一化 vec3（避免 THREE.Color 自动线性化导致与 CSS 底色产生亮度偏差）
 */
export function parseHexToSrgbVec3(hex: string, target: THREE.Vector3): THREE.Vector3 {
	const cleaned = hex.trim().replace(/^#/, "");
	if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
		const r = Number.parseInt(cleaned.slice(0, 2), 16) / 255;
		const g = Number.parseInt(cleaned.slice(2, 4), 16) / 255;
		const b = Number.parseInt(cleaned.slice(4, 6), 16) / 255;
		return target.set(r, g, b);
	}
	return target.set(243 / 255, 244 / 255, 246 / 255);
}

/**
 * 16 槽位环形涟漪缓冲管理器（Zero-Allocation，直接复用 uniform vec4 数组）
 * 每个槽位存储 (worldX, worldY, birthTime, strength)
 */
export class RippleManager {
	public readonly uniformArray: THREE.Vector4[];
	private cursor = 0;
	private lastTrailX = Number.NaN;
	private lastTrailY = Number.NaN;
	private lastTrailTime = -10;

	public constructor() {
		this.uniformArray = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
	}

	/** 立即发射一枚新涟漪 */
	public emit(worldX: number, worldY: number, time: number, strength: number): void {
		const slot = this.uniformArray[this.cursor];
		slot.set(worldX, worldY, time, strength);
		this.cursor = (this.cursor + 1) % MAX_RIPPLES;
	}

	/** 按距离与时间节流发射尾迹涟漪，避免每帧刷爆 16 槽位 */
	public emitTrail(
		worldX: number,
		worldY: number,
		time: number,
		strength: number,
		minDist = 0.55,
		minInterval = 0.11,
	): void {
		if (time - this.lastTrailTime < minInterval) {
			return;
		}
		if (!Number.isNaN(this.lastTrailX)) {
			const dx = worldX - this.lastTrailX;
			const dy = worldY - this.lastTrailY;
			if (dx * dx + dy * dy < minDist * minDist) {
				return;
			}
		}
		this.lastTrailX = worldX;
		this.lastTrailY = worldY;
		this.lastTrailTime = time;
		this.emit(worldX, worldY, time, strength);
	}
}

const COMMON_WAVE_GLSL = /* glsl */ `
	uniform float uTime;
	uniform vec2 uViewportHalf;
	uniform vec4 uRipples[16];
	uniform float uExitProgress;
	uniform float uExitMode;
	uniform vec3 uTargetBg;

	float oceanWaveOffset(float nx, float t) {
		return 0.044 * sin(nx * 3.1 - t * 1.1)
			+ 0.024 * sin(nx * 5.6 + t * 0.82 + 1.4)
			+ 0.011 * cos(nx * 9.2 - t * 1.55);
	}

	float evaluateSplitCurve(float nx, float t) {
		float base = nx * 1.03 + 0.08 + 0.14 * sin(nx * 2.9);
		return base + oceanWaveOffset(nx, t);
	}

	float easeOutExpo(float x) {
		float t = clamp(x, 0.0, 1.0);
		return t >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * t);
	}

	// 计算世界坐标处所有活跃涟漪的叠加高度与柔和二维法线梯度 (dh/dx, dh/dy, height)
	vec3 sampleRipples(vec2 worldPos) {
		float totalH = 0.0;
		vec2 grad = vec2(0.0);
		for (int i = 0; i < 16; i++) {
			vec4 r = uRipples[i];
			float age = uTime - r.z;
			if (age > 0.0 && age < 2.4 && r.w > 0.001) {
				vec2 d = worldPos - r.xy;
				float dist = length(d) + 0.0001;
				float waveFront = age * 2.45;
				float band = dist - waveFront;
				float env = exp(-band * band * 1.25) * exp(-age * 1.45) * exp(-dist * 0.24) * r.w;
				float phase = band * 5.8;
				float wave = sin(phase);
				float dWave = cos(phase) * 0.85 - band * 0.38 * wave;
				totalH += wave * env * 0.16;
				grad += (d / dist) * (dWave * env);
			}
		}
		float gLen = length(grad);
		if (gLen > 0.72) {
			grad = grad * (0.72 / gLen);
		}
		return vec3(grad, totalH);
	}
`;

const POND_VERTEX_SHADER = /* glsl */ `
	varying vec2 vWorldPos;
	void main() {
		vec4 wp = modelMatrix * vec4(position, 1.0);
		vWorldPos = wp.xy;
		gl_Position = projectionMatrix * viewMatrix * wp;
	}
`;

const POND_BED_FRAGMENT_SHADER = /* glsl */ `
	${COMMON_WAVE_GLSL}
	varying vec2 vWorldPos;

	void main() {
		vec3 rip = sampleRipples(vWorldPos);
		float diveRefractBoost = (uExitMode > 1.5 && uExitMode < 2.5)
			? (1.0 + uExitProgress * 1.35)
			: 1.0;

		// 克制的水波折射：交互涟漪掠过海浪分割线时产生柔和的局部弯折
		vec2 refractedWorld = vWorldPos - rip.xy * (0.075 * diveRefractBoost);
		vec2 p = refractedWorld / max(uViewportHalf, vec2(1.0));

		float waveTime = uTime;
		float splitShift = 0.0;
		float waveAmp = 1.0;
		if (uExitMode > 0.5 && uExitMode < 1.5 && uExitProgress > 0.001) {
			// ink-surge：S 形水墨浪线顺势放大并向全屏漫卷推进
			float surge = easeOutExpo(uExitProgress);
			waveTime = uTime + surge * 2.4;
			splitShift = -surge * 2.25;
			waveAmp = 1.0 + sin(min(uExitProgress, 1.0) * 3.14159265) * 1.15;
		}

		float baseCurve = p.x * 1.03 + 0.08 + 0.14 * sin(p.x * 2.9);
		float splitY = baseCurve + oceanWaveOffset(p.x, waveTime) * waveAmp + splitShift;
		float splitDist = p.y - splitY;

		// 利落而微润的海浪墨白主分界
		float inkMask = smoothstep(-0.007, 0.007, splitDist);

		// 零泛黄极简黑白灰渐变基调（B >= G >= R）
		float radialVignette = clamp(length(p * vec2(0.75, 0.90)), 0.0, 1.4);
		vec3 blackPond = mix(vec3(0.036, 0.040, 0.048), vec3(0.006, 0.008, 0.012), radialVignette * 0.75);
		vec3 whitePond = mix(vec3(0.955, 0.960, 0.968), vec3(0.892, 0.902, 0.918), radialVignette * 0.45);

		// 海浪分割线旁的错拍半透明潮水波带，增强海浪推进的视觉动感
		float tide1Y = baseCurve + oceanWaveOffset(p.x, waveTime - 0.65) * waveAmp + splitShift - 0.026;
		float tide2Y = baseCurve + oceanWaveOffset(p.x, waveTime - 1.35) * waveAmp + splitShift - 0.056;
		float band1 = smoothstep(0.005, -0.005, p.y - tide1Y) * smoothstep(-0.048, 0.0, p.y - tide1Y);
		float band2 = smoothstep(0.005, -0.005, p.y - tide2Y) * smoothstep(-0.068, 0.0, p.y - tide2Y);

		// 极轻柔的浪涌层次：白区侧呈现淡淡水波退潮感，黑区浪峰边带有极微弱银光
		whitePond = mix(whitePond, vec3(0.835, 0.850, 0.872), band1 * (1.0 - inkMask) * 0.36);
		whitePond = mix(whitePond, vec3(0.865, 0.878, 0.895), band2 * (1.0 - inkMask) * 0.22);

		float crestGlow = smoothstep(0.022, 0.0, splitDist) * inkMask;
		blackPond += vec3(0.038, 0.042, 0.052) * crestGlow;

		// 交互水波对池底产生极克制的水下微光（避免黑区出现圆盘亮斑）
		float rippleShimmer = clamp(rip.z * 1.4, 0.0, 0.16);
		blackPond += vec3(0.010, 0.012, 0.016) * rippleShimmer;
		whitePond -= vec3(0.008, 0.010, 0.014) * rippleShimmer;

		vec3 baseCol = mix(whitePond, blackPond, inkMask);

		// 退出过场底色收敛
		if (uExitMode > 0.5 && uExitMode < 1.5 && uExitProgress > 0.001) {
			float dissolve = smoothstep(0.18, 0.92, uExitProgress);
			baseCol = mix(baseCol, uTargetBg, dissolve);
		} else if (uExitMode > 1.5 && uExitMode < 2.5 && uExitProgress > 0.001) {
			float fog = smoothstep(0.24, 0.92, uExitProgress);
			baseCol = mix(baseCol, uTargetBg, fog);
		}

		gl_FragColor = vec4(baseCol, 1.0);
	}
`;

const WATER_SURFACE_FRAGMENT_SHADER = /* glsl */ `
	${COMMON_WAVE_GLSL}
	varying vec2 vWorldPos;

	void main() {
		vec3 rip = sampleRipples(vWorldPos);
		vec2 p = vWorldPos / max(uViewportHalf, vec2(1.0));

		// 极其柔和的池面慢速风纹
		float nxEnv = cos(vWorldPos.x * 1.15 + uTime * 0.72) * sin(vWorldPos.y * 0.95 - uTime * 0.58) * 0.010;
		float nyEnv = sin(vWorldPos.x * 0.88 - uTime * 0.62) * cos(vWorldPos.y * 1.25 + uTime * 0.50) * 0.010;

		float rippleBoost = 1.0;
		if (uExitMode > 1.5 && uExitMode < 2.5 && uExitProgress > 0.001) {
			// camera-dive：穿水瞬间增强波纹折射与水面光泽
			rippleBoost = 1.0 + sin(min(uExitProgress, 1.0) * 3.14159265) * 1.25;
		}

		vec2 totalGrad = rip.xy * (0.28 * rippleBoost) + vec2(nxEnv, nyEnv);
		vec3 waterNormal = normalize(vec3(-totalGrad.x, -totalGrad.y, 1.0));

		vec3 lightDir = normalize(vec3(-0.36, 0.54, 0.76));
		vec3 viewDir = vec3(0.0, 0.0, 1.0);
		vec3 halfVec = normalize(lightDir + viewDir);

		float spec = pow(max(0.0, dot(waterNormal, halfVec)), 64.0);
		float crest = clamp(dot(rip.xy, lightDir.xy) * 0.30 * rippleBoost, 0.0, 1.0);
		float trough = clamp(-dot(rip.xy, lightDir.xy) * 0.30 * rippleBoost, 0.0, 1.0);

		float highlightAlpha = clamp(spec * 0.28 * rippleBoost + crest * 0.14, 0.0, 0.34);
		float shadowAlpha = clamp(trough * 0.14, 0.0, 0.18);

		float totalAlpha = highlightAlpha + shadowAlpha;
		vec3 highlightCol = vec3(0.98, 0.99, 1.0);
		vec3 troughCol = vec3(0.14, 0.17, 0.22);
		vec3 color = totalAlpha > 0.0005
			? (highlightCol * highlightAlpha + troughCol * shadowAlpha) / totalAlpha
			: vec3(0.0);

		// 顶层透明水面对退出过场做统一溶入（覆盖 3D 锦鲤网格，保证结束帧精确落到目标画布底色）
		if (uExitMode > 0.5 && uExitMode < 1.5 && uExitProgress > 0.001) {
			// ink-surge：沿同源 S 形水墨浪线从左上向全屏漫卷溶入目标底色
			float surge = easeOutExpo(clamp((uExitProgress - 0.12) / 0.88, 0.0, 1.0));
			float waveFrontY = evaluateSplitCurve(p.x, uTime * 1.35) + mix(2.15, -2.55, surge);
			float distToFront = p.y - waveFrontY;
			float sweepMask = smoothstep(-0.42, 0.32, distToFront);
			float finalLock = smoothstep(0.76, 0.98, uExitProgress);
			float veilAlpha = clamp(max(sweepMask * smoothstep(0.08, 0.34, uExitProgress), finalLock), 0.0, 1.0);

			// 浪锋处添加极克制莫兰迪冷银墨边，慢网停留时保持极轻微浪呼吸
			float edgeBand = smoothstep(0.45, 0.0, abs(distToFront)) * (1.0 - finalLock);
			float targetLuma = dot(uTargetBg, vec3(0.299, 0.587, 0.114));
			vec3 edgeTint = targetLuma > 0.5 ? vec3(0.84, 0.86, 0.89) : vec3(0.14, 0.16, 0.20);
			float holdBreath = sin(uTime * 1.9 + p.x * 2.2) * 0.005 * finalLock;
			vec3 veilCol = mix(uTargetBg, edgeTint, edgeBand * 0.28) + vec3(holdBreath);

			color = mix(color, clamp(veilCol, 0.0, 1.0), veilAlpha);
			totalAlpha = max(totalAlpha, veilAlpha);
		} else if (uExitMode > 1.5 && uExitMode < 2.5 && uExitProgress > 0.001) {
			// camera-dive：镜头穿水折射后柔和溶入目标主题底雾，自然衔接 3D 沙盘
			float radial = length(p * vec2(0.82, 0.92));
			float mistProgress = smoothstep(0.32, 0.96, uExitProgress);
			float centerMist = smoothstep(1.35 - mistProgress * 1.85, -0.25, radial);
			float finalLock = smoothstep(0.78, 0.98, uExitProgress);
			float fogAlpha = clamp(max(mistProgress * (0.62 + 0.38 * centerMist), finalLock), 0.0, 1.0);
			float holdBreath = cos(uTime * 1.6 - radial * 2.4) * 0.005 * finalLock;
			vec3 fogCol = clamp(uTargetBg + vec3(holdBreath), 0.0, 1.0);

			color = mix(color, fogCol, fogAlpha);
			totalAlpha = max(totalAlpha, fogAlpha);
		}

		gl_FragColor = vec4(color, totalAlpha);
	}
`;

/**
 * 创建底层海浪波动黑白水墨池底网格（z = -1.2）
 */
export function createPondBedMesh(
	ripplesUniform: THREE.Vector4[],
	viewportHalfUniform: THREE.Vector2,
	targetBgUniform: THREE.Vector3,
): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
	const geometry = new THREE.PlaneGeometry(54, 34, 1, 1);
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uViewportHalf: { value: viewportHalfUniform },
			uRipples: { value: ripplesUniform },
			uExitProgress: { value: 0 },
			uExitMode: { value: 0 },
			uTargetBg: { value: targetBgUniform },
		},
		vertexShader: POND_VERTEX_SHADER,
		fragmentShader: POND_BED_FRAGMENT_SHADER,
		depthWrite: true,
		depthTest: true,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.z = POND_BED_Z;
	mesh.renderOrder = 0;
	return { mesh, material };
}

/**
 * 创建顶层透明水面涟漪覆盖层（z = +0.92）
 */
export function createWaterSurfaceMesh(
	ripplesUniform: THREE.Vector4[],
	viewportHalfUniform: THREE.Vector2,
	targetBgUniform: THREE.Vector3,
): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
	const geometry = new THREE.PlaneGeometry(54, 34, 1, 1);
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uViewportHalf: { value: viewportHalfUniform },
			uRipples: { value: ripplesUniform },
			uExitProgress: { value: 0 },
			uExitMode: { value: 0 },
			uTargetBg: { value: targetBgUniform },
		},
		vertexShader: POND_VERTEX_SHADER,
		fragmentShader: WATER_SURFACE_FRAGMENT_SHADER,
		transparent: true,
		depthWrite: false,
		depthTest: false,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.z = 0.92;
	mesh.renderOrder = 30;
	return { mesh, material };
}
