import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { useEffect, useRef } from "react";

interface ThinkingCoreOrbProps {
	mode?: "idle" | "thinking";
	size?: number;
	className?: string;
}

function cssColorToRgb(input: string, fallback: [number, number, number]): [number, number, number] {
	const text = input.trim();
	if (text.startsWith("#")) {
		const raw = text.slice(1);
		const hex =
			raw.length === 3
				? raw
						.split("")
						.map((c) => c + c)
						.join("")
				: raw.slice(0, 6);
		if (/^[0-9a-fA-F]{6}$/.test(hex)) {
			const n = Number.parseInt(hex, 16);
			return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
		}
	}
	const rgbMatch = text.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
	if (rgbMatch) {
		return [Number(rgbMatch[1]) / 255, Number(rgbMatch[2]) / 255, Number(rgbMatch[3]) / 255];
	}
	return fallback;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_speed;
uniform vec2 u_mouse;
uniform vec3 u_colorA;
uniform vec3 u_colorB;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p *= 2.04;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 p = v_uv * 2.0 - 1.0;
  float r = length(p);
  if (r > 0.98) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 normal = normalize(vec3(p, z));
  vec2 flowUv = p * 1.9 + u_mouse * 0.35;
  float t = u_time * u_speed;

  float n1 = fbm(flowUv + vec2(t * 0.42, -t * 0.28));
  float n2 = fbm(flowUv * 1.35 + vec2(-t * 0.34, t * 0.5) + n1 * 0.85);
  float blend = clamp(n2 * 1.15 - 0.12, 0.0, 1.0);

  vec3 base = mix(u_colorA, u_colorB, blend);
  vec3 lightDir = normalize(vec3(0.42 + u_mouse.x * 0.35, 0.58 - u_mouse.y * 0.25, 0.85));
  float diff = max(dot(normal, lightDir), 0.0);
  float rim = pow(1.0 - max(normal.z, 0.0), 2.4);

  vec3 col = base * (0.48 + 0.62 * diff) + mix(u_colorB, vec3(1.0), 0.45) * rim * 0.68;
  float alpha = smoothstep(0.98, 0.86, r);
  gl_FragColor = vec4(col, alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, src);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		gl.deleteShader(shader);
		return null;
	}
	return shader;
}

/**
 * ThreeUI · 分层噪声能量球（Thinking Core Orb）：
 * - 独立默认导出供 React.lazy 按需分包，不进首屏主包
 * - WebGL1 Fragment Shader 驱动多层 fBM 流体噪声与菲涅尔边缘高光（无 WebGL 自动回退 Canvas2D）
 * - MutationObserver 监听主题变更解析 CSS 变量，严禁帧循环内调用 getComputedStyle
 * - 完整支持 ResizeObserver、IntersectionObserver 离屏休眠、document.hidden 休眠与减动效静帧
 */
export default function ThinkingCoreOrb({ mode = "idle", size = 96, className }: ThinkingCoreOrbProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const modeRef = useRef(mode);
	const reduce = useShouldReduceMotion();

	useEffect(() => {
		modeRef.current = mode;
	}, [mode]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		let colorA: [number, number, number] = [0.38, 0.49, 0.6];
		let colorB: [number, number, number] = [0.1, 0.12, 0.16];
		const readThemeColors = () => {
			const styles = getComputedStyle(document.documentElement);
			colorA = cssColorToRgb(styles.getPropertyValue("--color-morandi-mist"), [0.38, 0.49, 0.6]);
			colorB = cssColorToRgb(styles.getPropertyValue("--color-primary"), [0.12, 0.14, 0.18]);
		};
		readThemeColors();

		const themeObserver = new MutationObserver(readThemeColors);
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "data-color-theme", "data-art-style"],
		});

		let pointerX = 0;
		let pointerY = 0;
		let smoothX = 0;
		let smoothY = 0;
		const onMove = (e: PointerEvent) => {
			pointerX = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
			pointerY = (e.clientY / (window.innerHeight || 1)) * 2 - 1;
		};
		window.addEventListener("pointermove", onMove, { passive: true });

		let inView = true;
		const io = new IntersectionObserver(
			(entries) => {
				inView = entries[0]?.isIntersecting ?? true;
			},
			{ threshold: 0.05 },
		);
		io.observe(canvas);

		let width = size;
		let height = size;
		const syncSize = (w: number, h: number) => {
			if (w <= 0 || h <= 0) return;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			width = w;
			height = h;
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
		};
		syncSize(size, size);

		const ro = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (rect) syncSize(rect.width, rect.height);
		});
		ro.observe(canvas);

		// 优先 WebGL1 着色器路径（StrictMode 二次挂载时必须检查 !isContextLost，避免复用已丢失上下文）
		const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
		let rafId = 0;
		let cleanupGraphics: () => void = () => {};
		let webglReady = false;

		if (gl && !gl.isContextLost()) {
			const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
			const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
			const prog = vs && fs ? gl.createProgram() : null;
			if (vs && fs && prog) {
				gl.attachShader(prog, vs);
				gl.attachShader(prog, fs);
				gl.linkProgram(prog);
				if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
					webglReady = true;
					// biome-ignore lint/correctness/useHookAtTopLevel: WebGL API 方法名非 React Hook
					gl.useProgram(prog);
					const buf = gl.createBuffer();
					gl.bindBuffer(gl.ARRAY_BUFFER, buf);
					gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

					const posLoc = gl.getAttribLocation(prog, "a_pos");
					gl.enableVertexAttribArray(posLoc);
					gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

					const uTime = gl.getUniformLocation(prog, "u_time");
					const uSpeed = gl.getUniformLocation(prog, "u_speed");
					const uMouse = gl.getUniformLocation(prog, "u_mouse");
					const uColA = gl.getUniformLocation(prog, "u_colorA");
					const uColB = gl.getUniformLocation(prog, "u_colorB");

					const drawWebGl = (now: number) => {
						if (gl.isContextLost()) return;
						gl.viewport(0, 0, canvas.width, canvas.height);
						gl.clearColor(0, 0, 0, 0);
						gl.clear(gl.COLOR_BUFFER_BIT);
						smoothX += (pointerX - smoothX) * 0.06;
						smoothY += (pointerY - smoothY) * 0.06;
						gl.uniform1f(uTime, now * 0.001);
						gl.uniform1f(uSpeed, modeRef.current === "thinking" ? 1.85 : 0.65);
						gl.uniform2f(uMouse, reduce ? 0 : smoothX, reduce ? 0 : smoothY);
						gl.uniform3f(uColA, colorA[0], colorA[1], colorA[2]);
						gl.uniform3f(uColB, colorB[0], colorB[1], colorB[2]);
						gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
					};

					drawWebGl(performance.now());
					if (!reduce) {
						const tick = (now: number) => {
							if (!document.hidden && inView) {
								drawWebGl(now);
							}
							rafId = requestAnimationFrame(tick);
						};
						rafId = requestAnimationFrame(tick);
					}

					// 不调用 WEBGL_lose_context().loseContext()，确保 React StrictMode 复用节点时上下文可用
					cleanupGraphics = () => {
						if (buf) gl.deleteBuffer(buf);
						gl.deleteProgram(prog);
						gl.deleteShader(vs);
						gl.deleteShader(fs);
					};
				}
			}
		}

		if (!webglReady) {
			// Canvas2D 无感降级（WebGL 不可用或上下文丢失时兜底，绝不渲染裂图白块）
			const ctx = canvas.getContext("2d");
			if (ctx) {
				const draw2d = (now: number) => {
					const t = now * 0.001 * (modeRef.current === "thinking" ? 2.2 : 0.8);
					ctx.setTransform(canvas.width / Math.max(1, width), 0, 0, canvas.height / Math.max(1, height), 0, 0);
					ctx.clearRect(0, 0, width, height);
					const cx = width * 0.5;
					const cy = height * 0.5;
					const r = Math.min(width, height) * 0.45;
					const gx = cx + Math.cos(t) * r * 0.25;
					const gy = cy + Math.sin(t * 0.8) * r * 0.22;
					const g = ctx.createRadialGradient(gx, gy, r * 0.1, cx, cy, r);
					g.addColorStop(
						0,
						`rgba(${Math.round(colorB[0] * 255)}, ${Math.round(colorB[1] * 255)}, ${Math.round(colorB[2] * 255)}, 0.92)`,
					);
					g.addColorStop(
						0.65,
						`rgba(${Math.round(colorA[0] * 255)}, ${Math.round(colorA[1] * 255)}, ${Math.round(colorA[2] * 255)}, 0.72)`,
					);
					g.addColorStop(1, "rgba(0,0,0,0)");
					ctx.fillStyle = g;
					ctx.beginPath();
					ctx.arc(cx, cy, r, 0, Math.PI * 2);
					ctx.fill();
				};
				draw2d(performance.now());
				if (!reduce) {
					const tick = (now: number) => {
						if (!document.hidden && inView) draw2d(now);
						rafId = requestAnimationFrame(tick);
					};
					rafId = requestAnimationFrame(tick);
				}
			}
		}

		return () => {
			if (rafId) cancelAnimationFrame(rafId);
			themeObserver.disconnect();
			io.disconnect();
			ro.disconnect();
			window.removeEventListener("pointermove", onMove);
			cleanupGraphics();
		};
	}, [size, reduce]);

	return (
		<canvas
			ref={canvasRef}
			style={{ width: size, height: size }}
			className={cn("block shrink-0 select-none pointer-events-none rounded-full", className)}
		/>
	);
}
