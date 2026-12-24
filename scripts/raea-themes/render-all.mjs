import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const COMPOSITIONS_DIR = path.join(__dirname, "compositions");
const OUT_DIR = path.join(__dirname, "out");
const RAW_DIR = path.join(OUT_DIR, "raw");
const STILLS_DIR = path.join(OUT_DIR, "stills");
const PUBLIC_DIR = path.join(REPO_ROOT, "zev-web/apps/admin/public/themes/widescreen");
const RAEA_BIN_DIR = "C:\\Users\\Y\\.raea\\bin";
const RAEA_EXE = path.join(RAEA_BIN_DIR, "raea.exe");
const WINGET_FFMPEG_EXE = "C:\\Users\\Y\\AppData\\Local\\Microsoft\\WinGet\\Links\\ffmpeg.exe";
const FFMPEG_EXE = fs.existsSync(WINGET_FFMPEG_EXE) ? WINGET_FFMPEG_EXE : path.join(RAEA_BIN_DIR, "ffmpeg.exe");

const VIDEO_THEMES = [
	"monster-pop",
	"summer-alley",
	"forest-fireflies",
	"crane-ink",
	"dune-terracotta",
	"blossom-giant",
	"midnight-tide",
	"abyss-wave",
	"ember-matrix",
	"sakura-halftone",
	"acid-flora",
	"matrix-fern",
	"crystal-valley",
	"sky-whale",
];

const POSTER_ONLY_THEMES = [];

function parseArgs() {
	const args = process.argv.slice(2);
	const stills = args.includes("--stills");
	const video = args.includes("--video");
	const posterOnly = args.includes("--poster-only");
	const atIdx = args.indexOf("--at");
	const atFrames = atIdx >= 0 && args[atIdx + 1] ? args[atIdx + 1] : "0,72,143";
	const onlyIdx = args.indexOf("--only");
	const onlyList =
		onlyIdx >= 0 && args[onlyIdx + 1]
			? args[onlyIdx + 1]
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean)
			: null;
	const crfIdx = args.indexOf("--crf");
	const crf = crfIdx >= 0 && args[crfIdx + 1] ? args[crfIdx + 1] : "22";
	return { stills, video, posterOnly, atFrames, onlyList, crf };
}

function buildEnv() {
	const currentPath = process.env.PATH ?? process.env.Path ?? "";
	return {
		...process.env,
		PATH: `${RAEA_BIN_DIR};${currentPath}`,
		Path: `${RAEA_BIN_DIR};${currentPath}`,
	};
}

function runCmd(cmd, args, label) {
	const started = Date.now();
	const res = spawnSync(cmd, args, {
		cwd: __dirname,
		env: buildEnv(),
		encoding: "utf8",
		maxBuffer: 20 * 1024 * 1024,
	});
	const elapsed = ((Date.now() - started) / 1000).toFixed(1);
	if (res.status !== 0) {
		console.error(`[FAIL] ${label} (${elapsed}s) exit=${res.status}`);
		if (res.stdout) console.error(res.stdout.trim());
		if (res.stderr) console.error(res.stderr.trim());
		return { ok: false, stdout: res.stdout ?? "", stderr: res.stderr ?? "", elapsed };
	}
	const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
	const exposureLine = combined
		.split(/\r?\n/)
		.find((line) => line.includes("EXPOSURE"));
	console.log(`[OK] ${label} (${elapsed}s)${exposureLine ? ` | ${exposureLine.trim()}` : ""}`);
	return { ok: true, stdout: res.stdout ?? "", stderr: res.stderr ?? "", elapsed };
}

function ensureDir(dir) {
	fs.mkdirSync(dir, { recursive: true });
}

function formatSize(filePath) {
	if (!fs.existsSync(filePath)) return "missing";
	const bytes = fs.statSync(filePath).size;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function main() {
	const { stills, video, posterOnly, atFrames, onlyList, crf } = parseArgs();
	if (!stills && !video && !posterOnly) {
		console.log("用法: node render-all.mjs [--stills] [--video] [--poster-only] [--only id1,id2] [--at 0,72,143] [--crf 22]");
		process.exit(1);
	}

	ensureDir(RAW_DIR);
	ensureDir(STILLS_DIR);
	ensureDir(PUBLIC_DIR);

	const defaultTargets = posterOnly ? POSTER_ONLY_THEMES : VIDEO_THEMES;
	const targets = onlyList ?? defaultTargets;
	const raeaCmd = fs.existsSync(RAEA_EXE) ? RAEA_EXE : "raea";
	const ffmpegCmd = fs.existsSync(FFMPEG_EXE) ? FFMPEG_EXE : "ffmpeg";

	let failed = 0;

	for (const id of targets) {
		const compPath = path.join(COMPOSITIONS_DIR, `${id}.tsx`);
		if (!fs.existsSync(compPath)) {
			console.error(`[SKIP] 缺少组合文件: ${compPath}`);
			failed += 1;
			continue;
		}

		if (stills) {
			const dir = path.join(STILLS_DIR, id);
			ensureDir(dir);
			const res = runCmd(raeaCmd, ["render", compPath, "--at", atFrames, "-o", dir], `stills:${id}`);
			if (!res.ok) failed += 1;
		}

		if (posterOnly) {
			const pngPath = path.join(RAW_DIR, `${id}-frame0.png`);
			const webpPath = path.join(PUBLIC_DIR, `${id}.webp`);
			const r1 = runCmd(raeaCmd, ["render", compPath, "--frame", "0", "-o", pngPath], `frame0:${id}`);
			if (!r1.ok) {
				failed += 1;
				continue;
			}
			const r2 = runCmd(
				ffmpegCmd,
				["-y", "-i", pngPath, "-c:v", "libwebp", "-quality", "88", "-compression_level", "6", webpPath],
				`webp:${id}`,
			);
			if (!r2.ok) {
				failed += 1;
				continue;
			}
			console.log(`    -> ${path.relative(REPO_ROOT, webpPath)} (${formatSize(webpPath)})`);
		}

		if (video) {
			const rawMp4 = path.join(RAW_DIR, `${id}.mp4`);
			const outMp4 = path.join(PUBLIC_DIR, `${id}.mp4`);
			const frame0Png = path.join(RAW_DIR, `${id}-frame0.png`);
			const outWebp = path.join(PUBLIC_DIR, `${id}.webp`);

			// 1. 渲染原始 1080p24 144 帧 MP4
			const rRender = runCmd(raeaCmd, ["render", compPath, "-o", rawMp4], `render:${id}`);
			if (!rRender.ok) {
				failed += 1;
				continue;
			}

			// 2. 转码为浏览器友好的 H.264 yuv420p +faststart 无音轨循环视频
			const rEnc = runCmd(
				ffmpegCmd,
				[
					"-y",
					"-i",
					rawMp4,
					"-an",
					"-c:v",
					"libx264",
					"-preset",
					"slow",
					"-crf",
					crf,
					"-maxrate",
					"2600k",
					"-bufsize",
					"5200k",
					"-pix_fmt",
					"yuv420p",
					"-movflags",
					"+faststart",
					outMp4,
				],
				`encode:${id}`,
			);
			if (!rEnc.ok) {
				failed += 1;
				continue;
			}

			// 3. 导出第 0 帧高清 1080p WebP 海报（若 stills/frame0 存在则优先直接提取，否则从原始 MP4 抽取）
			const rFrame0 = runCmd(raeaCmd, ["render", compPath, "--frame", "0", "-o", frame0Png], `frame0:${id}`);
			if (!rFrame0.ok) {
				failed += 1;
				continue;
			}
			const rWebp = runCmd(
				ffmpegCmd,
				["-y", "-i", frame0Png, "-c:v", "libwebp", "-quality", "88", "-compression_level", "6", outWebp],
				`webp:${id}`,
			);
			if (!rWebp.ok) {
				failed += 1;
				continue;
			}

			console.log(
				`    -> ${path.relative(REPO_ROOT, outMp4)} (${formatSize(outMp4)}), ${path.relative(REPO_ROOT, outWebp)} (${formatSize(outWebp)})`,
			);
		}
	}

	if (failed > 0) {
		console.error(`\n完成，但有 ${failed} 个任务失败。`);
		process.exit(1);
	}
	console.log("\n全部指定任务完成。");
}

main();
