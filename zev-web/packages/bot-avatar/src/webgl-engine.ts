import { clamp } from "./physics";
import type { AvatarRenderState } from "./types";

const GRID_SIZE = 64;
const DEG_TO_RAD = Math.PI / 180;

const VERTEX_SHADER_SOURCE = `
precision highp float;

attribute vec2 aUv;

uniform float uYaw;
uniform float uPitch;
uniform float uRoll;
uniform float uDepth;
uniform float uLayerDepth;
uniform float uScale;
uniform vec2 uOffset;
uniform float uSquashY;
uniform vec2 uLayerShift;
uniform float uEyeLid;
uniform float uIsEyeLayer;

varying vec2 vUv;
varying vec3 vNormalRest;
varying vec3 vNormalRot;
varying vec2 vClipPos;

	// 2.5D 球面头骨 + 鼻梁面部中庭双峰深度场
float computeRelief(vec2 p) {
	// 头骨主椭球（略偏下居中，贴合头像构图）
	vec2 headP = (p - vec2(0.0, -0.04)) / vec2(0.86, 0.92);
	float r2 = dot(headP, headP);
	float skull = r2 < 1.0 ? pow(1.0 - r2, 0.72) : 0.0;

	// 面部中庭柔和前突（增强鼻梁与脸颊转头视差）
	vec2 faceP = (p - vec2(0.0, -0.06)) / vec2(0.54, 0.60);
	float f2 = dot(faceP, faceP);
	float faceMask = f2 < 1.0 ? (1.0 - f2) * (1.0 - f2) : 0.0;

	// 鼻尖柔和微峰，加强左右转头时的立体起伏
	vec2 noseP = (p - vec2(0.0, -0.05)) / vec2(0.18, 0.22);
	float n2 = dot(noseP, noseP);
	float noseBump = n2 < 1.0 ? (1.0 - n2) * (1.0 - n2) : 0.0;

	return uDepth * (skull * 0.78 + faceMask * 0.30 + noseBump * 0.12);
}

mat3 rotY(float a) {
	float c = cos(a);
	float s = sin(a);
	return mat3(
		c, 0.0, s,
		0.0, 1.0, 0.0,
		-s, 0.0, c
	);
}

mat3 rotX(float a) {
	float c = cos(a);
	float s = sin(a);
	return mat3(
		1.0, 0.0, 0.0,
		0.0, c, -s,
		0.0, s, c
	);
}

mat3 rotZ(float a) {
	float c = cos(a);
	float s = sin(a);
	return mat3(
		c, -s, 0.0,
		s, c, 0.0,
		0.0, 0.0, 1.0
	);
}

void main() {
	// UV (0..1, 0 在顶部) -> 标准化平面坐标 (-1..1, +y 向上)
	vec2 uv = aUv;
	vec2 p = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);

	// 独立眼部图层支持围绕眼部中心做眨眼纵向缩放
	if (uIsEyeLayer > 0.5) {
		float eyeCenterY = 0.02;
		float lidScale = max(0.06, uEyeLid);
		p.y = eyeCenterY + (p.y - eyeCenterY) * lidScale;
	}

	// 计算浮雕高度与有限差分法线
	float eps = 0.025;
	float z = computeRelief(p) + uLayerDepth;
	float zx = computeRelief(p + vec2(eps, 0.0)) - computeRelief(p - vec2(eps, 0.0));
	float zy = computeRelief(p + vec2(0.0, eps)) - computeRelief(p - vec2(0.0, eps));
	vec3 nRest = normalize(vec3(-zx / (2.0 * eps), -zy / (2.0 * eps), 1.0));

	// 围绕头骨内部支点旋转，避免转头时整个头像横向漂移过多
	float pivotZ = uDepth * 0.35;
	vec3 pos = vec3(p.x + uLayerShift.x, p.y + uLayerShift.y, z - pivotZ);

	mat3 R = rotZ(uRoll) * rotY(uYaw) * rotX(uPitch);
	vec3 rotated = R * pos;
	vec3 nRot = normalize(R * nRest);

	// 温和透视投影（近大远小，静止态 z 补偿保持尺寸一致）
	float camDist = 3.2;
	float persp = camDist / max(1.0, camDist - rotated.z);
	float restPersp = camDist / max(1.0, camDist - (z - pivotZ));
	float normPersp = persp / mix(1.0, restPersp, 0.65);

	float sy = 1.0 + uSquashY;
	float sx = 1.0 - uSquashY * 0.4;

	vec2 finalPos = rotated.xy * normPersp * uScale * vec2(sx, sy);
	finalPos += vec2(uOffset.x * 2.0, -uOffset.y * 2.0);

	vUv = uv;
	vNormalRest = nRest;
	vNormalRot = nRot;
	vClipPos = finalPos;

	gl_Position = vec4(finalPos, clamp(-rotated.z * 0.25, -0.95, 0.95), 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `
precision mediump float;

uniform sampler2D uTexture;
uniform float uImageAspect;
uniform float uTurnAmount;
uniform vec2 uFocus;
uniform vec2 uEyeGaze;
uniform float uEyeLid;

varying vec2 vUv;
varying vec3 vNormalRest;
varying vec3 vNormalRot;
varying vec2 vClipPos;

void main() {
	// 圆形抗锯齿裁剪
	float dist = length(vClipPos);
	float circleAlpha = 1.0 - smoothstep(0.965, 1.0, dist);
	if (circleAlpha <= 0.001) {
		discard;
	}

	// object-fit: cover 居中裁剪 UV，避免非正方形头像变形
	vec2 sampleUv = vUv;
	if (uImageAspect > 1.001) {
		sampleUv.x = (vUv.x - 0.5) / uImageAspect + 0.5;
	} else if (uImageAspect < 0.999) {
		sampleUv.y = (vUv.y - 0.5) * uImageAspect + 0.5;
	}

	// 对围绕眼部焦点 uFocus 的区域施加极克制高斯权重微视差，让 2D 头像眼睛先行追视
	vec2 dFocus = sampleUv - uFocus;
	float focusDist2 = dot(dFocus / vec2(0.28, 0.16), dFocus / vec2(0.28, 0.16));
	float eyeWeight = exp(-focusDist2 * 1.45);
	sampleUv -= uEyeGaze * eyeWeight;
	// 眨眼时在眼部带域内施加轻微纵向收敛（单图无破坏感）
	float blinkAmount = (1.0 - clamp(uEyeLid, 0.0, 1.0)) * eyeWeight * 0.026;
	sampleUv.y += (sampleUv.y - uFocus.y) * blinkAmount * 8.0;

	if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) {
		discard;
	}

	vec4 texColor = texture2D(uTexture, sampleUv);
	if (texColor.a <= 0.004) {
		discard;
	}

	// 动态 Delta 光照：只在转头产生法线差时叠加明暗，静止时 100% 保留原图色彩
	vec3 lightDir = normalize(vec3(0.38, 0.46, 0.80));
	float ndlRest = max(0.0, dot(normalize(vNormalRest), lightDir));
	float ndlRot = max(0.0, dot(normalize(vNormalRot), lightDir));
	float lightDelta = (ndlRot - ndlRest) * 0.42;

	// 柔和冷银高光增量 + 轮廓菲涅尔微光
	vec3 viewDir = vec3(0.0, 0.0, 1.0);
	vec3 halfVec = normalize(lightDir + viewDir);
	float specRest = pow(max(0.0, dot(normalize(vNormalRest), halfVec)), 18.0);
	float specRot = pow(max(0.0, dot(normalize(vNormalRot), halfVec)), 18.0);
	float specDelta = (specRot - specRest) * 0.14;

	float rim = pow(1.0 - max(0.0, dot(normalize(vNormalRot), viewDir)), 2.6) * uTurnAmount * 0.12;

	vec3 rgb = texColor.rgb;
	// 莫兰迪冷墨暗部与月雾高光微调
	if (lightDelta < 0.0) {
		rgb = mix(rgb, rgb * vec3(0.76, 0.78, 0.83), clamp(-lightDelta * 1.45, 0.0, 0.34));
	} else {
		rgb += vec3(0.95, 0.97, 1.0) * (lightDelta * 0.18);
	}
	rgb += vec3(0.96, 0.97, 1.0) * (specDelta + rim);

	float outAlpha = texColor.a * circleAlpha;
	gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * outAlpha, outAlpha);
}
`;

export interface LayerTextureHandle {
	url: string;
	texture: WebGLTexture;
	aspect: number;
}

export interface WebGLRenderLayers {
	back?: LayerTextureHandle;
	face: LayerTextureHandle;
	eyes?: LayerTextureHandle;
	hair?: LayerTextureHandle;
}

interface TextureCacheEntry {
	texture: WebGLTexture;
	aspect: number;
	refCount: number;
}

interface UniformLocations {
	uYaw: WebGLUniformLocation | null;
	uPitch: WebGLUniformLocation | null;
	uRoll: WebGLUniformLocation | null;
	uDepth: WebGLUniformLocation | null;
	uLayerDepth: WebGLUniformLocation | null;
	uScale: WebGLUniformLocation | null;
	uOffset: WebGLUniformLocation | null;
	uSquashY: WebGLUniformLocation | null;
	uLayerShift: WebGLUniformLocation | null;
	uEyeLid: WebGLUniformLocation | null;
	uIsEyeLayer: WebGLUniformLocation | null;
	uTexture: WebGLUniformLocation | null;
	uImageAspect: WebGLUniformLocation | null;
	uTurnAmount: WebGLUniformLocation | null;
	uFocus: WebGLUniformLocation | null;
	uEyeGaze: WebGLUniformLocation | null;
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

function buildGridGeometry(grid: number): { uvs: Float32Array; indices: Uint16Array } {
	const vertsPerSide = grid + 1;
	const uvs = new Float32Array(vertsPerSide * vertsPerSide * 2);
	let vPtr = 0;
	for (let y = 0; y <= grid; y += 1) {
		const v = y / grid;
		for (let x = 0; x <= grid; x += 1) {
			uvs[vPtr++] = x / grid;
			uvs[vPtr++] = v;
		}
	}

	const indices = new Uint16Array(grid * grid * 6);
	let iPtr = 0;
	for (let y = 0; y < grid; y += 1) {
		for (let x = 0; x < grid; x += 1) {
			const tl = y * vertsPerSide + x;
			const tr = tl + 1;
			const bl = tl + vertsPerSide;
			const br = bl + 1;
			indices[iPtr++] = tl;
			indices[iPtr++] = bl;
			indices[iPtr++] = tr;
			indices[iPtr++] = tr;
			indices[iPtr++] = bl;
			indices[iPtr++] = br;
		}
	}
	return { uvs, indices };
}

/**
 * 共享离屏 WebGL 2.5D 深度网格渲染引擎。
 * 所有 <BotAvatar> 图片实例共享单个离屏 WebGL 上下文，渲染后 blit 到各自 2D Canvas，
 * 避免浏览器 WebGL 上下文数量上限问题，并支持 URL 纹理缓存与引用计数回收。
 */
class SharedWebGLAvatarEngine {
	private canvas: HTMLCanvasElement;
	private gl: WebGLRenderingContext;
	private program: WebGLProgram;
	private uvBuffer: WebGLBuffer;
	private indexBuffer: WebGLBuffer;
	private indexCount: number;
	private aUvLoc: number;
	private uniforms: UniformLocations;
	private textures = new Map<string, TextureCacheEntry>();
	private contextLost = false;

	private constructor(
		canvas: HTMLCanvasElement,
		gl: WebGLRenderingContext,
		program: WebGLProgram,
		uvBuffer: WebGLBuffer,
		indexBuffer: WebGLBuffer,
		indexCount: number,
	) {
		this.canvas = canvas;
		this.gl = gl;
		this.program = program;
		this.uvBuffer = uvBuffer;
		this.indexBuffer = indexBuffer;
		this.indexCount = indexCount;
		this.aUvLoc = gl.getAttribLocation(program, "aUv");
		this.uniforms = {
			uYaw: gl.getUniformLocation(program, "uYaw"),
			uPitch: gl.getUniformLocation(program, "uPitch"),
			uRoll: gl.getUniformLocation(program, "uRoll"),
			uDepth: gl.getUniformLocation(program, "uDepth"),
			uLayerDepth: gl.getUniformLocation(program, "uLayerDepth"),
			uScale: gl.getUniformLocation(program, "uScale"),
			uOffset: gl.getUniformLocation(program, "uOffset"),
			uSquashY: gl.getUniformLocation(program, "uSquashY"),
			uLayerShift: gl.getUniformLocation(program, "uLayerShift"),
			uEyeLid: gl.getUniformLocation(program, "uEyeLid"),
			uIsEyeLayer: gl.getUniformLocation(program, "uIsEyeLayer"),
			uTexture: gl.getUniformLocation(program, "uTexture"),
			uImageAspect: gl.getUniformLocation(program, "uImageAspect"),
			uTurnAmount: gl.getUniformLocation(program, "uTurnAmount"),
			uFocus: gl.getUniformLocation(program, "uFocus"),
			uEyeGaze: gl.getUniformLocation(program, "uEyeGaze"),
		};

		canvas.addEventListener("webglcontextlost", (e) => {
			e.preventDefault();
			this.contextLost = true;
			this.textures.clear();
		});
	}

	static create(): SharedWebGLAvatarEngine | null {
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

		const { uvs, indices } = buildGridGeometry(GRID_SIZE);
		const uvBuffer = gl.createBuffer();
		const indexBuffer = gl.createBuffer();
		if (!uvBuffer || !indexBuffer) {
			if (uvBuffer) gl.deleteBuffer(uvBuffer);
			if (indexBuffer) gl.deleteBuffer(indexBuffer);
			gl.deleteProgram(program);
			return null;
		}

		gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

		return new SharedWebGLAvatarEngine(canvas, gl, program, uvBuffer, indexBuffer, indices.length);
	}

	isAvailable(): boolean {
		return !this.contextLost && !this.gl.isContextLost();
	}

	/** 从已加载完成的 HTMLImageElement 上传或复用 GPU 纹理（若跨域受污染则抛错由调用方降级） */
	acquireTexture(url: string, image: HTMLImageElement): LayerTextureHandle {
		const cached = this.textures.get(url);
		if (cached) {
			cached.refCount += 1;
			return { url, texture: cached.texture, aspect: cached.aspect };
		}

		const { gl } = this;
		const texture = gl.createTexture();
		if (!texture) {
			throw new Error("Failed to create WebGL texture");
		}

		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

		try {
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
		} catch (error) {
			gl.deleteTexture(texture);
			throw error;
		}

		const width = image.naturalWidth || image.width || 1;
		const height = image.naturalHeight || image.height || 1;
		const aspect = width / Math.max(1, height);

		this.textures.set(url, { texture, aspect, refCount: 1 });
		return { url, texture, aspect };
	}

	releaseTexture(url: string): void {
		const cached = this.textures.get(url);
		if (!cached) return;
		cached.refCount -= 1;
		if (cached.refCount <= 0) {
			this.textures.delete(url);
			if (this.isAvailable()) {
				this.gl.deleteTexture(cached.texture);
			}
		}
	}

	/** 渲染单帧 2.5D 球面浮雕并 blit 到目标 2D Canvas */
	renderToCanvas(
		targetCanvas: HTMLCanvasElement,
		pixelSize: number,
		layers: WebGLRenderLayers,
		state: AvatarRenderState,
		depthStrength: number,
		focusX = 0.5,
		focusY = 0.46,
	): boolean {
		if (!this.isAvailable()) return false;

		const safePixelSize = clamp(Math.round(pixelSize), 32, 512);
		if (this.canvas.width !== safePixelSize || this.canvas.height !== safePixelSize) {
			this.canvas.width = safePixelSize;
			this.canvas.height = safePixelSize;
		}

		const { gl, uniforms } = this;
		gl.viewport(0, 0, safePixelSize, safePixelSize);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);

		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

		// biome-ignore lint/correctness/useHookAtTopLevel: WebGLRenderingContext.useProgram is not a React hook
		gl.useProgram(this.program);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
		gl.enableVertexAttribArray(this.aUvLoc);
		gl.vertexAttribPointer(this.aUvLoc, 2, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);

		// 球面转头角度限制在自然范围内（约 ±18° / ±13°）
		const yawRad = clamp(state.headYaw, -22, 22) * 0.78 * DEG_TO_RAD;
		const pitchRad = clamp(state.headPitch, -16, 16) * 0.75 * DEG_TO_RAD;
		const rollRad = clamp(state.headRoll, -14, 14) * DEG_TO_RAD;
		const turnAmount = clamp(Math.hypot(state.headYaw / 22, state.headPitch / 16), 0, 1);
		const safeDepth = clamp(depthStrength, 0.08, 0.65);

		gl.uniform1f(uniforms.uYaw, yawRad);
		gl.uniform1f(uniforms.uPitch, pitchRad);
		gl.uniform1f(uniforms.uRoll, rollRad);
		gl.uniform1f(uniforms.uDepth, safeDepth);
		gl.uniform2f(uniforms.uOffset, state.offsetX, state.offsetY);
		gl.uniform1f(uniforms.uSquashY, state.squashY);
		gl.uniform1f(uniforms.uTurnAmount, turnAmount);
		gl.uniform2f(uniforms.uFocus, clamp(focusX, 0.1, 0.9), clamp(focusY, 0.1, 0.9));
		const gazeShiftX = clamp((state.eyeYaw - state.headYaw * 0.45) / 24, -1, 1) * 0.014;
		const gazeShiftY = clamp((state.eyePitch - state.headPitch * 0.45) / 16, -1, 1) * 0.01;
		gl.uniform2f(uniforms.uEyeGaze, gazeShiftX, gazeShiftY);
		gl.uniform1i(uniforms.uTexture, 0);

		const isLayered = Boolean(layers.back || layers.eyes || layers.hair);
		const baseScale = isLayered ? 1.03 : 1.08;

		const eyeDx = clamp((state.eyeYaw - state.headYaw * 0.5) / 24, -1, 1) * 0.065;
		const eyeDy = clamp(-(state.eyePitch - state.headPitch * 0.5) / 16, -1, 1) * 0.05;
		const hairDx = clamp(state.hairLagX, -3, 3) * 0.016;
		const hairDy = clamp(-state.hairLagY, -2, 2) * 0.012;

		const drawLayer = (
			handle: LayerTextureHandle,
			layerDepth: number,
			shiftX: number,
			shiftY: number,
			isEyeLayer: boolean,
			layerScale = baseScale,
		) => {
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, handle.texture);
			gl.uniform1f(uniforms.uLayerDepth, layerDepth);
			gl.uniform1f(uniforms.uScale, layerScale);
			gl.uniform2f(uniforms.uLayerShift, shiftX, shiftY);
			gl.uniform1f(uniforms.uIsEyeLayer, isEyeLayer ? 1.0 : 0.0);
			gl.uniform1f(uniforms.uEyeLid, clamp(state.lid, 0, 1));
			gl.uniform1f(uniforms.uImageAspect, handle.aspect);
			gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
		};

		// 从后向前按深度层依次绘制：后发 -> 脸部 -> 眼睛 -> 前发
		if (layers.back) {
			drawLayer(layers.back, -0.09, 0, 0, false, baseScale * 1.02);
		}
		drawLayer(layers.face, 0.0, 0, 0, false, baseScale);
		if (layers.eyes) {
			drawLayer(layers.eyes, 0.025, eyeDx, eyeDy, true, baseScale);
		}
		if (layers.hair) {
			drawLayer(layers.hair, 0.085, hairDx, hairDy, false, baseScale);
		}

		// 将离屏 WebGL 结果拷贝到组件自身的 2D Canvas
		if (targetCanvas.width !== safePixelSize || targetCanvas.height !== safePixelSize) {
			targetCanvas.width = safePixelSize;
			targetCanvas.height = safePixelSize;
		}
		const ctx = targetCanvas.getContext("2d");
		if (!ctx) return false;
		ctx.clearRect(0, 0, safePixelSize, safePixelSize);
		ctx.drawImage(this.canvas, 0, 0, safePixelSize, safePixelSize);
		return true;
	}
}

let singletonEngine: SharedWebGLAvatarEngine | null | undefined;

export function getSharedWebGLAvatarEngine(): SharedWebGLAvatarEngine | null {
	if (singletonEngine === undefined) {
		singletonEngine = SharedWebGLAvatarEngine.create();
	}
	if (singletonEngine && !singletonEngine.isAvailable()) {
		singletonEngine = SharedWebGLAvatarEngine.create();
	}
	return singletonEngine;
}
