import type { KoiExitMode, KoiVariant, PointerTarget } from "./koi-types";
import { evaluateWaveSplitY, type RippleManager } from "./pond-water";

const SPINE_NODE_COUNT = 18;
const BODY_LENGTH = 3.55;
const SEGMENT_LENGTH = BODY_LENGTH / (SPINE_NODE_COUNT - 1);

export type BitePhase = "cruise" | "approach" | "strike" | "recoil";
type MotionMode = "intro" | "active" | "exit-ink-surge" | "exit-camera-dive";

export interface SpineNode {
	x: number;
	y: number;
	z: number;
}

export interface KoiSpineFrame {
	points: SpineNode[];
	roll: number;
	swimPhase: number;
	pecPhase: number;
	tailWhipScale: number;
}

/** 角度归一化到 [-PI, PI] */
function wrapAngle(a: number): number {
	let angle = a;
	while (angle > Math.PI) angle -= Math.PI * 2;
	while (angle < -Math.PI) angle += Math.PI * 2;
	return angle;
}

/**
 * 轻量仿生水动力学仿真器：
 * - 18 节柔性脊椎链距离约束 + 关节弯折角夹逼
 * - 无 Logo 冷启动双鲤入池（intro）：白鱼从左上墨区外缘、黑鱼从右下白区外缘沿太极弧线破浪切入
 * - 单侧分区“咬饵式”追鼠状态机（approach -> strike -> recoil）
 * - 两套登录退出过场协同（ink-surge / camera-dive）与失败回滚
 */
export class KoiAgent {
	public readonly variant: KoiVariant;
	private readonly nodes: SpineNode[];
	private readonly renderedNodes: SpineNode[];

	private heading: number;
	private angularVel = 0;
	private speed: number;
	private roll = 0;
	private swimPhase: number;
	private pecPhase: number;
	private readonly baseZ: number;
	private readonly orbitPhaseOffset: number;
	private lastWakeTime = -10;

	// 生命周期与过场状态
	private motionMode: MotionMode = "active";
	private introElapsed = 0;
	private readonly introDuration: number;
	private introSplashEmitted = false;
	private exitElapsed = 0;

	// 咬饵状态机
	private bitePhase: BitePhase = "cruise";
	private phaseTimer = 0;
	private biteEmitted = false;
	private surfaceLift = 0;

	public constructor(variant: KoiVariant) {
		this.variant = variant;
		const isWhite = variant === "white";

		const startX = isWhite ? -2.2 : 0.7;
		const startY = isWhite ? 0.65 : -1.05;
		this.heading = isWhite ? 1.02 : -2.05;
		this.speed = 1.95;
		this.baseZ = isWhite ? 0.08 : -0.14;
		this.swimPhase = isWhite ? 0 : Math.PI * 0.9;
		this.pecPhase = isWhite ? 0.3 : 1.9;
		this.orbitPhaseOffset = isWhite ? 0 : Math.PI;
		this.introDuration = isWhite ? 0.92 : 1.02;

		this.nodes = Array.from({ length: SPINE_NODE_COUNT }, (_, idx) => ({
			x: startX - Math.cos(this.heading) * SEGMENT_LENGTH * idx,
			y: startY - Math.sin(this.heading) * SEGMENT_LENGTH * idx,
			z: this.baseZ,
		}));
		this.renderedNodes = this.nodes.map((n) => ({ ...n }));
	}

	/**
	 * 配置冷启动双鲤入池起始位姿：白鱼位于左上墨区外缘，黑鱼位于右下白区外缘，沿太极双弧破浪切入池中
	 */
	public configureIntro(boundsHalf: { x: number; y: number }): void {
		const isWhite = this.variant === "white";
		const startX = isWhite ? -boundsHalf.x * 1.06 : boundsHalf.x * 0.72;
		const startY = isWhite ? boundsHalf.y * 0.88 : -boundsHalf.y * 1.12;
		this.heading = isWhite ? -0.36 : 2.38;
		this.speed = 6.2;
		this.angularVel = 0;
		this.roll = 0;
		this.motionMode = "intro";
		this.introElapsed = 0;
		this.introSplashEmitted = false;
		this.bitePhase = "cruise";
		this.phaseTimer = 0;
		this.biteEmitted = false;
		this.surfaceLift = 0;

		for (let idx = 0; idx < SPINE_NODE_COUNT; idx++) {
			this.nodes[idx].x = startX - Math.cos(this.heading) * SEGMENT_LENGTH * idx;
			this.nodes[idx].y = startY - Math.sin(this.heading) * SEGMENT_LENGTH * idx;
			this.nodes[idx].z = this.baseZ;
			this.renderedNodes[idx].x = this.nodes[idx].x;
			this.renderedNodes[idx].y = this.nodes[idx].y;
			this.renderedNodes[idx].z = this.nodes[idx].z;
		}
	}

	/** 切入登录成功退出过场模式 */
	public startExit(mode: KoiExitMode): void {
		this.bitePhase = "cruise";
		this.phaseTimer = 0;
		this.biteEmitted = false;
		this.exitElapsed = 0;
		if (mode === "ink-surge") {
			this.motionMode = "exit-ink-surge";
		} else {
			this.motionMode = "exit-camera-dive";
		}
	}

	/** 异常回滚：中止退出过场并自然回归巡游轨 */
	public resetExit(): void {
		if (this.motionMode.startsWith("exit-")) {
			this.motionMode = "active";
			this.exitElapsed = 0;
			this.bitePhase = "cruise";
			this.phaseTimer = 0;
			this.biteEmitted = false;
		}
	}

	public getHeadPosition(): { x: number; y: number } {
		return this.nodes[0];
	}

	/** 推进一帧游动物理、开场入池、退出过场、咬饵追鼠、海浪防越界探头与脊椎波动 */
	public step(
		dt: number,
		time: number,
		shouldChase: boolean,
		pointer: PointerTarget,
		otherFishHead: { x: number; y: number },
		boundsHalf: { x: number; y: number },
		ripples: RippleManager,
	): KoiSpineFrame {
		const head = this.nodes[0];
		const isWhite = this.variant === "white";

		let targetX = head.x;
		let targetY = head.y;
		let desiredSpeed = 2.05;
		let maxTurnRate = 1.95;
		let targetLift = 0;
		let speedBoostFreq = 0;
		let applyDomainBounds = true;

		if (this.motionMode === "intro") {
			// --- A. 冷启动双鲤沿太极双弧破浪入池（约 920–1020ms 减速归入巡游轨） ---
			this.introElapsed += dt;
			const progress = Math.min(1, this.introElapsed / this.introDuration);
			const easeOut = 1 - (1 - progress) ** 3;

			// 入池落点同步荡开两圈交错水墨涟漪
			const splashThreshold = isWhite ? 0.24 : 0.36;
			if (!this.introSplashEmitted && progress >= splashThreshold) {
				this.introSplashEmitted = true;
				ripples.emit(head.x, head.y, time, isWhite ? 0.78 : 0.72);
			}

			// 太极弧线引导点：前半程向池腹弧切，后半程顺滑对接常规巡游锚点
			if (isWhite) {
				const midX = -boundsHalf.x * 0.42;
				const midY = boundsHalf.y * 0.48;
				const endX = -boundsHalf.x * 0.28;
				const endY = boundsHalf.y * 0.26;
				targetX = midX + (endX - midX) * easeOut;
				targetY = midY + (endY - midY) * easeOut;
			} else {
				const midX = boundsHalf.x * 0.26;
				const midY = -boundsHalf.y * 0.56;
				const endX = boundsHalf.x * 0.04;
				const endY = -boundsHalf.y * 0.28;
				targetX = midX + (endX - midX) * easeOut;
				targetY = midY + (endY - midY) * easeOut;
			}

			desiredSpeed = 6.2 - 4.05 * easeOut;
			maxTurnRate = 2.85;
			speedBoostFreq = (1 - easeOut) * 3.4;
			applyDomainBounds = false;

			if (progress >= 1) {
				this.motionMode = "active";
			}
		} else if (this.motionMode === "exit-ink-surge") {
			// --- B1. ink-surge：双鲤加速甩尾顺 S 浪向对角潜冲 ---
			this.exitElapsed += dt;
			const burst = Math.min(1, this.exitElapsed / 0.35);
			if (isWhite) {
				targetX = boundsHalf.x * 1.42;
				targetY = boundsHalf.y * 1.28;
			} else {
				targetX = -boundsHalf.x * 1.42;
				targetY = -boundsHalf.y * 1.24;
			}
			desiredSpeed = 6.4 + burst * 2.2;
			maxTurnRate = 4.6;
			speedBoostFreq = 4.8;
			targetLift = -0.18 * burst;
			applyDomainBounds = false;
		} else if (this.motionMode === "exit-camera-dive") {
			// --- B2. camera-dive：双鲤分列视野两侧加速掠过镜头边缘 ---
			this.exitElapsed += dt;
			const burst = Math.min(1, this.exitElapsed / 0.32);
			if (isWhite) {
				targetX = -boundsHalf.x * 1.38;
				targetY = boundsHalf.y * 0.52;
			} else {
				targetX = boundsHalf.x * 1.38;
				targetY = -boundsHalf.y * 0.46;
			}
			desiredSpeed = 6.0 + burst * 2.0;
			maxTurnRate = 4.2;
			speedBoostFreq = 4.2;
			targetLift = 0.16 * burst;
			applyDomainBounds = false;
		} else {
			// --- C. 常规巡游与单侧分区“咬饵式”追鼠状态机 ---
			const dxBait = pointer.x - head.x;
			const dyBait = pointer.y - head.y;
			const distToBait = Math.hypot(dxBait, dyBait);
			const angleToBait = Math.atan2(dyBait, dxBait);
			const headingErrToBait = Math.abs(wrapAngle(angleToBait - this.heading));

			if (!shouldChase) {
				this.bitePhase = "cruise";
				this.phaseTimer = 0;
				this.biteEmitted = false;
			} else {
				if (this.bitePhase === "cruise") {
					this.bitePhase = "approach";
					this.phaseTimer = 0;
					this.biteEmitted = false;
				}
				this.phaseTimer += dt;

				if (this.bitePhase === "approach") {
					if (distToBait <= 0.88 && headingErrToBait < 0.78) {
						this.bitePhase = "strike";
						this.phaseTimer = 0;
						this.biteEmitted = false;
					}
				} else if (this.bitePhase === "strike") {
					if (!this.biteEmitted && (this.phaseTimer >= 0.13 || distToBait <= 0.24)) {
						this.biteEmitted = true;
						// 啄中瞬间在光标处激起清脆的咬饵同心波纹
						ripples.emit(pointer.x, pointer.y, time, 0.72);
					}
					if (this.phaseTimer >= 0.3) {
						this.bitePhase = "recoil";
						this.phaseTimer = 0;
					}
				} else if (this.bitePhase === "recoil") {
					if (distToBait > 1.55) {
						this.bitePhase = "approach";
						this.phaseTimer = 0;
					} else if (this.phaseTimer >= 0.68) {
						this.bitePhase = distToBait <= 1.05 && headingErrToBait < 0.72 ? "strike" : "approach";
						this.phaseTimer = 0;
						this.biteEmitted = false;
					}
				}
			}

			if (this.bitePhase === "approach") {
				targetX = pointer.x;
				targetY = pointer.y;
				desiredSpeed = distToBait > 2.8 ? 4.35 : distToBait > 1.2 ? 2.85 : 1.75;
				maxTurnRate = distToBait > 1.6 ? 3.5 : 2.9;
			} else if (this.bitePhase === "strike") {
				targetX = pointer.x;
				targetY = pointer.y;
				const lungeCurve = Math.sin(Math.min(1, this.phaseTimer / 0.3) * Math.PI);
				desiredSpeed = distToBait > 0.22 ? 2.95 * (0.45 + 0.55 * lungeCurve) : 0.35;
				maxTurnRate = 3.4;
				targetLift = 0.34 * lungeCurve;
				speedBoostFreq = 3.6 * lungeCurve;
			} else if (this.bitePhase === "recoil") {
				targetX = pointer.x;
				targetY = pointer.y;
				desiredSpeed = distToBait > 0.85 ? 0.55 : 0.14;
				maxTurnRate = 2.1;
				targetLift = 0.06;
			} else {
				const t = time * (isWhite ? 0.36 : 0.33) + this.orbitPhaseOffset * 0.5;
				if (isWhite) {
					targetX = -2.4 + Math.cos(t) * Math.min(3.8, boundsHalf.x * 0.42);
					const nxTarget = targetX / Math.max(1, boundsHalf.x);
					const waveY = evaluateWaveSplitY(nxTarget, time) * boundsHalf.y;
					const peekDip = Math.max(0, Math.sin(time * 0.52) - 0.62) / 0.38;
					const offsetAboveWave = 1.65 + Math.sin(t * 1.4) * 1.15 - peekDip * 1.95;
					targetY = Math.min(boundsHalf.y * 0.74, waveY + offsetAboveWave);
				} else {
					targetX = 0.25 + Math.cos(t) * Math.min(2.6, boundsHalf.x * 0.34);
					const nxTarget = targetX / Math.max(1, boundsHalf.x);
					const waveY = evaluateWaveSplitY(nxTarget, time) * boundsHalf.y;
					const peekLift = Math.max(0, Math.sin(time * 0.46 + 1.9) - 0.62) / 0.38;
					const offsetBelowWave = 1.75 + Math.sin(t * 1.3 + 0.8) * 1.1 - peekLift * 1.95;
					targetY = Math.max(-boundsHalf.y * 0.74, waveY - offsetBelowWave);
				}
				desiredSpeed = 2.05 + 0.24 * Math.sin(time * 0.65 + this.orbitPhaseOffset);
				maxTurnRate = 1.95;
			}
		}

		// --- 海浪守域约束与池壁回拉（常规巡游启用） ---
		if (applyDomainBounds) {
			const headNx = head.x / Math.max(1, boundsHalf.x);
			const waveWorldY = evaluateWaveSplitY(headNx, time) * boundsHalf.y;
			const waveNextY = evaluateWaveSplitY(headNx + 0.04, time) * boundsHalf.y;
			const slopeAngle = Math.atan2(waveNextY - waveWorldY, 0.04 * boundsHalf.x);
			const homeNormalX = isWhite ? -Math.sin(slopeAngle) : Math.sin(slopeAngle);
			const homeNormalY = isWhite ? Math.cos(slopeAngle) : -Math.cos(slopeAngle);
			const homeDepth = isWhite ? head.y - waveWorldY : waveWorldY - head.y;

			const periodicPeek = Math.max(0, Math.sin(time * 0.5 + (isWhite ? 0.3 : 2.4)) - 0.58) / 0.42;
			const peekAllowance = shouldChase ? 1.15 : 0.35 + periodicPeek * 1.15;

			if (homeDepth < -peekAllowance) {
				const overshoot = -peekAllowance - homeDepth;
				const pushBack = Math.min(4.8, 1.8 + overshoot * 2.6);
				targetX = head.x + homeNormalX * pushBack + Math.cos(slopeAngle) * 1.1;
				targetY = head.y + homeNormalY * pushBack + Math.sin(slopeAngle) * 1.1;
				maxTurnRate = Math.max(maxTurnRate, 2.85);
			}

			const minX = isWhite ? -boundsHalf.x * 0.84 : -boundsHalf.x * 0.78;
			const maxX = isWhite ? boundsHalf.x * 0.32 : boundsHalf.x * 0.42;
			const minY = -boundsHalf.y * 0.8;
			const maxY = boundsHalf.y * 0.8;
			if (head.x < minX) targetX += (minX - head.x) * 2.4;
			if (head.x > maxX) targetX -= (head.x - maxX) * 2.4;
			if (head.y < minY) targetY += (minY - head.y) * 2.4;
			if (head.y > maxY) targetY -= (head.y - maxY) * 2.4;
		}

		// 双鱼轻微避让
		const sepX = head.x - otherFishHead.x;
		const sepY = head.y - otherFishHead.y;
		const sepDist = Math.hypot(sepX, sepY);
		if (sepDist > 0.001 && sepDist < 2.1) {
			const push = ((2.1 - sepDist) / 2.1) * 2.2;
			targetX += (sepX / sepDist) * push;
			targetY += (sepY / sepDist) * push;
		}

		// --- 二阶角速度惯性转向与推进 ---
		const desiredHeading = Math.atan2(targetY - head.y, targetX - head.x);
		const wanderAngle =
			this.motionMode === "active" && this.bitePhase === "cruise" ? Math.sin(this.swimPhase * 0.78) * 0.04 : 0;
		const angleDiff = wrapAngle(desiredHeading + wanderAngle - this.heading);
		const desiredAngVel = Math.max(-maxTurnRate, Math.min(maxTurnRate, angleDiff * 3.4));
		this.angularVel += (desiredAngVel - this.angularVel) * Math.min(1, dt * 8.0);
		this.heading = wrapAngle(this.heading + this.angularVel * dt);

		const turnRatio = Math.min(1, Math.abs(angleDiff) / 1.4);
		const effectiveTargetSpeed =
			this.motionMode === "active" && this.bitePhase === "recoil"
				? desiredSpeed
				: desiredSpeed * (1.0 - turnRatio * 0.18);
		this.speed += (effectiveTargetSpeed - this.speed) * Math.min(1, dt * 5.6);

		const targetRoll = Math.max(-0.3, Math.min(0.3, -this.angularVel * 0.14));
		this.roll += (targetRoll - this.roll) * Math.min(1, dt * 5.2);

		this.surfaceLift += (targetLift - this.surfaceLift) * Math.min(1, dt * 9.0);

		// 轻退悬停时整体柔和微后滑，保持 18 节脊椎自然舒展不折皱
		if (this.motionMode === "active" && this.bitePhase === "recoil") {
			const distToBait = Math.hypot(pointer.x - head.x, pointer.y - head.y);
			if (distToBait < 0.78) {
				const backDrift = (0.78 - distToBait) * 0.95 * dt;
				const bx = -Math.cos(this.heading) * backDrift;
				const by = -Math.sin(this.heading) * backDrift;
				for (let i = 0; i < SPINE_NODE_COUNT; i++) {
					this.nodes[i].x += bx;
					this.nodes[i].y += by;
				}
			}
		}

		head.x += Math.cos(this.heading) * this.speed * dt;
		head.y += Math.sin(this.heading) * this.speed * dt;
		head.z = this.baseZ + Math.sin(time * 0.95 + this.orbitPhaseOffset) * 0.07 + this.surfaceLift;

		const swimFreq = 3.8 + this.speed * 1.38 + turnRatio * 1.9 + speedBoostFreq;
		this.swimPhase += swimFreq * dt;
		const pecFreq = this.motionMode === "active" && this.bitePhase === "recoil" ? 4.4 : 2.4 + this.speed * 0.8;
		this.pecPhase += pecFreq * dt;

		// --- 18 节脊椎距离约束 + 行波 ---
		let prevAngle = this.heading + Math.PI;
		for (let i = 1; i < SPINE_NODE_COUNT; i++) {
			const prev = this.nodes[i - 1];
			const curr = this.nodes[i];
			const dx = curr.x - prev.x;
			const dy = curr.y - prev.y;
			let segAngle = Math.atan2(dy, dx);
			const bend = wrapAngle(segAngle - prevAngle);
			const maxJointBend = 0.21;
			if (Math.abs(bend) > maxJointBend) {
				segAngle = wrapAngle(prevAngle + Math.sign(bend) * maxJointBend);
			}
			curr.x = prev.x + Math.cos(segAngle) * SEGMENT_LENGTH;
			curr.y = prev.y + Math.sin(segAngle) * SEGMENT_LENGTH;
			curr.z = prev.z + (this.baseZ - prev.z) * 0.12;
			prevAngle = segAngle;
		}

		const waveIntensity =
			this.motionMode === "active" && this.bitePhase === "recoil"
				? 0.56
				: 0.72 + Math.min(0.82, Math.max(0, this.speed - 1.8) * 0.24 + turnRatio * 0.28 + speedBoostFreq * 0.09);
		for (let i = 0; i < SPINE_NODE_COUNT; i++) {
			const s = i / (SPINE_NODE_COUNT - 1);
			const baseNode = this.nodes[i];
			const iPrev = Math.max(0, i - 1);
			const iNext = Math.min(SPINE_NODE_COUNT - 1, i + 1);
			const tx = this.nodes[iNext].x - this.nodes[iPrev].x;
			const ty = this.nodes[iNext].y - this.nodes[iPrev].y;
			const len = Math.hypot(tx, ty) || 1;
			const nx = -ty / len;
			const ny = tx / len;

			const amp = (0.011 + 0.152 * s ** 1.85) * waveIntensity;
			const wave = Math.sin(this.swimPhase - s * 5.25) * amp;

			this.renderedNodes[i].x = baseNode.x + nx * wave;
			this.renderedNodes[i].y = baseNode.y + ny * wave;
			this.renderedNodes[i].z = baseNode.z;
		}

		const isBursting = this.motionMode === "intro" || this.motionMode.startsWith("exit-");
		const wakeInterval = isBursting ? 0.2 : this.speed > 3.0 ? 0.36 : 0.62;
		if (this.speed > 1.2 && time - this.lastWakeTime > wakeInterval) {
			this.lastWakeTime = time;
			const tailTip = this.renderedNodes[SPINE_NODE_COUNT - 1];
			const wakeStrength =
				(isBursting ? 0.22 : 0.1) + Math.min(0.18, Math.max(0, this.speed - 1.8) * 0.05 + turnRatio * 0.08);
			ripples.emit(tailTip.x, tailTip.y, time, wakeStrength);
		}

		return {
			points: this.renderedNodes,
			roll: this.roll,
			swimPhase: this.swimPhase,
			pecPhase: this.pecPhase,
			tailWhipScale: waveIntensity,
		};
	}
}
