import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import { cn } from "@zev/ui/lib/utils";
import {
	Activity,
	Bot,
	ChevronDown,
	ChevronUp,
	ExternalLink,
	Send,
	ShieldAlert,
	Sparkles,
	Square,
	Trash2,
	Wrench,
	X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
	type AgentApproval,
	type AgentChatMessage,
	cancelAgentRun,
	getAgentOptions,
	type RunStreamEvent,
	streamAgentRun,
} from "@/api/agent";
import { ApprovalActionCard } from "@/components/agent/ApprovalActionCard";
import { usePermission } from "@/hooks/use-permission";
import { useI18n } from "@/i18n";
import { ChatMarkdown } from "@/pages/ai-chat/components/ChatMarkdown";
import type { FlowChannel, ReliefNodeId, ReliefNodeItem } from "../types";

interface DockToolStep {
	id: string;
	toolName: string;
	status: "running" | "done" | "blocked" | "waiting_approval";
}

interface DockTurn {
	id: string;
	runId?: number;
	role: "user" | "assistant";
	content: string;
	reasoning: string;
	toolSteps: DockToolStep[];
	approvals: AgentApproval[];
	guardrailNotes: { id: string; text: string }[];
	usage?: { total_tokens: number; duration_ms?: number };
	status?: "streaming" | "waiting_approval" | "done" | "error";
}

interface StageChatDockProps {
	focusedNode: ReliefNodeItem | null;
	isZeroState: boolean;
	telemetryConnected: boolean;
	pendingApprovals: number;
	onClearFocus: () => void;
	onPulse: (nodeId: ReliefNodeId, channel: FlowChannel) => void;
	onOpenTrace: (runId: number) => void;
	onOpenApprovals: () => void;
}

/**
 * 3D 沙盘底部居中悬浮 AI 对话胶囊与可展开玻璃面板：
 * - 收起态：单行胶囊（智能体选择 + 输入直发 + 实时态 + 待审批角标 + 展开开关）
 * - 展开态：向上滑出多轮流式对话，支持工具/思考链折叠、内联高危审批、单轮 Trace 钻取及 3D 沙盘脉冲联动
 */
export function StageChatDock({
	focusedNode,
	isZeroState,
	telemetryConnected,
	pendingApprovals,
	onClearFocus,
	onPulse,
	onOpenTrace,
	onOpenApprovals,
}: StageChatDockProps) {
	const { t } = useI18n();
	const { hasAnyPermission } = usePermission();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const canViewAgentOptions = hasAnyPermission([
		"agent:workspace:list",
		"agent:chat:use",
		"agent:traces:list",
		"agent:evals:list",
	]);

	const [expanded, setExpanded] = useState(false);
	const [selectedAgentId, setSelectedAgentId] = useState<number>(0);
	const [input, setInput] = useState("");
	const [turns, setTurns] = useState<DockTurn[]>([]);
	const [isStreaming, setIsStreaming] = useState(false);
	const [activeRunId, setActiveRunId] = useState<number | null>(null);

	const abortRef = useRef<AbortController | null>(null);
	const scrollRef = useRef<HTMLDivElement | null>(null);

	const { data: agents = [] } = useQuery({
		queryKey: ["agentOptions"],
		queryFn: getAgentOptions,
		enabled: canViewAgentOptions,
	});

	useEffect(() => {
		if (agents.length > 0 && (!selectedAgentId || !agents.some((a) => a.id === selectedAgentId))) {
			setSelectedAgentId(agents[0].id);
		}
	}, [agents, selectedAgentId]);

	const currentAgent = useMemo(
		() => agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? null,
		[agents, selectedAgentId],
	);

	const scrollToBottom = () => {
		window.requestAnimationFrame(() => {
			if (scrollRef.current) {
				scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
			}
		});
	};

	const handleStop = async () => {
		abortRef.current?.abort();
		if (activeRunId) {
			try {
				await cancelAgentRun(activeRunId);
			} catch {
				// 忽略取消竞态
			}
		}
		setIsStreaming(false);
		setActiveRunId(null);
	};

	const handleSend = async (overrideText?: string) => {
		const trimmed = (overrideText ?? input).trim();
		if (!trimmed || isStreaming) return;
		if (!currentAgent) {
			toast.error(t("dashboard.relief.chat.noAgentToast"));
			setExpanded(true);
			return;
		}

		setExpanded(true);
		const history: AgentChatMessage[] = turns
			.filter((turn) => turn.content.trim() !== "")
			.map((turn) => ({ role: turn.role, content: turn.content }));

		const userTurn: DockTurn = {
			id: `du-${Date.now()}`,
			role: "user",
			content: trimmed,
			reasoning: "",
			toolSteps: [],
			approvals: [],
			guardrailNotes: [],
		};
		const assistantTurnId = `da-${Date.now() + 1}`;
		const assistantTurn: DockTurn = {
			id: assistantTurnId,
			role: "assistant",
			content: "",
			reasoning: "",
			toolSteps: [],
			approvals: [],
			guardrailNotes: [],
			status: "streaming",
		};

		setTurns((prev) => [...prev, userTurn, assistantTurn]);
		if (overrideText === undefined) {
			setInput("");
		}
		setIsStreaming(true);
		scrollToBottom();

		const controller = new AbortController();
		abortRef.current = controller;

		const mutateAssistant = (updater: (turn: DockTurn) => DockTurn) => {
			setTurns((prev) => prev.map((item) => (item.id === assistantTurnId ? updater(item) : item)));
			scrollToBottom();
		};

		const onEvent = (evt: RunStreamEvent) => {
			if (evt.run_id) {
				setActiveRunId(evt.run_id);
				mutateAssistant((turn) => (turn.runId === evt.run_id ? turn : { ...turn, runId: evt.run_id }));
			}

			switch (evt.type) {
				case "run_started":
					onPulse("core", "agent");
					break;
				case "step_started":
					onPulse("agent", "agent");
					break;
				case "reasoning":
					mutateAssistant((turn) => ({
						...turn,
						reasoning: turn.reasoning + (evt.content ?? ""),
						status: "streaming",
					}));
					break;
				case "token":
					mutateAssistant((turn) => ({
						...turn,
						content: turn.content + (evt.content ?? ""),
						status: "streaming",
					}));
					break;
				case "tool_call":
					onPulse("tools", "tool");
					mutateAssistant((turn) => ({
						...turn,
						toolSteps: [
							...turn.toolSteps,
							{
								id: evt.tool_call_id || `${evt.tool_name}-${turn.toolSteps.length}`,
								toolName: evt.tool_name || "tool",
								status: "running",
							},
						],
					}));
					break;
				case "tool_result":
					mutateAssistant((turn) => {
						const fallbackIdx = turn.toolSteps.findLastIndex(
							(s) => s.toolName === evt.tool_name && s.status === "running",
						);
						return {
							...turn,
							toolSteps: turn.toolSteps.map((s, idx) => {
								const matched = evt.tool_call_id ? s.id === evt.tool_call_id : idx === fallbackIdx;
								return matched ? { ...s, status: "done" } : s;
							}),
						};
					});
					break;
				case "guardrail":
					onPulse("guard", evt.status === "blocked" ? "error" : "event");
					mutateAssistant((turn) => ({
						...turn,
						guardrailNotes: evt.reason
							? [...turn.guardrailNotes, { id: `dg-${Date.now()}-${turn.guardrailNotes.length}`, text: evt.reason }]
							: turn.guardrailNotes,
					}));
					break;
				case "approval_required":
					onPulse("guard", "error");
					queryClient.invalidateQueries({ queryKey: ["agentPendingApprovals"] });
					mutateAssistant((turn) => ({
						...turn,
						status: "waiting_approval",
						approvals: evt.approval ? [...turn.approvals, evt.approval] : turn.approvals,
						toolSteps: turn.toolSteps.map((s) =>
							s.toolName === evt.tool_name && s.status === "running" ? { ...s, status: "waiting_approval" } : s,
						),
					}));
					break;
				case "approval_resolved":
					onPulse("guard", "event");
					queryClient.invalidateQueries({ queryKey: ["agentPendingApprovals"] });
					mutateAssistant((turn) => ({
						...turn,
						status: "streaming",
						approvals: turn.approvals.map((ap) =>
							(evt.approval_id ? ap.id === evt.approval_id : ap.status === "pending")
								? { ...ap, status: (evt.status as AgentApproval["status"]) || ap.status }
								: ap,
						),
					}));
					break;
				case "completed":
					onPulse("audit", "event");
					mutateAssistant((turn) => ({
						...turn,
						content: evt.content || turn.content,
						status: "done",
						usage: {
							total_tokens: evt.usage?.total_tokens ?? 0,
							duration_ms: evt.duration_ms,
						},
					}));
					queryClient.invalidateQueries({ queryKey: ["agentDashboardSummary"] });
					break;
				case "error":
					onPulse("guard", "error");
					mutateAssistant((turn) => ({
						...turn,
						status: "error",
						guardrailNotes: evt.reason
							? [...turn.guardrailNotes, { id: `de-${Date.now()}-${turn.guardrailNotes.length}`, text: evt.reason }]
							: turn.guardrailNotes,
					}));
					break;
			}
		};

		try {
			await streamAgentRun({ agent_id: currentAgent.id, input: trimmed, history }, onEvent, controller.signal);
			mutateAssistant((turn) => (turn.status === "streaming" ? { ...turn, status: "done" } : turn));
		} catch (err) {
			if (err instanceof Error && err.name === "AbortError") {
				mutateAssistant((turn) => (turn.status === "streaming" ? { ...turn, status: "done" } : turn));
			} else if (err instanceof Error) {
				toast.error(err.message);
				mutateAssistant((turn) => ({
					...turn,
					status: "error",
					guardrailNotes: [...turn.guardrailNotes, { id: `derr-${Date.now()}`, text: err.message }],
				}));
			}
		} finally {
			setIsStreaming(false);
			setActiveRunId(null);
			abortRef.current = null;
			queryClient.invalidateQueries({ queryKey: ["agentDashboardSummary"] });
			queryClient.invalidateQueries({ queryKey: ["agentPendingApprovals"] });
		}
	};

	const quickPrompts = [t("dashboard.relief.chat.quickPrompt1"), t("dashboard.relief.chat.quickPrompt2")];

	return (
		<div className="pointer-events-auto flex flex-col items-center gap-2 w-full max-w-[460px]">
			{/* 展开态悬浮玻璃对话面板 */}
			{expanded ? (
				<div
					data-zev-surface="card"
					className="zev-squircle w-full rounded-[var(--ui-radius-popover)] bg-[var(--color-surface-glass-strong)] backdrop-blur-xl border-[length:var(--ui-border-width)] border-[var(--color-line-strong)] shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-panel)] overflow-hidden flex flex-col"
				>
					<div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-border/65">
						<div className="flex items-center gap-2 min-w-0">
							<Sparkles className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
							<span className="text-[12px] font-semibold text-foreground truncate">
								{currentAgent ? currentAgent.name : t("dashboard.relief.chat.title")}
							</span>
							{currentAgent ? (
								<span className="hidden sm:inline font-[family-name:var(--font-data)] text-[10.5px] text-muted-foreground truncate">
									{currentAgent.model}
								</span>
							) : null}
						</div>
						<div className="flex items-center gap-1 shrink-0">
							{turns.length > 0 && !isStreaming ? (
								<Button
									type="button"
									variant="ghost"
									size="icon"
									className="h-6 w-6 text-muted-foreground hover:text-foreground"
									title={t("dashboard.relief.chat.clear")}
									onClick={() => setTurns([])}
								>
									<Trash2 className="h-3 w-3" />
								</Button>
							) : null}
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-6 w-6 text-muted-foreground hover:text-foreground"
								title={t("dashboard.relief.chat.openFullChat")}
								onClick={() =>
									navigate({ to: (currentAgent ? `/ai-chat?agentId=${currentAgent.id}` : "/ai-chat") as never })
								}
							>
								<ExternalLink className="h-3 w-3" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-6 w-6 text-muted-foreground hover:text-foreground"
								title={t("dashboard.relief.chat.collapse")}
								onClick={() => setExpanded(false)}
							>
								<ChevronDown className="h-3.5 w-3.5" />
							</Button>
						</div>
					</div>

					<div ref={scrollRef} className="max-h-[260px] xl:max-h-[320px] overflow-y-auto px-3.5 py-3 space-y-3">
						{agents.length === 0 ? (
							<div className="py-5 text-center space-y-2">
								<p className="text-xs text-muted-foreground">{t("dashboard.relief.chat.noAgentDesc")}</p>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 text-xs"
									onClick={() => navigate({ to: "/agent/workspace" as never })}
								>
									{t("dashboard.relief.gotoWorkspace")}
								</Button>
							</div>
						) : turns.length === 0 ? (
							<div className="py-2 space-y-2.5">
								<p className="text-[11.5px] text-muted-foreground">{t("dashboard.relief.chat.emptyHint")}</p>
								<div className="flex flex-wrap gap-1.5">
									{quickPrompts.map((prompt) => (
										<button
											key={prompt}
											type="button"
											onClick={() => void handleSend(prompt)}
											className="rounded-lg border border-border/80 bg-background/60 px-2.5 py-1 text-[11px] text-foreground hover:bg-accent/65 cursor-pointer transition-colors text-left"
										>
											{prompt}
										</button>
									))}
								</div>
							</div>
						) : (
							turns.map((turn) => (
								<div
									key={turn.id}
									className={cn("flex flex-col gap-1.5", turn.role === "user" ? "items-end" : "items-start")}
								>
									{turn.role === "user" ? (
										<div className="max-w-[88%] rounded-[12px] bg-primary px-3 py-1.5 text-[12px] text-primary-foreground whitespace-pre-wrap">
											{turn.content}
										</div>
									) : (
										<div className="w-full space-y-1.5">
											{turn.toolSteps.length > 0 ? (
												<div className="flex flex-wrap gap-1">
													{turn.toolSteps.map((step) => (
														<Badge
															key={step.id}
															variant="outline"
															className="h-5 gap-1 font-mono text-[10px] font-normal text-muted-foreground"
														>
															<Wrench className={cn("h-2.5 w-2.5", step.status === "running" && "animate-spin")} />
															<span>{step.toolName}</span>
														</Badge>
													))}
												</div>
											) : null}

											{turn.approvals.map((ap) => (
												<ApprovalActionCard
													key={ap.id}
													approval={ap}
													onDecided={(updated) => {
														setTurns((prev) =>
															prev.map((item) =>
																item.id === turn.id
																	? {
																			...item,
																			approvals: item.approvals.map((a) => (a.id === updated.id ? updated : a)),
																		}
																	: item,
															),
														);
													}}
												/>
											))}

											{turn.guardrailNotes.map((note) => (
												<div
													key={note.id}
													className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-1 text-[11px] text-destructive"
												>
													{note.text}
												</div>
											))}

											{turn.content ? (
												<div className="rounded-[12px] border border-border/65 bg-background/55 px-3 py-2 text-[12px] text-foreground">
													<ChatMarkdown content={turn.content} />
												</div>
											) : turn.status === "streaming" ? (
												<div className="text-[11px] text-muted-foreground animate-pulse px-1">
													{t("dashboard.relief.chat.thinking")}
												</div>
											) : null}

											{turn.status !== "streaming" && (turn.runId || turn.usage) ? (
												<div className="flex items-center justify-between gap-2 px-0.5 text-[10.5px] text-muted-foreground">
													{turn.runId ? (
														<button
															type="button"
															onClick={() => onOpenTrace(turn.runId as number)}
															className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
														>
															<Activity className="h-3 w-3" />
															<span>{t("aiChat.viewTrace")}</span>
														</button>
													) : (
														<span />
													)}
													{turn.usage ? (
														<span className="font-[family-name:var(--font-data)] tabular-nums">
															{turn.usage.total_tokens} tok
															{turn.usage.duration_ms ? ` · ${turn.usage.duration_ms}ms` : ""}
														</span>
													) : null}
												</div>
											) : null}
										</div>
									)}
								</div>
							))
						)}
					</div>
				</div>
			) : null}

			{/* 节点聚焦微标签（当选中 3D 节点且面板收起时展示） */}
			{focusedNode && !expanded ? (
				<div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface-glass-strong)] backdrop-blur-lg border border-border px-3 py-1 text-[11px] text-[var(--color-ink-secondary)] shadow-[var(--shadow-soft)]">
					<span>
						{t("dashboard.relief.stageFocused", {
							name: t(focusedNode.nameKey),
							role: t(focusedNode.roleKey),
							metric: isZeroState ? t("dashboard.relief.nodeStandby") : focusedNode.metricText,
						})}
					</span>
					<button
						type="button"
						onClick={onClearFocus}
						className="rounded-full p-0.5 hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer"
						aria-label={t("dashboard.relief.clearFocus")}
					>
						<X className="h-3 w-3" />
					</button>
				</div>
			) : null}

			{/* 底部单行胶囊控制台 */}
			<div className="w-full flex items-center gap-1.5 rounded-full bg-[var(--color-surface-glass-strong)] backdrop-blur-xl border border-[var(--color-line-strong)] px-2.5 py-1.5 shadow-[inset_0_1px_0_var(--color-glint),var(--shadow-panel)]">
				<Select
					value={currentAgent ? String(currentAgent.id) : ""}
					onValueChange={(v) => setSelectedAgentId(Number(v))}
					disabled={isStreaming || agents.length === 0}
				>
					<SelectTrigger className="h-7 w-auto max-w-[126px] border-0 bg-accent/60 rounded-full px-2.5 text-[11.5px] font-medium shadow-none focus:ring-0">
						<Bot className="mr-1 h-3 w-3 shrink-0 text-muted-foreground" />
						<SelectValue placeholder={t("dashboard.relief.chat.agentPlaceholder")} />
					</SelectTrigger>
					<SelectContent>
						{agents.map((a) => (
							<SelectItem key={a.id} value={String(a.id)} className="text-xs">
								{a.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<input
					type="text"
					value={input}
					onChange={(e) => setInput(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && !e.shiftKey) {
							e.preventDefault();
							void handleSend();
						}
					}}
					placeholder={t("dashboard.relief.chat.inputPlaceholder")}
					className="flex-1 min-w-0 bg-transparent px-1.5 text-[12px] text-foreground placeholder:text-muted-foreground focus:outline-none"
				/>

				{pendingApprovals > 0 ? (
					<button
						type="button"
						onClick={onOpenApprovals}
						title={t("dashboard.relief.pendingApprovalsBanner", { count: pendingApprovals })}
						className="inline-flex items-center gap-1 rounded-full bg-[var(--color-morandi-clay-soft)] px-2 py-1 text-[10.5px] font-semibold text-[var(--color-morandi-clay)] cursor-pointer shrink-0"
					>
						<ShieldAlert className="h-3 w-3" />
						<span className="tabular-nums">{pendingApprovals}</span>
					</button>
				) : null}

				<span
					title={telemetryConnected ? t("dashboard.relief.sseLiveMeta") : t("dashboard.relief.liveMeta")}
					className={cn(
						"h-2 w-2 rounded-full shrink-0",
						telemetryConnected ? "bg-[var(--color-morandi-sage)]" : "bg-muted-foreground/40",
					)}
				/>

				{isStreaming ? (
					<Button
						type="button"
						size="icon"
						variant="destructive"
						className="h-7 w-7 rounded-full shrink-0"
						onClick={() => void handleStop()}
						title={t("aiChat.stop")}
					>
						<Square className="h-3 w-3" />
					</Button>
				) : (
					<Button
						type="button"
						size="icon"
						className="h-7 w-7 rounded-full shrink-0"
						disabled={!input.trim() || !currentAgent}
						onClick={() => void handleSend()}
						title={t("aiChat.send")}
					>
						<Send className="h-3 w-3" />
					</Button>
				)}

				<Button
					type="button"
					size="icon"
					variant="ghost"
					className="h-7 w-7 rounded-full shrink-0 text-muted-foreground hover:text-foreground"
					onClick={() => setExpanded((prev) => !prev)}
					title={expanded ? t("dashboard.relief.chat.collapse") : t("dashboard.relief.chat.expand")}
				>
					{expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
				</Button>
			</div>
		</div>
	);
}
