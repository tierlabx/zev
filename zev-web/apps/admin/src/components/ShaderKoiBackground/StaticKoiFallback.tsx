import { evaluateWaveOffset, evaluateWaveSplitY, POND_BED_PERSPECTIVE_SCALE } from "./wave-math";

const VIEWBOX_SIZE = 1000;
const SAMPLE_SEGMENTS = 48;

interface WavePaths {
	inkFill: string;
	crestStroke: string;
	tideBand1: string;
	tideBand2: string;
}

function toSvgY(splitY: number): number {
	const ndcY = splitY / POND_BED_PERSPECTIVE_SCALE;
	return Number(((1 - ndcY) * (VIEWBOX_SIZE * 0.5)).toFixed(2));
}

function buildCurvePoints(evaluator: (px: number) => number): Array<{ x: number; y: number }> {
	const points: Array<{ x: number; y: number }> = [];
	for (let i = 0; i <= SAMPLE_SEGMENTS; i++) {
		const ratio = i / SAMPLE_SEGMENTS;
		const svgX = Number((ratio * VIEWBOX_SIZE).toFixed(2));
		const ndcX = ratio * 2 - 1;
		const px = ndcX * POND_BED_PERSPECTIVE_SCALE;
		points.push({ x: svgX, y: toSvgY(evaluator(px)) });
	}
	return points;
}

function buildPolylineCommands(points: Array<{ x: number; y: number }>, reverse = false): string {
	const list = reverse ? [...points].reverse() : points;
	return list.map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x} ${pt.y}`).join(" ");
}

function buildBandPolygon(
	topPoints: Array<{ x: number; y: number }>,
	bottomPoints: Array<{ x: number; y: number }>,
): string {
	const upper = buildPolylineCommands(topPoints, false);
	const lower = [...bottomPoints]
		.reverse()
		.map((pt) => `L${pt.x} ${pt.y}`)
		.join(" ");
	return `${upper} ${lower} Z`;
}

/**
 * 模块加载时一次性预计算与 pond-water.ts evaluateWaveSplitY(nx, 0) 完全一致的 S 形水墨波浪路径，
 * 避免每帧重算，保证 0ms 首帧直出且 WebGL 接管时零曲线跳变。
 */
const STATIC_WAVE_PATHS: WavePaths = (() => {
	const splitPoints = buildCurvePoints((px) => evaluateWaveSplitY(px, 0));
	const tide1Upper = buildCurvePoints(
		(px) => px * 1.03 + 0.08 + 0.14 * Math.sin(px * 2.9) + evaluateWaveOffset(px, -0.65) - 0.022,
	);
	const tide1Lower = buildCurvePoints(
		(px) => px * 1.03 + 0.08 + 0.14 * Math.sin(px * 2.9) + evaluateWaveOffset(px, -0.65) - 0.068,
	);
	const tide2Upper = buildCurvePoints(
		(px) => px * 1.03 + 0.08 + 0.14 * Math.sin(px * 2.9) + evaluateWaveOffset(px, -1.35) - 0.052,
	);
	const tide2Lower = buildCurvePoints(
		(px) => px * 1.03 + 0.08 + 0.14 * Math.sin(px * 2.9) + evaluateWaveOffset(px, -1.35) - 0.114,
	);

	const crestStroke = buildPolylineCommands(splitPoints, false);
	const inkFill = `M0 0 L${VIEWBOX_SIZE} 0 L${VIEWBOX_SIZE} ${splitPoints[splitPoints.length - 1].y} ${splitPoints
		.slice()
		.reverse()
		.map((pt) => `L${pt.x} ${pt.y}`)
		.join(" ")} Z`;

	return {
		inkFill,
		crestStroke,
		tideBand1: buildBandPolygon(tide1Upper, tide1Lower),
		tideBand2: buildBandPolygon(tide2Upper, tide2Lower),
	};
})();

/**
 * 0ms 首帧直出、非 WebGL 环境或开启“减弱动态效果”时的同曲线 S 形黑白水墨背景。
 * 精确复刻 pond-water.ts 的 evaluateWaveSplitY(nx, 0) 曲线与零泛黄清透莫兰迪色阶（B >= G >= R），
 * 确保右侧登录卡始终落于月雾白区，并与 3D WebGL 池底无缝接管。
 */
export function StaticKoiFallback() {
	return (
		<div aria-hidden="true" className="absolute inset-0 overflow-hidden select-none pointer-events-none">
			<svg
				viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
				preserveAspectRatio="none"
				className="w-full h-full block"
				aria-hidden="true"
				focusable="false"
			>
				<defs>
					<radialGradient id="zev-static-white-pond" cx="50%" cy="50%" r="72%">
						<stop offset="0%" stopColor="#f4f5f7" />
						<stop offset="100%" stopColor="#e4e6ea" />
					</radialGradient>
					<radialGradient id="zev-static-black-pond" cx="50%" cy="50%" r="72%">
						<stop offset="0%" stopColor="#090a0c" />
						<stop offset="100%" stopColor="#020203" />
					</radialGradient>
				</defs>
				<rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="url(#zev-static-white-pond)" />
				<path d={STATIC_WAVE_PATHS.tideBand2} fill="#dde0e4" fillOpacity="0.45" />
				<path d={STATIC_WAVE_PATHS.tideBand1} fill="#d5d9df" fillOpacity="0.62" />
				<path d={STATIC_WAVE_PATHS.inkFill} fill="url(#zev-static-black-pond)" />
				<path d={STATIC_WAVE_PATHS.crestStroke} fill="none" stroke="#1b1e25" strokeOpacity="0.5" strokeWidth="2.5" />
			</svg>
		</div>
	);
}
