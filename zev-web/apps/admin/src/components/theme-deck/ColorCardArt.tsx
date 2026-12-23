import { useId } from "react";
import type { ColorThemePreset } from "@/store/theme-settings";

interface ColorCardArtProps {
	themeId: ColorThemePreset;
	className?: string;
}

/**
 * 纯矢量程序化点阵/半调艺术封面，呼应 F:\03_OpenSource\色卡 9 张视觉原稿
 */
export function ColorCardArt({ themeId, className }: ColorCardArtProps) {
	const uid = useId();

	switch (themeId) {
		case "dune-terracotta":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#EFE3CE" />
					{Array.from({ length: 18 }, (_, i) => {
						const y = 92 + i * 7.5;
						const amp = 26 + (i % 4) * 5;
						return (
							<path
								key={y}
								d={`M ${-10 + i * 2} ${y + 28} Q ${65 + i * 3} ${y - amp} 185 ${y + 18}`}
								fill="none"
								stroke={i % 3 === 0 ? "#433447" : "#C85228"}
								strokeWidth={i < 5 ? 1.4 : 2.1}
								strokeDasharray={i % 2 === 0 ? "4 3" : "7 2"}
								opacity={0.78}
							/>
						);
					})}
				</svg>
			);

		case "midnight-tide":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#07132A" />
					{Array.from({ length: 24 }, (_, i) => {
						const y = 76 + i * 5;
						const wave = Math.sin(i * 0.45) * 18;
						return (
							<g key={y}>
								<line
									x1={0}
									y1={y}
									x2={180}
									y2={y}
									stroke="#3E6FC7"
									strokeWidth="1.6"
									strokeDasharray={`${55 + wave} 12 30 8`}
									opacity="0.72"
								/>
								{i >= 5 && i <= 14 ? (
									<line
										x1={8 + (i - 5) * 3}
										y1={y}
										x2={98 - (i - 5) * 5}
										y2={y}
										stroke="#F2AB84"
										strokeWidth="2.1"
										opacity="0.9"
									/>
								) : null}
							</g>
						);
					})}
				</svg>
			);

		case "ember-matrix":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#120907" />
					{Array.from({ length: 14 }, (_, row) =>
						Array.from({ length: 16 }, (_, col) => {
							const dx = (col - 8) / 5.5;
							const dy = (row - 6) / 6.5;
							const dist = Math.abs(dx) + Math.max(0, -dy) * 0.9 - row * 0.04;
							if (dist > 1.05 || (row + col * 3) % 5 === 0) return null;
							const hot = dist < 0.42;
							const px = col * 11.2 + 2;
							const py = 72 + row * 10.5;
							return (
								<rect
									key={`em-${px}-${py}`}
									x={px}
									y={py}
									width={8.5}
									height={8.5}
									rx={1.5}
									fill={hot ? "#F7C548" : dist < 0.72 ? "#F26419" : "#B82914"}
									opacity={hot ? 0.95 : 0.78}
								/>
							);
						}),
					)}
				</svg>
			);

		case "sakura-halftone":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#F2ECE4" />
					<path d="M 10 86 Q 74 114 146 168" stroke="#4D4245" strokeWidth="2.2" strokeDasharray="3 4" fill="none" />
					{[
						[56, 102, 24],
						[104, 128, 28],
						[138, 162, 22],
						[82, 158, 18],
						[126, 98, 14],
					].map(([cx, cy, r]) => (
						<g key={`${cx}-${cy}`}>
							<circle cx={cx} cy={cy} r={r} fill="#E06395" opacity="0.26" />
							{Array.from({ length: 7 }, (_, k) => {
								const ang = (k / 7) * Math.PI * 2;
								const px = cx + Math.cos(ang) * (r * 0.46);
								const py = cy + Math.sin(ang) * (r * 0.46);
								return (
									<circle
										key={`sk-${px.toFixed(1)}-${py.toFixed(1)}`}
										cx={px}
										cy={py}
										r={r * 0.22}
										fill="#E06395"
										opacity="0.72"
									/>
								);
							})}
							<circle cx={cx} cy={cy} r={r * 0.14} fill="#4D4245" opacity="0.7" />
						</g>
					))}
				</svg>
			);

		case "abyss-wave":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#031924" />
					<path
						d="M 0 132 C 42 82, 108 76, 134 118 C 110 108, 92 126, 106 148 C 138 148, 164 134, 180 120 L 180 220 L 0 220 Z"
						fill="#0C5D70"
						opacity="0.65"
					/>
					{Array.from({ length: 14 }, (_, row) =>
						Array.from({ length: 18 }, (_, col) => {
							const crest = 104 + Math.sin(col * 0.42 + row * 0.2) * 20 + row * 6.5;
							if ((row + col) % 2 === 0 && row < 4) return null;
							const px = col * 10 + 5;
							return (
								<circle
									key={`ab-${px}-${crest.toFixed(1)}`}
									cx={px}
									cy={crest}
									r={row < 3 ? 2.4 : 1.9}
									fill={row < 2 ? "#B5F8FA" : row < 6 ? "#2FD6E8" : "#0A7B8F"}
									opacity={0.85}
								/>
							);
						}),
					)}
				</svg>
			);

		case "crane-ink":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#031514" />
					<path
						d="M 24 140 Q 72 86 112 72 Q 100 104 128 118 L 166 156 Q 112 168 78 142 Z"
						fill="#ECF2F0"
						opacity="0.92"
					/>
					{Array.from({ length: 12 }, (_, i) => {
						const ly = 82 + i * 7.8;
						return (
							<line
								key={`cr-${ly}`}
								x1={16}
								y1={ly}
								x2={164}
								y2={ly}
								stroke={i % 3 === 0 ? "#EF5A42" : "#031514"}
								strokeWidth={i % 3 === 0 ? 1.8 : 2.3}
								opacity={i % 3 === 0 ? 0.92 : 0.78}
							/>
						);
					})}
				</svg>
			);

		case "matrix-fern":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#041209" />
					<g fill="#45C774" fontFamily="monospace" fontSize="9.5" opacity="0.82">
						{[
							"      ..::++==**++",
							"   .:+=*%####%#+:.",
							" .:+*%@@@@@@@@%*-.",
							"  :*#%@@#++*%@@%+-",
							":+#%@%*=.   -#%@%+",
							"-+#%@#+.  :=*%@@#:",
							" .=*%@@%#%@@@@#*: ",
							"   .:+*#%@%%#*=:  ",
							" .-+*#%@@@@@%#*=. ",
							":+%@@@@%*++*%@@#+.",
							"  -=*#%%####%#+-  ",
						].map((line, i) => (
							<text key={line} x="12" y={98 + i * 11.2}>
								{line}
							</text>
						))}
					</g>
				</svg>
			);

		case "acid-flora":
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<rect width="180" height="220" fill="#D91B5C" />
					<path
						d="M 90 198 C 46 184, 22 146, 36 108 C 52 122, 66 116, 56 96 C 72 86, 86 96, 90 78 C 98 96, 114 86, 128 100 C 118 118, 132 126, 146 110 C 160 150, 134 186, 90 198 Z"
						fill="#C9F23A"
					/>
					<path
						d="M 90 92 L 90 196 M 90 124 L 58 142 M 90 124 L 122 142 M 90 154 L 54 170 M 90 154 L 126 170"
						stroke="#D91B5C"
						strokeWidth="4"
						strokeLinecap="round"
					/>
				</svg>
			);

		default: {
			// morandi-ink: 点阵山水 + 月雾
			const patternId = `morandi-dots-${uid}`;
			return (
				<svg viewBox="0 0 180 220" className={className} aria-hidden="true">
					<defs>
						<pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
							<circle cx="3" cy="3" r="1.4" fill="#181A1F" />
						</pattern>
					</defs>
					<rect width="180" height="220" fill="#E6EAE6" />
					<circle cx="90" cy="64" r="24" fill="#627D98" opacity="0.22" />
					<path d="M 0 128 Q 48 92 98 118 T 180 108 L 180 220 L 0 220 Z" fill={`url(#${patternId})`} opacity="0.55" />
					<path d="M 0 158 Q 62 122 118 148 T 180 136 L 180 220 L 0 220 Z" fill={`url(#${patternId})`} opacity="0.88" />
				</svg>
			);
		}
	}
}
