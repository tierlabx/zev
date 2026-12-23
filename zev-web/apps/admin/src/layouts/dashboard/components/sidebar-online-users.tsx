import { useQuery } from "@tanstack/react-query";
import { BotAvatar } from "@zev/bot-avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@zev/ui/components/popover";
import { cn } from "@zev/ui/lib/utils";
import { useMemo } from "react";
import { getOnlineUsers, type OnlineUserItem } from "@/api/system/user";
import { useI18n } from "@/i18n";
import { useUserStore } from "@/store";

interface SidebarOnlineUsersProps {
	collapsed: boolean;
	dark?: boolean;
	/** 展开态最多显示的头像个数，超出则折叠为 +N 气泡 */
	maxVisible?: number;
}

/**
 * 侧边栏底部在线成员 Avatar Group（参考 Roster / Accord / Atrium 侧栏底栏设计）：
 * - 替代原左下角与右上角重复的当前用户头像卡片
 * - 展开态显示「在线成员 + 人数 + 叠放头像组 + +N 省略气泡」
 * - 折叠态显示紧凑头像与在线人数角标，点击展开全部在线成员浮层
 */
export function SidebarOnlineUsers({ collapsed, dark = false, maxVisible = 5 }: SidebarOnlineUsersProps) {
	const { t } = useI18n();
	const currentUser = useUserStore((state) => state.userInfo);

	const { data } = useQuery({
		queryKey: ["onlineUsers"],
		queryFn: getOnlineUsers,
		refetchInterval: 30_000,
		staleTime: 20_000,
		retry: false,
	});

	const onlineUsers = useMemo<OnlineUserItem[]>(() => {
		if (data?.list && data.list.length > 0) {
			return data.list;
		}
		// 后端尚未重启或首屏加载时，优雅兜底展示当前在线登录用户
		if (currentUser) {
			return [
				{
					id: currentUser.id,
					username: currentUser.username,
					nickname: currentUser.nickname || currentUser.username,
					avatar: currentUser.avatar || "",
					role_name: currentUser.role_name || "",
					last_active_at: new Date().toISOString(),
				},
			];
		}
		return [];
	}, [data, currentUser]);

	const total = data?.total ?? onlineUsers.length;
	const visibleUsers = onlineUsers.slice(0, maxVisible);
	const overflowCount = Math.max(0, total - visibleUsers.length);

	return (
		<Popover>
			<PopoverTrigger asChild>
				{collapsed ? (
					<button
						type="button"
						title={t("sidebar.onlineCount", { count: total })}
						aria-label={t("sidebar.onlineCount", { count: total })}
						className={cn(
							"relative mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
							dark ? "hover:bg-white/10 text-white" : "hover:bg-accent/70 text-foreground",
						)}
					>
						{visibleUsers[0] ? (
							<BotAvatar
								size={26}
								track="hover"
								breathing={false}
								blink="off"
								src={visibleUsers[0].avatar || undefined}
								alt={visibleUsers[0].nickname}
								className={cn("ring-1.5", dark ? "ring-white/25" : "ring-border")}
							/>
						) : (
							<span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
						)}
						<span
							className={cn(
								"absolute -right-0.5 -bottom-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold tabular-nums ring-2",
								dark
									? "bg-emerald-500 text-white ring-[var(--sidebar-dark-cap)]"
									: "bg-emerald-500 text-white ring-sidebar",
							)}
						>
							{total > 99 ? "99+" : total}
						</span>
					</button>
				) : (
					<button
						type="button"
						className={cn(
							"group w-full cursor-pointer rounded-[11px] border px-2.5 py-2 text-left transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
							dark
								? "border-white/10 bg-white/5 hover:bg-white/10 text-white"
								: "border-border/70 bg-card/75 hover:bg-accent/50 text-foreground shadow-2xs",
						)}
					>
						<div className="flex items-center justify-between gap-2 mb-2">
							<span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
								<span className="relative flex h-2 w-2 shrink-0">
									<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
									<span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
								</span>
								<span className={dark ? "text-white/75" : "text-muted-foreground"}>{t("sidebar.onlineUsers")}</span>
							</span>
							<span
								className={cn(
									"font-mono text-[11px] font-medium tabular-nums",
									dark ? "text-white/60" : "text-muted-foreground",
								)}
							>
								{total}
							</span>
						</div>

						<div className="flex items-center">
							<div className="flex items-center -space-x-2">
								{visibleUsers.map((user) => (
									<div
										key={user.id}
										title={`${user.nickname}${user.role_name ? ` · ${user.role_name}` : ""}`}
										className={cn(
											"relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 transition-transform duration-150 hover:z-10 hover:-translate-y-0.5",
											dark ? "bg-white/10 ring-[var(--sidebar-dark-cap)]" : "bg-muted/80 ring-card",
										)}
									>
										<BotAvatar
											size={24}
											track="hover"
											breathing={false}
											blink="off"
											src={user.avatar || undefined}
											alt={user.nickname}
										/>
									</div>
								))}
								{overflowCount > 0 ? (
									<div
										className={cn(
											"relative z-[1] flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-semibold tabular-nums ring-2",
											dark
												? "bg-white/15 text-white ring-[var(--sidebar-dark-cap)]"
												: "bg-muted text-muted-foreground ring-card",
										)}
									>
										+{overflowCount}
									</div>
								) : null}
							</div>
						</div>
					</button>
				)}
			</PopoverTrigger>

			<PopoverContent side="right" align="end" sideOffset={10} className="w-60 p-2">
				<div className="flex items-center justify-between px-2 py-1.5 border-b border-border/70 mb-1">
					<span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
						<span className="h-2 w-2 rounded-full bg-emerald-500" />
						{t("sidebar.onlineUsers")}
					</span>
					<span className="font-mono text-[11px] text-muted-foreground tabular-nums">
						{t("sidebar.onlineCount", { count: total })}
					</span>
				</div>
				<div className="max-h-56 overflow-y-auto space-y-0.5">
					{onlineUsers.map((user) => {
						const isMe = currentUser?.id === user.id;
						return (
							<div
								key={user.id}
								className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted/60 transition-colors"
							>
								<div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted/80 ring-1 ring-border/70">
									<BotAvatar
										size={24}
										track="hover"
										breathing={false}
										blink="off"
										src={user.avatar || undefined}
										alt={user.nickname}
									/>
									<span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-1.5 ring-popover" />
								</div>
								<div className="min-w-0 flex-1 leading-tight">
									<div className="flex items-center gap-1.5">
										<span className="truncate text-xs font-medium text-foreground">{user.nickname}</span>
										{isMe ? (
											<span className="rounded bg-primary/10 px-1 py-0.2 text-[10px] font-medium text-primary shrink-0">
												{t("sidebar.meTag")}
											</span>
										) : null}
									</div>
									<div className="truncate text-[11px] text-muted-foreground">
										{user.role_name || `@${user.username}`}
									</div>
								</div>
							</div>
						);
					})}
				</div>
			</PopoverContent>
		</Popover>
	);
}
