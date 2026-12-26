---
trigger: always_on
---

# ZEV 前后端工程规范细则

> 本文件仅维护工程编码与框架落地细则；架构铁律与校验命令见根目录 [AGENTS.md](../../AGENTS.md)，视觉、莫兰迪墨韵配色、排版、Logo 与动效设计规范统一以根目录 [DESIGN.md](../../DESIGN.md) 为唯一事实来源。

## 通用工程原则
- **不保留向后兼容**：过时代码直接清理，不写无意义兼容层。
- **别造轮子，先查再写**：优先复用仓库已有依赖与抽象，拒绝重复代码和特大文件。
- **注释写“为什么”**：关键设计决策和边界处理须简明注释原因。

## 1. 前端工程规范（`zev-web`）

### 工程与状态数据流
- **Workspace 边界**：后台主应用在 `apps/admin`，共享组件库在 `packages/ui`（`@zev/ui`），共享头像引擎在 `packages/bot-avatar`（`@zev/bot-avatar`）。
- **Tailwind CSS v4**：基于 CSS `@theme` 定义 Token，`components.json` 的 `"config"` 必须为 `""`，严禁回退 V3 配置或引入 `vaul` 等冗余依赖。
- **代码校验**：统一使用 Biome（`pnpm lint` 已含 `biome check --write . && pnpm run typecheck`），禁止 `any`。
- **状态与请求分工**：
  - 全局状态（路由/标签页、权限、用户信息、侧栏、语言、主题）放 Zustand（`src/store`）；局部 UI 状态放组件 `useState`。
  - 服务端数据获取与变更强制走 `@tanstack/react-query` v5，严禁 `useEffect + axios` 手动维护请求状态。
- **SPA 无刷新会话切换（`src/router/session.ts`）**：
  - 统一通过 `syncRouterRoutes(menus)`、`invalidateRouter()`、`clearSessionAndRedirectToLogin()` 重建动态路由并重置状态（仅标签栏用户主动点“刷新当前页”允许 reload）。
  - `DashboardLayout` 每次挂载或 token 变更时静默拉取 `/api/system/user/info`，当递归 `menuSignature` 发生变化时自动同步重建路由树，避免持久化缓存残留旧菜单。
  - `src/router/routes.tsx` 的 `RootLayout` 须保持模块顶层稳定引用。

### 组件、动效与背景工程约束
- **视觉与动效遵循 `DESIGN.md`**：配色、材质、动效节奏与氛围动效规范均以根目录 [DESIGN.md](../../DESIGN.md) 为准。
- **页面过渡与全屏沉浸红线**：
  - `PageTransition` 的 `viewTransitionName` 会建立新的包含块，**严禁**子页面依赖 `fixed inset-0` 实现跨壳全屏遮罩——仪表盘 `/dashboard` 全屏沉浸态必须通过 `store/layout.ts` 在 `DashboardLayout` 层隐藏导航壳子并联动浏览器原生 Fullscreen。
  - **切页过渡防吞点击与异常兜底**：在路由切页期间必须通过 `:root[data-page-transition]{view-transition-name:none}` 将根文档移出快照捕获，并保留 `:root[data-page-transition]::view-transition*{pointer-events:none}`（不影响非路由的 `ThemeToggler`），防止切页期间侧栏/顶栏点击落到 `<html>` 导致需要点两下；侧栏高亮滑块（`Highlight`）与选中背板须设 `pointer-events-none`；`transition.finished` 须尾接 `.catch(() => {})` 且 `document.hidden` 时跳过动画调度。
  - `/dashboard` 已移除经典视图，在 `layouts/dashboard/main.tsx` 去除内边距直融 3D 实时 AI 态势台。
- **Animate UI 防踩坑**：
  - 交互图标优先用 `@zev/ui/components/animate-ui/icons/*` + `<AnimateIcon animateOnHover asChild>`；若父级已是 Radix `Trigger asChild`，必须把 `<AnimateIcon animateOnHover>` 置于触发按钮内部，避免双层 `asChild` 冲突。
  - 基于 `@animate-ui/react/primitives/radix-ui/*` 的弹出层（`DropdownMenuContent`、`PopoverContent` 等）**严禁传 `forceMount`**，`DropdownMenuContent` 保留 `data-[state=closed]:pointer-events-none`。
  - 从 `@animate-ui` registry 拉取新组件后，将 `cn` 路径修正为 `@zev/ui/lib/utils` 并移除未使用的 `import * as React`。
  - **`Tabs` 底座防模糊与防撑爆约束**：`packages/ui/src/components/tabs.tsx` 固定采用 `@animate-ui/react/primitives/radix-ui/tabs`（保留弹簧滑动高亮，且 `TabsList` 必须保留 `relative isolate` 防止 `z-index: -1` 滑块沉到背景之下）配合原生 `radix-ui` `Tabs.Content`（默认 `min-h-0`、无 `filter: blur()`、未激活面板不占位）。严禁回退使用 `@animate-ui/react/primitives/tabs` 或重新导出/包裹 `<TabsContents>`。
- **性能与特色背景保护**：
  - 虚拟滚动表格（`ZevTable`）行内严禁加进场动画或动画图标，保证 60FPS 滚动。
  - **登录页（`Login.tsx`）固定保留基于 Three.js WebGL 的 3D 黑白锦鲤水池 `ShaderKoiBackground`**（`React.lazy` 异步分包 + `StaticKoiFallback` 降级），禁止替换为其他背景或增加背景切换控件。
  - 侧边栏等氛围微动效（如 `SidebarFireworksBackground`）与 3D 沙盘须尊重 `useShouldReduceMotion` 并在失焦/离屏时暂停绘制。
  - **rAF 零回流与减动效真休眠**：`requestAnimationFrame` 帧循环（如 3D 沙盘铭牌投影、2.5D 头像物理步进）严禁每帧同步读取 `offsetWidth`/`offsetHeight`/`getBoundingClientRect`，须改用 `ResizeObserver` 或脏标记节流缓存尺寸并在写 `style` 前做变更阈值校验；`prefers-reduced-motion` 分支下的停帧判停目标必须与降级赋值目标严格一致，确保首帧休眠（0 Layout）。
  - **首屏分包与按需预热**：`en-US` 词典由 `src/i18n/index.ts` 动态按需加载，严禁在业务组件静态导入 `@/locales/en-US`；空闲路由预热仅限轻量高频入口（避开 Recharts 等重型图表页），其余菜单走侧栏悬停/聚焦按需预热；Vite 8 通过 `build.rolldownOptions.output.codeSplitting` 合并 `lucide-react` 等碎片依赖，保持 `three`/`recharts` 独立懒加载。
- **图表、命令面板与 Storybook**：
  - 图表统一用 `@zev/ui/components/chart`（Recharts v3 封装），禁止执行 `shadcn add chart`；遥测组件优先复用 `@zev/ui/components/{tracker,bar-list,delta-badge}`。
  - 全局命令面板（`⌘K`/`Ctrl+K`）集中维护在 `layouts/dashboard/components/global-search.tsx`。
  - 新增或大幅调整 `@zev/ui` 基础组件与 `ZevTable` 时，同步维护 `*.stories.tsx`（`pnpm storybook` / `pnpm build-storybook`）。

### 页面布局、`ZevTable`、表单与目录约定
- **自适应填充布局（Flexbox 弹性链）**：需撑满剩余高度的列表页统一采用 `div.flex-1.flex.flex-col.space-y-4.min-h-0` -> `ZevTable.flex-1.min-h-0`（`ZevTable` 已自带容器边框，严禁在外层再套 `<Card>` 造成双层边框嵌套；左右分栏页仅左侧树用轻边框 `Card`，右侧主工作区保持无外框扁平容器）。
- **弹窗滚动与固定头尾范式（`Dialog` / `AlertDialog`）**：`DialogContent` 与 `AlertDialogContent` 默认自带 `max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain`，简单弹窗开箱可滚。需要固定 Header/Footer 的复杂弹窗覆写 `className="flex flex-col max-h-[88vh] overflow-hidden"` 后，内部每一层 `form` / `Tabs` 均必须传递 `flex-1 flex flex-col min-h-0`，滚动区统一使用 `flex-1 min-h-0 overflow-y-auto`。
- **`ZevTable` 进阶用法**：列宽直接配 `size: 100`（px）；固定列通过 `meta: { fixed: "left" | "right" }` 开启；列宽拖拽已内置。
- **表单与交互反馈**：`react-hook-form` + `zod`；提示用 `sonner`（耗时操作优先 `toast.promise()`）；危险确认统一走 `@/hooks/use-confirm`；等待态严守 `DESIGN.md` 7.8 节（`< 300ms` 不闪指示器，按 Spinner / Skeleton / Progress / Optimistic 分级）。
- **目录职责（`apps/admin/src`）**：`api/interface/`（实体）、`api/dto/`（请求/响应 DTO）、`components/`（业务组件）、`pages/`（业务视图，禁无意义顶标题）、`router/`、`store/`、`utils/`（工具函数集中存放）。
- **多语言**：默认中文，新增词条须同步更新 `src/locales/zh-CN.ts` 与 `en-US.ts`（`LocaleSchema` 强约束）。

## 2. 后端工程规范（`zev-go`）

- **模块化结构**：按业务拆分为 `modules/{module_name}`，包含 `controller/`、`service/`、`entity/`、`dto/`、`init.go`。
- **职责细则**：
  - `controller/` 极度轻量化，仅参数绑定与调用 `pkg/response` 返回；禁止引入 `gorm`、访问 `.DB` 或就地定义 DTO 结构体。
  - `service/` 承接业务逻辑、鉴权计算与复杂数据聚合（如系统主机与心跳采集在 `modules/system/service/dashboard_metrics.go`，AI 态势聚合与实时遥测在 `modules/agent/service/dashboard.go`）。
  - `seed/seed.json` 仅在项目初始化时使用。
- **核心基类复用**：优先复用 `pkg/crud` 泛型基类、`pkg/jwtx`、`pkg/event`、`pkg/response` 与 `pkg/swagger`（Handler 须写规范 Swagger 注释，由 `air` 触发 `swag init`）。
