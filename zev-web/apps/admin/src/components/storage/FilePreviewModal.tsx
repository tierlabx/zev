import Modal from "@zev/ui/components/animate/overlay/modal";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { ChevronLeft, ChevronRight, Download, ExternalLink, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getFileAccessUrl, type StorageFileItem } from "@/api/storage";
import { useI18n } from "@/i18n";
import { formatBytes, getCategoryIcon, isMarkdownFile, isPdfFile, isTextPreviewable, triggerDownload } from "./format";

interface FilePreviewModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	file: StorageFileItem | null;
	files?: StorageFileItem[];
	onSelectFile?: (file: StorageFileItem) => void;
}

const MAX_TEXT_PREVIEW_BYTES = 2 * 1024 * 1024;

export function FilePreviewModal({ open, onOpenChange, file, files = [], onSelectFile }: FilePreviewModalProps) {
	const { t } = useI18n();
	const [zoom, setZoom] = useState(1);
	const [rotate, setRotate] = useState(0);
	const [signedUrl, setSignedUrl] = useState("");
	const [textContent, setTextContent] = useState<string | null>(null);
	const [textLoading, setTextLoading] = useState(false);

	const currentIndex = file ? files.findIndex((item) => item.id === file.id) : -1;
	const hasPrev = currentIndex > 0;
	const hasNext = currentIndex >= 0 && currentIndex < files.length - 1;

	const goPrev = useCallback(() => {
		if (hasPrev && onSelectFile) {
			onSelectFile(files[currentIndex - 1]);
		}
	}, [currentIndex, files, hasPrev, onSelectFile]);

	const goNext = useCallback(() => {
		if (hasNext && onSelectFile) {
			onSelectFile(files[currentIndex + 1]);
		}
	}, [currentIndex, files, hasNext, onSelectFile]);

	useEffect(() => {
		if (!open || !file) return;
		setZoom(1);
		setRotate(0);
		setTextContent(null);

		let cancelled = false;
		const load = async () => {
			let url = file.preview_url;
			if (!url) {
				try {
					const res = await getFileAccessUrl(file.id, false);
					url = res.url;
				} catch {
					url = "";
				}
			}
			if (cancelled) return;
			setSignedUrl(url);

			if (url && isTextPreviewable(file) && file.size <= MAX_TEXT_PREVIEW_BYTES) {
				setTextLoading(true);
				try {
					const resp = await fetch(url);
					const txt = await resp.text();
					if (!cancelled) {
						setTextContent(txt);
					}
				} catch {
					if (!cancelled) {
						setTextContent(null);
					}
				} finally {
					if (!cancelled) {
						setTextLoading(false);
					}
				}
			}
		};
		void load();

		return () => {
			cancelled = true;
		};
	}, [open, file]);

	useEffect(() => {
		if (!open) return;
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === "ArrowLeft") goPrev();
			if (e.key === "ArrowRight") goNext();
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, [open, goNext, goPrev]);

	const handleDownload = async () => {
		if (!file) return;
		if (file.download_url) {
			triggerDownload(file.download_url, file.name);
			return;
		}
		const res = await getFileAccessUrl(file.id, true);
		triggerDownload(res.url, file.name);
	};

	if (!file) return null;
	const FallbackIcon = getCategoryIcon(file.category);

	return (
		<Modal
			isOpen={open}
			onClose={() => onOpenChange(false)}
			className="max-w-5xl p-0 overflow-hidden flex flex-col max-h-[90vh]"
		>
			<div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/30 shrink-0">
				<div className="flex items-center gap-2 min-w-0">
					<span className="text-sm font-medium text-foreground truncate" title={file.name}>
						{file.name}
					</span>
					<Badge variant="outline" className="text-[11px] tabular-nums shrink-0">
						{formatBytes(file.size)}
					</Badge>
					<Badge variant="secondary" className="text-[11px] shrink-0">
						{file.config_name || file.driver}
					</Badge>
				</div>
				<div className="flex items-center gap-1 shrink-0">
					{file.category === "image" ? (
						<>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-8 w-8"
								title={t("storage.preview.zoomOut")}
								onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))}
							>
								<ZoomOut className="h-4 w-4" />
							</Button>
							<span className="text-xs tabular-nums text-muted-foreground w-11 text-center">
								{Math.round(zoom * 100)}%
							</span>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-8 w-8"
								title={t("storage.preview.zoomIn")}
								onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
							>
								<ZoomIn className="h-4 w-4" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="h-8 w-8"
								title={t("storage.preview.rotate")}
								onClick={() => setRotate((r) => (r + 90) % 360)}
							>
								<RotateCw className="h-4 w-4" />
							</Button>
						</>
					) : null}

					{signedUrl ? (
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="h-8 w-8"
							title={t("storage.preview.openNewTab")}
							onClick={() => window.open(signedUrl, "_blank", "noopener,noreferrer")}
						>
							<ExternalLink className="h-4 w-4" />
						</Button>
					) : null}
					<Button
						type="button"
						variant="ghost"
						size="icon"
						className="h-8 w-8"
						title={t("storage.files.download")}
						onClick={() => void handleDownload()}
					>
						<Download className="h-4 w-4" />
					</Button>
					<Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => onOpenChange(false)}>
						<X className="h-4 w-4" />
					</Button>
				</div>
			</div>

			<div className="relative flex-1 min-h-[420px] max-h-[75vh] overflow-auto flex items-center justify-center bg-muted/20 p-4">
				{hasPrev ? (
					<Button
						type="button"
						variant="secondary"
						size="icon"
						className="absolute left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full shadow-md"
						title={t("storage.preview.prev")}
						onClick={goPrev}
					>
						<ChevronLeft className="h-5 w-5" />
					</Button>
				) : null}
				{hasNext ? (
					<Button
						type="button"
						variant="secondary"
						size="icon"
						className="absolute right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full shadow-md"
						title={t("storage.preview.next")}
						onClick={goNext}
					>
						<ChevronRight className="h-5 w-5" />
					</Button>
				) : null}

				{file.category === "image" && signedUrl ? (
					<img
						src={signedUrl}
						alt={file.name}
						className="max-h-[68vh] max-w-full object-contain transition-transform duration-200 select-none rounded"
						style={{ transform: `scale(${zoom}) rotate(${rotate}deg)` }}
					/>
				) : file.category === "video" && signedUrl ? (
					<video
						key={file.id}
						src={signedUrl}
						controls
						className="max-h-[68vh] max-w-full rounded-lg bg-black shadow-lg"
					>
						<track kind="captions" />
					</video>
				) : file.category === "audio" && signedUrl ? (
					<div className="w-full max-w-md rounded-xl border border-border bg-card p-6 space-y-4 text-center">
						<FallbackIcon className="h-12 w-12 mx-auto text-muted-foreground" />
						<div className="text-sm font-medium truncate">{file.name}</div>
						<audio key={file.id} src={signedUrl} controls className="w-full">
							<track kind="captions" />
						</audio>
					</div>
				) : isPdfFile(file) && signedUrl ? (
					<iframe
						title={file.name}
						src={signedUrl}
						className="w-full h-[68vh] rounded-lg border border-border bg-white"
					/>
				) : isTextPreviewable(file) ? (
					file.size > MAX_TEXT_PREVIEW_BYTES ? (
						<div className="text-center space-y-3 max-w-sm">
							<FallbackIcon className="h-12 w-12 mx-auto text-muted-foreground" />
							<p className="text-sm text-muted-foreground">{t("storage.preview.tooLargeText")}</p>
							<Button type="button" onClick={() => void handleDownload()}>
								<Download className="h-4 w-4 mr-1.5" />
								{t("storage.files.download")}
							</Button>
						</div>
					) : textLoading ? (
						<div className="text-sm text-muted-foreground">{t("common.loading")}</div>
					) : textContent !== null ? (
						isMarkdownFile(file) ? (
							<div className="w-full h-full max-h-[68vh] overflow-auto rounded-lg border border-border bg-card p-6 prose prose-sm dark:prose-invert max-w-none">
								<ReactMarkdown remarkPlugins={[remarkGfm]}>{textContent}</ReactMarkdown>
							</div>
						) : (
							<pre className="w-full h-full max-h-[68vh] overflow-auto rounded-lg border border-border bg-card p-4 text-xs font-mono leading-relaxed text-foreground whitespace-pre-wrap break-all">
								{textContent}
							</pre>
						)
					) : (
						<div className="text-sm text-muted-foreground">{t("storage.preview.unsupported")}</div>
					)
				) : (
					<div className="text-center space-y-3 max-w-sm">
						<FallbackIcon className="h-14 w-14 mx-auto text-muted-foreground" />
						<div className="text-sm font-medium">{file.name}</div>
						<p className="text-xs text-muted-foreground">{t("storage.preview.unsupported")}</p>
						<Button type="button" onClick={() => void handleDownload()}>
							<Download className="h-4 w-4 mr-1.5" />
							{t("storage.files.download")}
						</Button>
					</div>
				)}
			</div>
		</Modal>
	);
}
