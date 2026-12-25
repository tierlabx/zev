import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import {
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Pause,
	Play,
	RotateCcw,
	Trash2,
	UploadCloud,
	X,
	Zap,
} from "lucide-react";
import { SemanticOrbitSpinner, TidalProgress } from "@/components/ui-moments";
import { useI18n } from "@/i18n";
import { formatBytes } from "./format";
import { useUploadStore } from "./upload-store";

export function UploadFloatingTray() {
	const { t } = useI18n();
	const tasks = useUploadStore((s) => s.tasks);
	const minimized = useUploadStore((s) => s.minimized);
	const setMinimized = useUploadStore((s) => s.setMinimized);
	const pauseTask = useUploadStore((s) => s.pauseTask);
	const resumeTask = useUploadStore((s) => s.resumeTask);
	const retryTask = useUploadStore((s) => s.retryTask);
	const cancelTask = useUploadStore((s) => s.cancelTask);
	const clearCompleted = useUploadStore((s) => s.clearCompleted);

	if (tasks.length === 0) return null;

	const activeCount = tasks.filter(
		(item) =>
			item.status === "queued" || item.status === "hashing" || item.status === "uploading" || item.status === "merging",
	).length;
	const completedCount = tasks.filter((item) => item.status === "completed").length;
	const totalBytes = tasks.reduce((sum, item) => sum + item.fileSize, 0);
	const uploadedBytes = tasks.reduce((sum, item) => sum + item.uploadedBytes, 0);
	const overallProgress = totalBytes > 0 ? Math.min(100, (uploadedBytes / totalBytes) * 100) : 0;

	return (
		<div className="fixed bottom-4 right-4 z-40 w-[380px] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card/95 backdrop-blur-md shadow-2xl overflow-hidden">
			<div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border bg-muted/40">
				<div className="flex items-center gap-2 min-w-0">
					{activeCount > 0 ? (
						<TidalProgress variant="orb" value={overallProgress} size={22} active />
					) : (
						<UploadCloud className="h-4 w-4 text-foreground shrink-0" />
					)}
					<span className="text-xs font-medium text-foreground truncate">{t("storage.upload.queueTitle")}</span>
					<Badge variant="secondary" className="text-[11px] px-1.5 py-0 tabular-nums">
						{activeCount > 0 ? `${activeCount}/${tasks.length}` : `${completedCount}/${tasks.length}`}
					</Badge>
				</div>
				<div className="flex items-center gap-1">
					{completedCount > 0 ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 px-2 text-[11px] text-muted-foreground"
							onClick={clearCompleted}
						>
							<Trash2 className="h-3 w-3 mr-1" />
							{t("storage.upload.clearDone")}
						</Button>
					) : null}
					<Button
						type="button"
						variant="ghost"
						size="icon"
						className="h-7 w-7"
						title={minimized ? t("storage.upload.expand") : t("storage.upload.minimize")}
						onClick={() => setMinimized(!minimized)}
					>
						{minimized ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
					</Button>
				</div>
			</div>

			{!minimized ? (
				<div className="max-h-72 overflow-y-auto divide-y divide-border/60">
					{tasks.map((task) => {
						const statusText = (() => {
							switch (task.status) {
								case "hashing":
									return t("storage.upload.hashing");
								case "uploading":
									return task.totalParts
										? `${t("storage.upload.partProgress", { done: task.completedParts ?? 0, total: task.totalParts })} · ${formatBytes(task.speedBps)}/s`
										: `${formatBytes(task.speedBps)}/s`;
								case "merging":
									return t("storage.upload.merging");
								case "completed":
									return task.instantMatched ? t("storage.upload.instantSuccess") : t("storage.upload.completed");
								case "paused":
									return t("storage.upload.paused");
								case "failed":
									return task.error || t("storage.upload.failed");
								default:
									return t("storage.upload.uploading");
							}
						})();

						return (
							<div key={task.id} className="px-3.5 py-2.5 space-y-1.5">
								<div className="flex items-center justify-between gap-2">
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-1.5">
											<span className="text-xs font-medium text-foreground truncate" title={task.fileName}>
												{task.fileName}
											</span>
											{task.resumed ? (
												<Badge variant="outline" className="text-[10px] px-1 py-0 shrink-0">
													{t("storage.upload.resumedHint")}
												</Badge>
											) : null}
											{task.instantMatched ? <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" /> : null}
										</div>
										<div className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums mt-0.5">
											<span>
												{formatBytes(task.uploadedBytes)} / {formatBytes(task.fileSize)}
											</span>
											<span className={task.status === "failed" ? "text-destructive truncate" : "truncate"}>
												{statusText}
											</span>
										</div>
									</div>

									<div className="flex items-center gap-0.5 shrink-0">
										{task.status === "uploading" || task.status === "hashing" ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="h-7 w-7"
												title={t("storage.upload.pause")}
												onClick={() => pauseTask(task.id)}
											>
												<Pause className="h-3.5 w-3.5" />
											</Button>
										) : null}
										{task.status === "paused" ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="h-7 w-7"
												title={t("storage.upload.resume")}
												onClick={() => resumeTask(task.id)}
											>
												<Play className="h-3.5 w-3.5" />
											</Button>
										) : null}
										{task.status === "failed" ? (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="h-7 w-7"
												title={t("storage.upload.retry")}
												onClick={() => retryTask(task.id)}
											>
												<RotateCcw className="h-3.5 w-3.5" />
											</Button>
										) : null}
										{task.status === "completed" ? (
											<CheckCircle2 className="h-4 w-4 text-emerald-500 mx-1.5" />
										) : (
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="h-7 w-7 text-muted-foreground hover:text-destructive"
												title={t("storage.upload.cancel")}
												onClick={() => cancelTask(task.id)}
											>
												<X className="h-3.5 w-3.5" />
											</Button>
										)}
									</div>
								</div>

								{task.status === "hashing" || task.status === "merging" ? (
									<div className="flex items-center gap-2 text-[11px] text-muted-foreground">
										<SemanticOrbitSpinner size={13} />
										<span>{statusText}</span>
									</div>
								) : (
									<TidalProgress
										variant="bar"
										value={task.progress}
										active={task.status === "uploading"}
										className="h-1.5"
									/>
								)}
							</div>
						);
					})}
				</div>
			) : null}
		</div>
	);
}
