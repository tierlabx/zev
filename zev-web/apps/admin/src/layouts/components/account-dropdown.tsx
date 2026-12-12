import { AnimateIcon } from "@animate-ui/react/icons";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BotAvatar, type BotAvatarHandle } from "@zev/bot-avatar";
import { Bell } from "@zev/ui/components/animate-ui/icons/bell";
import { LogOut } from "@zev/ui/components/animate-ui/icons/log-out";
import { User } from "@zev/ui/components/animate-ui/icons/user";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@zev/ui/components/dropdown-menu";
import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { useLogoutMutation } from "@/api/system/auth";
import { getUnreadCount } from "@/api/system/notice";
import { useI18n } from "@/i18n";
import { clearSessionAndRedirectToLogin } from "@/router/session";
import { useUserStore } from "@/store";

export function AccountDropdown() {
	const { t } = useI18n();
	const userInfo = useUserStore((state) => state.userInfo);
	const navigate = useNavigate();
	const logoutMutation = useLogoutMutation();
	const [menuOpen, setMenuOpen] = useState(false);
	const triggerAvatarRef = useRef<BotAvatarHandle>(null);

	const { data: unreadCountData } = useQuery({
		queryKey: ["noticeUnreadCount"],
		queryFn: getUnreadCount,
		staleTime: 30000,
	});

	const nickname = userInfo?.nickname || t("common.user");
	const secondaryText = userInfo?.email || (userInfo?.username ? `@${userInfo.username}` : "");
	const avatar = userInfo?.avatar || "";
	const unreadCount = unreadCountData?.total ?? 0;

	const handleOpenChange = (open: boolean) => {
		setMenuOpen(open);
		if (open) {
			void triggerAvatarRef.current?.play("nod");
		}
	};

	const handleLogout = async () => {
		try {
			await logoutMutation.mutateAsync();
		} catch {
			// logout failure is fine, we clear local state anyway
		} finally {
			// 运行时清空会话并重建无权限路由树，实现无刷新平滑退出
			clearSessionAndRedirectToLogin();
		}
	};

	return (
		<DropdownMenu open={menuOpen} onOpenChange={handleOpenChange}>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					data-bot-zone
					onMouseEnter={() => {
						if (!menuOpen) {
							void triggerAvatarRef.current?.blink();
						}
					}}
					className="group outline-none inline-flex items-center gap-2 rounded-full pl-1 pr-2 py-1 text-foreground hover:bg-accent/70 data-[state=open]:bg-accent focus-visible:shadow-[var(--shadow-focus)] transition-colors cursor-pointer"
				>
					<BotAvatar
						ref={triggerAvatarRef}
						size={28}
						track="page"
						src={avatar || undefined}
						alt={nickname}
						expression={menuOpen ? "happy" : "neutral"}
						className="ring-1 ring-border/70"
					/>
					<span className="max-w-[120px] truncate text-sm font-medium leading-none">{nickname}</span>
					<ChevronDown className="size-3.5 text-muted-foreground shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent className="w-60" align="end">
				<DropdownMenuLabel className="font-normal py-2">
					<div className="flex items-center gap-2.5" data-bot-zone>
						<BotAvatar
							size={38}
							track="page"
							src={avatar || undefined}
							alt={nickname}
							expression="happy"
							className="ring-1 ring-border/70"
						/>
						<div className="min-w-0 flex-1 flex flex-col space-y-1">
							<p className="text-sm font-medium leading-none truncate">{nickname}</p>
							{secondaryText && <p className="text-xs leading-none text-muted-foreground truncate">{secondaryText}</p>}
						</div>
					</div>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<AnimateIcon animateOnHover asChild>
					<DropdownMenuItem className="cursor-pointer" onClick={() => navigate({ to: "/profile" as never })}>
						<User className="mr-2 h-4 w-4" />
						<span>{t("header.profile")}</span>
					</DropdownMenuItem>
				</AnimateIcon>
				<AnimateIcon animateOnHover asChild>
					<DropdownMenuItem className="cursor-pointer" onClick={() => navigate({ to: "/messages" as never })}>
						<Bell className="mr-2 h-4 w-4" />
						<span>{t("header.messageCenter")}</span>
						{unreadCount > 0 ? (
							<span className="ml-auto inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-medium leading-none text-destructive-foreground tabular-nums">
								{unreadCount > 99 ? "99+" : unreadCount}
							</span>
						) : null}
					</DropdownMenuItem>
				</AnimateIcon>
				<DropdownMenuSeparator />
				<AnimateIcon animateOnHover asChild>
					<DropdownMenuItem
						className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
						onClick={handleLogout}
					>
						<LogOut className="mr-2 h-4 w-4" />
						<span>{t("header.logout")}</span>
					</DropdownMenuItem>
				</AnimateIcon>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
