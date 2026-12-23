export { AvatarStateOverlay, BloubFlatRig } from "./BloubFlatRig";
export { BloubPlushRig } from "./BloubPlushRig";
export { BotAvatar } from "./BotAvatar";
export { LayeredImageRig } from "./LayeredImageRig";
export { BUILTIN_CLIPS, EXPRESSION_PRESETS } from "./physics";
export {
	AVATAR_COLORS,
	BUILTIN_AVATAR_PRESETS,
	buildPresetAvatarUri,
	DEFAULT_MASCOT_SPEC,
	findPresetById,
	isValidAvatarValue,
	parseAvatarSource,
	pickRandomPreset,
	resolveEyeColor,
	serializeCustomAvatarUri,
} from "./presets";
export { AVATAR_SHAPES, SHAPE_INDEX, SHAPE_PATHS } from "./shapes";
export type {
	AvatarAction,
	AvatarChannel,
	AvatarClip,
	AvatarCustomSpec,
	AvatarEase,
	AvatarExpression,
	AvatarImageRenderer,
	AvatarKey,
	AvatarLayers,
	AvatarMaterial,
	AvatarPreset,
	AvatarRenderState,
	AvatarShape,
	AvatarState,
	AvatarTrack,
	AvatarTransition,
	BotAvatarHandle,
	BotAvatarProps,
	ExpressionPreset,
	ParsedAvatarSource,
} from "./types";
export { WebGLImageRig } from "./WebGLImageRig";
