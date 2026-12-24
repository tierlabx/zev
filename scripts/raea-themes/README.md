# raea 主题宽屏动态背景流水线

本目录用于使用 [raea](https://raea.io/) 将 **16:9 高清无水印原画** 合成为 `1920×1080`、24fps、6 秒（144 帧）无缝循环 MP4 与首帧 `.webp` 海报，输出至 `zev-web/apps/admin/public/themes/widescreen/`，避免与 `public/themes/` 下给竖版色卡弹窗使用的竖屏原图冲突。

## 当前已就绪全部 15 套宽屏资产

- **14 套动态登录与工作台主题**（`1920×1080` `.mp4` + `.webp`，由 `raea` GPU 合成渲染）：
  - **11 套 Qwen Image 2.1 原图保真扩图 + 去水印**：`crane-ink`、`dune-terracotta`、`crystal-valley`、`sky-whale`、`ember-matrix`、`blossom-giant`、`midnight-tide`、`abyss-wave`、`matrix-fern`、`sakura-halftone`、`acid-flora`
  - **3 套无水印高清角色原画**：`monster-pop`、`summer-alley`、`forest-fireflies`
- **1 套 3D WebGL 锦鲤池主题**（`morandi-ink` 墨韵月雾）：登录页唯一保留实时 3D 锦鲤池，工作台 `ThemeSceneBackdrop` 使用 Qwen Image 2.1 保真扩图的 `1920×1080` `.webp`。

## 重渲或新增主题

```bash
node scripts/raea-themes/render-all.mjs --video --only {id}
```

> 中间渲染文件、ComfyUI 工作流缓存与未压缩源图分别保存在 `scripts/raea-themes/out/` 和 `scripts/raea-themes/assets/`，仅保留本地、不纳入版本控制（已在根目录 `.gitignore` 中忽略）。
