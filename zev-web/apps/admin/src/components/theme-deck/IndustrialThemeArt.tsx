import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { cn } from "@zev/ui/lib/utils";
import { motion } from "motion/react";

const RULER_TICKS = Array.from({ length: 19 }, (_, idx) => ({
	id: `tick-${idx}`,
	x: 34 + idx * 14,
	y1: idx % 3 === 0 ? 392 : 396,
}));

interface IndustrialBackdropStageProps {
	variant: "login" | "workspace";
	className?: string;
}

/**
 * 深空工业主题（aether-industrial）色卡封面矢量插画：
 * 无需外部图片/视频资源，零 404；还原切角校准容器、全息等距棱柱与双色发光折线。
 */
export function IndustrialCardPoster({ className }: { className?: string }) {
	return (
		<div
			aria-hidden="true"
			className={cn("relative h-full w-full overflow-hidden select-none", className)}
			style={{
				background: "radial-gradient(ellipse 90% 72% at 50% 34%, #0d2b4e 0%, #061428 54%, #030914 100%)",
			}}
		>
			<svg
				viewBox="0 0 320 440"
				className="h-full w-full"
				fill="none"
				preserveAspectRatio="xMidYMid slice"
				aria-hidden="true"
			>
				<defs>
					<pattern id="ind-card-grid" width="24" height="24" patternUnits="userSpaceOnUse">
						<path d="M24 0H0V24" stroke="rgba(0,240,255,0.12)" strokeWidth="0.7" />
					</pattern>
					<linearGradient id="ind-card-area" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#00F0FF" stopOpacity="0.45" />
						<stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
					</linearGradient>
					<linearGradient id="ind-card-line" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor="#00F0FF" />
						<stop offset="100%" stopColor="#3B82F6" />
					</linearGradient>
					<linearGradient id="ind-prism-top" x1="0" y1="0" x2="1" y2="1">
						<stop offset="0%" stopColor="#00F0FF" stopOpacity="0.55" />
						<stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.18" />
					</linearGradient>
				</defs>

				{/* 工程网格底纹 */}
				<rect width="320" height="440" fill="url(#ind-card-grid)" />

				{/* 切角校准外框 */}
				<path
					d="M28 18H292L302 28V412L292 422H28L18 412V28L28 18Z"
					stroke="rgba(0,240,255,0.42)"
					strokeWidth="1.2"
					fill="rgba(4,12,26,0.28)"
				/>
				<path d="M18 44H302" stroke="rgba(0,240,255,0.2)" strokeWidth="0.8" />
				<text
					x="34"
					y="35"
					fill="#00F0FF"
					fontSize="9"
					fontFamily="JetBrains Mono, ui-monospace, monospace"
					letterSpacing="1.8"
				>
					{"AETHER // DV-UI"}
				</text>
				<text
					x="286"
					y="35"
					textAnchor="end"
					fill="#F59E0B"
					fontSize="8.5"
					fontFamily="JetBrains Mono, ui-monospace, monospace"
					letterSpacing="1.4"
				>
					LIVE
				</text>

				{/* 中央等距 3D 全息棱柱沙盘 */}
				<g transform="translate(160, 178)">
					<ellipse cx="0" cy="48" rx="92" ry="30" stroke="rgba(0,240,255,0.34)" strokeWidth="1" />
					<ellipse
						cx="0"
						cy="48"
						rx="64"
						ry="20"
						stroke="rgba(59,130,246,0.45)"
						strokeWidth="1"
						strokeDasharray="4 4"
					/>
					{/* 主塔 */}
					<polygon points="0,-58 34,-38 0,-18 -34,-38" fill="url(#ind-prism-top)" stroke="#00F0FF" strokeWidth="1.1" />
					<polygon
						points="-34,-38 0,-18 0,48 -34,28"
						fill="rgba(0,240,255,0.14)"
						stroke="rgba(0,240,255,0.55)"
						strokeWidth="1"
					/>
					<polygon
						points="34,-38 0,-18 0,48 34,28"
						fill="rgba(59,130,246,0.22)"
						stroke="rgba(59,130,246,0.75)"
						strokeWidth="1"
					/>
					{/* 左右卫星方块 */}
					<polygon points="-58,-12 -38,0 -58,12 -78,0" fill="rgba(0,240,255,0.24)" stroke="#00F0FF" strokeWidth="0.9" />
					<polygon
						points="-78,0 -58,12 -58,42 -78,30"
						fill="rgba(0,240,255,0.08)"
						stroke="rgba(0,240,255,0.4)"
						strokeWidth="0.8"
					/>
					<polygon
						points="-38,0 -58,12 -58,42 -38,30"
						fill="rgba(59,130,246,0.18)"
						stroke="rgba(59,130,246,0.5)"
						strokeWidth="0.8"
					/>

					<polygon points="56,-22 76,-10 56,2 36,-10" fill="rgba(245,158,11,0.28)" stroke="#F59E0B" strokeWidth="0.9" />
					<polygon
						points="36,-10 56,2 56,36 36,24"
						fill="rgba(245,158,11,0.1)"
						stroke="rgba(245,158,11,0.45)"
						strokeWidth="0.8"
					/>
					<polygon
						points="76,-10 56,2 56,36 76,24"
						fill="rgba(245,158,11,0.18)"
						stroke="rgba(245,158,11,0.6)"
						strokeWidth="0.8"
					/>

					<circle cx="0" cy="-68" r="3" fill="#00F0FF" />
					<circle cx="56" cy="-30" r="2.5" fill="#F59E0B" />
				</g>

				{/* 底部发光双色面积折线 */}
				<g transform="translate(30, 272)">
					<rect
						x="0"
						y="0"
						width="260"
						height="96"
						fill="rgba(7,19,38,0.62)"
						stroke="rgba(0,240,255,0.28)"
						strokeWidth="0.9"
					/>
					<text
						x="12"
						y="20"
						fill="#E6FAFF"
						fontSize="14"
						fontWeight="700"
						fontFamily="JetBrains Mono, ui-monospace, monospace"
					>
						28,736
					</text>
					<text
						x="72"
						y="20"
						fill="rgba(0,240,255,0.68)"
						fontSize="8"
						fontFamily="JetBrains Mono, ui-monospace, monospace"
					>
						kWh
					</text>
					<text
						x="248"
						y="20"
						textAnchor="end"
						fill="#00F0FF"
						fontSize="8.5"
						fontFamily="JetBrains Mono, ui-monospace, monospace"
					>
						+12.6%
					</text>
					<path
						d="M10 84 L10 68 L42 62 L74 70 L106 50 L138 56 L170 38 L202 46 L234 30 L250 24 L250 84 Z"
						fill="url(#ind-card-area)"
					/>
					<path
						d="M10 68 L42 62 L74 70 L106 50 L138 56 L170 38 L202 46 L234 30 L250 24"
						stroke="url(#ind-card-line)"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
					<circle cx="250" cy="24" r="3" fill="#00F0FF" />
				</g>

				{/* 底部标尺刻度 */}
				<g stroke="rgba(0,240,255,0.34)" strokeWidth="0.8">
					{RULER_TICKS.map((tick) => (
						<line key={tick.id} x1={tick.x} y1={tick.y1} x2={tick.x} y2={402} />
					))}
				</g>
			</svg>
		</div>
	);
}

/**
 * 深空工业主题（aether-industrial）工作台与登录页纯矢量动态背景：
 * - workspace：低对比精密工程蓝图底纹 + 顶底极光扫描光带，保障表格与表单高对比可读
 * - login：左侧高辨识度全息工业数字孪生沙盘线框 + 旋转雷达刻度环 + 坐标脉冲
 */
export function IndustrialBackdropStage({ variant, className }: IndustrialBackdropStageProps) {
	const reduce = useShouldReduceMotion();

	if (variant === "workspace") {
		return (
			<div
				aria-hidden="true"
				className={cn("pointer-events-none absolute inset-0 overflow-hidden select-none", className)}
			>
				{/* 精密工程坐标网格（自动适配浅色蓝图 / 深空极光） */}
				<div
					className="absolute inset-0 opacity-60 dark:opacity-55"
					style={{
						backgroundImage:
							"linear-gradient(to right, color-mix(in srgb, var(--color-primary) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-primary) 10%, transparent) 1px, transparent 1px)",
						backgroundSize: "48px 48px",
					}}
				/>
				{/* 顶角极光青蓝径向环境晕染 */}
				<div
					className="absolute inset-0"
					style={{
						background:
							"radial-gradient(ellipse 68% 45% at 18% 0%, color-mix(in srgb, var(--color-primary) 14%, transparent), transparent 72%), radial-gradient(ellipse 58% 42% at 88% 100%, color-mix(in srgb, var(--color-primary) 9%, transparent), transparent 70%)",
					}}
				/>
				{/* 顶部极细扫描高光线 */}
				<div
					className="absolute inset-x-0 top-0 h-px opacity-55"
					style={{
						background:
							"linear-gradient(90deg, transparent 0%, var(--color-primary) 30%, var(--color-primary) 70%, transparent 100%)",
					}}
				/>
			</div>
		);
	}

	return (
		<div
			aria-hidden="true"
			className={cn("pointer-events-none absolute inset-0 overflow-hidden select-none", className)}
			style={{
				background: "radial-gradient(ellipse 85% 78% at 32% 50%, #0b2442 0%, #051123 55%, #020711 100%)",
			}}
		>
			{/* 背景工程蓝图与透视地格 */}
			<div
				className="absolute inset-0 opacity-40"
				style={{
					backgroundImage:
						"linear-gradient(to right, rgba(0,240,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,240,255,0.14) 1px, transparent 1px)",
					backgroundSize: "52px 52px",
				}}
			/>

			{/* 左侧全息数字孪生工业沙盘与雷达刻度环 */}
			<div className="absolute inset-y-0 left-0 flex w-full items-center justify-center md:w-[60%] lg:w-[58%]">
				<svg viewBox="0 0 640 520" className="h-auto w-[92%] max-w-[680px] opacity-95" fill="none" aria-hidden="true">
					<defs>
						<radialGradient id="ind-login-halo" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#00F0FF" stopOpacity="0.22" />
							<stop offset="62%" stopColor="#3B82F6" stopOpacity="0.06" />
							<stop offset="100%" stopColor="#040B16" stopOpacity="0" />
						</radialGradient>
						<linearGradient id="ind-login-tower" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#00F0FF" stopOpacity="0.52" />
							<stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.16" />
						</linearGradient>
					</defs>

					<circle cx="320" cy="260" r="245" fill="url(#ind-login-halo)" />

					{/* 旋转外雷达刻度环 */}
					<motion.g
						style={{ transformOrigin: "320px 260px" }}
						animate={reduce ? undefined : { rotate: 360 }}
						transition={{ duration: 48, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
					>
						<circle cx="320" cy="260" r="204" stroke="rgba(0,240,255,0.28)" strokeWidth="1" strokeDasharray="10 8" />
						<circle cx="320" cy="56" r="3" fill="#00F0FF" />
						<circle cx="524" cy="260" r="2.5" fill="#F59E0B" />
						<circle cx="320" cy="464" r="2.5" fill="#3B82F6" />
					</motion.g>

					<motion.g
						style={{ transformOrigin: "320px 260px" }}
						animate={reduce ? undefined : { rotate: -360 }}
						transition={{ duration: 34, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
					>
						<circle
							cx="320"
							cy="260"
							r="164"
							stroke="rgba(59,130,246,0.34)"
							strokeWidth="1.2"
							strokeDasharray="36 22"
						/>
					</motion.g>

					{/* 透视等距沙盘底盘 */}
					<g transform="translate(320, 290)">
						<polygon
							points="0,-90 190,0 0,90 -190,0"
							fill="rgba(0,240,255,0.04)"
							stroke="rgba(0,240,255,0.42)"
							strokeWidth="1.2"
						/>
						<polygon
							points="0,-60 126,0 0,60 -126,0"
							stroke="rgba(59,130,246,0.32)"
							strokeWidth="0.9"
							strokeDasharray="5 5"
						/>
						<line x1="-190" y1="0" x2="190" y2="0" stroke="rgba(0,240,255,0.16)" strokeWidth="0.8" />
						<line x1="0" y1="-90" x2="0" y2="90" stroke="rgba(0,240,255,0.16)" strokeWidth="0.8" />

						{/* 中央能源主控塔 */}
						<polygon
							points="0,-138 42,-114 0,-90 -42,-114"
							fill="rgba(0,240,255,0.42)"
							stroke="#00F0FF"
							strokeWidth="1.3"
						/>
						<polygon
							points="-42,-114 0,-90 0,8 -42,-16"
							fill="url(#ind-login-tower)"
							stroke="rgba(0,240,255,0.6)"
							strokeWidth="1"
						/>
						<polygon
							points="42,-114 0,-90 0,8 42,-16"
							fill="rgba(37,99,235,0.28)"
							stroke="rgba(96,165,250,0.75)"
							strokeWidth="1"
						/>

						{/* 左侧产线阵列 */}
						<polygon
							points="-86,-42 -54,-24 -86,-6 -118,-24"
							fill="rgba(0,240,255,0.28)"
							stroke="#00F0FF"
							strokeWidth="1"
						/>
						<polygon
							points="-118,-24 -86,-6 -86,32 -118,14"
							fill="rgba(0,240,255,0.1)"
							stroke="rgba(0,240,255,0.45)"
							strokeWidth="0.9"
						/>
						<polygon
							points="-54,-24 -86,-6 -86,32 -54,14"
							fill="rgba(59,130,246,0.2)"
							stroke="rgba(59,130,246,0.55)"
							strokeWidth="0.9"
						/>

						{/* 右侧储能节点 */}
						<polygon
							points="88,-54 122,-36 88,-18 54,-36"
							fill="rgba(245,158,11,0.32)"
							stroke="#F59E0B"
							strokeWidth="1"
						/>
						<polygon
							points="54,-36 88,-18 88,24 54,6"
							fill="rgba(245,158,11,0.1)"
							stroke="rgba(245,158,11,0.5)"
							strokeWidth="0.9"
						/>
						<polygon
							points="122,-36 88,-18 88,24 122,6"
							fill="rgba(245,158,11,0.2)"
							stroke="rgba(245,158,11,0.68)"
							strokeWidth="0.9"
						/>

						{/* 脉冲信号线 */}
						<path d="M-86,-42 Q-46,-96 0,-114" stroke="#00F0FF" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.7" />
						<path d="M88,-54 Q46,-98 0,-114" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.7" />

						{/* 呼吸坐标标记点 */}
						<motion.circle
							cx="0"
							cy="-150"
							r="5"
							fill="#00F0FF"
							animate={reduce ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.85, 1.3, 0.85] }}
							transition={{ duration: 2.6, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
							style={{ transformOrigin: "0px -150px" }}
						/>
						<motion.circle
							cx="88"
							cy="-66"
							r="4"
							fill="#F59E0B"
							animate={reduce ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.85, 1.25, 0.85] }}
							transition={{ duration: 3.1, delay: 0.6, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
							style={{ transformOrigin: "88px -66px" }}
						/>
						<motion.circle
							cx="-86"
							cy="-54"
							r="4"
							fill="#38BDF8"
							animate={reduce ? undefined : { opacity: [0.4, 1, 0.4], scale: [0.85, 1.25, 0.85] }}
							transition={{ duration: 2.9, delay: 1.2, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
							style={{ transformOrigin: "-86px -54px" }}
						/>
					</g>

					{/* 角落校准标识 */}
					<text
						x="52"
						y="54"
						fill="rgba(0,240,255,0.72)"
						fontSize="11"
						fontFamily="JetBrains Mono, ui-monospace, monospace"
						letterSpacing="2"
					>
						{"ZEV // AETHER INDUSTRIAL CORE"}
					</text>
					<text
						x="52"
						y="72"
						fill="rgba(148,210,255,0.52)"
						fontSize="9.5"
						fontFamily="JetBrains Mono, ui-monospace, monospace"
						letterSpacing="1.4"
					>
						DIGITAL TWIN TELEMETRY · 6 SANDBOXES
					</text>
				</svg>
			</div>

			{/* 右侧压暗层提升登录卡片对比度 */}
			<div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#020814]/20 to-[#020814]/65" />
		</div>
	);
}
