# Zev Web Frontend

Zev 项目的现代前端工程，采用 **pnpm workspace** 搭建的 Monorepo 架构。

## 🚀 技术栈

- **核心框架**: React 19 + TypeScript + Vite 8
- **路由与状态**: TanStack Router（运行时无刷新动态路由树）+ TanStack Query v5 + Zustand v5
- **表格与虚拟滚动**: TanStack Table + TanStack Virtual（封装为 `ZevTable`，支持树表格连接线与展开动画、筛选胶囊、浮动批量操作栏）
- **样式与动效**: Tailwind CSS v4、shadcn/ui、animate-ui、Motion、Recharts v3、Three.js / WebGL、cmdk、Sonner
- **表单与校验**: React Hook Form + Zod
- **工程与组件台**: Biome（Lint & Format）+ Storybook 10（静态构建预览）

## 📂 目录结构

```text
zev-web/
├── apps/
│   └── admin/              # 管理后台子应用 (Vite SPA)
│       ├── .storybook/     # Storybook 10 配置（支持明暗主题切换）
│       └── src/
│           ├── api/        # Axios 封装（GET 并发去重、4xx 禁重试、Toast 去重）与模块接口
│           ├── components/ # ZevTable、TreeTableCell、BulkActionsBar、DangerConfirmDialog、DeptSelect 等
│           ├── layouts/    # 侧边栏（含在线成员 Avatar Group）、顶栏（5 层水彩语言切换等）
│           └── pages/      # 3D 沙盘仪表盘、系统管理、AI Agent、文件存储、消息与个人中心
├── packages/
│   ├── ui/                 # 共享组件库 (@zev/ui)：shadcn/ui、Animate UI、Chart、Tracker、BarList、NumberStepper、Chat 原语等
│   └── bot-avatar/         # 动态形象引擎 (@zev/bot-avatar)：扁平/毛绒双风格、8 表情、15 状态动效、3 种过渡风格
├── biome.json              # 全局代码规范配置
├── pnpm-workspace.yaml
└── package.json            # 根级脚本
```

## 🛠️ 快速开始

### 环境要求

- Node.js v20+（Docker 镜像使用 Node 22）
- pnpm v10+

### 常用命令

```bash
# 安装依赖
pnpm install

# 启动开发服务器（API 默认代理至 http://localhost:8080）
pnpm run dev

# 构建生产静态产物（输出至 apps/admin/dist）
pnpm run build

# 启动 Storybook 本地开发
pnpm run storybook

# 构建 Storybook 静态站点（Docker 生产/预览容器默认采用此方式 + Nginx 托管于 6006 端口）
pnpm run build-storybook

# 代码检查（Biome + TypeScript）与自动格式化
pnpm run lint
pnpm run format
```

## 🎨 Storybook 组件预览

Storybook 自动扫描 `apps/admin/src`、`packages/ui/src` 和 `packages/bot-avatar/src` 下的 `*.stories.tsx`，当前已覆盖 **21 个**组件示例，包括：

- `@zev/bot-avatar`（扁平/毛绒、15 种状态与过渡风格）
- `@zev/ui`（`Button`、`Chart`、`Tracker`、`AnimateUI`、`NumberStepper`、`DeltaBadge`、`ShinyButton`、`BarList`、`BlurFade`、`Empty`、`ChatPrimitives`）
- 管理后台业务组件（`ZevTable`、`TreeTable`、`BulkActionsBar`、`DangerConfirmDialog`、`DeptTreeSelect`、`ApprovalActionCard`、`SidebarOnlineUsers`、`FileTypeIllustration`、`ZevLogo`）

## 📝 工程约定

- **请求去重与错误处理**：[api/request.ts](./apps/admin/src/api/request.ts) 对并发相同 GET 请求共享在途 Promise，并对 `403`/`500`/网络错误 Toast 去重；[api/queryClient.ts](./apps/admin/src/api/queryClient.ts) 对 `4xx` 错误禁重试。
- **权限感知 UI**：数据表格在当前用户无任何行操作权限时自动隐藏「操作」列，避免出现空白列。
