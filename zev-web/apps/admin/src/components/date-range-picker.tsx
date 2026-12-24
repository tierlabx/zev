import { Button } from "@zev/ui/components/button";
import { Calendar } from "@zev/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@zev/ui/components/popover";
import { cn } from "@zev/ui/lib/utils";
import { format, isValid, parseISO, subDays } from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useI18n } from "@/i18n";

export interface DateRangePickerProps {
	/** 起始日期（YYYY-MM-DD） */
	startDate: string;
	/** 结束日期（YYYY-MM-DD） */
	endDate: string;
	/** 变更回调（统一输出 YYYY-MM-DD 字符串，清空时均为空串） */
	onChange: (range: { start: string; end: string }) => void;
	placeholder?: string;
	className?: string;
}

function parseYmd(value: string): Date | undefined {
	if (!value) return undefined;
	const parsed = parseISO(value);
	return isValid(parsed) ? parsed : undefined;
}

function formatYmd(date?: Date): string {
	return date && isValid(date) ? format(date, "yyyy-MM-dd") : "";
}

/**
 * 基于 @zev/ui Calendar（react-day-picker）的紧凑型日期区间选择器：
 * - 视觉高度与 ZevTable 工具栏 Filter/Input 对齐（h-8）
 * - 内置今日 / 近 7 日 / 近 30 日快捷预设与一键清空
 */
export function DateRangePicker({ startDate, endDate, onChange, placeholder, className }: DateRangePickerProps) {
	const { locale } = useI18n();
	const [open, setOpen] = useState(false);

	const isZh = locale.toLowerCase().startsWith("zh");

	const selectedRange = useMemo<DateRange | undefined>(() => {
		const from = parseYmd(startDate);
		const to = parseYmd(endDate);
		if (!from && !to) return undefined;
		return { from, to };
	}, [startDate, endDate]);

	const hasValue = Boolean(startDate || endDate);

	const label = useMemo(() => {
		if (startDate && endDate) return `${startDate} ~ ${endDate}`;
		if (startDate) return `${startDate} ~`;
		if (endDate) return `~ ${endDate}`;
		return placeholder ?? (isZh ? "选择日期范围" : "Pick date range");
	}, [startDate, endDate, placeholder, isZh]);

	const applyPreset = (days: number) => {
		const today = new Date();
		const start = days === 0 ? today : subDays(today, days - 1);
		onChange({ start: formatYmd(start), end: formatYmd(today) });
		setOpen(false);
	};

	const handleSelect = (range: DateRange | undefined) => {
		onChange({
			start: formatYmd(range?.from),
			end: formatYmd(range?.to),
		});
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className={cn(
						"h-8 justify-start gap-1.5 border-dashed px-2.5 text-xs font-normal tabular-nums",
						!hasValue && "text-muted-foreground",
						className,
					)}
				>
					<CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
					<span className="truncate">{label}</span>
					{hasValue ? (
						// biome-ignore lint/a11y/useSemanticElements: Nested clear trigger inside PopoverTrigger button
						<span
							role="button"
							tabIndex={0}
							aria-label={isZh ? "清除日期范围" : "Clear date range"}
							className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
							onClick={(e) => {
								e.stopPropagation();
								onChange({ start: "", end: "" });
							}}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									e.stopPropagation();
									onChange({ start: "", end: "" });
								}
							}}
						>
							<X className="h-3 w-3" />
						</span>
					) : null}
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-auto p-0" align="start">
				<div className="flex flex-col sm:flex-row">
					<div className="flex sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 justify-start px-2 text-xs font-normal"
							onClick={() => applyPreset(0)}
						>
							{isZh ? "今天" : "Today"}
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 justify-start px-2 text-xs font-normal"
							onClick={() => applyPreset(7)}
						>
							{isZh ? "近 7 天" : "Last 7 days"}
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 justify-start px-2 text-xs font-normal"
							onClick={() => applyPreset(30)}
						>
							{isZh ? "近 30 天" : "Last 30 days"}
						</Button>
						{hasValue ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-7 justify-start px-2 text-xs font-normal text-muted-foreground sm:mt-auto"
								onClick={() => {
									onChange({ start: "", end: "" });
									setOpen(false);
								}}
							>
								{isZh ? "清空" : "Clear"}
							</Button>
						) : null}
					</div>
					<Calendar
						mode="range"
						numberOfMonths={2}
						selected={selectedRange}
						onSelect={handleSelect}
						defaultMonth={selectedRange?.from}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
}
