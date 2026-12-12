import type { CSSProperties } from "react";

/** 跟随模式：hover 在最近的 [data-bot-zone] 或自身悬停时跟随；page 整页跟随 */
export type AvatarTrack = "hover" | "page";

/** 保持的表情状态 */
export type AvatarExpression = "neutral" | "happy" | "angry";

/** 内置可播放动作 */
export type AvatarAction = "blink" | "nod" | "shake" | "happy" | "angry";

/** 动画通道 */
export type AvatarChannel = "lid" | "bend" | "cut" | "yaw" | "pitch" | "roll" | "x" | "y" | "sy";

/** 关键帧缓动类型 */
export type AvatarEase = "linear" | "in" | "out" | "inOut" | "outBack";

/** 单个关键帧：[时间(s), 目标值 | 'base' | 'from', 缓动?] */
export type AvatarKey = [number, number | "base" | "from"] | [number, number | "base" | "from", AvatarEase];

/** 自定义关键帧动作片段 */
export interface AvatarClip {
	layer?: "action" | "blink";
	tracks: Partial<Record<AvatarChannel, AvatarKey[]>>;
}

/** 分层图片素材（可选，不传则使用内置 ZEV 墨韵小狼 2.5D 矢量角色） */
export interface AvatarLayers {
	/** 后发/背景轮廓层（负深度视差） */
	back?: string;
	/** 头部/脸部主图层 */
	face: string;
	/** 前发/刘海层（正深度视差） */
	hair?: string;
	/** 独立眼睛层（跟随视线微移） */
	eyes?: string;
}

/** 表情对应的眼部着色/形态参数 */
export interface ExpressionPreset {
	/** 眼睑开合度：1 全开 -> 0 闭合 */
	lid: number;
	/** 笑眼弧度：0 平直 -> 1 弯月 ^ ^ */
	bend: number;
	/** 怒眉斜切度：0 无 -> 1 压眉斜切 */
	cut: number;
}

/** 实时驱动渲染帧的姿态状态 */
export interface AvatarRenderState {
	/** 头部偏航角（度），+右 / -左 */
	headYaw: number;
	/** 头部俯仰角（度），+下 / -上 */
	headPitch: number;
	/** 头部侧倾角（度） */
	headRoll: number;
	/** 眼睛偏航角（度），先于头部响应 */
	eyeYaw: number;
	/** 眼睛俯仰角（度），先于头部响应 */
	eyePitch: number;
	/** 前发/耳羽滞后惯性量 */
	hairLagX: number;
	hairLagY: number;
	/** 眼睑开合度 0..1 */
	lid: number;
	/** 笑眼弯曲度 0..1 */
	bend: number;
	/** 怒眉压低度 0..1 */
	cut: number;
	/** 动作附加位移（比例值） */
	offsetX: number;
	offsetY: number;
	/** 动作附加纵向挤压缩放（0 为原比例） */
	squashY: number;
}

/** 暴露给父组件的命令式句柄 */
export interface BotAvatarHandle {
	/** 播放内置或自定义关键帧动作，动作完成或被替换时 resolve */
	play: (action: AvatarAction | AvatarClip) => Promise<void>;
	/** 立即触发一次眨眼 */
	blink: () => Promise<void>;
}

/** 自定义图片的渲染模式：webgl（默认，球面深度网格 + 动态光照）或 css（CSS 3D 分层视差） */
export type AvatarImageRenderer = "webgl" | "css";

export interface BotAvatarProps {
	/** 渲染尺寸（px），正方形容器，默认 36 */
	size?: number;
	/** 跟随模式：hover（默认，遵循 [data-bot-zone]）或 page（整页跟随） */
	track?: AvatarTrack;
	/** 固定视线 [yaw, pitch]（度），设置后不再跟随鼠标且关闭待机眨眼 */
	pose?: [number, number];
	/** 未跟随鼠标时的待机视线 [yaw, pitch]（度），默认 [10, -7]（微微看向右上） */
	idle?: [number, number];
	/** 保持的表情：neutral | happy | angry */
	expression?: AvatarExpression;
	/** 自动待机眨眼开关，默认 "auto" */
	blink?: "auto" | "off";
	/** 单张自定义头像图片 URL（会应用 2.5D 球面浮雕转头与动态光照） */
	src?: string;
	/** 多层自定义角色图片，提供后启用多层 2.5D 视差 */
	layers?: AvatarLayers;
	/** 图片渲染引擎：webgl（默认，失败时自动降级 css）或 css */
	renderer?: AvatarImageRenderer;
	/** WebGL 球面浮雕深度强度（0.1 ~ 0.6），默认 0.34 */
	depth?: number;
	/** 无障碍替代文本 */
	alt?: string;
	/** 是否使用内置 ZEV 墨韵小狼兜底（当 src 为空或加载失败时），默认 true */
	fallbackToMascot?: boolean;
	/** 呼吸微动效开关（减弱动效模式下自动关闭），默认 true */
	breathing?: boolean;
	className?: string;
	style?: CSSProperties;
}
