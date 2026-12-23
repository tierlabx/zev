import { Link, useMatches, useNavigate, useRouterState } from "@tanstack/react-router";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@zev/ui/components/dropdown-menu";
import { cn } from "@zev/ui/lib/utils";
import { ChevronDown, ChevronLeft, ChevronRight, RotateCw, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n";
import { useUserStore } from "@/store";
import { useTagsStore } from "@/store/tags";
import { useThemeSettingsStore } from "@/store/theme-settings";
import { findFirstPagePath } from "@/utils/menu-utils";

function normalizeTagPath(path: string): string {
	if (!path) return "";
	return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export function TagsView() {
	const { t, translateMenu } = useI18n();
	const navigate = useNavigate();
	const matches = useMatches();
	const resolvedPathname = useRouterState({
		select: (s) => normalizeTagPath(s.resolvedLocation?.pathname ?? s.location.pathname),
	});
	const isRouterPending = useRouterState({
		select: (s) => s.status === "pending",
	});
	const { visitedViews, addView, removeView, closeOthers, closeAll } = useTagsStore();
	const tagsStyle = useThemeSettingsStore((state) => state.tagsStyle);
	const menus = useUserStore((state) => state.menus);
	const scrollContainerRef = useRef<HTMLDivElement>(null);

	// 获取第一个可用页面路径（用于回退导航）
	const firstPagePath = normalizeTagPath(findFirstPagePath(menus) || "/login");

	useEffect(() => {
		// 仅在路由已稳定提交且命中真实页面（非目录、非 403/404 等隐藏标签页）时写入标签栏，避免无权限重定向残留幽灵标签
		if (isRouterPending) return;

		const match = [...matches].reverse().find((m) => m.staticData?.title);
		if (!match || match.staticData?.hideInTags || match.staticData?.isDirectory) {
			return;
		}

		const matchPath = normalizeTagPath(match.pathname);
		if (!matchPath || matchPath !== resolvedPathname) {
			return;
		}

		const title = (match.staticData?.title as string) || "";
		const isHome = resolvedPathname === firstPagePath;

		addView({
			path: resolvedPathname,
			title,
			closable: !isHome,
		});
	}, [isRouterPending, resolvedPathname, matches, addView, firstPagePath]);

	const handleClose = (e: React.MouseEvent, path: string) => {
		e.preventDefault();
		e.stopPropagation();

		const index = visitedViews.findIndex((v) => v.path === path);
		removeView(path);

		// If we are closing the active tab, navigate to the adjacent tab
		if (path === resolvedPathname) {
			const prevView = visitedViews[index - 1] || visitedViews[index + 1];
			if (prevView) {
				navigate({ to: prevView.path as never });
			} else {
				navigate({ to: firstPagePath as never });
			}
		}
	};

	const scroll = (direction: "left" | "right") => {
		if (scrollContainerRef.current) {
			const scrollAmount = 200;
			scrollContainerRef.current.scrollBy({
				left: direction === "left" ? -scrollAmount : scrollAmount,
				behavior: "smooth",
			});
		}
	};

	const isUnderline = tagsStyle === "underline";
	const isSharp = tagsStyle === "sharp";

	return (
		<div
			className={cn(
				"flex items-center h-[36px] bg-card/85 border-b border-border px-2 text-sm relative z-10 shrink-0 gap-0.5",
				isSharp && "bg-card",
			)}
		>
			<button
				type="button"
				onClick={() => scroll("left")}
				aria-label="Scroll tabs left"
				className="flex-shrink-0 size-7 rounded-[var(--ui-radius-item)] flex items-center justify-center text-muted-foreground hover:bg-accent/65 hover:text-foreground cursor-pointer transition-colors"
			>
				<ChevronLeft className="h-3.5 w-3.5" />
			</button>

			<div
				ref={scrollContainerRef}
				className={cn(
					"flex-1 overflow-x-auto flex items-center h-full px-1 scroll-smooth [&::-webkit-scrollbar]:hidden",
					isUnderline ? "gap-2 items-end" : isSharp ? "gap-0.5" : "gap-1",
				)}
				style={{ scrollbarWidth: "none", msScrollSnapType: "none" }}
			>
				{visitedViews.map((view) => {
					const isActive = resolvedPathname === view.path;
					return (
						<Link
							key={view.path}
							to={view.path as never}
							className={cn(
								"relative flex items-center gap-1.5 px-2.5 transition-colors whitespace-nowrap",
								isUnderline
									? cn(
											"h-full border-b-2 rounded-none",
											isActive
												? "border-primary text-foreground font-semibold"
												: "border-transparent text-muted-foreground hover:text-foreground hover:border-border",
										)
									: isSharp
										? cn(
												"h-[28px] rounded-none border",
												isActive
													? "border-[var(--color-line-strong)] bg-background text-foreground font-semibold"
													: "border-transparent bg-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50",
											)
										: cn(
												"h-[26px] rounded-[var(--ui-radius-item)]",
												isActive
													? "bg-accent text-foreground font-medium"
													: "bg-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50",
											),
							)}
						>
							{isActive && tagsStyle === "pill" ? <span className="size-1.5 rounded-full bg-primary shrink-0" /> : null}
							{isActive && isSharp ? <span className="size-1.5 bg-primary shrink-0" /> : null}
							<span className="text-xs">{translateMenu(view.path, view.title || t("tags.newTab"))}</span>
							{view.closable !== false && (
								<X
									className="h-3 w-3 rounded-full hover:bg-foreground/10 p-[1px] -mr-0.5 transition-colors"
									onClick={(e) => handleClose(e, view.path)}
								/>
							)}
						</Link>
					);
				})}
			</div>

			<div className="flex items-center gap-0.5 pl-1 shrink-0">
				<button
					type="button"
					onClick={() => scroll("right")}
					aria-label="Scroll tabs right"
					className="flex-shrink-0 size-7 rounded-[var(--ui-radius-item)] flex items-center justify-center text-muted-foreground hover:bg-accent/65 hover:text-foreground cursor-pointer transition-colors"
				>
					<ChevronRight className="h-3.5 w-3.5" />
				</button>

				<span aria-hidden="true" className="h-3.5 w-px bg-border/75 mx-0.5" />

				<button
					type="button"
					onClick={() => window.location.reload()}
					aria-label="Reload page"
					className="flex-shrink-0 size-7 rounded-[var(--ui-radius-item)] flex items-center justify-center text-muted-foreground hover:bg-accent/65 hover:text-foreground cursor-pointer transition-colors"
				>
					<RotateCw className="h-3.5 w-3.5" />
				</button>

				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							aria-label="Tab actions"
							className="flex-shrink-0 size-7 rounded-[var(--ui-radius-item)] flex items-center justify-center text-muted-foreground hover:bg-accent/65 hover:text-foreground cursor-pointer transition-colors"
						>
							<ChevronDown className="h-3.5 w-3.5" />
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-32">
						<DropdownMenuItem onClick={() => closeOthers(resolvedPathname)}>{t("tags.closeOthers")}</DropdownMenuItem>
						<DropdownMenuItem
							onClick={() => {
								closeAll();
								navigate({ to: firstPagePath as never });
							}}
						>
							{t("tags.closeAll")}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
		</div>
	);
}
