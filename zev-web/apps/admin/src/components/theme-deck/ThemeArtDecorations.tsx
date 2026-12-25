import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState } from "react";
import { type ColorThemePreset, useThemeSettingsStore } from "@/store/theme-settings";

/** Q 版波普漫画小怪兽 SVG（青蓝独眼 / 酸柠双角 / 粉圆翼怪 / 暖橘礼物怪） */
function PopMonsterGlyph({ variant, size = 38 }: { variant: 0 | 1 | 2 | 3; size?: number }) {
	if (variant === 0) {
		// 青蓝独眼小怪兽
		return (
			<svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
				<path d="M12 13L8 5L17 10" fill="#FF7A29" stroke="#141418" strokeWidth="2.5" strokeLinejoin="round" />
				<path d="M36 13L40 5L31 10" fill="#FF7A29" stroke="#141418" strokeWidth="2.5" strokeLinejoin="round" />
				<rect x="8" y="10" width="32" height="30" rx="14" fill="#18C2B8" stroke="#141418" strokeWidth="2.5" />
				<circle cx="24" cy="22" r="7.5" fill="#FFFDF7" stroke="#141418" strokeWidth="2.4" />
				<circle cx="25" cy="22" r="3.4" fill="#141418" />
				<circle cx="26.5" cy="20.5" r="1.2" fill="#FFFDF7" />
				<path d="M18 33Q24 37 30 33" stroke="#141418" strokeWidth="2.3" strokeLinecap="round" />
				<circle cx="14" cy="29" r="2.2" fill="#FF85B3" opacity="0.85" />
				<circle cx="34" cy="29" r="2.2" fill="#FF85B3" opacity="0.85" />
			</svg>
		);
	}
	if (variant === 1) {
		// 酸柠绿双角小怪
		return (
			<svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
				<path d="M15 11L12 4L20 9" fill="#FFB800" stroke="#141418" strokeWidth="2.5" strokeLinejoin="round" />
				<path d="M33 11L36 4L28 9" fill="#FFB800" stroke="#141418" strokeWidth="2.5" strokeLinejoin="round" />
				<ellipse cx="24" cy="26" rx="16" ry="14" fill="#B5E61D" stroke="#141418" strokeWidth="2.5" />
				<circle cx="18" cy="24" r="2.6" fill="#141418" />
				<circle cx="30" cy="24" r="2.6" fill="#141418" />
				<path d="M20 31H28" stroke="#141418" strokeWidth="2.4" strokeLinecap="round" />
				<path d="M22 31L23 34L25 31" fill="#FFFDF7" stroke="#141418" strokeWidth="1.6" strokeLinejoin="round" />
			</svg>
		);
	}
	if (variant === 2) {
		// 粉红圆圆小翼怪
		return (
			<svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
				<path d="M9 22C3 18 3 28 9 28" fill="#FFB800" stroke="#141418" strokeWidth="2.4" strokeLinejoin="round" />
				<path d="M39 22C45 18 45 28 39 28" fill="#FFB800" stroke="#141418" strokeWidth="2.4" strokeLinejoin="round" />
				<circle cx="24" cy="25" r="14.5" fill="#FF85B3" stroke="#141418" strokeWidth="2.5" />
				<circle cx="19" cy="23" r="2.4" fill="#141418" />
				<circle cx="29" cy="23" r="2.4" fill="#141418" />
				<path d="M21 29Q24 32 27 29" stroke="#141418" strokeWidth="2.2" strokeLinecap="round" />
				<path d="M21 10L24 5L27 10" fill="#F23827" stroke="#141418" strokeWidth="2.2" strokeLinejoin="round" />
			</svg>
		);
	}
	// 暖橘礼物小怪
	return (
		<svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
			<rect x="9" y="13" width="30" height="26" rx="10" fill="#FF8C24" stroke="#141418" strokeWidth="2.5" />
			<path d="M18 13C16 7 23 6 24 12C25 6 32 7 30 13" fill="#F23827" stroke="#141418" strokeWidth="2.3" />
			<circle cx="19" cy="24" r="2.4" fill="#141418" />
			<circle cx="29" cy="24" r="2.4" fill="#141418" />
			<path d="M20 30Q24 33 28 30" stroke="#141418" strokeWidth="2.2" strokeLinecap="round" />
		</svg>
	);
}

/** 波普怪兽节专属：顶部彩灯挂饰 + 边缘可点击倒挂怪兽 + 持续边缘掉落怪兽 */
function MonsterPopStage({ reduce }: { reduce: boolean }) {
	const [burstDrops, setBurstDrops] = useState<Array<{ id: number; x: number; variant: 0 | 1 | 2 | 3 }>>([]);

	const spawnDrop = useCallback(() => {
		const id = Date.now() + Math.random();
		const x = 68 + Math.random() * 26; // 靠右侧边缘掉落，不遮挡核心操作区
		const variant = (Math.floor(Math.random() * 4) % 4) as 0 | 1 | 2 | 3;
		setBurstDrops((prev) => [...prev.slice(-6), { id, x, variant }]);
		window.setTimeout(() => {
			setBurstDrops((prev) => prev.filter((item) => item.id !== id));
		}, 3400);
	}, []);

	const bulbColors = ["#FFB800", "#F23827", "#18C2B8", "#B5E61D", "#FF85B3", "#FFB800", "#18C2B8", "#F23827"];
	const ambientDrops: Array<{ x: string; delay: number; duration: number; variant: 0 | 1 | 2 | 3; size: number }> = [
		{ x: "93%", delay: 0.4, duration: 9.5, variant: 0, size: 36 },
		{ x: "87%", delay: 3.6, duration: 11, variant: 1, size: 32 },
		{ x: "95.5%", delay: 6.8, duration: 10.2, variant: 2, size: 34 },
		{ x: "2.2%", delay: 2.1, duration: 11.5, variant: 3, size: 30 },
		{ x: "90%", delay: 8.5, duration: 9.8, variant: 1, size: 28 },
	];

	return (
		<>
			{/* 顶部漫画彩灯挂绳（仅靠右上/顶部边缘点缀） */}
			<svg
				viewBox="0 0 640 54"
				className="pointer-events-none fixed right-6 top-0 z-20 hidden w-[460px] sm:block"
				fill="none"
				aria-hidden="true"
			>
				<path d="M0 4 Q 160 44 320 14 Q 480 46 640 8" stroke="#141418" strokeWidth="2.4" strokeLinecap="round" />
				{bulbColors.map((color, i) => {
					const cx = 42 + i * 78;
					const cy = i % 2 === 0 ? 24 : 30;
					return (
						<g key={`${cx}-${color}`}>
							<rect x={cx - 4} y={cy - 6} width="8" height="6" rx="1.5" fill="#141418" />
							<circle cx={cx} cy={cy + 6} r="7.5" fill={color} stroke="#141418" strokeWidth="2.2" />
							<circle cx={cx - 2} cy={cy + 4} r="2" fill="#FFFDF7" opacity="0.85" />
						</g>
					);
				})}
			</svg>

			{/* 右上角可点击摇晃的挂饰小怪兽：点一下会弹跳并立刻掉落一只新怪兽 */}
			<motion.button
				type="button"
				onClick={spawnDrop}
				title="点我掉落小怪兽"
				aria-label="点我掉落小怪兽"
				animate={reduce ? undefined : { rotate: [-6, 6, -6] }}
				transition={{ duration: 3.6, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
				whileHover={{ scale: 1.12 }}
				whileTap={{ scale: 0.9, y: 8 }}
				style={{ transformOrigin: "top center" }}
				className="pointer-events-auto fixed right-5 top-12 z-20 hidden cursor-pointer flex-col items-center sm:flex"
			>
				<span className="h-6 w-[2.5px] bg-[#141418]" />
				<div className="-mt-1 drop-shadow-[3px_3px_0_#141418]">
					<PopMonsterGlyph variant={0} size={46} />
				</div>
			</motion.button>

			{/* 右下角探头围观的小怪兽挂件 */}
			<motion.button
				type="button"
				onClick={spawnDrop}
				title="再掉一只小怪兽"
				aria-label="再掉一只小怪兽"
				animate={reduce ? undefined : { y: [0, -5, 0] }}
				transition={{ duration: 2.8, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
				whileHover={{ y: -10, scale: 1.08 }}
				whileTap={{ scale: 0.92 }}
				className="pointer-events-auto fixed bottom-3 right-5 z-20 hidden cursor-pointer items-end gap-1 drop-shadow-[3px_3px_0_#141418] sm:flex"
			>
				<PopMonsterGlyph variant={1} size={42} />
				<div className="-ml-3 mb-1">
					<PopMonsterGlyph variant={2} size={32} />
				</div>
			</motion.button>

			{/* 自动沿屏幕边缘缓缓掉落翻转的怪兽群 */}
			{!reduce
				? ambientDrops.map((drop, idx) => (
						<motion.div
							key={`ambient-monster-${drop.x}-${drop.delay}`}
							initial={{ y: -64, rotate: -25, opacity: 0 }}
							animate={{
								y: ["-10vh", "108vh"],
								rotate: [-20, 260],
								x: [0, idx % 2 === 0 ? -18 : 18, 0],
								opacity: [0, 0.95, 0.95, 0],
							}}
							transition={{
								duration: drop.duration,
								delay: drop.delay,
								repeat: Number.POSITIVE_INFINITY,
								ease: "linear",
							}}
							style={{ left: drop.x }}
							className="pointer-events-none fixed top-0 z-20 drop-shadow-[2px_2px_0_#141418]"
						>
							<PopMonsterGlyph variant={drop.variant} size={drop.size} />
						</motion.div>
					))
				: null}

			{/* 点击挂饰触发的即时掉落小怪兽 */}
			<AnimatePresence>
				{burstDrops.map((drop) => (
					<motion.div
						key={drop.id}
						initial={{ y: 40, x: 0, rotate: -30, scale: 0.6, opacity: 1 }}
						animate={{
							y: "105vh",
							x: [0, -28, 22, -12],
							rotate: 420,
							scale: [0.8, 1.12, 1],
							opacity: [1, 1, 0],
						}}
						exit={{ opacity: 0 }}
						transition={{ duration: 3.1, ease: [0.22, 0.6, 0.36, 1] }}
						style={{ left: `${drop.x}%` }}
						className="pointer-events-none fixed top-0 z-20 drop-shadow-[3px_3px_0_#141418]"
					>
						<PopMonsterGlyph variant={drop.variant} size={40} />
					</motion.div>
				))}
			</AnimatePresence>
		</>
	);
}

/** 樱花与花岛主题：飘落花瓣 + 右上角迷你风车/樱枝 */
function PetalStage({
	themeId,
	reduce,
}: {
	themeId: "blossom-giant" | "sakura-halftone" | "summer-alley";
	reduce: boolean;
}) {
	const petalColor = themeId === "summer-alley" ? "#E84232" : themeId === "blossom-giant" ? "#F2B5D4" : "#E06395";
	const petals = [
		{ left: "88%", delay: 0, dur: 9.2, size: 12 },
		{ left: "94%", delay: 2.1, dur: 10.6, size: 10 },
		{ left: "78%", delay: 4.5, dur: 11.4, size: 13 },
		{ left: "91%", delay: 6.3, dur: 8.8, size: 11 },
		{ left: "6%", delay: 1.5, dur: 12, size: 10 },
		{ left: "14%", delay: 5.2, dur: 10.4, size: 12 },
	];

	return (
		<>
			{/* 夏巷贩卖机：右上角玻璃风铃挂饰 */}
			{themeId === "summer-alley" ? (
				<motion.div
					animate={reduce ? undefined : { rotate: [-5, 5, -5] }}
					transition={{ duration: 4.2, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
					style={{ transformOrigin: "top center" }}
					className="pointer-events-none fixed right-6 top-11 z-20 hidden sm:block"
				>
					<svg width="38" height="86" viewBox="0 0 38 86" fill="none" aria-hidden="true">
						<line x1="19" y1="0" x2="19" y2="12" stroke="#1B3C47" strokeWidth="1.6" />
						<path
							d="M7 28C7 17 12.5 11 19 11C25.5 11 31 17 31 28C31 32 26 35 19 35C12 35 7 32 7 28Z"
							fill="rgba(56, 182, 232, 0.35)"
							stroke="#1B3C47"
							strokeWidth="1.8"
						/>
						<circle cx="19" cy="30" r="3" fill="#F0AD24" stroke="#1B3C47" strokeWidth="1.4" />
						<line x1="19" y1="33" x2="19" y2="46" stroke="#1B3C47" strokeWidth="1.4" />
						<rect x="13" y="46" width="12" height="36" rx="2" fill="#E84232" stroke="#1B3C47" strokeWidth="1.6" />
						<line x1="19" y1="53" x2="19" y2="74" stroke="#FFF8EE" strokeWidth="1.4" strokeDasharray="3 3" />
					</svg>
				</motion.div>
			) : null}

			{/* 花岛巨龟：右下角迷你旋转风车 */}
			{themeId === "blossom-giant" ? (
				<div className="pointer-events-none fixed bottom-4 right-6 z-20 hidden flex-col items-center opacity-85 sm:flex">
					<motion.svg
						width="42"
						height="42"
						viewBox="0 0 42 42"
						animate={reduce ? undefined : { rotate: 360 }}
						transition={{ duration: 10, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
						aria-hidden="true"
					>
						<path d="M21 21L21 4L28 14Z" fill="#E3F7EC" stroke="#1B6B46" strokeWidth="1.6" />
						<path d="M21 21L38 21L28 28Z" fill="#F2B5D4" stroke="#1B6B46" strokeWidth="1.6" />
						<path d="M21 21L21 38L14 28Z" fill="#E3F7EC" stroke="#1B6B46" strokeWidth="1.6" />
						<path d="M21 21L4 21L14 14Z" fill="#63BA46" stroke="#1B6B46" strokeWidth="1.6" />
						<circle cx="21" cy="21" r="3" fill="#041C5C" />
					</motion.svg>
					<span className="-mt-4 h-7 w-1 rounded-full bg-[#1B6B46]" />
				</div>
			) : null}

			{!reduce
				? petals.map((p) => (
						<motion.svg
							key={`petal-${p.left}-${p.delay}`}
							width={p.size}
							height={p.size}
							viewBox="0 0 16 16"
							initial={{ y: -24, x: 0, rotate: 0, opacity: 0 }}
							animate={{
								y: ["-6vh", "106vh"],
								x: [0, -34, 16, -24],
								rotate: [0, 180, 360],
								opacity: [0, 0.85, 0.85, 0],
							}}
							transition={{
								duration: p.dur,
								delay: p.delay,
								repeat: Number.POSITIVE_INFINITY,
								ease: "easeInOut",
							}}
							style={{ left: p.left }}
							className="pointer-events-none fixed top-0 z-20"
							aria-hidden="true"
						>
							<path d="M8 1C12 4 14 9 8 15C2 9 4 4 8 1Z" fill={petalColor} />
						</motion.svg>
					))
				: null}
		</>
	);
}

/** 萤火森语 / 幽谷蕨影 / 晶穹花谷 / 云海苍鲸 / 深渊碧浪 / 午夜海潮：呼吸荧光粒子与边角星尘 */
function LuminousParticlesStage({
	color,
	mode,
	reduce,
}: {
	color: string;
	mode: "fireflies" | "stardust" | "embers";
	reduce: boolean;
}) {
	if (reduce) return null;
	const items = [
		{ left: "86%", top: "18%", delay: 0, dur: 5.2, size: 7 },
		{ left: "92%", top: "36%", delay: 1.1, dur: 6.4, size: 5 },
		{ left: "89%", top: "64%", delay: 2.3, dur: 5.8, size: 8 },
		{ left: "95%", top: "78%", delay: 0.7, dur: 4.9, size: 6 },
		{ left: "82%", top: "84%", delay: 3.1, dur: 6.8, size: 5 },
		{ left: "5%", top: "24%", delay: 1.6, dur: 6.2, size: 6 },
		{ left: "9%", top: "72%", delay: 2.9, dur: 5.4, size: 7 },
		{ left: "94%", top: "12%", delay: 3.8, dur: 5.6, size: 5 },
	];

	return (
		<>
			{mode === "embers" ? (
				/* 赛博终端四角 HUD 装饰角标 */
				<div className="pointer-events-none fixed inset-3 z-20 hidden sm:block" aria-hidden="true">
					<span className="absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2" style={{ borderColor: color }} />
					<span className="absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2" style={{ borderColor: color }} />
					<span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2" style={{ borderColor: color }} />
					<span className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2" style={{ borderColor: color }} />
				</div>
			) : null}

			{items.map((item, idx) => (
				<motion.span
					key={`lum-${item.left}-${item.top}`}
					animate={
						mode === "embers"
							? {
									y: [20, -90],
									x: [0, idx % 2 === 0 ? 14 : -14],
									opacity: [0, 0.95, 0],
									scale: [0.6, 1.1, 0.4],
								}
							: {
									y: [0, -24, 10, 0],
									x: [0, idx % 2 === 0 ? 14 : -14, 0],
									opacity: [0.15, 0.95, 0.25, 0.15],
									scale: [0.7, 1.25, 0.8, 0.7],
								}
					}
					transition={{
						duration: item.dur,
						delay: item.delay,
						repeat: Number.POSITIVE_INFINITY,
						ease: "easeInOut",
					}}
					style={{
						left: item.left,
						top: item.top,
						width: item.size,
						height: item.size,
						backgroundColor: color,
						boxShadow: `0 0 ${item.size * 2.4}px ${color}`,
						borderRadius: mode === "embers" ? "2px" : "9999px",
						rotate: mode === "embers" ? "45deg" : undefined,
					}}
					className="pointer-events-none fixed z-20"
				/>
			))}
		</>
	);
}

/** 波普霓植专属：边缘波普热带叶贴纸与酸柠星芒 */
function AcidFloraStage({ reduce }: { reduce: boolean }) {
	return (
		<motion.svg
			width="64"
			height="64"
			viewBox="0 0 64 64"
			fill="none"
			animate={reduce ? undefined : { rotate: [-4, 4, -4] }}
			transition={{ duration: 4.5, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
			className="pointer-events-none fixed bottom-4 right-5 z-20 hidden drop-shadow-[3px_3px_0_#141418] sm:block"
			aria-hidden="true"
		>
			<path
				d="M32 6C46 10 56 24 52 40C48 52 38 56 32 58C26 56 16 52 12 40C8 24 18 10 32 6Z"
				fill="#C9F23A"
				stroke="#141418"
				strokeWidth="2.8"
			/>
			<path d="M32 10V56" stroke="#141418" strokeWidth="2.5" strokeLinecap="round" />
			<path
				d="M32 24L45 18M32 34L47 32M32 24L19 18M32 34L17 32"
				stroke="#141418"
				strokeWidth="2.4"
				strokeLinecap="round"
			/>
		</motion.svg>
	);
}

export function ThemeArtDecorations() {
	const colorTheme: ColorThemePreset = useThemeSettingsStore((state) => state.colorTheme);
	const reduce = useShouldReduceMotion();

	if (colorTheme === "monster-pop") {
		return <MonsterPopStage reduce={reduce} />;
	}
	if (colorTheme === "blossom-giant" || colorTheme === "sakura-halftone" || colorTheme === "summer-alley") {
		return <PetalStage themeId={colorTheme} reduce={reduce} />;
	}
	if (colorTheme === "forest-fireflies") {
		return <LuminousParticlesStage color="#D4F857" mode="fireflies" reduce={reduce} />;
	}
	if (colorTheme === "matrix-fern") {
		return <LuminousParticlesStage color="#45C774" mode="embers" reduce={reduce} />;
	}
	if (colorTheme === "ember-matrix") {
		return <LuminousParticlesStage color="#F7B538" mode="embers" reduce={reduce} />;
	}
	if (colorTheme === "crystal-valley" || colorTheme === "sky-whale" || colorTheme === "abyss-wave") {
		return <LuminousParticlesStage color="#8BE8FA" mode="stardust" reduce={reduce} />;
	}
	if (colorTheme === "midnight-tide") {
		return <LuminousParticlesStage color="#F2AB84" mode="stardust" reduce={reduce} />;
	}
	if (colorTheme === "acid-flora") {
		return <AcidFloraStage reduce={reduce} />;
	}
	if (colorTheme === "aether-industrial") {
		return (
			<>
				<span
					aria-hidden="true"
					className="pointer-events-none fixed left-2 top-2 z-20 hidden h-4 w-4 border-l border-t border-[var(--color-primary)]/45 sm:block"
				/>
				<span
					aria-hidden="true"
					className="pointer-events-none fixed right-2 top-2 z-20 hidden h-4 w-4 border-r border-t border-[var(--color-primary)]/45 sm:block"
				/>
				<span
					aria-hidden="true"
					className="pointer-events-none fixed bottom-2 left-2 z-20 hidden h-4 w-4 border-b border-l border-[var(--color-primary)]/45 sm:block"
				/>
				<span
					aria-hidden="true"
					className="pointer-events-none fixed bottom-2 right-2 z-20 hidden h-4 w-4 border-b border-r border-[var(--color-primary)]/45 sm:block"
				/>
				<LuminousParticlesStage color="#00F0FF" mode="stardust" reduce={reduce} />
			</>
		);
	}
	return null;
}
