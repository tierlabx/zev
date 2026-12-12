import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { BotAvatar } from "./BotAvatar";
import type { AvatarAction, AvatarExpression, AvatarLayers, BotAvatarHandle } from "./types";

const meta: Meta<typeof BotAvatar> = {
	title: "Packages/BotAvatar",
	component: BotAvatar,
	parameters: {
		layout: "centered",
	},
	args: {
		size: 120,
		track: "page",
		expression: "neutral",
		blink: "auto",
		renderer: "webgl",
		depth: 0.34,
		breathing: true,
		alt: "Zev Bot Avatar",
	},
	argTypes: {
		size: {
			control: { type: "range", min: 28, max: 220, step: 4 },
		},
		track: {
			control: "inline-radio",
			options: ["page", "hover"],
		},
		expression: {
			control: "inline-radio",
			options: ["neutral", "happy", "angry"],
		},
		blink: {
			control: "inline-radio",
			options: ["auto", "off"],
		},
		renderer: {
			control: "inline-radio",
			options: ["webgl", "css"],
		},
		depth: {
			control: { type: "range", min: 0.1, max: 0.6, step: 0.02 },
		},
		breathing: {
			control: "boolean",
		},
		src: {
			control: "text",
		},
	},
};

export default meta;
type Story = StoryObj<typeof BotAvatar>;

export const Playground: Story = {};

const EXPRESSIONS: AvatarExpression[] = ["neutral", "happy", "angry"];
const ACTIONS: AvatarAction[] = ["blink", "nod", "shake", "happy", "angry"];

function InteractiveConsoleDemo() {
	const avatarRef = useRef<BotAvatarHandle>(null);
	const [expression, setExpression] = useState<AvatarExpression>("neutral");
	const [track, setTrack] = useState<"page" | "hover">("page");
	const [lastAction, setLastAction] = useState<string>("idle");

	const handlePlay = async (action: AvatarAction) => {
		setLastAction(`playing: ${action}`);
		await avatarRef.current?.play(action);
		setLastAction(`done: ${action}`);
	};

	return (
		<div
			data-bot-zone
			className="flex w-[420px] flex-col items-center gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm"
		>
			<div className="flex items-center gap-4">
				<button
					type="button"
					onClick={() => void handlePlay("happy")}
					className="cursor-pointer rounded-full ring-2 ring-border/80 transition-transform hover:scale-[1.03]"
					title="点击触发开心动作"
				>
					<BotAvatar ref={avatarRef} size={132} track={track} expression={expression} />
				</button>
			</div>

			<div className="w-full space-y-3">
				<div className="flex items-center justify-between text-xs text-muted-foreground">
					<span>保持表情（expression）</span>
					<span className="font-mono">{lastAction}</span>
				</div>
				<div className="flex flex-wrap gap-2">
					{EXPRESSIONS.map((item) => (
						<button
							key={item}
							type="button"
							onClick={() => setExpression(item)}
							className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
								expression === item
									? "border-foreground bg-foreground text-background"
									: "border-border bg-background text-foreground hover:bg-accent"
							}`}
						>
							{item}
						</button>
					))}
				</div>

				<div className="pt-1 text-xs text-muted-foreground">播放关键帧动作（ref.play）</div>
				<div className="flex flex-wrap gap-2">
					{ACTIONS.map((action) => (
						<button
							key={action}
							type="button"
							onClick={() => void handlePlay(action)}
							className="cursor-pointer rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
						>
							{action}
						</button>
					))}
				</div>

				<div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
					<span>跟随模式（track）</span>
					<div className="flex gap-1.5">
						{(["page", "hover"] as const).map((mode) => (
							<button
								key={mode}
								type="button"
								onClick={() => setTrack(mode)}
								className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors ${
									track === mode
										? "border-foreground bg-foreground text-background"
										: "border-border bg-background text-foreground hover:bg-accent"
								}`}
							>
								{mode}
							</button>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}

export const InteractiveConsole: Story = {
	render: () => <InteractiveConsoleDemo />,
};

const CHAT_ROWS: Array<{ id: string; name: string; role: string; expression: AvatarExpression }> = [
	{ id: "1", name: "Zev Orchestrator", role: "悬停这一行时，头像转头看向光标", expression: "neutral" },
	{ id: "2", name: "Storage Keeper", role: "支持多实例同屏，离开视口自动休眠", expression: "happy" },
	{ id: "3", name: "Guardrail Watcher", role: "异常告警状态可切换为 angry 压眉", expression: "angry" },
];

export const ChatListHoverZones: Story = {
	render: () => (
		<div className="w-[360px] divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-sm">
			{CHAT_ROWS.map((row) => (
				<div
					key={row.id}
					data-bot-zone
					className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/60"
				>
					<BotAvatar size={42} track="hover" expression={row.expression} className="ring-1 ring-border/70" />
					<div className="min-w-0 flex-1">
						<div className="truncate text-sm font-medium text-foreground">{row.name}</div>
						<div className="truncate text-xs text-muted-foreground">{row.role}</div>
					</div>
				</div>
			))}
		</div>
	),
};

function toSvgDataUrl(svg: string): string {
	return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DEMO_LAYERS: AvatarLayers = {
	back: toSvgDataUrl(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
			<rect width="128" height="128" fill="#E9ECEF"/>
			<circle cx="64" cy="70" r="46" fill="#232730"/>
			<polygon points="24,52 34,14 54,40" fill="#1F232B"/>
			<polygon points="104,52 94,14 74,40" fill="#1F232B"/>
		</svg>`,
	),
	face: toSvgDataUrl(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
			<ellipse cx="64" cy="72" rx="34" ry="31" fill="#FAFBFD"/>
			<ellipse cx="42" cy="82" rx="6" ry="3.2" fill="#B26A6A" opacity="0.28"/>
			<ellipse cx="86" cy="82" rx="6" ry="3.2" fill="#B26A6A" opacity="0.28"/>
			<path d="M58 84 Q64 90 70 84" stroke="#1F232B" stroke-width="3" fill="none" stroke-linecap="round"/>
		</svg>`,
	),
	eyes: toSvgDataUrl(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
			<ellipse cx="48" cy="68" rx="6.5" ry="7.5" fill="#181A1F"/>
			<circle cx="46" cy="65.5" r="2.2" fill="#FDFDFE"/>
			<ellipse cx="80" cy="68" rx="6.5" ry="7.5" fill="#181A1F"/>
			<circle cx="78" cy="65.5" r="2.2" fill="#FDFDFE"/>
		</svg>`,
	),
	hair: toSvgDataUrl(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
			<path d="M36 48 C48 30 80 30 92 48 C82 44 74 48 64 56 C54 48 46 44 36 48 Z" fill="#2B2E36"/>
			<path d="M58 38 C62 43 64 47 64 52" stroke="#BFB3A2" stroke-width="2.2" fill="none" stroke-linecap="round"/>
		</svg>`,
	),
};

function WebGLComparisonDemo() {
	const [depth, setDepth] = useState(0.36);

	return (
		<div className="flex flex-col items-center gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm">
			<div className="flex flex-wrap items-center justify-center gap-8">
				<div className="flex flex-col items-center gap-2">
					<BotAvatar
						size={136}
						track="page"
						renderer="webgl"
						depth={depth}
						layers={DEMO_LAYERS}
						alt="WebGL 2.5D Relief Mesh"
						className="ring-2 ring-border"
					/>
					<span className="text-xs font-medium text-foreground">WebGL 2.5D 球面浮雕</span>
					<span className="text-[11px] text-muted-foreground">48×48 深度网格 + 动态 Delta 光照</span>
				</div>

				<div className="flex flex-col items-center gap-2">
					<BotAvatar
						size={136}
						track="page"
						renderer="css"
						layers={DEMO_LAYERS}
						alt="CSS 3D Parallax Fallback"
						className="ring-2 ring-border"
					/>
					<span className="text-xs font-medium text-foreground">CSS 3D 分层视差</span>
					<span className="text-[11px] text-muted-foreground">无 WebGL / 无 CORS 时的降级形态</span>
				</div>
			</div>

			<label className="flex w-full max-w-[320px] items-center gap-3 text-xs text-muted-foreground">
				<span className="shrink-0">球面深度 depth</span>
				<input
					type="range"
					min={0.12}
					max={0.58}
					step={0.02}
					value={depth}
					onChange={(e) => setDepth(Number(e.target.value))}
					className="flex-1 accent-foreground"
				/>
				<span className="w-9 text-right font-mono text-foreground">{depth.toFixed(2)}</span>
			</label>
		</div>
	);
}

export const LayeredImagePreview: Story = {
	render: () => <WebGLComparisonDemo />,
};
