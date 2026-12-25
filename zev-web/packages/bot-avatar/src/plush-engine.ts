import { clamp, EXPRESSION_PRESETS } from "./physics";
import { SHAPE_INDEX } from "./shapes";
import type { AvatarExpression, AvatarRenderState, AvatarShape, AvatarState } from "./types";

const VERTEX_SHADER_SOURCE = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
	vUv = aPos * 0.5 + 0.5;
	gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * Bloub 毛绒玩具实时 WebGL1 着色器：
 * - 14 种几何形状的解析 2D SDF（平滑圆角、有机轮廓）
 * - 基于 SDF 的枕状 3D 高度场 + 视角微倾斜
 * - 高频各向异性绒毛噪声 + 外边缘毛刺羽化 + 天鹅绒菲涅尔光泽 + 软阴影 AO
 * - 立体奶白/墨曜毛毡贴片双眼（带底部接触阴影、微凸高光与针织肌理）
 */
const FRAGMENT_SHADER_SOURCE = `
precision highp float;

varying vec2 vUv;

uniform int uShape;
uniform vec3 uColor;
uniform vec3 uEyeColor;
uniform vec2 uHeadTilt;
uniform vec2 uEyeOffset;
uniform float uHeadRoll;
uniform float uSquashY;
uniform float uWideX;
uniform float uBodyScale;
uniform vec2 uBodyOffset;
uniform float uLid;
uniform float uBend;
uniform float uCut;
uniform float uEyeScale;
uniform float uEyeStretchY;
uniform float uRightWink;
uniform float uTime;

// 轻量 2D 哈希与值噪声（无纹理依赖）
float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 3; i++) {
		v += amp * vnoise(p);
		p = p * 2.08 + vec2(13.7, 7.3);
		amp *= 0.5;
	}
	return v;
}

mat2 rot2(float a) {
	float c = cos(a);
	float s = sin(a);
	return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
	float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
	return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + vec2(r);
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
	vec2 pa = p - a;
	vec2 ba = b - a;
	float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
	return length(pa - ba * h) - r;
}

float sdEquilateralTriangle(vec2 p, float r) {
	const float k = 1.7320508;
	p.x = abs(p.x) - r;
	p.y = p.y + r / k;
	if (p.x + k * p.y > 0.0) {
		p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
	}
	p.x -= clamp(p.x, -2.0 * r, 0.0);
	return -length(p) * sign(p.y);
}

float sdHexagon(vec2 p, float r) {
	const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
	p = abs(p);
	p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
	p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
	return length(p) * sign(p.y);
}

float sdPentagon(vec2 p, float r) {
	const vec3 k = vec3(0.809016994, 0.587785252, 0.726542528);
	p.x = abs(p.x);
	p -= 2.0 * min(dot(vec2(-k.x, k.y), p), 0.0) * vec2(-k.x, k.y);
	p -= 2.0 * min(dot(vec2(k.x, k.y), p), 0.0) * vec2(k.x, k.y);
	p -= vec2(clamp(p.x, -r * k.z, r * k.z), r);
	return length(p) * sign(p.y);
}

// 14 种几何形状的解析 SDF（p 位于 [-1, 1]，主体约占半径 0.66）
float evalShapeSDF(vec2 p, int s) {
	if (s == 0) {
		// circle
		return length(p) - 0.64;
	} else if (s == 1) {
		// pebble (柔和有机卵石)
		vec2 q = p;
		q.x *= 0.96 + 0.06 * q.y;
		q.y *= 1.02 - 0.05 * q.x;
		return length(q + vec2(0.015, 0.01)) - 0.62;
	} else if (s == 2) {
		// squircle (Bloub 超椭圆)
		vec2 q = abs(p) / vec2(0.62, 0.62);
		float d = pow(pow(q.x, 3.6) + pow(q.y, 3.6), 1.0 / 3.6);
		return (d - 1.0) * 0.56;
	} else if (s == 3) {
		// pill (横向饱满胶囊)
		return sdBox(p, vec2(0.68, 0.48), 0.48);
	} else if (s == 4) {
		// triangle (圆角三角)
		vec2 q = p + vec2(0.0, 0.06);
		return sdEquilateralTriangle(q, 0.52) - 0.14;
	} else if (s == 5) {
		// hexagon (圆角六边形)
		return sdHexagon(rot2(1.5708) * p, 0.51) - 0.11;
	} else if (s == 6) {
		// cloud (云朵)
		float d = length(p - vec2(0.0, 0.08)) - 0.34;
		d = smin(d, length(p - vec2(-0.34, -0.08)) - 0.25, 0.10);
		d = smin(d, length(p - vec2(0.34, -0.08)) - 0.25, 0.10);
		d = smin(d, length(p - vec2(-0.18, -0.20)) - 0.26, 0.10);
		d = smin(d, length(p - vec2(0.18, -0.20)) - 0.26, 0.10);
		d = smin(d, length(p - vec2(0.0, -0.24)) - 0.25, 0.10);
		return d;
	} else if (s == 7) {
		// drop (水滴)
		vec2 q = p + vec2(0.0, 0.12);
		float d = length(q) - 0.49;
		vec2 tip = q - vec2(0.0, 0.46);
		float cone = sdCapsule(q, vec2(0.0, 0.12), vec2(0.0, 0.58), 0.09);
		d = smin(d, cone, 0.26);
		return d + 0.0 * tip.x;
	} else if (s == 8) {
		// square (圆角方砖)
		return sdBox(p, vec2(0.58, 0.58), 0.19);
	} else if (s == 9) {
		// diamond (圆角菱形)
		return sdBox(rot2(0.785398) * p, vec2(0.44, 0.44), 0.15);
	} else if (s == 10) {
		// pentagon (圆角五边形)
		vec2 q = vec2(p.x, -p.y) + vec2(0.0, 0.02);
		return sdPentagon(q, 0.49) - 0.12;
	} else if (s == 11) {
		// ghost (幽灵)
		float body = sdBox(p - vec2(0.0, -0.02), vec2(0.52, 0.56), 0.46);
		float skirt = sdBox(p - vec2(0.0, -0.25), vec2(0.52, 0.34), 0.08);
		float d = min(body, skirt);
		float wave = -0.56 + 0.075 * cos(p.x * 16.5);
		d = max(d, wave - p.y);
		return d;
	} else if (s == 12) {
		// scallop (花边贝壳)
		float base = sdBox(p - vec2(0.0, -0.08), vec2(0.56, 0.38), 0.26);
		float d = smin(base, length(p - vec2(-0.36, 0.14)) - 0.22, 0.08);
		d = smin(d, length(p - vec2(-0.14, 0.28)) - 0.23, 0.08);
		d = smin(d, length(p - vec2(0.14, 0.28)) - 0.23, 0.08);
		d = smin(d, length(p - vec2(0.36, 0.14)) - 0.22, 0.08);
		return d;
	}
	// octopus (章鱼)
	float head = length(p - vec2(0.0, 0.08)) - 0.47;
	float legs = smin(
		sdCapsule(p, vec2(-0.30, -0.10), vec2(-0.44, -0.49), 0.115),
		sdCapsule(p, vec2(0.30, -0.10), vec2(0.44, -0.49), 0.115),
		0.05
	);
	legs = smin(legs, sdCapsule(p, vec2(-0.11, -0.12), vec2(-0.16, -0.52), 0.11), 0.05);
	legs = smin(legs, sdCapsule(p, vec2(0.11, -0.12), vec2(0.16, -0.52), 0.11), 0.05);
	return smin(head, legs, 0.12);
}

// 单个立体毛毡胶囊眼 SDF
float evalEyePatch(vec2 p, vec2 center, float angle, float halfW, float halfH, float isArch, float isSmile) {
	vec2 q = rot2(angle) * (p - center);
	if (isSmile > 0.5) {
		float curve = abs(q.y - (0.045 - q.x * q.x * 2.8)) - 0.026;
		return max(curve, abs(q.x) - 0.092);
	}
	if (isArch > 0.5) {
		float curve = abs(q.y + (0.028 - q.x * q.x * 1.9)) - 0.024;
		return max(curve, abs(q.x) - 0.085);
	}
	return sdBox(q, vec2(halfW, halfH), min(halfW, halfH) * 0.96);
}

void main() {
	vec2 p = (vUv * 2.0 - 1.0) - uBodyOffset;

	// 整体动作缩放/旋转/微倾
	float sy = (1.0 + uSquashY) * uBodyScale;
	float sx = (1.0 - uSquashY * 0.42) * uWideX * uBodyScale;
	p = rot2(uHeadRoll) * p;
	p.x /= max(0.18, sx);
	p.y /= max(0.18, sy);

	// 轻微伪 3D 透视偏移，让主体随鼠标有立体转头感
	vec2 bodyP = p - uHeadTilt * 0.085;
	// 边缘轻微斜切透视压缩
	bodyP.x /= (1.0 - clamp(uHeadTilt.x * bodyP.x * 0.11, -0.10, 0.10));
	bodyP.y /= (1.0 - clamp(uHeadTilt.y * bodyP.y * 0.09, -0.09, 0.09));

	float dBase = evalShapeSDF(bodyP, uShape);

	// 高频径向绒毛边缘羽化：外缘生长出柔和毛绒毛刺（Bloub Plush 标志性绒感）
	vec2 dir = normalize(bodyP + vec2(0.0001));
	float ang = atan(bodyP.y, bodyP.x);
	float tuftAngle = ang * 44.0 + fbm(bodyP * 11.0) * 3.8;
	float rimFur = vnoise(vec2(tuftAngle, length(bodyP) * 26.0)) * 0.055;
	float rimFine = vnoise(vec2(ang * 96.0 + 7.2, length(bodyP) * 42.0)) * 0.032;
	float furDisp = rimFur + rimFine;

	// 底部柔和落地接触阴影（微型球核形态自动淡出落地影）
	float shadowD = evalShapeSDF(bodyP + vec2(0.0, 0.09), uShape);
	float shadowAlpha = smoothstep(0.18, -0.04, shadowD) * 0.18 * smoothstep(0.42, 0.68, uBodyScale);

	// 绒毛主体边缘 Alpha（保留外圈丝丝绒毛半透明感）
	float dFur = dBase - furDisp * 0.92;
	float bodyAlpha = smoothstep(0.028, -0.022, dFur);
	float tipMask = smoothstep(-0.08, 0.04, dBase) * bodyAlpha;

	if (bodyAlpha <= 0.004 && shadowAlpha <= 0.004) {
		discard;
	}

	// 枕状 3D 高度场（内部鼓起，边缘圆润下收）
	float inside = clamp(-dBase / 0.56, 0.0, 1.0);
	float height = sqrt(clamp(inside * (2.0 - inside), 0.0, 1.0));

	// 数值差分法线
	float eps = 0.022;
	float hx = evalShapeSDF(bodyP + vec2(eps, 0.0), uShape) - evalShapeSDF(bodyP - vec2(eps, 0.0), uShape);
	float hy = evalShapeSDF(bodyP + vec2(0.0, eps), uShape) - evalShapeSDF(bodyP - vec2(0.0, eps), uShape);
	vec3 gradN = normalize(vec3(hx / (2.0 * eps), hy / (2.0 * eps), mix(0.28, 1.35, inside)));

	// 表面各向异性毛束肌理（模拟顺着曲面的细密绒毛纹理）
	vec2 furCoord1 = bodyP * 38.0 + dir * 2.2;
	vec2 furCoord2 = rot2(0.65) * bodyP * 64.0 + vec2(11.4, 5.7);
	float strand1 = fbm(furCoord1);
	float strand2 = vnoise(furCoord2);
	float furGrain = (strand1 * 0.65 + strand2 * 0.35) - 0.5;

	// 微扰法线强化毛茸茸漫反射质感
	vec3 n = normalize(gradN + vec3(furGrain * 0.42, (strand2 - 0.5) * 0.36, 0.0));

	// 柔和三点棚拍光（主光左上 + 天鹅绒 Rim 光 + 底部 AO）
	vec3 lightDir = normalize(vec3(-0.36 + uHeadTilt.x * 0.25, 0.52 - uHeadTilt.y * 0.22, 0.78));
	vec3 viewDir = vec3(0.0, 0.0, 1.0);
	float ndl = max(0.0, dot(n, lightDir));
	float wrapDiffuse = clamp((dot(n, lightDir) + 0.55) / 1.55, 0.0, 1.0);

	// 天鹅绒逆光绒边高光（Sheen）
	float fresnel = pow(1.0 - max(0.0, dot(n, viewDir)), 2.2);
	float velvetSheen = fresnel * (0.48 + 0.32 * wrapDiffuse);

	// 底部与边缘微 AO
	float ao = mix(0.76, 1.06, smoothstep(-0.62, 0.55, bodyP.y + inside * 0.35));
	float strandShadow = mix(0.86, 1.12, strand1);

	vec3 litColor = uColor * (0.62 + 0.52 * wrapDiffuse) * ao * strandShadow;
	// 毛尖略微提亮泛出绒毛粉霜感
	vec3 tipTint = mix(uColor, vec3(0.97, 0.98, 1.0), 0.38);
	litColor = mix(litColor, tipTint, clamp(velvetSheen * 0.55 + tipMask * 0.34, 0.0, 0.65));
	// 柔和主高光
	litColor += vec3(1.0) * pow(max(0.0, dot(reflect(-lightDir, n), viewDir)), 9.0) * 0.09;
	litColor += vec3(0.98, 0.98, 1.0) * ndl * 0.05;

	// 计算立体毛毡贴片双眼
	float eyeBaseY = (uShape == 4) ? -0.14 : (uShape == 7) ? -0.14 : (uShape == 11) ? 0.08 : 0.02;
	float eyeSep = (uShape == 3) ? 0.20 : (uShape == 4) ? 0.165 : 0.185;
	vec2 eyeOrigin = vec2(uHeadTilt.x * 0.16 + uEyeOffset.x * 0.14, eyeBaseY + uHeadTilt.y * 0.11 + uEyeOffset.y * 0.10);

	float showEyes = step(0.05, uEyeScale);
	float isHappy = step(0.45, uBend) * step(0.25, uLid);
	float isClosed = step(uLid, 0.18);
	float eyeAngle = (uCut > 0.25) ? 0.22 * uCut : (-0.18 + uHeadTilt.x * 0.12);
	float hw = 0.068 * uEyeScale;
	float hh = max(0.020, 0.155 * uEyeScale * uEyeStretchY * uLid);

	vec2 leftCenter = eyeOrigin + vec2(-eyeSep, 0.0);
	vec2 rightCenter = eyeOrigin + vec2(eyeSep, 0.0);

	float dEyeL = evalEyePatch(p, leftCenter, eyeAngle, hw, hh, isClosed, isHappy);
	float rightClosed = max(isClosed, step(0.5, uRightWink));
	float dEyeR = evalEyePatch(p, rightCenter, (uCut > 0.25 ? -eyeAngle : eyeAngle), hw, (uRightWink > 0.5 ? hh * 0.2 : hh), rightClosed, isHappy);
	float dEyes = min(dEyeL, dEyeR);

	// 眼贴片接触阴影（落在毛绒表面上，强化立体贴合感）
	float dEyeShadowL = evalEyePatch(p + vec2(0.0, 0.024), leftCenter, eyeAngle, hw + 0.008, hh + 0.008, isClosed, isHappy);
	float dEyeShadowR = evalEyePatch(p + vec2(0.0, 0.024), rightCenter, (uCut > 0.25 ? -eyeAngle : eyeAngle), hw + 0.008, (uRightWink > 0.5 ? hh * 0.2 : hh) + 0.008, rightClosed, isHappy);
	float eyeShadow = smoothstep(0.036, -0.006, min(dEyeShadowL, dEyeShadowR)) * 0.36 * showEyes;

	// 毛毡眼睛表面微凸明暗与织物细噪
	float eyeMask = smoothstep(0.012, -0.008, dEyes) * bodyAlpha * showEyes;
	float eyeBevel = clamp(-dEyes / 0.06, 0.0, 1.0);
	float feltGrain = (vnoise(p * 85.0) - 0.5) * 0.065;
	vec3 eyeCol = uEyeColor * (0.90 + 0.14 * eyeBevel + feltGrain);

	// 组合颜色：底影 -> 毛绒主体 -> 眼贴片阴影 -> 毛毡双眼
	vec3 outRgb = mix(litColor * (1.0 - eyeShadow), eyeCol, eyeMask);
	float outAlpha = max(bodyAlpha, shadowAlpha);

	// 若处于主体外部仅显示落地柔影
	vec3 finalRgb = mix(vec3(0.06, 0.07, 0.09), outRgb, clamp(bodyAlpha / max(outAlpha, 0.0001), 0.0, 1.0));
	// 呼吸微光调制（uTime）
	finalRgb += vec3(0.0) * uTime;

	gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0) * outAlpha, outAlpha);
}
`;

interface PlushUniforms {
	uShape: WebGLUniformLocation | null;
	uColor: WebGLUniformLocation | null;
	uEyeColor: WebGLUniformLocation | null;
	uHeadTilt: WebGLUniformLocation | null;
	uEyeOffset: WebGLUniformLocation | null;
	uHeadRoll: WebGLUniformLocation | null;
	uSquashY: WebGLUniformLocation | null;
	uWideX: WebGLUniformLocation | null;
	uBodyScale: WebGLUniformLocation | null;
	uBodyOffset: WebGLUniformLocation | null;
	uLid: WebGLUniformLocation | null;
	uBend: WebGLUniformLocation | null;
	uCut: WebGLUniformLocation | null;
	uEyeScale: WebGLUniformLocation | null;
	uEyeStretchY: WebGLUniformLocation | null;
	uRightWink: WebGLUniformLocation | null;
	uTime: WebGLUniformLocation | null;
}

function parseHexToRgb(hex: string): [number, number, number] {
	const cleaned = hex.replace("#", "").trim();
	if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return [0.5, 0.47, 0.59];
	return [
		Number.parseInt(cleaned.slice(0, 2), 16) / 255,
		Number.parseInt(cleaned.slice(2, 4), 16) / 255,
		Number.parseInt(cleaned.slice(4, 6), 16) / 255,
	];
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		gl.deleteShader(shader);
		return null;
	}
	return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
	const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
	const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
	if (!vs || !fs) {
		if (vs) gl.deleteShader(vs);
		if (fs) gl.deleteShader(fs);
		return null;
	}
	const program = gl.createProgram();
	if (!program) {
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		return null;
	}
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return null;
	}
	return program;
}

export interface PlushRenderParams {
	shape: AvatarShape;
	color: string;
	eyeColor: string;
	expression: AvatarExpression;
	stateType: AvatarState;
	state: AvatarRenderState;
	animTime: number;
}

/**
 * 共享离屏 WebGL 毛绒玩具渲染引擎。
 * 所有毛绒头像共享单个 WebGL1 上下文，渲染后 blit 到各自 2D Canvas，避免上下文上限问题。
 */
class SharedWebGLPlushEngine {
	private canvas: HTMLCanvasElement;
	private gl: WebGLRenderingContext;
	private program: WebGLProgram;
	private quadBuffer: WebGLBuffer;
	private aPosLoc: number;
	private uniforms: PlushUniforms;
	private contextLost = false;

	private constructor(
		canvas: HTMLCanvasElement,
		gl: WebGLRenderingContext,
		program: WebGLProgram,
		quadBuffer: WebGLBuffer,
	) {
		this.canvas = canvas;
		this.gl = gl;
		this.program = program;
		this.quadBuffer = quadBuffer;
		this.aPosLoc = gl.getAttribLocation(program, "aPos");
		this.uniforms = {
			uShape: gl.getUniformLocation(program, "uShape"),
			uColor: gl.getUniformLocation(program, "uColor"),
			uEyeColor: gl.getUniformLocation(program, "uEyeColor"),
			uHeadTilt: gl.getUniformLocation(program, "uHeadTilt"),
			uEyeOffset: gl.getUniformLocation(program, "uEyeOffset"),
			uHeadRoll: gl.getUniformLocation(program, "uHeadRoll"),
			uSquashY: gl.getUniformLocation(program, "uSquashY"),
			uWideX: gl.getUniformLocation(program, "uWideX"),
			uBodyScale: gl.getUniformLocation(program, "uBodyScale"),
			uBodyOffset: gl.getUniformLocation(program, "uBodyOffset"),
			uLid: gl.getUniformLocation(program, "uLid"),
			uBend: gl.getUniformLocation(program, "uBend"),
			uCut: gl.getUniformLocation(program, "uCut"),
			uEyeScale: gl.getUniformLocation(program, "uEyeScale"),
			uEyeStretchY: gl.getUniformLocation(program, "uEyeStretchY"),
			uRightWink: gl.getUniformLocation(program, "uRightWink"),
			uTime: gl.getUniformLocation(program, "uTime"),
		};

		canvas.addEventListener("webglcontextlost", (e) => {
			e.preventDefault();
			this.contextLost = true;
		});
	}

	static create(): SharedWebGLPlushEngine | null {
		if (typeof document === "undefined") return null;
		const canvas = document.createElement("canvas");
		canvas.width = 256;
		canvas.height = 256;
		const gl = canvas.getContext("webgl", {
			alpha: true,
			antialias: true,
			depth: false,
			premultipliedAlpha: true,
			preserveDrawingBuffer: true,
		});
		if (!gl) return null;

		const program = createProgram(gl);
		if (!program) return null;

		const quadBuffer = gl.createBuffer();
		if (!quadBuffer) {
			gl.deleteProgram(program);
			return null;
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

		return new SharedWebGLPlushEngine(canvas, gl, program, quadBuffer);
	}

	isAvailable(): boolean {
		return !this.contextLost && !this.gl.isContextLost();
	}

	renderToCanvas(targetCanvas: HTMLCanvasElement, pixelSize: number, params: PlushRenderParams): boolean {
		if (!this.isAvailable()) return false;

		const safeSize = clamp(Math.round(pixelSize), 48, 512);
		if (this.canvas.width !== safeSize || this.canvas.height !== safeSize) {
			this.canvas.width = safeSize;
			this.canvas.height = safeSize;
		}

		const { gl, uniforms } = this;
		gl.viewport(0, 0, safeSize, safeSize);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);

		// biome-ignore lint/correctness/useHookAtTopLevel: WebGLRenderingContext.useProgram is not a React hook
		gl.useProgram(this.program);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
		gl.enableVertexAttribArray(this.aPosLoc);
		gl.vertexAttribPointer(this.aPosLoc, 2, gl.FLOAT, false, 0, 0);

		const [cr, cg, cb] = parseHexToRgb(params.color);
		const [er, eg, eb] = parseHexToRgb(params.eyeColor);
		const exprPreset = EXPRESSION_PRESETS[params.expression];
		const st = params.stateType;
		const isSleep = st === "sleep";
		const isWink = st === "wink" || (exprPreset.rightWink ?? 0) > 0.5;
		const isWide = st === "wide";
		const isThinking = st === "thinking";
		const isAlert = st === "alert";
		const isNotify = st === "notify";
		const isEgg = st === "egg";
		const isHex = st === "hexagon";
		const isPlay = st === "play";
		const isOrbit = st === "orbit";
		const isBurst = st === "burst";
		const isComet = st === "comet";
		const isSwirl = st === "swirl";

		// 毛绒态各状态独立造型策略：保留绒球物理感，同时拉大轮廓/比例/眼神区分度
		const effectiveShape: AvatarShape = isEgg
			? "pebble"
			: isHex
				? "hexagon"
				: isPlay || isOrbit
					? "triangle"
					: isBurst || isComet
						? "circle"
						: params.shape;
		const headTiltX = clamp(params.state.headYaw / 24, -1, 1);
		const headTiltY = -clamp(params.state.headPitch / 16, -1, 1);

		const peekX = isEgg || isHex ? 0.34 : isNotify ? 0.52 : 0;
		const peekY = isEgg || isHex ? 0.32 : isNotify ? 0.45 : isThinking ? 0.36 : 0;
		const eyeOffX =
			clamp(params.state.eyeYaw / 24, -1, 1) + peekX + (isThinking ? Math.sin(params.animTime * 1.8) * 0.35 : 0);
		const eyeOffY = -clamp(params.state.eyePitch / 16, -1, 1) + peekY;

		const stateRollDeg = isEgg
			? Math.sin(params.animTime * 2.2) * 7.5
			: isHex
				? Math.sin(params.animTime * 1.6) * 5.5
				: isAlert
					? Math.sin(params.animTime * 11) * 7.5 - 6
					: isOrbit
						? 180 + Math.sin(params.animTime * 1.5) * 10
						: isWink
							? -6
							: 0;
		const rollRad = ((params.state.headRoll + (exprPreset.tiltBias ?? 0) + stateRollDeg) * Math.PI) / 180;

		const bodyScale = isBurst
			? 0.34 + Math.sin(params.animTime * 6.5) * 0.04
			: isComet
				? 0.32
				: isSleep
					? 0.72
					: isThinking
						? 0.76
						: isOrbit
							? 0.72
							: isAlert
								? 0.82
								: isSwirl
									? 0.84
									: 1.0;

		const bodyOffX = isAlert ? -0.1 : isSleep ? -0.06 : isComet ? -0.08 : 0;
		const bodyOffY = isThinking ? -0.18 : isSleep ? -0.14 : isAlert ? -0.06 : isComet ? -0.04 : 0;

		const squashY =
			params.state.squashY +
			(isSleep ? -0.14 + Math.sin(params.animTime * 1.6) * 0.035 : isEgg ? 0.14 : isWide ? -0.1 : 0);
		const wideX = isWide ? 1.24 : isEgg ? 0.82 : isSleep ? 1.12 : 1.0;
		const hideEyes = isBurst || isComet || isOrbit;
		const eyeScale = hideEyes ? 0.0 : (exprPreset.eyeScale ?? 1.0) * (isWide ? 1.28 : isNotify || isAlert ? 1.16 : 1.0);
		const eyeStretchY = isWide ? 1.52 : isAlert ? 1.2 : 1.0;

		gl.uniform1i(uniforms.uShape, SHAPE_INDEX[effectiveShape] ?? 2);
		gl.uniform3f(uniforms.uColor, cr, cg, cb);
		gl.uniform3f(uniforms.uEyeColor, er, eg, eb);
		gl.uniform2f(uniforms.uHeadTilt, headTiltX, headTiltY);
		gl.uniform2f(uniforms.uEyeOffset, eyeOffX, eyeOffY);
		gl.uniform1f(uniforms.uHeadRoll, -rollRad);
		gl.uniform1f(uniforms.uSquashY, squashY);
		gl.uniform1f(uniforms.uWideX, wideX);
		gl.uniform1f(uniforms.uBodyScale, bodyScale);
		gl.uniform2f(uniforms.uBodyOffset, bodyOffX, bodyOffY);
		gl.uniform1f(uniforms.uLid, isSleep ? 0.1 : clamp(params.state.lid, 0, 1));
		gl.uniform1f(uniforms.uBend, clamp(params.state.bend, 0, 1));
		gl.uniform1f(
			uniforms.uCut,
			isAlert ? Math.max(clamp(params.state.cut, 0, 1), 0.35) : clamp(params.state.cut, 0, 1),
		);
		gl.uniform1f(uniforms.uEyeScale, eyeScale);
		gl.uniform1f(uniforms.uEyeStretchY, eyeStretchY);
		gl.uniform1f(uniforms.uRightWink, isWink ? 1.0 : 0.0);
		gl.uniform1f(uniforms.uTime, params.animTime);

		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

		if (targetCanvas.width !== safeSize || targetCanvas.height !== safeSize) {
			targetCanvas.width = safeSize;
			targetCanvas.height = safeSize;
		}
		const ctx = targetCanvas.getContext("2d");
		if (!ctx) return false;
		ctx.clearRect(0, 0, safeSize, safeSize);
		ctx.drawImage(this.canvas, 0, 0, safeSize, safeSize);
		return true;
	}
}

let singletonPlushEngine: SharedWebGLPlushEngine | null | undefined;

export function getSharedWebGLPlushEngine(): SharedWebGLPlushEngine | null {
	if (singletonPlushEngine === undefined) {
		singletonPlushEngine = SharedWebGLPlushEngine.create();
	}
	if (singletonPlushEngine && !singletonPlushEngine.isAvailable()) {
		singletonPlushEngine = SharedWebGLPlushEngine.create();
	}
	return singletonPlushEngine;
}
