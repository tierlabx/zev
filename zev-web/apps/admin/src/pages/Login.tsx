import { AnimateIcon } from "@animate-ui/react/icons";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { BotAvatar, pickRandomPreset } from "@zev/bot-avatar";
import { ArrowRight } from "@zev/ui/components/animate-ui/icons/arrow-right";
import { Lock } from "@zev/ui/components/animate-ui/icons/lock";
import { RefreshCw } from "@zev/ui/components/animate-ui/icons/refresh-cw";
import { ShieldCheck } from "@zev/ui/components/animate-ui/icons/shield-check";
import { User } from "@zev/ui/components/animate-ui/icons/user";
import { Button } from "@zev/ui/components/button";
import { Card, CardContent, CardHeader } from "@zev/ui/components/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@zev/ui/components/form";
import { Input } from "@zev/ui/components/input";
import { ShinyButton } from "@zev/ui/components/shiny-button";
import { cn } from "@zev/ui/lib/utils";
import { Dices, Eye, EyeOff, Palette } from "lucide-react";
import { AnimatePresence, motion, type Transition, useMotionValue, useTransform } from "motion/react";
import { useTheme } from "next-themes";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { getAgentDashboardSummary } from "@/api/agent";
import { queryClient } from "@/api/queryClient";
import { getUserInfoApi, useCaptchaQuery, useLoginMutation, useRegisterMutation } from "@/api/system/auth";
import { getDashboardStats } from "@/api/system/dashboard";
import { LoginThemeBackground } from "@/components/LoginThemeBackground";
import type { ShaderKoiBackgroundHandle } from "@/components/ShaderKoiBackground";
import { getPaletteCardMeta } from "@/components/theme-deck";

const LazyThemeColorDeckDialog = lazy(() =>
	import("@/components/theme-deck/ThemeColorDeckDialog").then((m) => ({ default: m.ThemeColorDeckDialog })),
);

import { ZevLogo } from "@/components/ZevLogo";
import { useI18n } from "@/i18n";
import { preloadDashboardLayout, preloadRouteComponent } from "@/router/components";
import { syncRouterRoutes } from "@/router/session";
import { useUserStore } from "@/store";
import { type LoginTransitionPreset, THEME_ART_STYLE_MAP, useThemeSettingsStore } from "@/store/theme-settings";
import { findFirstPageMenu, findFirstPagePath } from "@/utils/menu-utils";

type LoginFormValues = {
	username: string;
	nickname?: string;
	password: string;
	confirmPassword?: string;
	captchaCode: string;
};

type AuthMode = "login" | "register";
type AuthStage = "idle" | "authenticating" | "entering";

const SILK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SILK_GLIDE_SPRING: Transition = {
	type: "spring",
	stiffness: 260,
	damping: 30,
	mass: 0.9,
};

const MIN_GRACEFUL_BEAT_MS: Record<LoginTransitionPreset, number> = {
	"ink-surge": 720,
	"camera-dive": 780,
};

const REDUCED_MOTION_BEAT_MS = 180;
const DASHBOARD_PREFETCH_TIMEOUT_MS = 3000;

class NoAccessibleMenuError extends Error {
	constructor() {
		super("NO_ACCESSIBLE_MENU");
		this.name = "NoAccessibleMenuError";
	}
}

function waitMs(durationMs: number): Promise<void> {
	return new Promise((resolve) => {
		window.setTimeout(resolve, durationMs);
	});
}

function withTimeout(promise: Promise<unknown>, timeoutMs: number): Promise<void> {
	return new Promise((resolve) => {
		const timer = window.setTimeout(resolve, timeoutMs);
		promise.finally(() => {
			window.clearTimeout(timer);
			resolve();
		});
	});
}

export default function Login() {
	const { t, locale } = useI18n();
	const isEn = locale.startsWith("en");
	const navigate = useNavigate();
	const router = useRouter();
	const { resolvedTheme } = useTheme();
	const loginMutation = useLoginMutation();
	const registerMutation = useRegisterMutation();
	const setToken = useUserStore((state) => state.setToken);
	const setUserInfo = useUserStore((state) => state.setUserInfo);
	const colorTheme = useThemeSettingsStore((state) => state.colorTheme);
	const loginStyle = useThemeSettingsStore((state) => state.loginStyle);
	const activePalette = getPaletteCardMeta(colorTheme);

	const [authMode, setAuthMode] = useState<AuthMode>("login");
	const [registerAvatar, setRegisterAvatar] = useState<string>(() => pickRandomPreset().uri);
	const [authStage, setAuthStage] = useState<AuthStage>("idle");
	const [is3DReady, setIs3DReady] = useState(false);
	const [deckOpen, setDeckOpen] = useState(false);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const authStageRef = useRef<AuthStage>("idle");
	const koiBgRef = useRef<ShaderKoiBackgroundHandle | null>(null);
	const isMountedRef = useRef(true);

	const isLocked = authStage !== "idle";
	const isEntering = authStage === "entering";
	const targetBgHex = resolvedTheme === "dark" ? "#111317" : "#F3F4F6";

	const updateAuthStage = useCallback((nextStage: AuthStage) => {
		authStageRef.current = nextStage;
		if (isMountedRef.current) {
			setAuthStage(nextStage);
		}
	}, []);

	useEffect(() => {
		isMountedRef.current = true;
		return () => {
			isMountedRef.current = false;
		};
	}, []);

	const isRegister = authMode === "register";

	const loginSchema = useMemo(
		() =>
			z
				.object({
					username: isRegister
						? z
								.string()
								.trim()
								.min(3, { message: t("login.usernameMin3") })
								.max(32)
						: z.string().min(1, { message: t("login.usernameRequired") }),
					nickname: z.string().max(50).optional(),
					password: z
						.string()
						.min(1, { message: t("login.passwordRequired") })
						.min(isRegister ? 6 : 5, { message: t("login.passwordMin") }),
					confirmPassword: z.string().optional(),
					captchaCode: z
						.string()
						.trim()
						.min(1, { message: t("login.captchaRequired") }),
				})
				.refine((data) => !isRegister || data.password === data.confirmPassword, {
					message: t("login.passwordMismatch"),
					path: ["confirmPassword"],
				}),
		[t, isRegister],
	);

	const reduce = useShouldReduceMotion();
	const cardEntranceTransition = useTempoTransition(reduce ? { duration: 0.16, ease: SILK_EASE } : SILK_GLIDE_SPRING);
	const cardExitTransition = useTempoTransition(
		reduce ? { duration: 0.16, ease: SILK_EASE } : { duration: 0.22, ease: SILK_EASE },
	);

	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const rotateX = useTransform(y, [-500, 500], [4, -4]);
	const rotateY = useTransform(x, [-500, 500], [-4, 4]);

	useEffect(() => {
		if (reduce || isEntering) {
			x.set(0);
			y.set(0);
			return;
		}
		const handleMouseMove = (e: MouseEvent) => {
			const centerX = window.innerWidth / 2;
			const centerY = window.innerHeight / 2;
			x.set(e.clientX - centerX);
			y.set(e.clientY - centerY);
		};
		window.addEventListener("mousemove", handleMouseMove, { passive: true });
		return () => window.removeEventListener("mousemove", handleMouseMove);
	}, [reduce, isEntering, x, y]);

	const {
		data: captchaData,
		isFetching: isCaptchaFetching,
		isError: isCaptchaError,
		refetch: refetchCaptcha,
	} = useCaptchaQuery();

	const form = useForm<LoginFormValues>({
		resolver: zodResolver(loginSchema),
		defaultValues: {
			username: "",
			nickname: "",
			password: "",
			confirmPassword: "",
			captchaCode: "",
		},
	});

	const switchAuthMode = (nextMode: AuthMode) => {
		if (isLocked || nextMode === authMode) return;
		setAuthMode(nextMode);
		if (nextMode === "register") {
			setRegisterAvatar(pickRandomPreset().uri);
		}
		setShowPassword(false);
		setShowConfirmPassword(false);
		form.clearErrors();
		form.setValue("password", "");
		form.setValue("confirmPassword", "");
		form.setValue("captchaCode", "");
		void refetchCaptcha();
	};

	const handleRefreshCaptcha = useCallback(() => {
		form.setValue("captchaCode", "");
		form.clearErrors("captchaCode");
		void refetchCaptcha();
	}, [form, refetchCaptcha]);

	const rollbackToIdle = useCallback(
		(shouldLogout: boolean) => {
			if (shouldLogout) {
				useUserStore.getState().logout();
				syncRouterRoutes([]);
			}
			koiBgRef.current?.resetExit();
			updateAuthStage("idle");
			handleRefreshCaptcha();
			// 待表单输入解除禁用后再聚焦验证码框，确保键盘体验连贯
			requestAnimationFrame(() => {
				if (isMountedRef.current) {
					form.setFocus("captchaCode");
				}
			});
		},
		[form, handleRefreshCaptcha, updateAuthStage],
	);

	const onSubmit = async (values: LoginFormValues) => {
		// 同步防重入守卫：拦截双击或 Enter 连击，直至流程完成或显式报错回退
		if (authStageRef.current !== "idle") {
			return;
		}
		if (!captchaData?.captcha_id) {
			toast.error(t("login.captchaMissing"));
			void refetchCaptcha();
			return;
		}

		updateAuthStage("authenticating");
		// 提交鉴权瞬间并行预热后台壳子分包，缩短首屏进入等待时间
		const layoutWarmup = preloadDashboardLayout();

		let hasToken = false;
		try {
			const data = isRegister
				? await registerMutation.mutateAsync({
						username: values.username.trim(),
						nickname: values.nickname?.trim() || undefined,
						password: values.password,
						avatar: registerAvatar,
						captcha_id: captchaData.captcha_id,
						captcha_code: values.captchaCode.trim(),
					})
				: await loginMutation.mutateAsync({
						username: values.username.trim(),
						password: values.password,
						captcha_id: captchaData.captcha_id,
						captcha_code: values.captchaCode.trim(),
					});

			if (!data?.token) {
				toast.error(isRegister ? t("login.registerFailed") : t("login.loginFailed"));
				rollbackToIdle(false);
				return;
			}
			if (isRegister) {
				toast.success(t("login.registerSuccess"));
			}

			// 仅写入 token（此时 menus 仍为空，避免提前触发 loginBeforeLoad 重定向腰斩过场动画）
			setToken(data.token);
			hasToken = true;

			// 升迁至 entering 态：保持全链路锁定并触发所选登录过场
			const activePreset = useThemeSettingsStore.getState().loginTransition;
			updateAuthStage("entering");
			if (!reduce) {
				koiBgRef.current?.triggerExit(activePreset, targetBgHex);
			}

			const minBeatMs = reduce ? REDUCED_MOTION_BEAT_MS : MIN_GRACEFUL_BEAT_MS[activePreset];

			// 并行推进过场动画最小时长 + 用户信息 + 后台壳子/首页重资源预加载 + 首页首屏数据预热
			// 严禁在此阶段提前调用 setUserInfo 或 syncRouterRoutes，确保过场完整兜住加载链路
			const [, prepared] = await Promise.all([
				waitMs(minBeatMs),
				(async () => {
					const userInfo = await getUserInfoApi();
					const firstPageMenu = findFirstPageMenu(userInfo.menus);
					const firstPage = firstPageMenu?.path ?? findFirstPagePath(userInfo.menus);
					if (!firstPage) {
						throw new NoAccessibleMenuError();
					}

					const preloadTasks: Promise<unknown>[] = [layoutWarmup];
					if (firstPage === "/dashboard") {
						preloadTasks.push(
							preloadRouteComponent("dashboard/index"),
							import("@/pages/dashboard/relief/ReliefCanvasLayer").catch(() => undefined),
							withTimeout(
								Promise.all([
									queryClient
										.prefetchQuery({
											queryKey: ["dashboardStats"],
											queryFn: getDashboardStats,
											staleTime: 30_000,
										})
										.catch(() => undefined),
									queryClient
										.prefetchQuery({
											queryKey: ["agentDashboardSummary"],
											queryFn: getAgentDashboardSummary,
											staleTime: 30_000,
										})
										.catch(() => undefined),
								]),
								DASHBOARD_PREFETCH_TIMEOUT_MS,
							),
						);
					} else {
						preloadTasks.push(preloadRouteComponent(firstPageMenu?.component));
					}

					await Promise.all(preloadTasks);
					return { userInfo, targetPath: firstPage };
				})(),
			]);

			if (!isMountedRef.current) {
				return;
			}

			// 全部就绪后同步写入用户信息、重建动态路由并关闭 viewTransition，由锦鲤水墨过场无缝承接揭幕
			setUserInfo(prepared.userInfo);
			syncRouterRoutes(prepared.userInfo.menus);
			await navigate({
				to: prepared.targetPath as never,
				replace: true,
				viewTransition: false,
			});

			// 兜底防回环：若路由守卫将导航重定向回 /login（navigate 正常 resolve 未抛异常），立即回滚避免停在 entering 态锁死
			const currentPath = router.state.location.pathname.replace(/\/+$/, "") || "/";
			if (isMountedRef.current && currentPath === "/login") {
				toast.error(t("login.noAccessibleMenu"));
				rollbackToIdle(true);
			}
		} catch (error) {
			if (error instanceof NoAccessibleMenuError) {
				toast.error(t("login.noAccessibleMenu"));
			} else if (hasToken) {
				toast.error(t("login.fetchUserInfoFailed"));
			}
			// 登录接口业务错误提示已由请求拦截器统一弹出；此处完整回滚过场与状态机
			rollbackToIdle(hasToken);
		}
	};

	const cardAnimateTarget = isEntering
		? reduce
			? { opacity: 0 }
			: { opacity: 0, y: -10, scale: 0.975 }
		: { opacity: 1, y: 0, scale: 1 };

	const showFallbackVeil = isEntering && (reduce || !is3DReady);

	const submitButtonLabel =
		authStage === "entering"
			? t("login.entering")
			: authStage === "authenticating"
				? isRegister
					? t("login.registering")
					: t("login.authenticating")
				: isRegister
					? t("login.registerSubmit")
					: t("login.submit");

	const artStyle = THEME_ART_STYLE_MAP[colorTheme] ?? "ink-editorial";
	const isEditorial = loginStyle === "editorial-sharp" || artStyle === "cyber-terminal";
	const isSplitRibbon = loginStyle === "split-ribbon";
	const isBrutal = loginStyle === "brutal-poster" || artStyle === "pop-comic";
	const isLuminous = artStyle === "luminous-glass" && !isBrutal && !isEditorial;
	const isStorybook = artStyle === "cel-storybook" && !isBrutal && !isEditorial;
	const isCyber = artStyle === "cyber-terminal";

	const handleCardPointerMove = useCallback(
		(event: React.PointerEvent<HTMLDivElement>) => {
			if (reduce || event.pointerType === "touch") return;
			const rect = event.currentTarget.getBoundingClientRect();
			event.currentTarget.style.setProperty("--mx", `${(event.clientX - rect.left).toFixed(1)}px`);
			event.currentTarget.style.setProperty("--my", `${(event.clientY - rect.top).toFixed(1)}px`);
		},
		[reduce],
	);

	return (
		<div className="flex min-h-screen items-center justify-center md:justify-end md:px-[10vw] relative overflow-hidden bg-[#111317]">
			<LoginThemeBackground ref={koiBgRef} onCanvasReadyChange={setIs3DReady} />

			{/* 登录页右上角轻巧主题色卡切换入口，切换后实时同步配色、圆角、材质与登录卡造型 */}
			<button
				type="button"
				onClick={() => setDeckOpen(true)}
				aria-label={t("themeSettings.colorDeck.open")}
				className="fixed top-5 right-5 z-20 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 text-xs font-medium text-white/90 backdrop-blur-md transition-colors hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45"
			>
				<Palette className="h-3.5 w-3.5 opacity-85" />
				<span className="hidden sm:inline">{isEn ? activePalette.nameEn : activePalette.nameZh}</span>
				<span className="flex -space-x-1">
					{activePalette.swatches.slice(0, 3).map((hex) => (
						<span
							key={hex}
							className="h-2.5 w-2.5 rounded-full border border-black/30"
							style={{ backgroundColor: hex }}
						/>
					))}
				</span>
			</button>

			<div className="z-10 relative w-full max-w-[420px] px-4 md:px-0">
				<motion.div
					initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 }}
					animate={cardAnimateTarget}
					transition={isEntering ? cardExitTransition : cardEntranceTransition}
					className={isEntering ? "pointer-events-none select-none" : undefined}
					style={{ perspective: 1200 }}
				>
					<motion.div
						style={
							reduce
								? undefined
								: {
										rotateX,
										rotateY,
										transformStyle: "preserve-3d",
									}
						}
					>
						<Card
							data-login-card
							data-login-style={loginStyle}
							aria-busy={isLocked}
							onPointerMove={handleCardPointerMove}
							className={cn(
								"zev-glass-card w-full px-6 pt-8 pb-7 md:px-8 md:pt-10 md:pb-8 relative overflow-hidden backdrop-blur-xl",
								isBrutal
									? "rounded-[6px] border-2 border-foreground bg-card shadow-[6px_6px_0_0_var(--color-primary)]"
									: isEditorial
										? "rounded-none border border-[var(--color-line-strong)] bg-[var(--color-surface-glass-strong)] shadow-none pt-10"
										: isLuminous
											? "rounded-[var(--ui-radius-popover)] border border-white/20 ring-1 ring-white/15 bg-[var(--color-surface-glass-strong)] shadow-[0_24px_64px_-18px_rgba(0,0,0,0.58)]"
											: isStorybook
												? "rounded-[var(--ui-radius-popover)] border border-white/35 bg-[var(--color-surface-glass-strong)] shadow-[0_20px_52px_-18px_rgba(0,0,0,0.38)]"
												: "rounded-[var(--ui-radius-popover)] border-[length:var(--ui-border-width)] border-[var(--color-line-strong)]/85 bg-[var(--color-surface-glass-strong)] shadow-[var(--shadow-panel)]",
							)}
						>
							{/* 流光折射玻璃：顶缘渐变高光线 */}
							{isLuminous ? (
								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
								/>
							) : null}

							{/* 绘本赛璐璐：顶部双色暖光饰带 */}
							{isStorybook && !isSplitRibbon ? (
								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-x-0 top-0 h-[5px]"
									style={{
										background: `linear-gradient(90deg, ${activePalette.swatches[1]}, ${activePalette.swatches[2]}, ${activePalette.swatches[3]})`,
									}}
								/>
							) : null}

							{/* 印刷锐角 / 赛博终端：顶部主题主色标尺 + 等宽色卡编号 + 四角精密校准角标 */}
							{isEditorial ? (
								<>
									<div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-primary" />
									<div className="absolute top-3.5 right-6 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
										{activePalette.code} / {activePalette.nameEn}
									</div>
									{isCyber ? (
										<>
											<span
												aria-hidden="true"
												className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t-2 border-l-2 border-primary"
											/>
											<span
												aria-hidden="true"
												className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t-2 border-r-2 border-primary"
											/>
											<span
												aria-hidden="true"
												className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-primary"
											/>
											<span
												aria-hidden="true"
												className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-primary"
											/>
										</>
									) : null}
								</>
							) : null}

							{/* 色带风格：顶部嵌入半调四色饰带 */}
							{isSplitRibbon ? (
								<div aria-hidden="true" className="absolute inset-x-0 top-0 flex h-[8px]">
									{activePalette.swatches.map((hex) => (
										<span key={hex} className="flex-1" style={{ backgroundColor: hex }} />
									))}
								</div>
							) : null}

							{/* 波普风格：反色标徽条 */}
							{isBrutal ? (
								<div className="absolute inset-x-0 top-0 flex items-center justify-between bg-foreground px-4 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-background">
									<span>
										ZEV {"//"} {activePalette.code}
									</span>
									<span>{activePalette.nameEn}</span>
								</div>
							) : null}

							<CardHeader
								className={cn(
									"p-0 mb-5 flex flex-col relative z-10",
									isEditorial ? "items-start mt-2" : "items-center",
									isBrutal && "mt-3",
								)}
							>
								<div className="group inline-flex items-center justify-center">
									<ZevLogo size={52} />
								</div>
								<h2
									className={cn(
										"mt-4 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-foreground",
										isEditorial ? "text-left" : "text-center",
									)}
								>
									{isRegister ? t("login.registerWelcome") : t("login.welcome")}
								</h2>

								{/* 精致两段式登录 / 注册胶囊切换（带 Animate UI 滑块） */}
								<div className="mt-4 grid w-full grid-cols-2 rounded-[var(--ui-radius-control)] border border-border/80 bg-[var(--color-surface-inset)]/75 p-1">
									<Highlight
										controlledItems
										className="pointer-events-none inset-0 rounded-[var(--ui-radius-item)] bg-card shadow-xs"
									>
										<HighlightItem value="login">
											<button
												type="button"
												disabled={isLocked}
												onClick={() => switchAuthMode("login")}
												className={cn(
													"relative z-[1] w-full cursor-pointer rounded-[var(--ui-radius-item)] py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
													!isRegister ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
												)}
											>
												{t("login.tabLogin")}
											</button>
										</HighlightItem>
										<HighlightItem value="register">
											<button
												type="button"
												disabled={isLocked}
												onClick={() => switchAuthMode("register")}
												className={cn(
													"relative z-[1] w-full cursor-pointer rounded-[var(--ui-radius-item)] py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
													isRegister ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
												)}
											>
												{t("login.tabRegister")}
											</button>
										</HighlightItem>
									</Highlight>
								</div>
							</CardHeader>
							<CardContent className="p-0 relative z-10">
								<Form {...form}>
									<form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3.5">
										{isRegister ? (
											<div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/45 px-3.5 py-2.5">
												<div className="flex items-center gap-3 min-w-0">
													<BotAvatar
														size={48}
														track="page"
														src={registerAvatar}
														alt="Random Avatar"
														className="ring-1 ring-border shrink-0"
													/>
													<p className="text-xs text-muted-foreground leading-snug">{t("login.randomAvatarHint")}</p>
												</div>
												<Button
													type="button"
													variant="outline"
													size="icon"
													disabled={isLocked}
													className="h-8 w-8 shrink-0"
													title={t("login.rerollAvatar")}
													aria-label={t("login.rerollAvatar")}
													onClick={() => setRegisterAvatar(pickRandomPreset(registerAvatar).uri)}
												>
													<Dices className="h-4 w-4" />
												</Button>
											</div>
										) : null}
										<FormField
											control={form.control}
											name="username"
											render={({ field }) => (
												<FormItem className="flex flex-col gap-1">
													<FormControl>
														<AnimateIcon animateOnHover asChild>
															<div className="relative group">
																<div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-foreground transition-colors">
																	<User className="h-[18px] w-[18px]" />
																</div>
																<Input
																	{...field}
																	type="text"
																	disabled={isLocked}
																	placeholder={t("login.usernamePlaceholder")}
																	className="pl-11 h-11 bg-muted/70 border-border hover:border-[var(--color-line-strong)] focus-visible:bg-popover focus-visible:border-primary focus-visible:ring-0 focus-visible:shadow-[var(--shadow-focus)] text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] rounded-[var(--ui-radius-control)] text-[14px]"
																/>
															</div>
														</AnimateIcon>
													</FormControl>
													<FormMessage className="text-[12.5px] ml-1 text-destructive font-medium" />
												</FormItem>
											)}
										/>
										{isRegister ? (
											<FormField
												control={form.control}
												name="nickname"
												render={({ field }) => (
													<FormItem className="flex flex-col gap-1">
														<FormControl>
															<Input
																{...field}
																type="text"
																disabled={isLocked}
																placeholder={t("login.nicknamePlaceholder")}
																className="h-11 bg-muted/70 border-border hover:border-[var(--color-line-strong)] focus-visible:bg-popover focus-visible:border-primary focus-visible:ring-0 focus-visible:shadow-[var(--shadow-focus)] text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] rounded-[var(--ui-radius-control)] text-[14px]"
															/>
														</FormControl>
														<FormMessage className="text-[12.5px] ml-1 text-destructive font-medium" />
													</FormItem>
												)}
											/>
										) : null}
										<FormField
											control={form.control}
											name="password"
											render={({ field }) => (
												<FormItem className="flex flex-col gap-1">
													<FormControl>
														<AnimateIcon animateOnHover asChild>
															<div className="relative group">
																<div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-foreground transition-colors">
																	<Lock className="h-[18px] w-[18px]" />
																</div>
																<Input
																	{...field}
																	type={showPassword ? "text" : "password"}
																	disabled={isLocked}
																	placeholder={t("login.passwordPlaceholder")}
																	className="pl-11 pr-10 h-11 bg-muted/70 border-border hover:border-[var(--color-line-strong)] focus-visible:bg-popover focus-visible:border-primary focus-visible:ring-0 focus-visible:shadow-[var(--shadow-focus)] text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] rounded-[var(--ui-radius-control)] text-[14px]"
																/>
																<button
																	type="button"
																	disabled={isLocked}
																	onClick={() => setShowPassword((prev) => !prev)}
																	aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
																	className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
																>
																	{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
																</button>
															</div>
														</AnimateIcon>
													</FormControl>
													<FormMessage className="text-[12.5px] ml-1 text-destructive font-medium" />
												</FormItem>
											)}
										/>
										{isRegister ? (
											<FormField
												control={form.control}
												name="confirmPassword"
												render={({ field }) => (
													<FormItem className="flex flex-col gap-1">
														<FormControl>
															<AnimateIcon animateOnHover asChild>
																<div className="relative group">
																	<div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-foreground transition-colors">
																		<Lock className="h-[18px] w-[18px]" />
																	</div>
																	<Input
																		{...field}
																		type={showConfirmPassword ? "text" : "password"}
																		disabled={isLocked}
																		placeholder={t("login.confirmPasswordPlaceholder")}
																		className="pl-11 pr-10 h-11 bg-muted/70 border-border hover:border-[var(--color-line-strong)] focus-visible:bg-popover focus-visible:border-primary focus-visible:ring-0 focus-visible:shadow-[var(--shadow-focus)] text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] rounded-[var(--ui-radius-control)] text-[14px]"
																	/>
																	<button
																		type="button"
																		disabled={isLocked}
																		onClick={() => setShowConfirmPassword((prev) => !prev)}
																		aria-label={showConfirmPassword ? t("login.hidePassword") : t("login.showPassword")}
																		className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
																	>
																		{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
																	</button>
																</div>
															</AnimateIcon>
														</FormControl>
														<FormMessage className="text-[12.5px] ml-1 text-destructive font-medium" />
													</FormItem>
												)}
											/>
										) : null}
										<FormField
											control={form.control}
											name="captchaCode"
											render={({ field }) => (
												<FormItem className="flex flex-col gap-1">
													<FormControl>
														<div className="flex items-center gap-2.5">
															<div className="flex-1 min-w-0">
																<AnimateIcon animateOnHover asChild>
																	<div className="relative group">
																		<div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-foreground transition-colors">
																			<ShieldCheck className="h-[18px] w-[18px]" />
																		</div>
																		<Input
																			{...field}
																			type="text"
																			disabled={isLocked}
																			autoComplete="off"
																			spellCheck={false}
																			maxLength={6}
																			placeholder={t("login.captchaPlaceholder")}
																			className="pl-11 h-11 bg-muted/70 border-border hover:border-[var(--color-line-strong)] focus-visible:bg-popover focus-visible:border-primary focus-visible:ring-0 focus-visible:shadow-[var(--shadow-focus)] text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] rounded-[var(--ui-radius-control)] text-[14px]"
																		/>
																	</div>
																</AnimateIcon>
															</div>
															<AnimateIcon animateOnHover asChild>
																<button
																	type="button"
																	onClick={handleRefreshCaptcha}
																	disabled={isLocked || isCaptchaFetching}
																	title={t("login.captchaRefresh")}
																	aria-label={t("login.captchaRefresh")}
																	className="w-[132px] h-11 shrink-0 rounded-[var(--ui-radius-control)] overflow-hidden border border-border bg-muted/80 cursor-pointer relative group flex items-center justify-center transition-[border-color,box-shadow,opacity] hover:border-[var(--color-line-strong)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] disabled:cursor-not-allowed disabled:opacity-65"
																>
																	{isCaptchaFetching && !captchaData ? (
																		<span className="flex items-center gap-1.5 text-xs text-muted-foreground">
																			<span className="inline-flex animate-spin">
																				<RefreshCw className="h-3.5 w-3.5" />
																			</span>
																			<span>{t("login.captchaLoading")}</span>
																		</span>
																	) : isCaptchaError || !captchaData?.captcha_img ? (
																		<span className="flex items-center gap-1.5 px-2 text-xs text-foreground/80">
																			<RefreshCw className="h-3.5 w-3.5 shrink-0" />
																			<span className="truncate">{t("login.captchaLoadFailed")}</span>
																		</span>
																	) : (
																		<>
																			<img
																				src={captchaData.captcha_img}
																				alt={t("login.captchaRefresh")}
																				className="h-full w-full object-cover select-none dark:brightness-95"
																				draggable={false}
																			/>
																			<span
																				className={`absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-md bg-popover/85 text-foreground backdrop-blur-xs transition-opacity ${
																					isCaptchaFetching ? "opacity-100" : "opacity-0 group-hover:opacity-100"
																				}`}
																			>
																				<span
																					className={isCaptchaFetching ? "inline-flex animate-spin" : "inline-flex"}
																				>
																					<RefreshCw className="h-3 w-3" />
																				</span>
																			</span>
																		</>
																	)}
																</button>
															</AnimateIcon>
														</div>
													</FormControl>
													<FormMessage className="text-[12.5px] ml-1 text-destructive font-medium" />
												</FormItem>
											)}
										/>
										<AnimateIcon animateOnHover asChild>
											<ShinyButton
												type="submit"
												disabled={isLocked}
												className={cn(
													"mt-2.5 w-full h-11 text-[14.5px] font-medium bg-primary text-primary-foreground hover:bg-[var(--color-primary-hover)] rounded-[var(--ui-radius-control)] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-80",
													isBrutal
														? "border-2 border-foreground shadow-[3px_3px_0_0_var(--color-foreground)]"
														: "shadow-[var(--shadow-soft)]",
												)}
											>
												{isLocked ? (
													<span className="inline-flex items-center gap-2 whitespace-nowrap">
														<span
															aria-hidden="true"
															className={`size-1.5 rounded-full bg-current ${reduce ? "" : "animate-pulse"}`}
														/>
														<span>{submitButtonLabel}</span>
													</span>
												) : (
													<>
														{submitButtonLabel} <ArrowRight className="h-4 w-4" />
													</>
												)}
											</ShinyButton>
										</AnimateIcon>
										<div className="pt-1 text-center">
											<button
												type="button"
												disabled={isLocked}
												onClick={() => switchAuthMode(isRegister ? "login" : "register")}
												className="cursor-pointer text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
											>
												{isRegister ? t("login.switchToLogin") : t("login.switchToRegister")}
											</button>
										</div>
									</form>
								</Form>
							</CardContent>
						</Card>
					</motion.div>
				</motion.div>
			</div>

			{/* 减动画模式或非 WebGL 降级环境下的干脆平滑底色淡切（精准衔接工作台画布底色） */}
			<AnimatePresence>
				{showFallbackVeil ? (
					<motion.div
						key="fallback-transition-veil"
						aria-hidden="true"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: reduce ? 0.18 : 0.42, ease: SILK_EASE }}
						className="pointer-events-none fixed inset-0 z-20"
						style={{ backgroundColor: targetBgHex }}
					/>
				) : null}
			</AnimatePresence>

			{deckOpen ? (
				<Suspense fallback={null}>
					<LazyThemeColorDeckDialog open={deckOpen} onOpenChange={setDeckOpen} />
				</Suspense>
			) : null}
		</div>
	);
}
