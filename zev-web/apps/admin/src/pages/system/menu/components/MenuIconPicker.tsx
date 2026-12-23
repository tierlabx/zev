import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { Button } from "@zev/ui/components/button";
import { Input } from "@zev/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@zev/ui/components/popover";
import { cn } from "@zev/ui/lib/utils";
import { ChevronsUpDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n";
import { getMenuIcon, loadAllLucideIconNames, MENU_ICON_OPTIONS } from "@/utils/menu-icons";

interface MenuIconPickerProps {
	value?: string;
	onChange: (value: string) => void;
}

type PickerTab = "curated" | "all";
const PAGE_BATCH = 64;

/**
 * 全量可视化图标选择器：
 * - 「精选动画」Tab 展示内置 Animate UI 动效与高频图标
 * - 「全量图标」Tab 异步按需渲染全部 1,500+ Lucide 图标（分批展开保证流畅 60FPS）
 */
export function MenuIconPicker({ value = "", onChange }: MenuIconPickerProps) {
	const { t } = useI18n();
	const [open, setOpen] = useState(false);
	const [tab, setTab] = useState<PickerTab>("curated");
	const [keyword, setKeyword] = useState("");
	const [visibleCount, setVisibleCount] = useState(PAGE_BATCH);
	const [allNames, setAllNames] = useState<string[]>([]);

	useEffect(() => {
		if (!open || allNames.length > 0) return;
		let cancelled = false;
		void loadAllLucideIconNames().then((names) => {
			if (!cancelled) {
				setAllNames(names);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [open, allNames.length]);

	const curatedFiltered = useMemo(() => {
		const kw = keyword.trim().toLowerCase();
		if (!kw) return MENU_ICON_OPTIONS;
		return MENU_ICON_OPTIONS.filter((opt) => opt.name.toLowerCase().includes(kw));
	}, [keyword]);

	const allFiltered = useMemo(() => {
		const kw = keyword.trim().toLowerCase();
		if (!kw) return allNames;
		return allNames.filter((name) => name.toLowerCase().includes(kw));
	}, [allNames, keyword]);

	const displayedAll = useMemo(() => allFiltered.slice(0, visibleCount), [allFiltered, visibleCount]);
	const hasMoreAll = allFiltered.length > visibleCount;

	const CurrentIcon = value ? getMenuIcon(value) : null;

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (!nextOpen) {
			setKeyword("");
			setVisibleCount(PAGE_BATCH);
		}
	};

	const handleSelect = (name: string) => {
		onChange(name);
		handleOpenChange(false);
	};

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<div className="flex items-center gap-1.5">
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="outline"
						aria-expanded={open}
						className="flex-1 justify-between font-normal px-3 shadow-none"
					>
						<span className="flex items-center gap-2 truncate">
							{CurrentIcon ? (
								<>
									<CurrentIcon className="h-4 w-4 shrink-0 text-foreground" />
									<span className="truncate font-mono text-xs">{value}</span>
								</>
							) : (
								<span className="text-muted-foreground">{t("menuPage.selectIcon")}</span>
							)}
						</span>
						<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
					</Button>
				</PopoverTrigger>
				{value ? (
					<Button
						type="button"
						variant="outline"
						size="icon"
						className="shrink-0 shadow-none text-muted-foreground hover:text-foreground"
						onClick={() => onChange("")}
						title={t("menuPage.clearIcon")}
					>
						<X className="h-4 w-4" />
					</Button>
				) : null}
			</div>

			<PopoverContent className="z-[60] w-[360px] max-w-[calc(100vw-2rem)] p-3" align="start">
				<div className="flex items-center justify-between gap-2 mb-2.5">
					<div className="inline-flex rounded-[9px] border border-border bg-[var(--color-surface-inset)] p-0.5 text-xs">
						<Highlight hover controlledItems className="pointer-events-none inset-0 rounded-[7px] bg-card shadow-xs">
							<HighlightItem value="curated">
								<button
									type="button"
									onClick={() => {
										setTab("curated");
										setVisibleCount(PAGE_BATCH);
									}}
									className={cn(
										"relative z-[1] cursor-pointer rounded-[7px] px-2.5 py-1 text-[11px] font-medium transition-colors",
										tab === "curated" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
									)}
								>
									{t("menuPage.iconTabCurated")} ({MENU_ICON_OPTIONS.length})
								</button>
							</HighlightItem>
							<HighlightItem value="all">
								<button
									type="button"
									onClick={() => {
										setTab("all");
										setVisibleCount(PAGE_BATCH);
									}}
									className={cn(
										"relative z-[1] cursor-pointer rounded-[7px] px-2.5 py-1 text-[11px] font-medium transition-colors",
										tab === "all" ? "text-foreground" : "text-muted-foreground hover:text-foreground",
									)}
								>
									{t("menuPage.iconTabAll")} ({allNames.length})
								</button>
							</HighlightItem>
						</Highlight>
					</div>
				</div>

				<div className="relative">
					<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						value={keyword}
						onChange={(e) => {
							setKeyword(e.target.value);
							setVisibleCount(PAGE_BATCH);
						}}
						placeholder={t("menuPage.searchIcon")}
						className="h-8 pl-8 text-xs"
					/>
				</div>

				{tab === "curated" ? (
					curatedFiltered.length > 0 ? (
						<div className="mt-2.5 grid max-h-60 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
							{curatedFiltered.map((opt) => {
								const IconComponent = opt.icon;
								const isSelected = value === opt.name;
								return (
									<button
										key={opt.name}
										type="button"
										title={opt.name}
										onClick={() => handleSelect(opt.name)}
										className={cn(
											"flex flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-center transition-colors cursor-pointer",
											isSelected
												? "border-primary bg-primary text-primary-foreground"
												: "border-transparent bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground",
										)}
									>
										<IconComponent className="h-4 w-4 shrink-0" />
										<span className="w-full truncate font-mono text-[10px] leading-tight">{opt.name}</span>
									</button>
								);
							})}
						</div>
					) : (
						<div className="py-8 text-center text-xs text-muted-foreground">{t("menuPage.noIconFound")}</div>
					)
				) : displayedAll.length > 0 ? (
					<div className="mt-2.5 max-h-64 overflow-y-auto pr-0.5 space-y-2">
						<div className="grid grid-cols-5 gap-1.5">
							{displayedAll.map((name) => {
								const IconComponent = getMenuIcon(name);
								const isSelected = value === name;
								return (
									<button
										key={name}
										type="button"
										title={name}
										onClick={() => handleSelect(name)}
										className={cn(
											"flex flex-col items-center justify-center gap-1 rounded-md border p-1.5 text-center transition-colors cursor-pointer",
											isSelected
												? "border-primary bg-primary text-primary-foreground"
												: "border-transparent bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground",
										)}
									>
										<IconComponent className="h-4 w-4 shrink-0" />
										<span className="w-full truncate font-mono text-[9px] leading-tight">{name}</span>
									</button>
								);
							})}
						</div>
						{hasMoreAll ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="w-full h-7 text-xs"
								onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH)}
							>
								{t("menuPage.loadMoreIcons", { count: allFiltered.length - visibleCount })}
							</Button>
						) : null}
					</div>
				) : (
					<div className="py-8 text-center text-xs text-muted-foreground">{t("menuPage.noIconFound")}</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
