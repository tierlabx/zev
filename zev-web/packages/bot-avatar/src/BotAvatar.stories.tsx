import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { BotAvatar } from "./BotAvatar";
import { AVATAR_COLORS, BUILTIN_AVATAR_PRESETS } from "./presets";
import { AVATAR_SHAPES, SHAPE_PATHS } from "./shapes";
import type {
	AvatarAction,
	AvatarExpression,
	AvatarShape,
	AvatarState,
	AvatarTransition,
	BotAvatarHandle,
} from "./types";

const meta: Meta<typeof BotAvatar> = {
	title: "Packages/BotAvatar",
	component: BotAvatar,
	parameters: {
		layout: "centered",
	},
	args: {
		size: 140,
		track: "page",
		shape: "squircle",
		material: "plush",
		color: "#8B5CF6",
		expression: "curious",
		state: "idle",
		transition: "flip",
		frozen: false,
		blink: "auto",
		breathing: true,
		alt: "Zev Bot Avatar",
	},
	argTypes: {
		size: { control: { type: "range", min: 28, max: 240, step: 4 } },
		track: { control: "inline-radio", options: ["page", "hover"] },
		material: { control: "inline-radio", options: ["flat", "plush"] },
		shape: {
			control: "select",
			options: AVATAR_SHAPES.map((s) => s.id),
		},
		expression: {
			control: "select",
			options: ["neutral", "curious", "happy", "wink", "sleepy", "focused", "angry", "surprised"],
		},
		state: {
			control: "select",
			options: [
				"idle",
				"thinking",
				"wink",
				"wide",
				"alert",
				"notify",
				"exclaim",
				"sleep",
				"egg",
				"hexagon",
				"play",
				"orbit",
				"burst",
				"comet",
				"swirl",
			],
		},
		transition: { control: "inline-radio", options: ["flip", "morph", "pop"] },
		frozen: { control: "boolean" },
		color: { control: "color" },
	},
};

export default meta;
type Story = StoryObj<typeof BotAvatar>;

export const Playground: Story = {};

const EXPRESSIONS: Array<{ id: AvatarExpression; label: string }> = [
	{ id: "neutral", label: "平静" },
	{ id: "curious", label: "好奇" },
	{ id: "happy", label: "开心" },
	{ id: "wink", label: "眨眼" },
	{ id: "sleepy", label: "困倦" },
	{ id: "focused", label: "专注" },
	{ id: "angry", label: "傲娇" },
	{ id: "surprised", label: "惊讶" },
];

const STATES: Array<{ id: AvatarState; label: string }> = [
	{ id: "idle", label: "空闲" },
	{ id: "thinking", label: "思考" },
	{ id: "wink", label: "眨眼" },
	{ id: "wide", label: "宽" },
	{ id: "alert", label: "警告" },
	{ id: "notify", label: "通知" },
	{ id: "exclaim", label: "感叹号" },
	{ id: "sleep", label: "睡眠" },
	{ id: "egg", label: "鸡蛋" },
	{ id: "hexagon", label: "六边形" },
	{ id: "play", label: "播放" },
	{ id: "orbit", label: "轨道" },
	{ id: "burst", label: "爆发" },
	{ id: "comet", label: "彗星" },
	{ id: "swirl", label: "漩涡" },
];

const ACTIONS: AvatarAction[] = ["blink", "nod", "shake", "happy", "angry"];

function BloubFullPlayground() {
	const flatRef = useRef<BotAvatarHandle>(null);
	const plushRef = useRef<BotAvatarHandle>(null);
	const [shape, setShape] = useState<AvatarShape>("squircle");
	const [color, setColor] = useState("#8B5CF6");
	const [expression, setExpression] = useState<AvatarExpression>("curious");
	const [state, setState] = useState<AvatarState>("swirl");
	const [plushState, setPlushState] = useState<AvatarState>("idle");
	const [transition, setTransition] = useState<AvatarTransition>("flip");
	const [size, setSize] = useState(196);
	const [frozen, setFrozen] = useState(false);
	const [followCursor, setFollowCursor] = useState(true);
	const [stripMaterial, setStripMaterial] = useState<"flat" | "plush">("flat");

	return (
		<div className="flex w-[920px] max-w-full flex-col gap-4 rounded-2xl border border-border bg-background p-5 text-foreground shadow-sm">
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
				{/* 左侧：扁平 + 毛绒双舞台对照 */}
				<div className="flex flex-col rounded-xl border border-border bg-card lg:col-span-8">
					<div className="grid flex-1 grid-cols-2 divide-x divide-border">
						<button
							type="button"
							onClick={() => void flatRef.current?.play("happy")}
							className="relative flex min-h-[280px] cursor-pointer flex-col items-center justify-center p-6"
						>
							<span className="absolute left-4 top-3 text-xs font-medium text-muted-foreground">扁平化</span>
							<BotAvatar
								ref={flatRef}
								size={size}
								shape={shape}
								material="flat"
								color={color}
								expression={expression}
								state={state}
								transition={transition}
								frozen={frozen}
								track={followCursor ? "page" : "hover"}
							/>
							<span className="mt-2 text-xs text-muted-foreground">{state}</span>
						</button>

						<div className="relative flex min-h-[280px] flex-col items-center justify-center p-6">
							<span className="absolute left-4 top-3 text-xs font-medium text-muted-foreground">毛绒玩具</span>
							<select
								value={plushState}
								onChange={(e) => setPlushState(e.target.value as AvatarState)}
								className="absolute right-3 top-2.5 rounded-md border border-border bg-background px-2 py-1 text-xs"
							>
								{STATES.map((item) => (
									<option key={item.id} value={item.id}>
										{item.label}
									</option>
								))}
							</select>
							<button type="button" onClick={() => void plushRef.current?.play("happy")} className="cursor-pointer">
								<BotAvatar
									ref={plushRef}
									size={size}
									shape={shape}
									material="plush"
									color={color}
									expression={expression}
									state={plushState}
									transition={transition}
									frozen={frozen}
									track={followCursor ? "page" : "hover"}
								/>
							</button>
							<span className="mt-2 text-xs text-muted-foreground">{plushState}</span>
						</div>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs">
						<button
							type="button"
							onClick={() => setFrozen((prev) => !prev)}
							className="cursor-pointer rounded-md bg-foreground px-3 py-1.5 font-medium text-background"
						>
							{frozen ? "继续" : "冻结"}
						</button>
						<label className="flex flex-1 items-center justify-center gap-2 px-2">
							<span className="text-muted-foreground">尺寸</span>
							<input
								type="range"
								min={72}
								max={220}
								step={4}
								value={size}
								onChange={(e) => setSize(Number(e.target.value))}
								className="w-40 accent-foreground"
							/>
							<span className="w-12 font-mono tabular-nums">{size}px</span>
						</label>
						<label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
							<input
								type="checkbox"
								checked={followCursor}
								onChange={(e) => setFollowCursor(e.target.checked)}
								className="accent-foreground"
							/>
							<span>跟随光标</span>
						</label>
					</div>
				</div>

				{/* 右侧：14 形状 + 12 色盘 + 表情/过渡 */}
				<div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:col-span-4">
					<div>
						<div className="mb-2 flex items-center justify-between text-xs">
							<span className="font-medium">形状</span>
							<span className="text-muted-foreground">{shape}</span>
						</div>
						<div className="grid grid-cols-7 gap-1.5">
							{AVATAR_SHAPES.map((item) => (
								<button
									key={item.id}
									type="button"
									onClick={() => setShape(item.id)}
									title={item.label}
									className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
										shape === item.id ? "border-foreground bg-accent" : "border-transparent hover:bg-muted"
									}`}
								>
									<svg viewBox="0 0 120 120" className="h-6 w-6" aria-hidden="true">
										<path d={SHAPE_PATHS[item.id]} fill={shape === item.id ? color : "currentColor"} opacity={0.9} />
									</svg>
								</button>
							))}
						</div>
					</div>

					<div>
						<div className="mb-2 flex items-center justify-between text-xs">
							<span className="font-medium">颜色</span>
							<span className="font-mono text-muted-foreground">{color.toUpperCase()}</span>
						</div>
						<div className="grid grid-cols-6 gap-2">
							{AVATAR_COLORS.map((c) => (
								<button
									key={c.hex}
									type="button"
									onClick={() => setColor(c.hex)}
									title={c.name}
									className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-105 ${
										color.toUpperCase() === c.hex.toUpperCase()
											? "border-foreground ring-2 ring-border"
											: "border-transparent"
									}`}
									style={{ backgroundColor: c.hex }}
								/>
							))}
						</div>
					</div>

					<div className="grid grid-cols-2 gap-2.5">
						<label className="flex flex-col gap-1 text-xs">
							<span className="font-medium">表情</span>
							<select
								value={expression}
								onChange={(e) => setExpression(e.target.value as AvatarExpression)}
								className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
							>
								{EXPRESSIONS.map((item) => (
									<option key={item.id} value={item.id}>
										{item.label}
									</option>
								))}
							</select>
						</label>
						<label className="flex flex-col gap-1 text-xs">
							<span className="font-medium">柔和过渡</span>
							<select
								value={transition}
								onChange={(e) => setTransition(e.target.value as AvatarTransition)}
								className="rounded-md border border-border bg-background px-2 py-1.5 text-xs"
							>
								<option value="flip">翻转</option>
								<option value="morph">形变</option>
								<option value="pop">弹跳</option>
							</select>
						</label>
					</div>

					<div className="flex flex-wrap gap-1.5">
						{ACTIONS.map((action) => (
							<button
								key={action}
								type="button"
								onClick={() => {
									void flatRef.current?.play(action);
									void plushRef.current?.play(action);
								}}
								className="cursor-pointer rounded-md border border-border bg-background px-2.5 py-1 text-[11px] hover:bg-accent"
							>
								{action}
							</button>
						))}
					</div>
				</div>
			</div>

			{/* 底部：11 种状态横向切换栏 */}
			<div className="rounded-xl border border-border bg-card p-4">
				<div className="mb-3 flex items-center justify-between text-xs">
					<span className="font-medium">各状态</span>
					<div className="flex overflow-hidden rounded-md border border-border">
						<button
							type="button"
							onClick={() => setStripMaterial("flat")}
							className={`cursor-pointer px-2.5 py-1 ${stripMaterial === "flat" ? "bg-foreground text-background" : ""}`}
						>
							扁平化
						</button>
						<button
							type="button"
							onClick={() => setStripMaterial("plush")}
							className={`cursor-pointer px-2.5 py-1 ${stripMaterial === "plush" ? "bg-foreground text-background" : ""}`}
						>
							毛绒玩具
						</button>
					</div>
				</div>
				<div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
					{STATES.map((item) => (
						<button
							key={item.id}
							type="button"
							onClick={() => {
								setState(item.id);
								if (stripMaterial === "plush") setPlushState(item.id);
							}}
							className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-2 transition-colors ${
								state === item.id ? "border-foreground bg-accent" : "border-transparent hover:bg-muted/60"
							}`}
						>
							<BotAvatar
								size={40}
								shape={shape}
								material={stripMaterial}
								color={color}
								expression={expression}
								state={item.id}
								breathing={false}
								blink="off"
								track="hover"
							/>
							<span className="text-[11px] text-muted-foreground">{item.label}</span>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}

export const BloubPlayground: Story = {
	render: () => <BloubFullPlayground />,
};

export const BuiltinPresetGallery: Story = {
	render: () => (
		<div className="grid w-[560px] grid-cols-4 gap-3 rounded-xl border border-border bg-card p-5">
			{BUILTIN_AVATAR_PRESETS.map((preset) => (
				<div
					key={preset.id}
					data-bot-zone
					className="flex flex-col items-center gap-2 rounded-lg border border-border/70 p-3"
				>
					<BotAvatar size={58} src={preset.uri} track="hover" breathing={false} />
					<span className="text-xs font-medium text-foreground">{preset.label}</span>
				</div>
			))}
		</div>
	),
};

const DEMO_PORTRAIT_URL = `data:image/svg+xml;utf8,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
		<defs>
			<radialGradient id="g" cx="50%" cy="35%" r="65%">
				<stop offset="0%" stop-color="#E8EEF4"/>
				<stop offset="100%" stop-color="#C5CAD2"/>
			</radialGradient>
		</defs>
		<rect width="256" height="256" fill="url(#g)"/>
		<circle cx="128" cy="126" r="78" fill="#FAFBFD"/>
		<ellipse cx="96" cy="122" rx="11" ry="13" fill="#181A1F"/>
		<circle cx="92" cy="117" r="4" fill="#FDFDFE"/>
		<ellipse cx="160" cy="122" rx="11" ry="13" fill="#181A1F"/>
		<circle cx="156" cy="117" r="4" fill="#FDFDFE"/>
		<ellipse cx="78" cy="144" rx="11" ry="6" fill="#B26A6A" opacity="0.28"/>
		<ellipse cx="178" cy="144" rx="11" ry="6" fill="#B26A6A" opacity="0.28"/>
		<path d="M114 156 Q128 168 142 156" stroke="#1F232B" stroke-width="5" fill="none" stroke-linecap="round"/>
		<path d="M62 102 C82 44, 174 44, 194 102 C164 78, 128 96, 128 96 C112 78, 86 80, 62 102 Z" fill="#232730"/>
	</svg>`,
)}`;

function Image25DConversionDemo() {
	const [depth, setDepth] = useState(0.38);
	const [focusY, setFocusY] = useState(0.47);

	return (
		<div className="flex w-[420px] flex-col items-center gap-4 rounded-xl border border-border bg-card p-6">
			<BotAvatar
				size={168}
				track="page"
				renderer="webgl"
				depth={depth}
				focusX={0.5}
				focusY={focusY}
				src={DEMO_PORTRAIT_URL}
				alt="2D Image to 2.5D WebGL"
				className="ring-2 ring-border"
			/>
			<div className="w-full space-y-2 text-xs text-muted-foreground">
				<label className="flex items-center gap-3">
					<span className="w-20 shrink-0">球面深度</span>
					<input
						type="range"
						min={0.14}
						max={0.56}
						step={0.02}
						value={depth}
						onChange={(e) => setDepth(Number(e.target.value))}
						className="flex-1 accent-foreground"
					/>
					<span className="w-10 text-right font-mono">{depth.toFixed(2)}</span>
				</label>
				<label className="flex items-center gap-3">
					<span className="w-20 shrink-0">眼神焦点 Y</span>
					<input
						type="range"
						min={0.3}
						max={0.65}
						step={0.01}
						value={focusY}
						onChange={(e) => setFocusY(Number(e.target.value))}
						className="flex-1 accent-foreground"
					/>
					<span className="w-10 text-right font-mono">{focusY.toFixed(2)}</span>
				</label>
			</div>
		</div>
	);
}

export const Image25DConversion: Story = {
	render: () => <Image25DConversionDemo />,
};
