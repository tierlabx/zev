import type * as THREE from "three";
import type { KoiExitMode, ShaderKoiBackgroundHandle } from "@/components/ShaderKoiBackground/koi-types";

export type { KoiExitMode, ShaderKoiBackgroundHandle };

/**
 * 3D 玄鹤场景初始化选项
 */
export interface CraneSceneOptions {
	renderer?: THREE.WebGLRenderer;
	aspect?: number;
	pixelRatio?: number;
	initialTime?: number;
}

/**
 * 丹顶玄鹤程序化模型句柄（遵循 img2threejs 部件命名规范，支持局部关节驱动与资源释放）
 */
export interface CraneModelHandle {
	group: THREE.Group;
	parts: Record<string, THREE.Object3D>;
	update: (elapsed: number, pointerOffsetX: number, pointerOffsetY: number) => void;
	dispose: () => void;
}

/**
 * 3D 朱砂玄鹤场景运行时控制器接口（与 KoiPondController 保持一致的生命周期契约）
 */
export interface CraneSceneController {
	step: (dt: number) => void;
	render: () => void;
	resize: (width: number, height: number) => void;
	setPointerNormalized: (nx: number, ny: number, overCard: boolean) => void;
	clearPointer: () => void;
	triggerExit: (mode: KoiExitMode, targetBgHex: string) => void;
	resetExit: () => void;
	dispose: () => void;
}
