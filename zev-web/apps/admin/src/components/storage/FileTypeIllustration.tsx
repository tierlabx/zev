import type { FileCategory } from "@/api/storage";

interface FileTypeIllustrationProps {
	category: FileCategory;
	ext?: string;
	className?: string;
}

const CATEGORY_THEME: Record<
	FileCategory,
	{
		bg: string;
		stroke: string;
		accent: string;
		badge: string;
	}
> = {
	video: {
		bg: "bg-[var(--color-morandi-mist-soft)]",
		stroke: "text-[var(--color-morandi-mist)]",
		accent: "fill-[var(--color-morandi-mist)]/18",
		badge: "text-[var(--color-morandi-mist)] bg-background/80 border-[var(--color-morandi-mist)]/25",
	},
	audio: {
		bg: "bg-[var(--color-morandi-plum-soft)]",
		stroke: "text-[var(--color-morandi-plum)]",
		accent: "fill-[var(--color-morandi-plum)]/18",
		badge: "text-[var(--color-morandi-plum)] bg-background/80 border-[var(--color-morandi-plum)]/25",
	},
	document: {
		bg: "bg-[var(--color-morandi-sand-soft)]",
		stroke: "text-[var(--color-morandi-sand)]",
		accent: "fill-[var(--color-morandi-sand)]/18",
		badge: "text-[var(--color-morandi-sand)] bg-background/80 border-[var(--color-morandi-sand)]/25",
	},
	code: {
		bg: "bg-[var(--color-morandi-sage-soft)]",
		stroke: "text-[var(--color-morandi-sage)]",
		accent: "fill-[var(--color-morandi-sage)]/18",
		badge: "text-[var(--color-morandi-sage)] bg-background/80 border-[var(--color-morandi-sage)]/25",
	},
	archive: {
		bg: "bg-[var(--color-surface-inset)]",
		stroke: "text-[var(--color-ink-secondary)]",
		accent: "fill-[var(--color-ink-muted)]/14",
		badge: "text-[var(--color-ink-secondary)] bg-background/80 border-border",
	},
	image: {
		bg: "bg-[var(--color-morandi-mist-soft)]",
		stroke: "text-[var(--color-morandi-mist)]",
		accent: "fill-[var(--color-morandi-mist)]/18",
		badge: "text-[var(--color-morandi-mist)] bg-background/80 border-[var(--color-morandi-mist)]/25",
	},
	other: {
		bg: "bg-[var(--color-surface-inset)]",
		stroke: "text-[var(--color-ink-muted)]",
		accent: "fill-[var(--color-ink-muted)]/12",
		badge: "text-[var(--color-ink-muted)] bg-background/80 border-border",
	},
};

function formatExtBadge(ext?: string, category?: FileCategory): string {
	const cleaned = (ext ?? "").replace(/^\./, "").trim().toUpperCase();
	if (cleaned) return cleaned.slice(0, 5);
	if (category && category !== "other") return category.toUpperCase().slice(0, 5);
	return "FILE";
}

/**
 * 莫兰迪风格内联文件类型占位插画（遵循 DESIGN.md 7.8 节）：
 * - 静止态完整成立，无常驻循环动画避免网格视觉噪点；
 * - 仅在父级卡片 group-hover 时触发轻盈单次几何微动效，并尊重 motion-reduce。
 */
export function FileTypeIllustration({ category, ext, className = "" }: FileTypeIllustrationProps) {
	const theme = CATEGORY_THEME[category] ?? CATEGORY_THEME.other;
	const extLabel = formatExtBadge(ext, category);

	return (
		<div className={`relative h-full w-full flex items-center justify-center overflow-hidden ${theme.bg} ${className}`}>
			<svg
				viewBox="0 0 64 64"
				fill="none"
				aria-hidden="true"
				className={`h-12 w-12 ${theme.stroke} transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-[1.06]`}
			>
				{category === "video" && (
					<>
						<rect
							x="8"
							y="14"
							width="48"
							height="32"
							rx="6"
							stroke="currentColor"
							strokeWidth="2.2"
							className={theme.accent}
						/>
						<path
							d="M27 23.5L39.5 30L27 36.5V23.5Z"
							fill="currentColor"
							className="origin-center transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-110"
						/>
						<line
							x1="14"
							y1="52"
							x2="50"
							y2="52"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							opacity="0.35"
						/>
						<line
							x1="14"
							y1="52"
							x2="30"
							y2="52"
							stroke="currentColor"
							strokeWidth="2.4"
							strokeLinecap="round"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:translate-x-3"
						/>
					</>
				)}

				{category === "audio" && (
					<>
						<rect
							x="12"
							y="12"
							width="40"
							height="40"
							rx="10"
							stroke="currentColor"
							strokeWidth="2"
							opacity="0.3"
							className={theme.accent}
						/>
						<line
							x1="22"
							y1="26"
							x2="22"
							y2="38"
							stroke="currentColor"
							strokeWidth="2.8"
							strokeLinecap="round"
							className="origin-center transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-y-125"
						/>
						<line
							x1="29"
							y1="20"
							x2="29"
							y2="44"
							stroke="currentColor"
							strokeWidth="2.8"
							strokeLinecap="round"
							className="origin-center transition-transform duration-300 delay-75 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-y-75"
						/>
						<line
							x1="36"
							y1="24"
							x2="36"
							y2="40"
							stroke="currentColor"
							strokeWidth="2.8"
							strokeLinecap="round"
							className="origin-center transition-transform duration-300 delay-100 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-y-125"
						/>
						<line
							x1="43"
							y1="28"
							x2="43"
							y2="36"
							stroke="currentColor"
							strokeWidth="2.8"
							strokeLinecap="round"
							className="origin-center transition-transform duration-300 delay-150 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:scale-y-150"
						/>
					</>
				)}

				{category === "document" && (
					<>
						<path
							d="M18 11H38L47 20V53H18V11Z"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinejoin="round"
							className={theme.accent}
						/>
						<path
							d="M38 11V20H47"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinejoin="round"
							className="origin-[38px_20px] transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
						/>
						<line x1="24" y1="29" x2="40" y2="29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
						<line
							x1="24"
							y1="36"
							x2="40"
							y2="36"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:translate-x-0.5"
						/>
						<line
							x1="24"
							y1="43"
							x2="34"
							y2="43"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							opacity="0.65"
						/>
					</>
				)}

				{category === "code" && (
					<>
						<rect
							x="10"
							y="13"
							width="44"
							height="38"
							rx="7"
							stroke="currentColor"
							strokeWidth="2.2"
							className={theme.accent}
						/>
						<path
							d="M25 25L18 32L25 39"
							stroke="currentColor"
							strokeWidth="2.4"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:-translate-x-1"
						/>
						<path
							d="M39 25L46 32L39 39"
							stroke="currentColor"
							strokeWidth="2.4"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:translate-x-1"
						/>
						<line
							x1="34.5"
							y1="23"
							x2="29.5"
							y2="41"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							opacity="0.75"
						/>
					</>
				)}

				{category === "archive" && (
					<>
						<rect
							x="15"
							y="12"
							width="34"
							height="40"
							rx="6"
							stroke="currentColor"
							strokeWidth="2.2"
							className={theme.accent}
						/>
						<path d="M32 12V34" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3 3" strokeLinecap="round" />
						<rect
							x="28"
							y="32"
							width="8"
							height="10"
							rx="2.5"
							stroke="currentColor"
							strokeWidth="2.2"
							fill="currentColor"
							fillOpacity="0.16"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:translate-y-1.5"
						/>
					</>
				)}

				{category === "image" && (
					<>
						<rect
							x="10"
							y="14"
							width="44"
							height="36"
							rx="6"
							stroke="currentColor"
							strokeWidth="2.2"
							className={theme.accent}
						/>
						<circle cx="22.5" cy="24.5" r="3.2" fill="currentColor" />
						<path
							d="M14 44L26 32L35 40L41 34L50 44"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="transition-transform duration-300 ease-[var(--ease-silk)] motion-reduce:transition-none group-hover:-translate-y-0.5"
						/>
					</>
				)}

				{category === "other" && (
					<>
						<path
							d="M18 11H38L47 20V53H18V11Z"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinejoin="round"
							className={theme.accent}
						/>
						<path d="M38 11V20H47" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
						<circle cx="32.5" cy="36" r="4" stroke="currentColor" strokeWidth="2.2" opacity="0.7" />
					</>
				)}
			</svg>

			<span
				className={`pointer-events-none absolute bottom-1.5 right-1.5 rounded-[5px] border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tracking-wide ${theme.badge}`}
			>
				{extLabel}
			</span>
		</div>
	);
}
