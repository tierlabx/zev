# Zev 视觉设计系统宪法（DESIGN.md）

> **版本**：v2.3 · 月雾霜瓷 × 墨曜丝绒 · 莫兰迪流体高定（Zev Morandi Silver Ink Kinetic）
> **地位**：Zev 全仓库唯一权威视觉真相来源（Single Source of Truth）。适用于管理端、登录体验、AI Agent 编排工作台、高密度数据表格与 3D 实时拓扑沙盘。
> **生效声明**：本文正式锁定官方 Logo 为 **「流澜 · Flow Z」**，并完成零泛黄清透色温校准（全中性灰阶严守 `B ≥ G ≥ R`），全面取代早期“默认亮蓝”、v1.0 青绿色及 v2.0 暖黄偏色提案；v2.2 进一步确立跨场景转场与登录异步防重入协议、双鲤入池冷启动与两套官方登录过场规范，以及顶栏 Theme Settings 抽屉设计标准；v2.3 补齐等待分级与异步反馈协议（300ms 防闪烁阈值、Spinner / Skeleton / Progress / Optimistic UI 选型）、日常路由切换性能预算以及文件/媒体占位视觉规范；产品交互逻辑与接口字段契约以对应模块文档及 OpenAPI 为准。

---

## 1. 品牌哲学与视觉人格

### 1.1 视觉灵魂：月雾霜瓷 × 墨曜丝绒 · 双锦鲤流体张力

**Zev**（希伯来语“狼”，寓意敏锐、沉稳、果敢协同）的视觉生命力根植于登录页备受喜爱的 **「黑白双锦鲤动态波浪流体」**——清透、高级、略带冷银雾气的东方当代黑白灰张力、克制 3D 丝绸柔光、书法墨脊般的精准转折，以及如丝绸般顺滑的游曳节律。

Zev 的设计人格融汇三重高定标杆，但只服务于 Zev 自身：
- **清透莫兰迪月雾材质**：严禁刺眼纯白 `#FFFFFF`、死寂纯黑 `#000000`，同时**严禁米黄/旧纸泛黄偏色**；以 `B ≥ G ≥ R` 的月雾霜瓷与墨曜丝绒构筑如当代美术馆与精密仪器般的通透底盘；
- **双锦鲤的东方流体生命力**：色彩极度克制，而把视觉张力倾注于丝绸雕塑般的 3D 光影、有机游鱼流线与克制氛围微动效；
- **Apple HIG / Linear / Vercel Geist 的工程精密度**：精确的霜银发丝边框、等宽数据排版、指针微光反馈与 60FPS 物理弹簧交互，兼顾高审美与重度生产力操作效率。

### 1.2 三大核心支柱

1. **零泛黄清透黑白灰 × 克制莫兰迪**：底盘严守 `B ≥ G ≥ R` 月雾霜瓷与墨曜丝绒阶梯（微倾 1%–2% 冷银雾气，既不偏黄成米纸，也不偏蓝成 Tailwind Slate）；仅用 5 支清雅低饱和莫兰迪语义色表达数据、状态与能量流；彻底杜绝默认 Tailwind 亮蓝（`#2563eb`）、青绿色（`#087f78`）与高饱和荧光色。
2. **有生命的流体与物理动势**：交互遵循弹簧物理与因果反馈，允许克制的莫兰迪氛围微动效为界面注入温度与呼吸感，同时严守不干扰内容阅读与自动休眠的性能底线。
3. **高密度可读性与真实数据诚实度**：高密度表格、KPI 与拓扑沙盘兼顾信息吞吐与优雅留白；后端真实数据优先，低量/零态同样具备体面的视觉完成度。

---

## 2. 完整色阶系统与 Tailwind CSS v4 `@theme` 映射

### 2.1 10 阶零泛黄莫兰迪中性灰阶（Neutral Scale）

全套中性灰阶严格满足 **`B ≥ G ≥ R`** 零黄偏准则（微倾 1%–2% 清冷银雾感，绝不偏黄成旧米纸，也绝不偏蓝成默认 Slate 灰），与登录页黑白双锦鲤质感浑然一体。

| 色阶 | Hex | RGB（`B ≥ G ≥ R`） | 角色定位 | 典型用途 |
| --- | --- | --- | --- | --- |
| `neutral-50` | `#FDFDFE` | `253, 253, 254` | 霜瓷高光白 | 浅色悬浮亮面与高光 |
| `neutral-100` | `#FAFBFD` | `250, 251, 253` | 微冷柔瓷白 | 浅色常规卡片与基础面板（非刺眼 `#FFF`） |
| `neutral-150` | `#F3F4F6` | `243, 244, 246` | 月雾霜瓷灰 | 浅色整页画布底板（清透零泛黄） |
| `neutral-200` | `#E9ECEF` | `233, 236, 239` | 银雾嵌入槽 | 浅色嵌入槽、分段控件轨、KPI 底池 |
| `neutral-300` | `#DDE0E5` | `221, 224, 229` | 霜银发丝线 | 浅色 1px 主边框与分隔线 |
| `neutral-400` | `#C5CAD2` | `197, 202, 210` | 强调霜银线 | 浅色强边框、悬浮/聚焦前边框 |
| `neutral-500` | `#9CA2AE` | `156, 162, 174` | 浅月雾灰 | 浅色微弱提示、禁用态、次级刻度 |
| `neutral-600` | `#727782` | `114, 119, 130` | 烟银辅助灰 | 浅色辅助说明、单位、时间戳 |
| `neutral-700` | `#4A4E57` | `74, 78, 87` | 深烟银灰 | 浅色次级正文（对比度 > 8.0:1） |
| `neutral-800` | `#1F232B` | `31, 35, 43` | 曜石浮面 | 深色悬浮层与弹出卡片 |
| `neutral-850` | `#171A20` | `23, 26, 32` | 墨曜暗面 | 深色基础面板与侧栏 |
| `neutral-900` | `#181A1F` | `24, 26, 31` | 墨曜主墨 | 浅色主文字与主按钮（对比度 > 16.5:1） |
| `neutral-950` | `#111317` | `17, 19, 23` | 墨曜丝绒 | 深色整页画布底板（清透深邃，绝非 `#000000`） |

> 深色态专用月银文字阶梯：主文字/主按钮 `--color-ink` `#ECEEF2`（`236,238,242`）、次级文字 `#B3B8C2`（`179,184,194`）、辅助文字 `#818794`（`129,135,148`）、微弱提示 `#555B66`（`85,91,102`）、嵌入槽 `#13161B`（`19,22,27`）。

### 2.2 莫兰迪 5 支清雅语义与拓扑能量色盘

同步去土黄、降低暖黄饱和度，与清冷月雾霜瓷及墨曜丝绒高度契合：

| 语义名称 | 浅色主色 | 浅色软底（`soft`） | 深色主色 | 深色软底（`soft`） | 严格适用场景 |
| --- | --- | --- | --- | --- | --- |
| **雾霾蓝灰（Mist）** | `#627D98` | `#E8EEF4` | `#87A5C2` | `rgba(135,165,194,0.16)` | Agent 编排流、主路由、信息提示、登录趋势 |
| **燕麦铂银（Platinum / Sand）** | `#9C8F7E` | `#F0EEEB` | `#BFB3A2` | `rgba(191,179,162,0.16)` | 工具/算力流、高定掠光、轻度退化提醒、业务操作趋势 |
| **烟青鼠尾草（Sage）** | `#62877B` | `#E6EFEA` | `#84ADA0` | `rgba(132,173,160,0.16)` | 在线健康、运行成功、完成状态、正常心跳 |
| **暮雾灰紫（Plum）** | `#7F7796` | `#ECEAF3` | `#A29ABA` | `rgba(162,154,186,0.16)` | 事件总线、链路追踪、审计持久化 |
| **灰玫瑰陶红（Clay）** | `#B26A6A` | `#F5E9E9` | `#D18B8B` | `rgba(209,139,139,0.17)` | 异常故障、失败趋势、熔断回退、高危操作 |

- **图表扩展序列表（6–8 序列）**：优先按 `Mist -> Sand(Platinum) -> Sage -> Plum -> Clay -> Neutral-600` 顺序取色，严禁引入高饱和荧光绿/亮蓝/正红。图表区分不得仅依赖色相，需辅以图例文字、数值标签或形态差异。
- **高定微光渐变（极克制使用）**：仅用于「流澜 · Flow Z」悬停掠光、指针边框微光与 3D 选中节点顶环：
  - 浅色：`linear-gradient(120deg, #181A1F 0%, #4A4E57 52%, #9C8F7E 100%)`
  - 深色：`linear-gradient(120deg, #ECEEF2 0%, #B3B8C2 52%, #BFB3A2 100%)`

### 2.3 Tailwind CSS v4 `@theme` 完整映射

```css
@import "tailwindcss";

@theme {
  /* 10 阶零泛黄莫兰迪中性灰阶原语（严格 B >= G >= R） */
  --color-ink-50: #fdfdfe;
  --color-ink-100: #fafbfd;
  --color-ink-150: #f3f4f6;
  --color-ink-200: #e9ecef;
  --color-ink-300: #dde0e5;
  --color-ink-400: #c5cad2;
  --color-ink-500: #9ca2ae;
  --color-ink-600: #727782;
  --color-ink-700: #4a4e57;
  --color-ink-800: #1f232b;
  --color-ink-850: #171a20;
  --color-ink-900: #181a1f;
  --color-ink-950: #111317;

  /* 语义表面与文字（默认 Light：月雾霜瓷 Morandi Silver Mist） */
  --color-canvas: var(--color-ink-150);
  --color-surface: var(--color-ink-100);
  --color-surface-raised: var(--color-ink-50);
  --color-surface-inset: var(--color-ink-200);

  --color-ink: var(--color-ink-900);
  --color-ink-secondary: var(--color-ink-700);
  --color-ink-muted: var(--color-ink-600);
  --color-ink-faint: var(--color-ink-500);

  --color-line: var(--color-ink-300);
  --color-line-strong: var(--color-ink-400);
  --color-glint: rgba(255, 255, 255, 0.94);

  /* 主交互焦点（浅色：墨曜主墨 / 深色：羊脂月银） */
  --color-accent: #181a1f;
  --color-accent-hover: #2b2e36;
  --color-accent-fg: #fafbfd;
  --color-accent-soft: #e6e9ef;

  /* 莫兰迪 5 支清雅语义与拓扑能量色盘 */
  --color-morandi-mist: #627d98;
  --color-morandi-mist-soft: #e8eef4;
  --color-morandi-sand: #9c8f7e;
  --color-morandi-sand-soft: #f0eeeb;
  --color-morandi-sage: #62877b;
  --color-morandi-sage-soft: #e6efea;
  --color-morandi-plum: #7f7796;
  --color-morandi-plum-soft: #eceaf3;
  --color-morandi-clay: #b26a6a;
  --color-morandi-clay-soft: #f5e9e9;

  --color-success: var(--color-morandi-sage);
  --color-success-soft: var(--color-morandi-sage-soft);
  --color-warning: var(--color-morandi-sand);
  --color-warning-soft: var(--color-morandi-sand-soft);
  --color-danger: var(--color-morandi-clay);
  --color-danger-soft: var(--color-morandi-clay-soft);
  --color-info: var(--color-morandi-mist);
  --color-info-soft: var(--color-morandi-mist-soft);

  --color-flow-agent: var(--color-morandi-mist);
  --color-flow-tool: var(--color-morandi-sand);
  --color-flow-health: var(--color-morandi-sage);
  --color-flow-event: var(--color-morandi-plum);
  --color-flow-error: var(--color-morandi-clay);

  /* 圆角阶梯 */
  --radius-xs: 0.375rem;   /* 6px：徽章、快捷键键帽 */
  --radius-sm: 0.625rem;   /* 10px：按钮、输入框、下拉项 */
  --radius-md: 0.875rem;   /* 14px：投影铭牌、次级浮块 */
  --radius-lg: 1.125rem;   /* 18px：悬浮面板、对话框、卡片 */
  --radius-xl: 1.5rem;     /* 24px：3D 舞台与登录主卡 */
  --radius-pill: 999px;    /* 仅限状态胶囊、分段开关、头像 */

  /* 字体栈 */
  --font-sans: "Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-data: "JetBrains Mono", "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;

  /* 阴影阶梯（零黄偏墨曜基色） */
  --shadow-xs: 0 1px 2px rgba(17, 19, 23, 0.04);
  --shadow-soft: 0 2px 10px rgba(17, 19, 23, 0.04), 0 14px 34px rgba(17, 19, 23, 0.06);
  --shadow-panel: 0 4px 16px rgba(17, 19, 23, 0.05), 0 24px 54px rgba(17, 19, 23, 0.08);
  --shadow-popover: 0 8px 24px rgba(17, 19, 23, 0.09), 0 2px 6px rgba(17, 19, 23, 0.05);
  --shadow-focus: 0 0 0 3px rgba(24, 26, 31, 0.14);

  /* 缓动曲线 */
  --ease-silk: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
}

:root {
  color-scheme: light;
  --color-surface-glass: rgba(250, 251, 253, 0.80);
  --color-surface-glass-strong: rgba(250, 251, 253, 0.92);
  --border-glow-color: rgba(156, 143, 126, 0.36);
}

.dark {
  color-scheme: dark;
  /* Dark：墨曜丝绒 Morandi Ink Obsidian */
  --color-canvas: #111317;
  --color-surface: #171a20;
  --color-surface-raised: #1f232b;
  --color-surface-inset: #13161b;
  --color-surface-glass: rgba(23, 26, 32, 0.78);
  --color-surface-glass-strong: rgba(27, 31, 38, 0.90);

  --color-ink: #eceef2;
  --color-ink-secondary: #b3b8c2;
  --color-ink-muted: #818794;
  --color-ink-faint: #555b66;

  --color-line: rgba(240, 242, 246, 0.09);
  --color-line-strong: rgba(240, 242, 246, 0.18);
  --color-glint: rgba(240, 242, 246, 0.12);

  --color-accent: #eceef2;
  --color-accent-hover: #f5f7fa;
  --color-accent-fg: #111317;
  --color-accent-soft: rgba(236, 238, 242, 0.10);

  --color-morandi-mist: #87a5c2;
  --color-morandi-mist-soft: rgba(135, 165, 194, 0.16);
  --color-morandi-sand: #bfb3a2;
  --color-morandi-sand-soft: rgba(191, 179, 162, 0.16);
  --color-morandi-sage: #84ada0;
  --color-morandi-sage-soft: rgba(132, 173, 160, 0.16);
  --color-morandi-plum: #a29aba;
  --color-morandi-plum-soft: rgba(162, 154, 186, 0.16);
  --color-morandi-clay: #d18b8b;
  --color-morandi-clay-soft: rgba(209, 139, 139, 0.17);

  --border-glow-color: rgba(191, 179, 162, 0.30);
  --shadow-soft: 0 2px 12px rgba(0, 0, 0, 0.30), 0 16px 38px rgba(0, 0, 0, 0.38);
  --shadow-panel: 0 8px 22px rgba(0, 0, 0, 0.42), 0 28px 60px rgba(0, 0, 0, 0.50);
  --shadow-popover: 0 12px 32px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.36);
  --shadow-focus: 0 0 0 3px rgba(236, 238, 242, 0.22);
}
```

---

## 3. 表面海拔（Elevation）、光影、材质与发丝边框体系

Zev 不依赖生硬色块或夸张阴影区分层级，而是通过 **5 级表面海拔 + 顶部 1px 丝绸折光 + 清透墨曜环境光影** 构建通透纵深。

| 海拔层级 | Token | 材质特征 | 边框与光影 | 典型使用位置 |
| --- | --- | --- | --- | --- |
| **E0 画布层** | `--color-canvas` | 月雾霜瓷 / 墨曜丝绒底 | 极柔和冷银径向环境光晕 | 整页背景、3D 沙盘远景 |
| **E1 基础面** | `--color-surface` | 不透明微冷瓷白 / 墨曜暗面 | `1px solid var(--color-line)` | 侧边栏、顶栏、表格主区、详情面板 |
| **E2 嵌入槽** | `--color-surface-inset` | 哑光微凹银雾槽 / 曜石深槽 | `1px solid var(--color-line)`，无投影 | 输入框、分段控件轨、表头与表单槽 |
| **E3 莫兰迪毛玻璃浮面** | `--color-surface-glass` | `backdrop-filter: blur(18px) saturate(1.08)` | 顶缘 `inset 0 1px 0 var(--color-glint)` + `var(--shadow-panel)` | 仪表盘悬浮卡片、登录卡、工具轨 |
| **E4 顶层浮窗** | `--color-surface-raised` | 高可读霜瓷高光 / 曜石浮面 | `1px solid var(--color-line-strong)` + `var(--shadow-popover)` | 下拉菜单、Tooltip、`⌘K` 命令面板、Dialog、Toast |

### 材质与光影细节准则
1. **严禁“卡片套卡片”嵌套边框**：E3 悬浮玻璃面板内部禁止再嵌套带圆角边框的子卡片；统一使用极细发丝分隔线（`border-border/65`）、精准字号/字重对比与留白对齐组织 2×2 KPI、趋势条、枢纽排行与运行账本。
2. **指针追踪微光边框**：悬浮面板可通过 `pointermove` 更新 `--mx / --my` CSS 变量，在 `::after` 边框掩膜上投射克制的燕麦铂银微光；触屏与减动画模式下静默关闭。
3. **毛玻璃使用边界与去廉价装饰**：仅用于下方存在 3D 沙盘或流体背景的浮层；常规列表、表单与表格严禁叠加大面积毛玻璃；严禁在登录卡或面板角落堆砌 `blur-3xl` 圆形雾团光斑。
4. **浏览器原生表面莫兰迪主题化**：全局 `::selection`（浅色雾蓝柔底配墨曜文字、深色雾蓝柔底配月银文字）、`caret-color: var(--color-primary)`、6px 莫兰迪细滚动条（`scrollbar-width: thin` + `::-webkit-scrollbar`）以及链接 `text-underline-offset: 3px` 均纳入设计系统统一管控。

---

## 4. 字体与排版系统

### 4.1 字族策略
- **界面与中文正文**：优先使用离线本地高可读无衬线栈（`Inter / SF Pro Display / PingFang SC / Hiragino Sans GB / Microsoft YaHei`），零外部 CDN 字体加载阻塞。
- **数字、延迟、版本、ID、时间戳**：统一使用 `--font-data` + `font-variant-numeric: tabular-nums`，确保表格纵列与实时跳动指标绝对对齐。

### 4.2 完整字阶、行高与字距表

| 层级 | 字号 / 行高 | 字重 | 字距（tracking） | 用途 |
| --- | --- | --- | --- | --- |
| Display | `30px / 36px` | `650` | `-0.03em` | 品牌字标展演、登录欢迎主标 |
| Page Title | `20px / 28px` | `640` | `-0.02em` | 独立配置页/详情页标题（仪表盘不使用页顶大标题） |
| KPI Value | `21px–24px / 26px` | `640` | `-0.02em` | 核心指标大数字（强制 `tabular-nums`） |
| Section Title | `14px–15px / 20px` | `620` | `-0.01em` | 卡片眉题、抽屉/弹窗标题 |
| Body | `13.5px–14px / 21px` | `450` | `0` | 正文、表格单元格、表单输入 |
| Label / Nav | `12.5px–13px / 18px` | `520` | `0` | 导航项、按钮、表单标签 |
| Caption / Meta | `11px–12px / 16px` | `480` | `0.01em` | 图例、时间戳、辅助提示、状态徽章 |

### 4.3 中文 KPI 零折行与无冗余标题规范
- **中文指标标题强制单行**：所有 KPI 标签、状态胶囊、按钮与导航项设置 `white-space: nowrap; word-break: keep-all;`。
- **容器最小安全宽**：桌面端双列 KPI 卡单格 `minmax(150px, 1fr)`，左指标浮板总宽 `344px–356px`，右态势浮板总宽 `324px–340px`；数值与单位分层排列，趋势徽章独立靠右，绝不挤压中文指标名。
- **去除冗余顶标题组合**：主工作台与 3D 仪表盘不在页面顶部堆叠“大标题 + 长副标题”占高区块，直接把空间留给数据、表格与 3D 舞台。

---

## 5. 空间节奏、栅格断点、圆角与密度体系

### 5.1 4px 基准空间节奏
严格采用 `4 / 8 / 12 / 16 / 20 / 24 / 32 / 48` 间距阶梯：
- 控件内部图文间距：`6px–8px`
- 同组指标格间距：`10px–12px`
- 悬浮卡片内边距：`15px–18px`，卡片间间距：`12px–14px`
- 仪表盘右侧浮板与最右独立工具轨间距：`>= 18px`

### 5.2 响应式栅格断点

| 断点 | 宽度区间 | 布局行为 |
| --- | --- | --- |
| `xl`（宽屏工作台） | `>= 1440px` | 侧栏可展开 `216px` 或收起 `64px`；仪表盘左右浮板分立，中央 3D 舞台净宽 `>= 620px` |
| `lg`（标准桌面） | `1240px – 1439px` | 侧栏默认紧凑 `64px` 导览轨；左右浮板紧凑定位，中央 3D 舞台净宽 `>= 500px` |
| `md`（平板/半屏） | `768px – 1239px` | 3D 舞台独立置顶（高 `460px–480px`），左右指标浮板自然回流至舞台下方自适应多列网格，绝不叠压地形 |
| `sm`（移动视图） | `< 768px` | 侧栏收敛为抽屉菜单，指标卡单列/双列自适应，表格自动开启横向滚动与固定首列 |

### 5.3 界面密度（Density）策略
- **舒适态（Default）**：导航行高 `40px`、按钮与输入框高 `36px`、卡片内边距 `16px–18px`。
- **紧凑态（Compact / ZevTable 高密度模式）**：表格行高 `38px–42px`、单元格内边距 `8px 12px`、筛选工具条 `32px`，适合高频后台管理与日志审计。

---

## 6. 动效设计语言（Motion Language）与性能规范

### 6.1 物理弹簧预设（对接 `motion/react` / Animate UI）

| 预设名 | `stiffness` | `damping` | `mass` | 适用交互 |
| --- | --- | --- | --- | --- |
| `ink-snap` | `480` | `36` | `0.72` | 按钮按压、开关拨动、工具轨激活、Tab 选中滑块 |
| `silk-glide` | `260` | `30` | `0.90` | 面板展开、侧栏折叠、手风琴、筛选重排、聚焦迁移 |
| `koi-camera` | `155` | `26` | `1.15` | 3D 沙盘镜头惯性阻尼旋转、点击节点双向聚焦运镜 |
| `stone-settle` | `220` | `32` | `1.00` | 明暗主题平滑过渡、快照/零态切换、弹窗入离场 |

### 6.2 时长与缓动表

| 动效等级 | 时长 | 曲线 | 场景 |
| --- | --- | --- | --- |
| 即时微反馈 | `120–180ms` | `--ease-silk` | Hover 边框提亮、按钮按压、Tooltip 显现 |
| 状态与面板过渡 | `220–340ms` | `--ease-silk` | 主题切换、侧栏收放、抽屉/弹窗、分段控件滑移 |
| 品牌与镜头编排 | `520–1050ms` | `--ease-expo` | Logo 悬停掠光、3D 沙盘节点聚焦运镜 |

### 6.3 性能优先原则与合理布局过渡边界
- **GPU 合成层优先**：常规高频微交互（按钮、列表悬停、浮层显现、进度条缩放、图标位移）优先使用 `transform`、`opacity`、`clip-path`、`stroke-dashoffset`。
- **允许合理布局过渡的场景**：在 **侧栏展开/折叠、手风琴内容展开、表单校验消息平滑撑开、以及 `motion/react` 共享布局变形（`layout` / `layoutId`）** 等低频、明确由用户触发的交互中，**允许使用布局过渡或尺寸插值**，以获得 Apple / Linear 级自然连贯的空间变形体验。
- **需要避开的性能陷阱**：避免在 **虚拟滚动表格行内部、百行以上列表项同时动画、以及高频 `scroll` / `pointermove` 回调中** 反复读写触发同步回流（Layout Thrashing）的几何属性。

### 6.4 氛围动效美学规范（Ambient Motion Policy）
Zev 推崇克制而富有诗意的氛围生命力，**允许并鼓励保留、美化与莫兰迪墨韵风格统一的氛围微动效**，包括但不限于：
- **登录页黑白双锦鲤动态波浪流体**；
- **侧栏克制氛围微动效**（如将 `<SidebarFireworksBackground />` 或侧栏轻粒子统一调校为莫兰迪燕麦铂银、雾霾蓝灰与烟青鼠尾草微光粒子，低对比、慢节奏、轻盈不喧宾夺主）；
- **3D 拓扑沙盘水墨波浪与游鱼拖尾粒子**。

所有氛围微动效必须同时满足三条美学与性能底线：
1. **绝不抢夺正文对比度**：氛围元素峰值不透明度受控（浅色通常 `<= 0.35`，深色 `<= 0.40`），背景与文字对比度始终满足 WCAG 标准；
2. **离屏与失焦自动休眠**：统一绑定 `document.visibilitychange` 与 `IntersectionObserver`，页面切换或容器不可见时自动暂停 `requestAnimationFrame`，并限制 `dpr <= 2`；
3. **尊重系统与用户减动画偏好**：严格响应 `prefers-reduced-motion: reduce` 与项目 `useShouldReduceMotion()`，开启后平滑降级为优雅的静态水墨肌理或单帧静帧。

### 6.5 跨场景转场、日常切页预算与防重入原则
- **自然延续，禁用 Logo 闪屏**：页面进出由既有视觉元素（如登录页双锦鲤与水墨流体）自然承接，严禁阻断式全屏 Logo 遮罩。
- **切页动画与预加载协同**：工作台主视图保留 `PageTransition`（`iris`）流转体验，依托 `defaultPreload: "intent"` 悬停预加载分包减少点击后的等待空窗，并在固定视口容器内隔离快照避免遮挡顶栏与侧栏。
- **异步全程锁定**：跨场景提交（如登录进入工作台）在鉴权、拉取数据与目标页就绪的全链路中保持交互锁定，杜绝空窗期重复触发；慢网时以柔和流动等待态自然过渡，仅明确失败时回退解锁。
- **减动画底线**：`prefers-reduced-motion: reduce` 下所有跨场景过场降级为干脆轻淡切，不削弱防重入锁定。

---

## 7. 全站核心组件设计规范

### 7.1 App Shell（侧栏 + 顶栏 + 内容舞台）
- **品牌字标**：全站统一为 **`Zev`** + 选定的原创动态标志，移除 `Admin` 等脚手架后缀；移除底部冗余版权 Footer（版本与诊断收归账户菜单或关于页）。
- **侧栏（Sidebar）**：支持 `216px` 展开态与 `64px` 导览轨平滑折叠（允许布局宽度过渡）；背景可承载莫兰迪低饱和微光粒子/轻烟花氛围层；激活项严禁在圆角容器单侧贴竖条，统一采用整块克制莫兰迪浅底（`bg-accent`）+ 高对比墨曜/月银文字与图标字重区分焦点，确保导航在任何主题下轻盈清晰。
- **顶栏（Topbar，高 `56px`）**：左侧聚合品牌/面包屑与运行状态微胶囊；右侧聚合全局 `⌘K` 命令检索入口、明暗主题切换、**紧邻明暗切换旁的主题设置入口**、语言/通知与账户头像。多页签（若启用）以轻量化发丝下划线/柔和底色融入顶缘，不堆砌双层厚重工具栏。

### 7.2 按钮、输入框与表单控件
- **主按钮（Primary）**：浅色为墨曜主墨底 `#181A1F` + 微冷瓷白字 `#FAFBFD`；深色为羊脂月银底 `#ECEEF2` + 墨曜黑字 `#111317`。支持微妙燕麦铂银丝绸扫光与 `scale(0.985)` 按压回弹。
- **次按钮（Secondary / Ghost）**：`surface-raised` 底 + `1px solid var(--color-line)`；悬停提亮边框至 `line-strong`。
- **危险按钮（Danger）**：灰玫瑰陶红 `#B26A6A`（深色 `#D18B8B`），破坏性操作需二次确认。
- **输入框 / 选择器**：默认 `surface-inset` + `1px solid var(--color-line)` + `10px` 圆角；聚焦时切换 `var(--color-accent)` 边框 + `var(--shadow-focus)`，严禁出现默认亮蓝轮廓。

### 7.3 `ZevTable` 高密度数据表格规范
- **表头与行高**：表头使用 `surface-inset` 哑光银雾底、`12px` 中粗字重、固定吸顶；默认行高 `44px`，紧凑模式 `38px`；行分隔仅用 `1px solid var(--color-line)`，取消沉重竖向网格线。
- **数据对齐与等宽**：数值、金额、延迟、时间戳与 ID 列统一右对齐或等宽左对齐，强制 `font-data` + `tabular-nums`。
- **交互状态**：行悬停叠加极轻 `var(--color-accent-soft)`；勾选行以左侧细强调条提示；批操作栏以平滑浮条浮现；虚拟滚动行内不做重布局动画以保 60FPS 滚动丝滑。
- **状态标签**：使用莫兰迪 5 支语义软底胶囊（配 `6px` 实心圆点），严禁使用刺眼高饱和纯色徽章。

### 7.4 弹窗（Dialog）、抽屉（Drawer）、气泡与命令面板（`⌘K`）
- 遮罩层采用墨曜半透明幕布（浅色 `rgba(17,19,23,0.28)` / 深色 `rgba(0,0,0,0.58)`）配轻度模糊 `blur(4px)`；
- 浮窗主体遵循 E4 海拔：`surface-raised` 实底 + `1px solid var(--color-line-strong)` + 顶缘高光 + `shadow-popover`；
- 通用业务抽屉用于复杂表单、审计详情与 Agent 配置，默认宽度 `480px–560px`，底部操作栏吸底并带 `1px` 分隔线。
- **主题设置抽屉（Theme Settings）**：右侧 E4 轻量抽屉（约 `360px–400px`），按独立分组承载外观与动效偏好（便于持续扩展）；单选选项直接置于抽屉平面内（严禁卡片套卡片与亮蓝选中态），变更即时生效，全量接入 i18n。

### 7.5 图表与数据可视化
- 迷你趋势柱状图、折线图、24h 心跳脉冲条直接锚定于发丝基线（严禁再套嵌套圆角边框盒），配完整中文语义图例与精准悬停读数；
- 坐标轴与网格线保持低对比霜银灰（不抢数据图形主体）；零数据时展示平缓基线与明确“暂无记录”提示。

### 7.6 3D 实时拓扑沙盘（`ReliefDashboardView`）
- **画布融壳与布局对齐**：`/dashboard` 在 `<Main>` 中去除外围内边距，使 3D 舞台直接融入主工作区铺满视口；左右两侧保留两枚高通透磨砂信息面板，统一锁定 `w-[316px]`、`top-4 bottom-4`、`h-full flex flex-col` 等宽等高对齐（严禁多卡零散堆叠与嵌套套娃边框）；右侧控制轨支持全屏沉浸态，通过 `store/layout.ts` 在 `DashboardLayout` 层隐藏导航壳子并联动浏览器原生 Fullscreen；点击右侧轨迹/审批项可滑出 Trace Span 瀑布流抽屉或执行快捷审批；舞台底部悬浮 AI 对话胶囊（`StageChatDock`）可平滑展开进行即时对话联动。
- **材质与光照**：
  - 浅色态：月雾霜瓷 `#FBFDFE` 至清冷银雾 `#C4C9D2` 丝绸浮雕，山脊仅混入极克制燕麦铂银与冷银高光（绝不发黄）；Three.js PBR `roughness: 0.42`, `metalness: 0.08`；
  - 深色态：墨曜丝绒 `#111317` 至曜石冷银 `#3A404C` 雕面，山脊泛月银与燕麦铂银微光；Three.js PBR `roughness: 0.36`, `metalness: 0.14`；
  - 配合 6 阶水墨波浪等高线与细密经纬丝线。
- **游鱼拖尾流线与立体节点**：节点间采用 3D 贝塞尔空间弧线 + 渐隐彗尾“游鱼”粒子（呼应双锦鲤）；节点由落地柔影 + 双同心透视光环 + 垂直光柱 + 温润釉面球核构成；DOM 投影铭牌具备安全区裁剪与防碰撞避让算法，点击/悬停与右侧排行双向聚焦。
- **真实数据契约**：`/api/system/dashboard/stats` 仅提供主机实时健康指标 `health`（CPU / 内存 / DB 延迟）与近 24h 系统心跳 `heartbeats[]`；AI 实时态势拓扑、KPI 指标、执行轨迹与待办审批全量接入 `/api/agent/dashboard/summary` 与 SSE 实时事件流 `/api/agent/dashboard/stream`；未接入字段标明状态，严禁伪造百万级假数据。

### 7.7 登录页统一规范
- **双锦鲤开场与性能**：保留 **黑白双锦鲤动态波浪流体** 灵魂，首帧兜底与 3D 浪线平滑衔接，WebGL 就绪后由双鲤入池完成无 Logo 开场（不阻塞输入），并做好失焦暂停与减动画降级；
- **卡片与按钮**：纯净 E3 月雾毛玻璃卡片，**严禁叠加 `filter: blur()` 进场滤镜**（避免与毛玻璃冲突发糊掉帧），严禁角落堆砌 `blur-3xl` 雾团；顶部直接透明展示纯 **「流澜 · Flow Z」** 内联标志（无外框、无多余文字）；主登录按钮遵循墨曜主墨 / 羊脂月银配色，彻底去亮蓝；
- **登录过场**：支持在主题设置中切换两套与双锦鲤一脉相承的过场风格（水墨潮涌、镜头潜渊），结束帧自然溶入目标工作台画布底色。

### 7.8 等待分级、异步反馈、空态与错误态协议

等待不可避免，但等待反馈必须按耗时与可逆性精确分级，杜绝“一闪而过的抖动”或“无反馈死等”：

#### 1. 延迟防闪烁阈值（Latency Threshold）
- **`< 300ms` 静默区间**：耗时预计或实际低于 `300ms` 的请求**不单独显示** Spinner、Skeleton 或顶部进度条，避免指示器刚出现即消失造成视觉闪烁。
- **最短驻留保底**：一旦等待态触发显示，至少维持 `250–300ms` 再切回内容态，保证节奏顺滑不跳闪。

#### 2. 四类标准等待模式选型矩阵

| 模式 | 适用耗时 / 场景 | 视觉与交互规范 | 结束反馈 |
| --- | --- | --- | --- |
| **Spinner** | `0.3s – 3s` 短时同步操作（刷新、配置保存、单次校验、状态同步） | 按钮内图标**原位替换**为细线旋转指示器，保持按钮宽度锁定不抖动并禁用防重入；严禁弹出全屏遮罩 | 结束后用 E4 海拔莫兰迪 Toast 告知成功或失败 |
| **Skeleton** | 结构已知的数据/视图加载（文件网格、表格、KPI 面板、详情抽屉） | 与真实内容 **1:1 匹配尺寸、圆角与间距**（零布局跳动 / CLS）；底色 `--color-surface-inset` 配低对比银雾微呼吸扫光；减动画模式下静态纯色占位；3D 舞台加载期间渲染静态等高线剪影 | 内容到达原位轻淡替换（`120–180ms`） |
| **Progress** | `> 3s` 或多阶段耗时任务（文件上传、批量导入/导出、诊断、AI 长任务） | 使用雾霾蓝灰（`--color-morandi-mist`）进度轨，明确展示阶段标签与百分比/速率（强制 `--font-data` + `tabular-nums`）；统一收口至内联进度条或悬浮任务托盘（如 `UploadFloatingTray`），支持暂停/取消 | 明确展示完成态或逐项失败回执，提供重试入口 |
| **Optimistic UI** | 高成功率且易回退操作（重命名、打标签、开关切换、移入回收站、排序微调） | 点击瞬间**先更新本地视图**再后台静默落库，零等待感知 | 成功静默无打扰；失败时原位无损回滚，弹出灰玫瑰陶红（`--color-danger`）Toast 说明原因并附一键「重试」 |

#### 3. 媒体与文件资产占位规范
- **有封面/缩略图**：图片与已抽帧视频展示 `object-cover` 缩略图，右下角可叠一枚极克制磨砂等宽微胶囊（如视频时长 `00:18`、`font-data tabular-nums`），Hover 轻缓缩放 `scale(1.03)`（`--ease-silk`）。
- **无封面兜底**：按文件类型映射莫兰迪 5 支语义软底（`Mist / Plum / Sand / Sage / surface-inset`）+ 定制线性内联 SVG 与极小等宽扩展名角标（如 `MP4 / PDF / ZIP`）；**严禁网格内多张卡片常驻循环动画**，仅在静止态完整成立的基础上于 Hover 触发单次轻盈微动效，并尊重减动画降级。

#### 4. 真实零态、局部错误与退化态
- **真实零态**：3D 地形平复为静谧低幅水波，KPI 显示真实 `0` 与 `—`，通过左右侧面板内嵌轻量状态提示呈现，严禁在 3D 沙盘正中央渲染遮挡舞台的大浮层卡片。
- **局部错误**：仅失败卡片以灰玫瑰陶红柔提示标明失败项、最近成功时间与局部重试按钮，不阻塞其余正常面板。
- **退化与断连**：燕麦铂银/灰玫瑰陶红静态标签提示（不搞高频闪烁），断连时停止实时游鱼粒子并标注快照时间与重连入口。

---

## 8. 品牌标志（Logo）正式定型与动效规范

- **正式定型方案**：用户已正式拍板锁定 **方案 01「流澜 · Flow Z」** 为 Zev 全站唯一官方品牌标志（原方案 02「极刃」与方案 03「墨印」留存 `design/previews/logo-concepts.html` 作为历史选型归档）。
- **几何与美学特征**：对标 Airbnb 连续曲线张力 × 登录页黑白双锦鲤水脉，一笔流畅的 Z 形流体丝带折返，辅以两条极淡水韵倒影线（`<= 20px` 及纯单色剪影模式下自动隐藏倒影线并微增主线宽至 `10.6`，保障 `16px` 锐利清晰）。
- **动效与配色规格**：主丝带在浅色态由 `#181A1F → #4A4E57 → #181A1F` 渐变，深色态由 `#ECEEF2 → #B3B8C2 → #ECEEF2` 渐变；悬停或氛围巡演时，燕麦铂银流光（`#9C8F7E / #BFB3A2`）如游鱼沿墨脊滑过并在 `1050ms` 内丝滑落定，静止态本身完整成立。
- **工程铁律**：所有动态「流澜 · Flow Z」SVG 必须 **直接内联 DOM（严禁使用 `<use>` 包裹动画图形）**，避免 Shadow DOM 隔离 CSS 动画与渐变；同时严格响应 `prefers-reduced-motion: reduce`。

---

## 9. 可访问性标准与 AI 协作引用约定

### 9.1 可访问性红线（WCAG 2.1 AA+）
- **对比度**：主文字 `>= 10:1`、次级文字 `>= 7:1`、辅助标签与占位符 `>= 4.5:1`；亮暗双模独立校验，禁止靠压低 `opacity` 导致文本发糊。
- **键盘与焦点**：所有可交互元素（含 3D 节点铭牌、排行项、图例开关与工具轨）支持 `Tab` 顺序遍历、`Enter / Space` 触发与清晰可见的 `var(--shadow-focus)` 焦点环。
- **动态无障碍**：严格遵守 `prefers-reduced-motion`；所有状态变化同时提供语义色、图标/圆点与中文文案，不单靠颜色传递告警。

### 9.2 全仓库 AI 协作引用约定
- **唯一视觉真相来源**：后续更新 `AGENTS.md` 与 `.agents/rules/code.md` 时，直接引用根目录 `DESIGN.md` 作为全站视觉唯一宪法，不再在多处重复维护互相冲突的美学口号。
- **前后端实现自检清单**：新增或重构任何页面/组件时，必须核对：① 仅使用 `@theme` 语义 Token，零青绿/零默认亮蓝/零纯黑纯白硬编码；② 中文 KPI 与按钮零折行、数字 `tabular-nums`；③ 氛围动效与 3D 渲染具备失焦休眠与减动画降级；④ 真实数据与零态/错误态完整闭环；⑤ 异步等待遵循 300ms 防闪烁阈值与 Spinner / Skeleton / Progress / Optimistic 分级。

---

## 附录：离线高保真交互预览资产

- `design/previews/color-palette.html`：Zev v2.1「月雾霜瓷 × 墨曜丝绒」零泛黄交互式视觉色卡（10 阶中性灰阶 `B ≥ G ≥ R` 实时对比度检验与点击复制 + 5 支莫兰迪主色/软底色盘 + 流澜 Logo / 按钮 / 输入框 / ZevTable / 游鱼微流线实景验证）。
- `design/previews/dashboard-prototype.html`：v2.1 月雾霜瓷 × 墨曜丝绒 3D 实时拓扑沙盘高保真原型（左上角实装「流澜 · Flow Z」动态内联 Logo + 侧栏莫兰迪微光粒子氛围层 + 去黄校准 3D 丝绸浮雕山峦 + 水墨波浪等高线 + 莫兰迪游鱼拖尾粒子 + 阻尼拖拽/缩放/双向聚焦 + 明暗双模与真实零态切换）。
- `design/previews/logo-concepts.html`：品牌标志选型历史对比画册（已正式定型方案 01「流澜 · Flow Z」）。
