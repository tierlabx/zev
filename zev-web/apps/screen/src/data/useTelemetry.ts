import { useCallback, useEffect, useRef, useState } from "react";

export type PanelId =
	| "pending"
	| "problems-kpi"
	| "since-upgrade"
	| "owner-update"
	| "disk-usage"
	| "before-update"
	| "cpu"
	| "ram"
	| "gpu"
	| "net"
	| "updates"
	| "problems"
	| "events";

export interface TopCardData {
	id: PanelId;
	label: string;
	checking: boolean;
	value: string;
	sub: string;
	tone: "normal" | "warn" | "danger";
}

export interface ListEntry {
	id: string;
	tag: string;
	title: string;
	meta: string;
	detail: string;
	severity: "info" | "warn" | "error";
}

export interface RamBlock {
	id: string;
	state: "active" | "cache" | "free";
}

export interface TelemetrySnapshot {
	topCards: TopCardData[];
	cpu: {
		load: number;
		threads: number;
		ghz: number;
		temp: number;
		avg: number;
		peak: number;
		layers: number[][];
	};
	ram: {
		usedGib: number;
		totalGib: number;
		freeGib: number;
		percent: number;
		activeGib: number;
		cacheGib: number;
		buffersGib: number;
		swapUsed: number;
		swapTotal: number;
		blocks: RamBlock[];
	};
	gpu: {
		load: number;
		vramTotal: number;
		vramUsed: number;
		powerCap: number;
		powerUsed: number;
		temp: number;
		avg45: number;
		peak45: number;
		bars: number[];
		peaks: number[];
	};
	net: {
		iface: string;
		link: string;
		rx: number;
		tx: number;
		peakRx: number;
		peakTx: number;
		rxLayers: number[][];
		txLayers: number[][];
	};
	updates: ListEntry[];
	problems: ListEntry[];
	events: ListEntry[];
}

function clamp(v: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, v));
}

function makeWave(len: number, base: number, amp: number, seed: number): number[] {
	return Array.from({ length: len }, (_, i) => {
		const n = Math.sin(i * 0.42 + seed) * 0.52 + Math.cos(i * 0.21 - seed * 0.7) * 0.34 + (Math.random() - 0.5) * 0.28;
		return clamp(Math.round(base + n * amp), 4, 96);
	});
}

function makeRamBlocks(activeRatio: number, cacheRatio: number): RamBlock[] {
	const total = 64;
	const activeCount = Math.round(total * activeRatio);
	const cacheCount = Math.round(total * cacheRatio);
	return Array.from({ length: total }, (_, i) => ({
		id: `bank-${i}`,
		state: i < activeCount ? "active" : i < activeCount + cacheCount ? "cache" : "free",
	}));
}

const INITIAL_UPDATES: ListEntry[] = [
	{
		id: "upd-1",
		tag: "SEC",
		title: "linux-kernel 6.12.18 -> 6.12.21",
		meta: "2m ago",
		detail: "修复 eBPF 环形缓冲区边界校验，建议滚动节点依次平滑重启。",
		severity: "warn",
	},
	{
		id: "upd-2",
		tag: "PKG",
		title: "zev-agent-runtime 1.4.2 -> 1.4.5",
		meta: "8m ago",
		detail: "优化工具并发调度锁粒度，降低高负载下 SSE 首包延迟 18%。",
		severity: "info",
	},
	{
		id: "upd-3",
		tag: "DB",
		title: "postgresql-17.2-alpine minor patch",
		meta: "19m ago",
		detail: "包含索引膨胀自动回收与 pgvector 查询计划稳定性改进。",
		severity: "info",
	},
	{
		id: "upd-4",
		tag: "GPU",
		title: "nvidia-container-toolkit 1.17.4",
		meta: "42m ago",
		detail: "支持 MIG 显存隔离快照与低功耗热迁移。",
		severity: "info",
	},
];

const INITIAL_PROBLEMS: ListEntry[] = [
	{
		id: "prb-1",
		tag: "WARN",
		title: "node-03 磁盘 IO wait 超过 14%",
		meta: "0.9s",
		detail: "对象存储后台合并分片占用 NVMe 队列深度，预计 40 秒内回落。",
		severity: "warn",
	},
	{
		id: "prb-2",
		tag: "ERR",
		title: "edge-gateway-b TLS 证书剩余 6 天",
		meta: "renew",
		detail: "ACME 自动续期任务将于 02:00 重试，可按 r 立即重新巡检。",
		severity: "error",
	},
	{
		id: "prb-3",
		tag: "INFO",
		title: "模型网关 DeepSeek 备用线路延迟抬升",
		meta: "412ms",
		detail: "主通道运行正常（128ms），已自动启用加权流量降级。",
		severity: "info",
	},
];

const EVENT_POOL: Array<{ tag: string; title: string; detail: string; severity: "info" | "warn" | "error" }> = [
	{
		tag: "AI",
		title: "agent.trace #4821 completed (118ms)",
		detail: "工具链调用 3 次，Token 消耗 1,248，命中语义缓存。",
		severity: "info",
	},
	{
		tag: "NET",
		title: "enp4s0 rx burst peak 26.8 MiB/s",
		detail: "流式对象上传任务已通过校验并写入主存储桶。",
		severity: "info",
	},
	{
		tag: "SYS",
		title: "watchdog heartbeat ok (cluster 6/6)",
		detail: "所有计算与网关节点心跳延迟均小于 9ms。",
		severity: "info",
	},
	{
		tag: "GPU",
		title: "thermal governor stepped 61°C -> 63°C",
		detail: "推理队列保持 49% 利用率，风扇曲线平稳。",
		severity: "warn",
	},
	{
		tag: "SEC",
		title: "jwt refresh verified · admin@zev",
		detail: "会话令牌已平滑轮换，审计指纹已归档。",
		severity: "info",
	},
	{
		tag: "MEM",
		title: "page cache reclaimed 320 MiB",
		detail: "内存池压力释放完毕，SWAP 保持低水位。",
		severity: "info",
	},
];

function nowTimeLabel(): string {
	const d = new Date();
	const hh = String(d.getHours()).padStart(2, "0");
	const mm = String(d.getMinutes()).padStart(2, "0");
	const ss = String(d.getSeconds()).padStart(2, "0");
	return `${hh}:${mm}:${ss}`;
}

function buildInitialTopCards(checking: boolean): TopCardData[] {
	return [
		{ id: "pending", label: "PENDING", checking, value: "4 pkgs", sub: "1 security · 3 minor", tone: "warn" },
		{
			id: "problems-kpi",
			label: "PROBLEMS",
			checking,
			value: "3 items",
			sub: "1 error · 1 warn · 1 info",
			tone: "danger",
		},
		{
			id: "since-upgrade",
			label: "SINCE UPGRADE",
			checking,
			value: "14d 06h",
			sub: "kernel 6.12.18 LTS",
			tone: "normal",
		},
		{
			id: "owner-update",
			label: "OWNER HAS UPDATE",
			checking,
			value: "2 repos",
			sub: "zev-go · zev-web",
			tone: "normal",
		},
		{ id: "disk-usage", label: "DISK USAGE", checking, value: "61.4%", sub: "491 / 800 GiB NVMe", tone: "normal" },
		{
			id: "before-update",
			label: "BEFORE UPDATE",
			checking,
			value: "SNAPSHOT OK",
			sub: "verified 22m ago",
			tone: "normal",
		},
	];
}

function buildInitialSnapshot(): TelemetrySnapshot {
	const cpuMain = makeWave(46, 26, 28, 0.4);
	const gpuBars = Array.from({ length: 28 }, (_, i) =>
		clamp(Math.round(32 + Math.sin(i * 0.55) * 22 + Math.random() * 24), 8, 92),
	);
	const rxMain = makeWave(46, 36, 22, 1.3);
	const txMain = makeWave(46, 20, 14, 2.7);
	return {
		topCards: buildInitialTopCards(true),
		cpu: {
			load: 18,
			threads: 16,
			ghz: 3.99,
			temp: 50,
			avg: 35,
			peak: 58,
			layers: [cpuMain, makeWave(46, 30, 22, 1.7), makeWave(46, 22, 18, 2.9), makeWave(46, 18, 16, 4.1)],
		},
		ram: {
			usedGib: 20.3,
			totalGib: 32,
			freeGib: 11.7,
			percent: 63,
			activeGib: 14.4,
			cacheGib: 5.9,
			buffersGib: 1.1,
			swapUsed: 0.4,
			swapTotal: 8,
			blocks: makeRamBlocks(0.45, 0.18),
		},
		gpu: {
			load: 49,
			vramTotal: 12,
			vramUsed: 4.9,
			powerCap: 250,
			powerUsed: 158,
			temp: 61,
			avg45: 38,
			peak45: 64,
			bars: gpuBars,
			peaks: gpuBars.map((b) => clamp(b + 10, 12, 98)),
		},
		net: {
			iface: "enp4s0",
			link: "1 Gbps",
			rx: 2.5,
			tx: 1.1,
			peakRx: 26.8,
			peakTx: 4.6,
			rxLayers: [rxMain, makeWave(46, 44, 18, 2.2), makeWave(46, 52, 15, 3.6)],
			txLayers: [txMain, makeWave(46, 26, 12, 0.8), makeWave(46, 16, 10, 4.2)],
		},
		updates: INITIAL_UPDATES,
		problems: INITIAL_PROBLEMS,
		events: [
			{
				id: "evt-init-1",
				tag: "SYS",
				title: "telemetry eye online · 60fps canvas locked",
				meta: nowTimeLabel(),
				detail: "光学虹膜追踪与 13 路 PCB 脉冲链路已完成自检。",
				severity: "info",
			},
			{
				id: "evt-init-2",
				tag: "AI",
				title: "model gateway quorum healthy (4/4)",
				meta: nowTimeLabel(),
				detail: "全部上游推理端点握手正常，平均延时 124ms。",
				severity: "info",
			},
		],
	};
}

/**
 * 工业监控大屏实时遥测引擎：
 * - 初始化或手动触发 rescan 时，顶部 6 块状态卡复刻 checking... 渐进自检动效
 * - 每 1000ms 平滑推进 CPU 等高线、RAM 内存池、GPU Peak-Hold 与 NET 衰减波形
 */
export function useTelemetry(paused: boolean) {
	const [data, setData] = useState<TelemetrySnapshot>(buildInitialSnapshot);
	const [scanEpoch, setScanEpoch] = useState(0);
	const eventSeqRef = useRef(1);
	const timersRef = useRef<number[]>([]);

	const clearScanTimers = useCallback(() => {
		for (const id of timersRef.current) {
			window.clearTimeout(id);
		}
		timersRef.current = [];
	}, []);

	const triggerRescan = useCallback(() => {
		clearScanTimers();
		setScanEpoch((e) => e + 1);
		setData((prev) => ({
			...prev,
			topCards: prev.topCards.map((card) => ({ ...card, checking: true })),
			events: [
				{
					id: `evt-scan-${Date.now()}`,
					tag: "SCAN",
					title: "manual diagnostics rescan initiated",
					meta: nowTimeLabel(),
					detail: "正在重新采样 6 项核心巡检指标并校验节点拓扑。",
					severity: "info",
				},
				...prev.events.slice(0, 14),
			],
		}));

		// 分批完成 6 块巡检卡，呈现逐路点亮的工业节奏感
		const delays = [650, 920, 1180, 1440, 1680, 1950];
		delays.forEach((delay, idx) => {
			const timerId = window.setTimeout(() => {
				setData((prev) => ({
					...prev,
					topCards: prev.topCards.map((card, cardIdx) => (cardIdx === idx ? { ...card, checking: false } : card)),
				}));
			}, delay);
			timersRef.current.push(timerId);
		});
	}, [clearScanTimers]);

	useEffect(() => {
		triggerRescan();
		return clearScanTimers;
	}, [triggerRescan, clearScanTimers]);

	useEffect(() => {
		if (paused) return;
		const intervalId = window.setInterval(() => {
			if (document.hidden) return;
			setData((prev) => {
				const lastCpu = prev.cpu.layers[0]?.at(-1) ?? 20;
				const nextCpuLoad = clamp(Math.round(lastCpu + (Math.random() - 0.48) * 18), 8, 92);
				const nextCpuMain = [...(prev.cpu.layers[0] ?? []).slice(1), nextCpuLoad];
				const nextCpuLayers = [
					nextCpuMain,
					prev.cpu.layers[0] ?? nextCpuMain,
					prev.cpu.layers[1] ?? nextCpuMain,
					prev.cpu.layers[2] ?? nextCpuMain,
				];
				const nextCpuAvg = Math.round(nextCpuMain.reduce((a, b) => a + b, 0) / nextCpuMain.length);
				const nextCpuPeak = Math.max(...nextCpuMain);

				const nextPercent = clamp(Math.round(prev.ram.percent + (Math.random() - 0.5) * 4), 48, 86);
				const nextUsed = Number(((prev.ram.totalGib * nextPercent) / 100).toFixed(1));
				const nextFree = Number((prev.ram.totalGib - nextUsed).toFixed(1));
				const nextActive = Number((nextUsed * 0.71).toFixed(1));
				const nextCache = Number((nextUsed - nextActive).toFixed(1));

				const nextBars = prev.gpu.bars.map((v) => clamp(Math.round(v + (Math.random() - 0.5) * 14), 6, 94));
				const nextPeaks = prev.gpu.peaks.map((p, i) => Math.max(nextBars[i] ?? 0, p - 2));
				const nextGpuLoad = nextBars[nextBars.length - 1] ?? prev.gpu.load;
				const nextPower = clamp(Math.round(96 + nextGpuLoad * 1.4), 72, prev.gpu.powerCap);
				const nextVram = Number(clamp(3.6 + (nextGpuLoad / 100) * 6.2, 2.2, 11.4).toFixed(1));

				const nextRxVal = Number(clamp(prev.net.rx + (Math.random() - 0.46) * 2.8, 0.4, 28.4).toFixed(1));
				const nextTxVal = Number(clamp(prev.net.tx + (Math.random() - 0.48) * 1.2, 0.2, 8.2).toFixed(1));
				const rxNorm = clamp(Math.round(14 + (nextRxVal / 28) * 76), 6, 94);
				const txNorm = clamp(Math.round(10 + (nextTxVal / 8.5) * 58), 4, 72);
				const nextRxMain = [...(prev.net.rxLayers[0] ?? []).slice(1), rxNorm];
				const nextTxMain = [...(prev.net.txLayers[0] ?? []).slice(1), txNorm];

				let nextEvents = prev.events;
				if (Math.random() > 0.48) {
					const tpl = EVENT_POOL[eventSeqRef.current % EVENT_POOL.length];
					eventSeqRef.current += 1;
					if (tpl) {
						nextEvents = [
							{
								id: `evt-${Date.now()}-${eventSeqRef.current}`,
								tag: tpl.tag,
								title: tpl.title,
								meta: nowTimeLabel(),
								detail: tpl.detail,
								severity: tpl.severity,
							},
							...prev.events.slice(0, 14),
						];
					}
				}

				return {
					...prev,
					cpu: {
						...prev.cpu,
						load: nextCpuLoad,
						temp: clamp(Math.round(44 + nextCpuLoad * 0.28), 39, 86),
						ghz: Number(clamp(3.2 + nextCpuLoad * 0.015, 2.8, 4.9).toFixed(2)),
						avg: nextCpuAvg,
						peak: nextCpuPeak,
						layers: nextCpuLayers,
					},
					ram: {
						...prev.ram,
						usedGib: nextUsed,
						freeGib: nextFree,
						percent: nextPercent,
						activeGib: nextActive,
						cacheGib: nextCache,
						blocks: makeRamBlocks(nextActive / prev.ram.totalGib, nextCache / prev.ram.totalGib),
					},
					gpu: {
						...prev.gpu,
						load: nextGpuLoad,
						vramUsed: nextVram,
						powerUsed: nextPower,
						temp: clamp(Math.round(46 + nextGpuLoad * 0.3), 42, 84),
						avg45: Math.round(nextBars.reduce((a, b) => a + b, 0) / nextBars.length),
						peak45: Math.max(...nextPeaks),
						bars: nextBars,
						peaks: nextPeaks,
					},
					net: {
						...prev.net,
						rx: nextRxVal,
						tx: nextTxVal,
						peakRx: Number(Math.max(prev.net.peakRx, nextRxVal).toFixed(1)),
						peakTx: Number(Math.max(prev.net.peakTx, nextTxVal).toFixed(1)),
						rxLayers: [nextRxMain, prev.net.rxLayers[0] ?? nextRxMain, prev.net.rxLayers[1] ?? nextRxMain],
						txLayers: [nextTxMain, prev.net.txLayers[0] ?? nextTxMain, prev.net.txLayers[1] ?? nextTxMain],
					},
					events: nextEvents,
				};
			});
		}, 1000);
		return () => window.clearInterval(intervalId);
	}, [paused]);

	return { data, scanEpoch, triggerRescan };
}
