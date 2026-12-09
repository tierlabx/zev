# Zev 登录页双鲤开场、双态登录过场动画与 Theme Settings 抽屉 PRD

> **版本**：v1.0
> **目标仓库**：`F:\03_OpenSource\zev`（前端工程：`F:\03_OpenSource\zev\zev-web\apps\admin`）
> **功能分支**：`feat/login-koi-transition-settings`
> **视觉宪法**：`F:\03_OpenSource\zev\DESIGN.md`（同步增补至 v2.2）

---

## 1. 背景与待解决痛点

1. **登录页首屏模糊卡顿**：当前 `Login.tsx` 给整张登录卡施加了 `filter: motionBlur.surface -> blur(0px)` 动画，与卡片自带的 `backdrop-blur-xl` 叠加触发高成本逐帧光栅化；同时 `ShaderCanvasLayer` 懒加载并同步编译 5 套 GLSL Shader 抢占主线程，且 `StaticKoiFallback` 为生硬直线斜切，导致“先模糊卡一会 → 直线底停顿 → 500ms 突然淡出双鱼”的割裂体验。
2. **登录成功空窗期导致重复点击**：提交按钮仅绑定 `loginMutation.isPending`。`/login` 接口返回 `token` 后按钮立即恢复可点击，但紧随其后的 `getUserInfoApi()`、`syncRouterRoutes()` 与懒加载 `Dashboard` 分包拉取期间页面停留在登录页，无锁定与过场反馈，诱导用户重复点击并触发一次性验证码失效报错。
3. **缺少统一外观偏好入口与转场规范**：`DESIGN.md` 尚未规定跨场景认证过场、无 Logo 品牌开场与防重入状态机，顶栏亦缺少承载后续主题设置的独立抽屉入口。

---

## 2. 核心需求与交付范围（用户已拍板）

### 2.1 冷启动无 Logo 品牌开场（双鲤入池）
- **严禁使用 Logo 遮罩开场**：由黑白双锦鲤与水墨波浪本身完成品牌开场。
- **0ms 无缝水墨底**：重构 `StaticKoiFallback.tsx`，用与 `pond-water.ts` 中 `evaluateWaveSplitY` 曲线一致的轻量内联 S 形水墨波浪替代直线斜切，WebGL 接管时零跳变。
- **登录卡去模糊净显**：彻底移除 `Login.tsx` 的 `filter: motionBlur.surface`，改用纯 GPU 合成层 `opacity + translateY(12px -> 0) + scale(0.985 -> 1)` + `silk-glide` 弹簧（约 `240–280ms`），首屏即刻清晰可输入。
- **双锦鲤进场动画（`intro` 阶段）**：
  - 在 `koi-simulation.ts` 与 `koi-scene.ts` 中新增 `intro` 阶段：WebGL 首帧就绪瞬间，白鱼从左上墨区外缘、黑鱼从右下白区外缘沿太极弧线加速破浪切入池中，优雅减速并归入常规巡游轨；入池落点同步荡开两圈交错水墨涟漪。
  - 全程不阻塞登录表单交互。
- **性能与规范补齐**：为 `ShaderCanvasLayer.tsx` 补齐 `document.visibilitychange` 失焦暂停与复归重置计时逻辑（避免切回标签页 `dt` 跳变）。

### 2.2 全链路防重入、并行预热与两套登录过场动画
- **防重入状态机**：将登录页提交流水线收敛为显式状态机：`idle -> authenticating -> entering`（仅在鉴权或拉取用户信息明确失败时回退 `idle` 并刷新验证码）。`authenticating` 与 `entering` 期间禁用全部输入控件与提交按钮，并给出清晰 i18n 状态文案。
- **并行预热与零抢跳揭幕**：拿到 `token` 后先切入 `entering` 态并触发过场动画，在 `Promise.all` 中并行完成过场最小时长、`getUserInfoApi()`、后台壳子与首页重分包预加载、以及首页核心 Query 数据预拉取（带超时兜底），**全部就绪后**再统一执行 `setUserInfo` → `syncRouterRoutes` → `navigate(..., { replace: true, viewTransition: false })` 无缝揭幕：
  - 目标页更快就绪时，走完优雅最小动画时长再完成切换；
  - 慢网场景下，动画停留在柔和流动等待态（水墨余波/底雾微漾）直到目标页完全就绪，绝不提前抢跳或触发白屏。
- **两套登录过场动画全部实装**（由 `KoiPondController` 与轻覆层协同驱动，严格遵守 `prefers-reduced-motion: reduce` 降级为 `180ms` 干脆淡切）：
  1. **`ink-surge`（双鲤破浪 · 水墨潮涌）— 默认值**
     - 登录卡轻缩上浮淡出（`~220ms`）；
     - 池心激起主涟漪，双锦鲤加速甩尾顺 S 浪向对角潜冲；
     - GLSL `pond-water.ts` 新增 `uExitProgress` / `uExitMode` / `uTargetBg`，驱动 S 形水墨浪线顺势漫卷全屏并平滑过渡为目标主题画布底色（浅色 `#F3F4F6` / 深色 `#111317`），完成后无缝切入工作台。
  2. **`camera-dive`（镜头潜渊 · 穿水入境）**
     - 登录卡轻盈淡出；
     - Three.js 相机沿 Z 轴阻尼推进下潜（`14 -> 5.5`）并带微妙倾角，双锦鲤分列两侧加速掠过视野，池面波纹折射增强并柔和溶入目标主题底雾，无缝承接首页 3D 沙盘。

### 2.3 顶栏设置按钮与可扩展 `Theme Settings` 抽屉
- **入口位置**：位于顶栏 [header-actions.tsx](../zev-web/apps/admin/src/layouts/dashboard/components/header-actions.tsx) 的明暗切换按钮（`ThemeToggler`）紧邻右侧；采用与现有顶栏按钮完全一致的圆形图标按钮样式（使用 `@zev/ui/components/animate-ui/icons/settings` + `AnimateIcon animateOnHover`）。
- **抽屉范围（首版严格聚焦）**：
  - 使用 `@zev/ui/components/sheet` 从右侧滑出，严格遵循 `DESIGN.md` E4 抽屉规范（`surface-raised` 实底、1px 发丝边框、莫兰迪墨曜半透明轻模糊遮罩、严禁卡片套卡片、严禁默认亮蓝）。
  - **第一版仅放置「登录过场动画」单选分组**（不塞明暗切换或其他未排期开关，不提供“预览触发”按钮），底部提供“恢复默认”按钮；
  - 代码结构与布局预留清晰的分区容器（Section 列表结构），以便后续直接追加其他主题设置模块。
- **全量 i18n 接入**：
  - 抽屉标题、按钮 `aria-label`/`title`、分组名、两种过场动画的名称/副标题/气质标签、恢复默认按钮、登录进入态提示等**全部纳入 `apps/admin/src/locales/`**（中英文双语完整覆盖，中文“主题设置” / 英文 “Theme Settings”）。
- **可扩展持久化 Store 契约**：
  - 新建 `apps/admin/src/store/theme-settings.ts`（Zustand + `persist`，storage key `zev:theme-settings`，带 `version: 1`）：
    ```ts
    export type LoginTransitionPreset = "ink-surge" | "camera-dive";

    export interface ThemeSettingsState {
      loginTransition: LoginTransitionPreset;
      setLoginTransition: (preset: LoginTransitionPreset) => void;
      resetThemeSettings: () => void;
    }
    ```
  - 默认值：`loginTransition = "ink-surge"`（历史存留的其他值自动回退至 `"ink-surge"`）。登录页直接读取该持久化 Store（未登录态亦可读取用户上次选定的过场模式）。

---

## 3. 设计规范同步要求（`DESIGN.md` v2.2 增补）

需由 `@UI设计师.bot` 将以下规范正式写入仓库根目录 `DESIGN.md`：
1. **6.5 节（新增）· 跨场景转场与异步防重入协议**：定义无 Logo 品牌开场准则、登录多阶段状态机（`idle -> authenticating -> entering`）、慢网兜底态与减动画降级底线。
2. **7.7 节（增强）· 登录页冷启动与双态退出过场**：正式纳入「0ms 同曲线 S 浪底 + 去 `filter: blur()` + 双鲤入池」以及 `ink-surge` / `camera-dive` 两种官方登录过场视觉规格。
3. **7.1 & 7.4 节（增强）· 顶栏设置入口与 Theme Settings 抽屉规范**：定义顶栏黑白切换旁设置按钮位置、右侧 E4 抽屉宽度（`360px–400px`）、模块化分组排版、选项卡片选中态（莫兰迪发丝强调边框 + 状态点，零亮蓝）与后续主题扩展架构约定。

---

## 4. 验收标准

1. **确定性工程校验全绿**：
   - `pnpm run typecheck`（`tsc -b`）零错误
   - `pnpm -F admin lint`（`biome check .`）零错误、零新增警告
   - `pnpm run build`（Vite 生产构建）零错误
2. **核心行为与视觉验收**：
   - 刷新 `/login` 首帧无 `filter: blur()` 模糊卡顿，0ms 即显示与 3D 一致的 S 形水墨底，WebGL 就绪后双锦鲤从对角破浪游入并荡开涟漪，全程不阻塞输入；
   - 切走标签页时锦鲤 `requestAnimationFrame` 自动暂停，切回平滑恢复无瞬移；
   - 点击登录后表单与按钮全程锁定直至跳转完成或报错回退，杜绝重复点击；
   - 两套过场动画（`ink-surge` / `camera-dive`）均可由顶栏黑白切换旁设置抽屉切换、持久化生效并在登录时正确触发，且 `prefers-reduced-motion: reduce` 正常降级；
   - 顶栏设置抽屉仅包含「登录过场动画」分组，无预览按钮、无多余无关控件，中英文 i18n 完整切换无漏译；
   - 全程遵守 `DESIGN.md`：零泛黄、零默认亮蓝、零卡片套卡片、全仓保持 LF 换行符。
