import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CpuContoursChart, GpuPeakHoldChart, NetEchoWaveChart, RamBankGauge } from "../components/Charts";
import { CircuitOverlay } from "../components/CircuitOverlay";
import { DvFrame } from "../components/DvFrame";
import { MechanicalEyeCanvas } from "../components/MechanicalEyeCanvas";
import type { ListEntry, PanelId, TelemetrySnapshot } from "../data/useTelemetry";
import type { ScreenFrameMode, ScreenThemeMeta } from "../themes";

const FOCUSABLE_PANELS: readonly PanelId[] = ["updates", "problems", "events"];

interface RumbEyeScreenProps {
	data: TelemetrySnapshot;
	scanEpoch: number;
	triggerRescan: () => void;
	theme: ScreenThemeMeta;
	frameMode: ScreenFrameMode;
	showOptions: boolean;
	onToggleOptions: (next?: boolean) => void;
}

/**
 * 02 机械之眼 HUD 大屏（原 rumb 0.2.0 硬件监控与终端交互视图）
 */
export function RumbEyeScreen({
	data,
	scanEpoch,
	triggerRescan,
	theme,
	frameMode,
	showOptions,
	onToggleOptions,
}: RumbEyeScreenProps) {
	const [hoveredPanel, setHoveredPanel] = useState<PanelId | null>(null);
	const [focusedBottomIdx, setFocusedBottomIdx] = useState(0);
	const [selectedRowIdx, setSelectedRowIdx] = useState(0);
	const [showFilter, setShowFilter] = useState(false);
	const filterInputRef = useRef<HTMLInputElement | null>(null);
	const [filterText, setFilterText] = useState("");
	const [detailEntry, setDetailEntry] = useState<ListEntry | null>(null);
	const [visiblePanels, setVisiblePanels] = useState<Record<number, boolean>>({
		1: true,
		2: true,
		3: true,
		4: true,
		5: true,
	});

	useEffect(() => {
		if (showFilter) {
			filterInputRef.current?.focus();
		}
	}, [showFilter]);

	const filteredUpdates = useMemo(
		() =>
			filterText.trim()
				? data.updates.filter((e) => `${e.tag} ${e.title}`.toLowerCase().includes(filterText.trim().toLowerCase()))
				: data.updates,
		[data.updates, filterText],
	);
	const filteredProblems = useMemo(
		() =>
			filterText.trim()
				? data.problems.filter((e) => `${e.tag} ${e.title}`.toLowerCase().includes(filterText.trim().toLowerCase()))
				: data.problems,
		[data.problems, filterText],
	);
	const filteredEvents = useMemo(
		() =>
			filterText.trim()
				? data.events.filter((e) => `${e.tag} ${e.title}`.toLowerCase().includes(filterText.trim().toLowerCase()))
				: data.events,
		[data.events, filterText],
	);

	const focusedList =
		focusedBottomIdx === 0 ? filteredUpdates : focusedBottomIdx === 1 ? filteredProblems : filteredEvents;

	const isCheckingAny = data.topCards.some((card) => card.checking);
	const activeEyeTarget = hoveredPanel ?? FOCUSABLE_PANELS[focusedBottomIdx] ?? null;
	const loadFactor = (data.cpu.load + data.gpu.load) / 200;

	// 机械之眼专属终端键盘快捷键
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.altKey || e.ctrlKey || e.metaKey) return;
			const target = e.target as HTMLElement | null;
			const isInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
			if (isInput) {
				if (e.key === "Escape") {
					setShowFilter(false);
					setFilterText("");
				}
				return;
			}

			if (e.key >= "1" && e.key <= "5") {
				const num = Number(e.key);
				setVisiblePanels((prev) => ({ ...prev, [num]: !prev[num] }));
			} else if (e.key === "Tab") {
				e.preventDefault();
				setFocusedBottomIdx((prev) => (prev + (e.shiftKey ? -1 : 1) + 3) % 3);
				setSelectedRowIdx(0);
			} else if (e.key === "ArrowDown") {
				e.preventDefault();
				setSelectedRowIdx((prev) => Math.min(Math.max(0, focusedList.length - 1), prev + 1));
			} else if (e.key === "ArrowUp") {
				e.preventDefault();
				setSelectedRowIdx((prev) => Math.max(0, prev - 1));
			} else if (e.key === "Enter") {
				const item = focusedList[selectedRowIdx];
				if (item) setDetailEntry(item);
			} else if (e.key === "/") {
				e.preventDefault();
				setShowFilter((v) => !v);
			} else if (e.key === "Escape") {
				if (detailEntry) {
					setDetailEntry(null);
				} else if (showFilter) {
					setShowFilter(false);
				} else {
					onToggleOptions(!showOptions);
				}
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [focusedList, selectedRowIdx, detailEntry, showFilter, showOptions, onToggleOptions]);

	const renderListPanel = (items: ListEntry[], idx: number, shortcutNum: number, panelId: PanelId, title: string) => {
		const isFocused = focusedBottomIdx === idx;
		return (
			<DvFrame
				key={panelId}
				title={title}
				shortcutIndex={shortcutNum}
				rightMeta={`${items.length} entries`}
				focused={isFocused || hoveredPanel === panelId}
				frameMode={frameMode}
				onHoverChange={(h) => setHoveredPanel(h ? panelId : null)}
				onClick={() => {
					setFocusedBottomIdx(idx);
					setSelectedRowIdx(0);
				}}
				className="min-h-[140px]"
			>
				<div className="dv-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1 text-[10.5px]">
					{isCheckingAny && items.length === 0 ? (
						<span className="dv-checking-pulse text-[var(--dv-muted)]">checking…</span>
					) : items.length === 0 ? (
						<span className="text-[var(--dv-muted)]">no matching records</span>
					) : (
						items.map((item, rowIdx) => {
							const active = isFocused && rowIdx === selectedRowIdx;
							const tagColor =
								item.severity === "error"
									? "var(--dv-danger)"
									: item.severity === "warn"
										? "var(--dv-warn)"
										: "var(--dv-accent)";
							return (
								<button
									key={item.id}
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										setFocusedBottomIdx(idx);
										setSelectedRowIdx(rowIdx);
										setDetailEntry(item);
									}}
									className="flex w-full cursor-pointer items-center justify-between gap-2 px-1.5 py-1 text-left transition-colors"
									style={{
										backgroundColor: active ? "rgba(var(--dv-accent-rgb), 0.14)" : "transparent",
									}}
								>
									<span className="flex min-w-0 items-center gap-2">
										<span
											className="w-[38px] shrink-0 text-[9px] font-semibold tracking-[0.06em]"
											style={{ color: tagColor }}
										>
											{item.tag}
										</span>
										<span className="truncate text-[var(--dv-text)]">{item.title}</span>
									</span>
									<span className="shrink-0 text-[9.5px] text-[var(--dv-muted)] tabular-nums">{item.meta}</span>
								</button>
							);
						})
					)}
				</div>
			</DvFrame>
		);
	};

	return (
		<div className="relative flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-2.5 lg:overflow-hidden">
			{/* 底层 13 路 PCB 折线电路脉冲网络 */}
			<CircuitOverlay activePanel={activeEyeTarget} scanning={isCheckingAny} />

			{/* 过滤条（按 / 呼出） */}
			{showFilter ? (
				<div className="relative z-20 flex items-center gap-2 border border-[var(--dv-line-strong)] bg-[var(--dv-panel)] px-3 py-1.5 text-xs">
					<Search className="h-3.5 w-3.5 text-[var(--dv-muted)]" />
					<input
						ref={filterInputRef}
						type="text"
						value={filterText}
						onChange={(e) => setFilterText(e.target.value)}
						placeholder="过滤 Updates / Problems / Live Events…（Esc 清除）"
						className="w-full bg-transparent text-[var(--dv-text)] outline-none placeholder:text-[var(--dv-muted)]"
					/>
					<button
						type="button"
						onClick={() => {
							setFilterText("");
							setShowFilter(false);
						}}
						aria-label="关闭过滤"
						className="cursor-pointer text-[var(--dv-muted)] hover:text-[var(--dv-text)]"
					>
						<X className="h-3.5 w-3.5" />
					</button>
				</div>
			) : null}

			{/* 上排 6 张状态巡检卡 */}
			{visiblePanels[1] ? (
				<div className="relative z-10 grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
					{data.topCards.map((card) => {
						const color =
							card.tone === "danger" ? "var(--dv-danger)" : card.tone === "warn" ? "var(--dv-warn)" : "var(--dv-text)";
						return (
							<DvFrame
								key={card.id}
								title={card.label}
								focused={hoveredPanel === card.id}
								frameMode={frameMode}
								onHoverChange={(h) => setHoveredPanel(h ? card.id : null)}
								onClick={triggerRescan}
								className="min-h-[68px]"
							>
								{card.checking ? (
									<span className="dv-checking-pulse my-auto text-[11px] text-[var(--dv-muted)]">checking…</span>
								) : (
									<div className="my-auto flex flex-col gap-0.5">
										<span className="text-[14px] font-semibold leading-tight tabular-nums" style={{ color }}>
											{card.value}
										</span>
										<span className="truncate text-[9.5px] text-[var(--dv-muted)]">{card.sub}</span>
									</div>
								)}
							</DvFrame>
						);
					})}
				</div>
			) : null}

			{/* 中排三栏：左 CPU/RAM + 中央可动机械之眼 + 右 GPU/NET */}
			<div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-[minmax(280px,24%)_1fr_minmax(280px,24%)]">
				{visiblePanels[2] ? (
					<div className="grid min-h-0 grid-rows-2 gap-2.5">
						<DvFrame
							title="CPU"
							rightMeta={`${data.cpu.threads} threads · ${data.cpu.ghz.toFixed(2)} GHz`}
							focused={hoveredPanel === "cpu"}
							frameMode={frameMode}
							onHoverChange={(h) => setHoveredPanel(h ? "cpu" : null)}
						>
							<CpuContoursChart cpu={data.cpu} />
						</DvFrame>
						<DvFrame
							title="RAM"
							rightMeta={`${data.ram.totalGib} GiB total`}
							focused={hoveredPanel === "ram"}
							frameMode={frameMode}
							onHoverChange={(h) => setHoveredPanel(h ? "ram" : null)}
						>
							<RamBankGauge ram={data.ram} />
						</DvFrame>
					</div>
				) : (
					<div />
				)}

				<div className="relative flex min-h-[260px] items-center justify-center lg:min-h-0">
					<MechanicalEyeCanvas
						themeAccentRgb={theme.accentRgb}
						loadFactor={loadFactor}
						focusTarget={activeEyeTarget}
						scanEpoch={scanEpoch}
						onTriggerScan={triggerRescan}
					/>
				</div>

				{visiblePanels[2] ? (
					<div className="grid min-h-0 grid-rows-2 gap-2.5">
						<DvFrame
							title="GPU"
							rightMeta={`${data.gpu.vramTotal} GiB · ${data.gpu.powerCap} W cap`}
							focused={hoveredPanel === "gpu"}
							frameMode={frameMode}
							onHoverChange={(h) => setHoveredPanel(h ? "gpu" : null)}
						>
							<GpuPeakHoldChart gpu={data.gpu} />
						</DvFrame>
						<DvFrame
							title="NET"
							rightMeta={`${data.net.iface} · ${data.net.link}`}
							focused={hoveredPanel === "net"}
							frameMode={frameMode}
							onHoverChange={(h) => setHoveredPanel(h ? "net" : null)}
						>
							<NetEchoWaveChart net={data.net} />
						</DvFrame>
					</div>
				) : (
					<div />
				)}
			</div>

			{/* 下排 3 块可聚焦终端列表面板 */}
			{visiblePanels[3] || visiblePanels[4] || visiblePanels[5] ? (
				<div className="relative z-10 grid shrink-0 grid-cols-1 gap-2.5 lg:h-[168px] lg:grid-cols-3">
					{visiblePanels[3] ? renderListPanel(filteredUpdates, 0, 3, "updates", "UPDATES") : <div />}
					{visiblePanels[4] ? renderListPanel(filteredProblems, 1, 4, "problems", "PROBLEMS") : <div />}
					{visiblePanels[5] ? renderListPanel(filteredEvents, 2, 5, "events", "LIVE EVENTS") : <div />}
				</div>
			) : null}

			{/* Enter 或点击条目展开的详情模态框 */}
			{detailEntry ? (
				<div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
					<div className="w-full max-w-lg border border-[var(--dv-line-strong)] bg-[var(--dv-bg)] p-5 shadow-2xl">
						<div className="flex items-center justify-between border-b border-[var(--dv-line)] pb-3">
							<div className="flex items-center gap-2">
								<span className="text-[10px] font-semibold tracking-[0.08em] text-[var(--dv-accent)]">
									{detailEntry.tag}
								</span>
								<span className="text-xs text-[var(--dv-muted)]">{detailEntry.meta}</span>
							</div>
							<button
								type="button"
								onClick={() => setDetailEntry(null)}
								aria-label="关闭详情"
								className="cursor-pointer text-[var(--dv-muted)] hover:text-[var(--dv-text)]"
							>
								<X className="h-4 w-4" />
							</button>
						</div>
						<h3 className="mt-3 text-sm font-semibold text-[var(--dv-text)]">{detailEntry.title}</h3>
						<p className="mt-2 text-xs leading-relaxed text-[var(--dv-muted)]">{detailEntry.detail}</p>
						<div className="mt-4 flex justify-end">
							<button
								type="button"
								onClick={() => setDetailEntry(null)}
								className="cursor-pointer border border-[var(--dv-line-strong)] px-3 py-1 text-xs text-[var(--dv-text)] hover:bg-[rgba(var(--dv-accent-rgb),0.14)]"
							>
								关闭 (Esc)
							</button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
