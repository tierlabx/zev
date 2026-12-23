import {
	AVATAR_COLORS,
	AVATAR_SHAPES,
	type AvatarExpression,
	type AvatarMaterial,
	type AvatarShape,
	type AvatarState,
	type AvatarTransition,
	BotAvatar,
	type BotAvatarHandle,
	BUILTIN_AVATAR_PRESETS,
	isValidAvatarValue,
	parseAvatarSource,
	pickRandomPreset,
	SHAPE_PATHS,
	serializeCustomAvatarUri,
} from "@zev/bot-avatar";
import { Button } from "@zev/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@zev/ui/components/dialog";
import { Input } from "@zev/ui/components/input";
import { Label } from "@zev/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@zev/ui/components/select";
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from "@zev/ui/components/tabs";
import { cn } from "@zev/ui/lib/utils";
import { Check, Dices, Loader2, Sparkles, Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { uploadUserAvatar } from "@/api/system/user";
import { useI18n } from "@/i18n";

export interface AvatarStudioDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	value?: string;
	/** 当用户确认新头像时返回持久化 URI（zev-avatar://... 或已上传的 /api/system/avatar/...） */
	onConfirm: (avatarUri: string) => void;
	/** 是否允许上传转换 2.5D（例如登录前未鉴权注册页可关闭服务端上传） */
	allowUpload?: boolean;
}

type StudioTab = "presets" | "custom" | "upload";
type PresetFilter = "all" | "plush" | "flat";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

const EXPRESSION_OPTIONS: AvatarExpression[] = [
	"neutral",
	"curious",
	"happy",
	"wink",
	"sleepy",
	"focused",
	"angry",
	"surprised",
];

const STATE_OPTIONS: AvatarState[] = [
	"idle",
	"thinking",
	"wink",
	"wide",
	"alert",
	"notify",
	"exclaim",
	"sleep",
	"egg",
	"hexagon",
	"play",
	"orbit",
	"burst",
	"comet",
	"swirl",
];

async function renderCroppedAvatarBlob(
	imageUrl: string,
	zoom: number,
	offsetX: number,
	offsetY: number,
): Promise<{ blob: Blob; ext: "webp" | "png" }> {
	const img = new Image();
	img.crossOrigin = "anonymous";
	await new Promise<void>((resolve, reject) => {
		img.onload = () => resolve();
		img.onerror = () => reject(new Error("Image load failed"));
		img.src = imageUrl;
	});

	const size = 512;
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas unavailable");

	const iw = img.naturalWidth || img.width || size;
	const ih = img.naturalHeight || img.height || size;
	const baseScale = Math.max(size / iw, size / ih);
	const drawW = iw * baseScale * zoom;
	const drawH = ih * baseScale * zoom;
	const dx = (size - drawW) / 2 + (offsetX / 100) * size * 0.45;
	const dy = (size - drawH) / 2 + (offsetY / 100) * size * 0.45;

	ctx.clearRect(0, 0, size, size);
	ctx.drawImage(img, dx, dy, drawW, drawH);

	const toBlob = (type: string, quality?: number) =>
		new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

	const webp = await toBlob("image/webp", 0.9);
	if (webp && webp.type === "image/webp") {
		return { blob: webp, ext: "webp" };
	}
	const png = await toBlob("image/png");
	if (!png) throw new Error("Encode image failed");
	return { blob: png, ext: "png" };
}

export function AvatarStudioDialog({
	open,
	onOpenChange,
	value = "",
	onConfirm,
	allowUpload = true,
}: AvatarStudioDialogProps) {
	const { locale, t } = useI18n();
	const isEn = locale.startsWith("en");

	const [tab, setTab] = useState<StudioTab>("presets");
	const [presetFilter, setPresetFilter] = useState<PresetFilter>("all");
	const [selectedPresetUri, setSelectedPresetUri] = useState<string>("");

	// 自由定制状态
	const [customShape, setCustomShape] = useState<AvatarShape>("squircle");
	const [customMaterial, setCustomMaterial] = useState<AvatarMaterial>("plush");
	const [customColor, setCustomColor] = useState("#7F7796");
	const [customExpr, setCustomExpr] = useState<AvatarExpression>("curious");
	const [customState, setCustomState] = useState<AvatarState>("idle");
	const [customTransition, setCustomTransition] = useState<AvatarTransition>("flip");
	const [followCursor, setFollowCursor] = useState(true);
	const customPreviewRef = useRef<BotAvatarHandle>(null);

	// 上传转换 2.5D 状态
	const fileInputRef = useRef<HTMLInputElement>(null);
	const uploadPreviewRef = useRef<BotAvatarHandle>(null);
	const [localFileUrl, setLocalFileUrl] = useState<string | null>(null);
	const [zoom, setZoom] = useState(1.08);
	const [offsetX, setOffsetX] = useState(0);
	const [offsetY, setOffsetY] = useState(0);
	const [depth, setDepth] = useState(0.36);
	const [focusY, setFocusY] = useState(0.46);
	const [isUploading, setIsUploading] = useState(false);

	// 释放临时 ObjectURL
	useEffect(() => {
		return () => {
			if (localFileUrl) URL.revokeObjectURL(localFileUrl);
		};
	}, [localFileUrl]);

	// 打开时同步当前头像状态
	useEffect(() => {
		if (!open) return;
		const parsed = parseAvatarSource(value);
		if (parsed.kind === "preset") {
			setTab("presets");
			setSelectedPresetUri(value);
			setCustomShape(parsed.spec.shape);
			setCustomMaterial(parsed.spec.material);
			setCustomColor(parsed.spec.color);
			setCustomExpr(parsed.spec.expression ?? "neutral");
			setCustomState(parsed.spec.state ?? "idle");
		} else if (parsed.kind === "custom") {
			setTab("custom");
			setCustomShape(parsed.spec.shape);
			setCustomMaterial(parsed.spec.material);
			setCustomColor(parsed.spec.color);
			setCustomExpr(parsed.spec.expression ?? "neutral");
			setCustomState(parsed.spec.state ?? "idle");
		} else if (parsed.kind === "image" && allowUpload) {
			setTab("presets");
			setDepth(parsed.depth ?? 0.36);
			setFocusY(parsed.focusY ?? 0.46);
		} else {
			setTab("presets");
			setSelectedPresetUri(BUILTIN_AVATAR_PRESETS[0]?.uri ?? "");
		}
	}, [open, value, allowUpload]);

	const filteredPresets = BUILTIN_AVATAR_PRESETS.filter((item) =>
		presetFilter === "all" ? true : item.material === presetFilter,
	);

	const handleRandomPick = () => {
		const picked = pickRandomPreset(selectedPresetUri);
		setSelectedPresetUri(picked.uri);
		setCustomShape(picked.shape);
		setCustomMaterial(picked.material);
		setCustomColor(picked.color);
		setCustomExpr(picked.expression ?? "neutral");
		setCustomState(picked.state ?? "idle");
	};

	const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		if (!ALLOWED_TYPES.has(file.type)) {
			toast.error(t("avatarStudio.invalidFileType"));
			return;
		}
		if (file.size > MAX_FILE_SIZE) {
			toast.error(t("avatarStudio.fileTooLarge"));
			return;
		}
		if (localFileUrl) URL.revokeObjectURL(localFileUrl);
		setLocalFileUrl(URL.createObjectURL(file));
		setZoom(1.08);
		setOffsetX(0);
		setOffsetY(0);
	};

	const handleConfirm = async () => {
		if (tab === "presets") {
			const uri = selectedPresetUri || BUILTIN_AVATAR_PRESETS[0]?.uri || "";
			if (uri) onConfirm(uri);
			onOpenChange(false);
			return;
		}

		if (tab === "custom") {
			const uri = serializeCustomAvatarUri({
				shape: customShape,
				material: customMaterial,
				color: customColor,
				expression: customExpr,
				state: customState,
			});
			onConfirm(uri);
			onOpenChange(false);
			return;
		}

		// 上传转换 2.5D
		if (!localFileUrl) {
			toast.error(t("avatarStudio.pleaseSelectImage"));
			return;
		}
		setIsUploading(true);
		try {
			const { blob, ext } = await renderCroppedAvatarBlob(localFileUrl, zoom, offsetX, offsetY);
			const res = await uploadUserAvatar(blob, `avatar.${ext}`);
			const finalUrl = `${res.url}?depth=${depth.toFixed(2)}&fy=${focusY.toFixed(2)}`;
			onConfirm(finalUrl);
			toast.success(t("avatarStudio.uploadSuccess"));
			onOpenChange(false);
		} catch (err) {
			const msg = err instanceof Error ? err.message : t("avatarStudio.uploadFailed");
			toast.error(msg || t("avatarStudio.uploadFailed"));
		} finally {
			setIsUploading(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex max-h-[90vh] w-[calc(100vw-2rem)] sm:max-w-[920px] flex-col gap-4 overflow-hidden">
				<DialogHeader className="shrink-0">
					<DialogTitle className="flex items-center gap-2">
						<Sparkles className="h-4 w-4 text-muted-foreground" />
						{t("avatarStudio.title")}
					</DialogTitle>
					<DialogDescription>{t("avatarStudio.description")}</DialogDescription>
				</DialogHeader>

				<Tabs value={tab} onValueChange={(v) => setTab(v as StudioTab)} className="flex min-h-0 flex-1 flex-col gap-4">
					<div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
						<TabsList>
							<TabsTrigger value="presets">{t("avatarStudio.tabPresets")}</TabsTrigger>
							<TabsTrigger value="custom">{t("avatarStudio.tabCustom")}</TabsTrigger>
							{allowUpload ? <TabsTrigger value="upload">{t("avatarStudio.tabUpload")}</TabsTrigger> : null}
						</TabsList>

						{tab === "presets" ? (
							<div className="flex items-center gap-2">
								<div className="flex overflow-hidden rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
									{(["all", "plush", "flat"] as const).map((key) => (
										<button
											key={key}
											type="button"
											onClick={() => setPresetFilter(key)}
											className={cn(
												"cursor-pointer rounded-md px-2.5 py-1 transition-colors",
												presetFilter === key
													? "bg-background text-foreground shadow-xs font-medium"
													: "text-muted-foreground hover:text-foreground",
											)}
										>
											{t(`avatarStudio.filter_${key}` as const)}
										</button>
									))}
								</div>
								<Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={handleRandomPick}>
									<Dices className="h-3.5 w-3.5" />
									{t("avatarStudio.randomPick")}
								</Button>
							</div>
						) : null}
					</div>

					<div className="min-h-0 flex-1 overflow-y-auto pr-1">
						<TabsContents>
							{/* Tab 1: 16 个精选形象 */}
							<TabsContent value="presets" className="mt-0">
								<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
									{filteredPresets.map((preset) => {
										const isSelected = selectedPresetUri === preset.uri;
										return (
											<button
												key={preset.id}
												type="button"
												data-bot-zone
												onClick={() => setSelectedPresetUri(preset.uri)}
												className={cn(
													"relative flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)]",
													isSelected
														? "border-primary bg-accent/60"
														: "border-border bg-card hover:border-[var(--color-line-strong)] hover:bg-muted/40",
												)}
											>
												{isSelected ? (
													<span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
														<Check className="h-3 w-3" />
													</span>
												) : null}
												<BotAvatar
													size={58}
													src={preset.uri}
													track={isSelected ? "page" : "hover"}
													breathing={false}
													blink="off"
													alt={isEn ? preset.labelEn : preset.label}
												/>
												<span className="text-xs font-medium text-foreground truncate max-w-full">
													{isEn ? preset.labelEn : preset.label}
												</span>
											</button>
										);
									})}
								</div>
							</TabsContent>

							{/* Tab 2: 自由定制（对齐 Bloub 游乐场） */}
							<TabsContent value="custom" className="mt-0">
								<div className="grid grid-cols-1 gap-5 md:grid-cols-12">
									{/* 左侧大舞台预览 */}
									<div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-5 md:col-span-5">
										<div className="flex w-full items-center justify-between">
											<div className="flex overflow-hidden rounded-lg border border-border bg-background p-0.5 text-xs">
												{(["plush", "flat"] as const).map((mat) => (
													<button
														key={mat}
														type="button"
														onClick={() => setCustomMaterial(mat)}
														className={cn(
															"cursor-pointer rounded-md px-2.5 py-1 transition-colors",
															customMaterial === mat
																? "bg-foreground text-background font-medium"
																: "text-muted-foreground hover:text-foreground",
														)}
													>
														{t(`avatarStudio.material_${mat}` as const)}
													</button>
												))}
											</div>
											<button
												type="button"
												onClick={() => setFollowCursor((prev) => !prev)}
												className={cn(
													"cursor-pointer rounded-md border px-2 py-1 text-[11px] transition-colors",
													followCursor
														? "border-primary bg-accent text-foreground"
														: "border-border text-muted-foreground hover:text-foreground",
												)}
											>
												{t("avatarStudio.followCursor")}
											</button>
										</div>

										<button
											type="button"
											onClick={() => void customPreviewRef.current?.play("happy")}
											className="my-2 cursor-pointer rounded-full outline-none focus-visible:shadow-[var(--shadow-focus)]"
											title={t("avatarStudio.clickToPlay")}
										>
											<BotAvatar
												ref={customPreviewRef}
												size={156}
												shape={customShape}
												material={customMaterial}
												color={customColor}
												expression={customExpr}
												state={customState}
												transition={customTransition}
												track={followCursor ? "page" : "hover"}
											/>
										</button>

										<div className="flex flex-wrap justify-center gap-1.5">
											{(["blink", "nod", "happy"] as const).map((act) => (
												<Button
													key={act}
													type="button"
													variant="outline"
													size="sm"
													className="h-7 px-2.5 text-xs"
													onClick={() => void customPreviewRef.current?.play(act)}
												>
													{t(`avatarStudio.action_${act}` as const)}
												</Button>
											))}
										</div>
									</div>

									{/* 右侧参数定制区 */}
									<div className="flex flex-col gap-4 md:col-span-7">
										<div className="space-y-2">
											<div className="flex items-center justify-between text-xs">
												<Label className="text-xs font-medium">{t("avatarStudio.shapeLabel")}</Label>
												<span className="text-muted-foreground font-mono">{customShape}</span>
											</div>
											<div className="grid grid-cols-7 gap-1.5">
												{AVATAR_SHAPES.map((item) => (
													<button
														key={item.id}
														type="button"
														onClick={() => setCustomShape(item.id)}
														title={isEn ? item.labelEn : item.label}
														className={cn(
															"flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border transition-colors",
															customShape === item.id
																? "border-primary bg-accent"
																: "border-transparent bg-muted/40 hover:bg-muted",
														)}
													>
														<svg viewBox="0 0 120 120" className="h-5 w-5" aria-hidden="true">
															<path
																d={SHAPE_PATHS[item.id]}
																fill={customShape === item.id ? customColor : "currentColor"}
																opacity={0.9}
															/>
														</svg>
													</button>
												))}
											</div>
										</div>

										<div className="space-y-2">
											<div className="flex items-center justify-between gap-2 text-xs">
												<Label className="text-xs font-medium">{t("avatarStudio.colorLabel")}</Label>
												<Input
													value={customColor}
													onChange={(e) => setCustomColor(e.target.value)}
													className="h-7 w-24 font-mono text-xs uppercase"
													maxLength={7}
												/>
											</div>
											<div className="flex flex-wrap gap-2">
												{AVATAR_COLORS.map((c) => {
													const active = customColor.toUpperCase() === c.hex.toUpperCase();
													return (
														<button
															key={c.hex}
															type="button"
															title={isEn ? c.nameEn : c.name}
															onClick={() => setCustomColor(c.hex)}
															className={cn(
																"flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-105",
																active ? "border-foreground ring-2 ring-border" : "border-transparent",
															)}
															style={{ backgroundColor: c.hex }}
														>
															{active ? (
																<Check
																	className={cn("h-3.5 w-3.5", c.hex === "#D8D5CC" ? "text-foreground" : "text-white")}
																/>
															) : null}
														</button>
													);
												})}
											</div>
										</div>

										<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
											<div className="space-y-1.5">
												<Label className="text-xs">{t("avatarStudio.expressionLabel")}</Label>
												<Select value={customExpr} onValueChange={(v) => setCustomExpr(v as AvatarExpression)}>
													<SelectTrigger className="h-8 text-xs">
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														{EXPRESSION_OPTIONS.map((opt) => (
															<SelectItem key={opt} value={opt} className="text-xs">
																{t(`avatarStudio.expr_${opt}` as const)}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											</div>

											<div className="space-y-1.5">
												<Label className="text-xs">{t("avatarStudio.transitionLabel")}</Label>
												<Select
													value={customTransition}
													onValueChange={(v) => setCustomTransition(v as AvatarTransition)}
												>
													<SelectTrigger className="h-8 text-xs">
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														{(["flip", "morph", "pop"] as const).map((opt) => (
															<SelectItem key={opt} value={opt} className="text-xs">
																{t(`avatarStudio.trans_${opt}` as const)}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											</div>
										</div>
									</div>
								</div>

								{/* 底部 15 种状态动效横向可视化选区 */}
								<div className="mt-4 rounded-xl border border-border bg-card p-3.5">
									<div className="mb-3 flex items-center justify-between gap-2">
										<span className="text-xs font-semibold text-foreground">{t("avatarStudio.stateLabel")}</span>
										<div className="flex overflow-hidden rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
											{(["flat", "plush"] as const).map((mat) => (
												<button
													key={mat}
													type="button"
													onClick={() => setCustomMaterial(mat)}
													className={cn(
														"cursor-pointer rounded-md px-2.5 py-1 transition-colors",
														customMaterial === mat
															? "bg-background text-foreground shadow-xs font-medium"
															: "text-muted-foreground hover:text-foreground",
													)}
												>
													{t(`avatarStudio.material_${mat}` as const)}
												</button>
											))}
										</div>
									</div>

									<div className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-[repeat(15,minmax(0,1fr))] lg:overflow-visible lg:pb-0">
										{STATE_OPTIONS.map((opt) => {
											const isActive = customState === opt;
											return (
												<button
													key={opt}
													type="button"
													onClick={() => setCustomState(opt)}
													className={cn(
														"flex min-w-[54px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 transition-colors outline-none focus-visible:shadow-[var(--shadow-focus)] lg:min-w-0",
														isActive
															? "border-primary bg-primary/10 text-primary font-medium"
															: "border-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground",
													)}
												>
													<BotAvatar
														size={34}
														shape={customShape}
														material={customMaterial}
														color={customColor}
														expression={customExpr}
														state={opt}
														breathing={false}
														blink="off"
														track="hover"
													/>
													<span className="max-w-full truncate text-[11px] leading-none">
														{t(`avatarStudio.state_${opt}` as const)}
													</span>
												</button>
											);
										})}
									</div>
								</div>
							</TabsContent>

							{/* Tab 3: 上传普通 2D 图片实时转换 WebGL 2.5D */}
							{allowUpload ? (
								<TabsContent value="upload" className="mt-0">
									<input
										ref={fileInputRef}
										type="file"
										accept="image/png,image/jpeg,image/webp,image/gif"
										className="hidden"
										onChange={handleFileChange}
									/>

									{!localFileUrl ? (
										<button
											type="button"
											onClick={() => fileInputRef.current?.click()}
											className="flex min-h-[260px] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-line-strong)] bg-muted/25 p-8 text-center transition-colors hover:bg-muted/45"
										>
											<div className="flex h-12 w-12 items-center justify-center rounded-full bg-background border border-border">
												<Upload className="h-5 w-5 text-muted-foreground" />
											</div>
											<div className="space-y-1">
												<p className="text-sm font-medium text-foreground">{t("avatarStudio.uploadPrompt")}</p>
												<p className="text-xs text-muted-foreground">{t("avatarStudio.uploadHint")}</p>
											</div>
										</button>
									) : (
										<div className="grid grid-cols-1 gap-5 md:grid-cols-12">
											<div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-muted/30 p-5 md:col-span-5">
												<BotAvatar
													ref={uploadPreviewRef}
													size={158}
													track="page"
													renderer="webgl"
													depth={depth}
													focusX={0.5}
													focusY={focusY}
													src={localFileUrl}
													alt="2.5D Preview"
													className="ring-2 ring-border shadow-xs"
												/>
												<p className="text-[11px] text-muted-foreground text-center">
													{t("avatarStudio.moveToPreview")}
												</p>
												<div className="flex items-center gap-1.5">
													<Button
														type="button"
														variant="outline"
														size="sm"
														className="h-7 px-2.5 text-xs"
														onClick={() => void uploadPreviewRef.current?.play("nod")}
													>
														{t("avatarStudio.action_nod")}
													</Button>
													<Button
														type="button"
														variant="outline"
														size="sm"
														className="h-7 px-2.5 text-xs"
														onClick={() => void uploadPreviewRef.current?.blink()}
													>
														{t("avatarStudio.action_blink")}
													</Button>
													<Button
														type="button"
														variant="ghost"
														size="sm"
														className="h-7 px-2.5 text-xs"
														onClick={() => fileInputRef.current?.click()}
													>
														{t("avatarStudio.reselect")}
													</Button>
												</div>
											</div>

											<div className="flex flex-col justify-center gap-4 md:col-span-7">
												<label className="space-y-1.5 text-xs">
													<div className="flex justify-between">
														<span className="font-medium">{t("avatarStudio.depthLabel")}</span>
														<span className="font-mono tabular-nums text-muted-foreground">{depth.toFixed(2)}</span>
													</div>
													<input
														type="range"
														min={0.14}
														max={0.54}
														step={0.02}
														value={depth}
														onChange={(e) => setDepth(Number(e.target.value))}
														className="w-full accent-primary"
													/>
												</label>

												<label className="space-y-1.5 text-xs">
													<div className="flex justify-between">
														<span className="font-medium">{t("avatarStudio.focusYLabel")}</span>
														<span className="font-mono tabular-nums text-muted-foreground">{focusY.toFixed(2)}</span>
													</div>
													<input
														type="range"
														min={0.3}
														max={0.65}
														step={0.01}
														value={focusY}
														onChange={(e) => setFocusY(Number(e.target.value))}
														className="w-full accent-primary"
													/>
												</label>

												<label className="space-y-1.5 text-xs">
													<div className="flex justify-between">
														<span className="font-medium">{t("avatarStudio.zoomLabel")}</span>
														<span className="font-mono tabular-nums text-muted-foreground">{zoom.toFixed(2)}x</span>
													</div>
													<input
														type="range"
														min={1}
														max={2.2}
														step={0.02}
														value={zoom}
														onChange={(e) => setZoom(Number(e.target.value))}
														className="w-full accent-primary"
													/>
												</label>

												<div className="grid grid-cols-2 gap-3">
													<label className="space-y-1.5 text-xs">
														<span className="font-medium">{t("avatarStudio.offsetXLabel")}</span>
														<input
															type="range"
															min={-50}
															max={50}
															step={1}
															value={offsetX}
															onChange={(e) => setOffsetX(Number(e.target.value))}
															className="w-full accent-primary"
														/>
													</label>
													<label className="space-y-1.5 text-xs">
														<span className="font-medium">{t("avatarStudio.offsetYLabel")}</span>
														<input
															type="range"
															min={-50}
															max={50}
															step={1}
															value={offsetY}
															onChange={(e) => setOffsetY(Number(e.target.value))}
															className="w-full accent-primary"
														/>
													</label>
												</div>
											</div>
										</div>
									)}
								</TabsContent>
							) : null}
						</TabsContents>
					</div>
				</Tabs>

				<DialogFooter className="shrink-0">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isUploading}>
						{t("common.cancel")}
					</Button>
					<Button type="button" onClick={() => void handleConfirm()} disabled={isUploading}>
						{isUploading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
						{tab === "upload" ? t("avatarStudio.confirmUpload") : t("avatarStudio.confirmUse")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export { isValidAvatarValue };
