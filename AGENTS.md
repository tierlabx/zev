# AGENTS.md — ZEV Monorepo AI 开发入口

ZEV 是采用**墨韵莫兰迪黑白灰流体美学**（详见根目录 [DESIGN.md](DESIGN.md)）的全栈管理与 AI Agent 编排系统：`zev-go`（Go 1.25 / Gin / GORM / PostgreSQL / Swagger）+ `zev-web`（pnpm workspace + React 19 + Vite 8 + Tailwind CSS v4 + TanStack Router/Query v5 + Three.js + Animate UI + Biome + Storybook 10）。

## 常用命令

| 场景 | 命令 |
| :--- | :--- |
| 架构守卫自检（改动后必跑） | `node scripts/harness/cli.mjs check`（支持 `--json`） |
| 全量验证闭环（提交前必跑） | `node scripts/harness/cli.mjs verify` |
| 防熵增巡检（按需触发） | `node scripts/harness/cli.mjs entropy` |
| 长任务账本管理 | `node scripts/harness/cli.mjs plan <new\|list\|status\|archive>` |
| 后端测试 | `cd zev-go && go test ./...` |
| 前端校验与类型检查 | `cd zev-web && pnpm lint` |

## 不可逾越的架构铁律

1. **后端严格三层**：`controller/` 仅绑定参数并调用 `pkg/response` 返回，**禁止**引入 `gorm`、访问 `.DB` 或就地定义非 `*Controller` 结构体；依赖单向收敛（`controller -> service -> dto/entity`）。
2. **前端禁止硬刷新与原生弹窗**：严禁 `window.alert/confirm/prompt`（用 `@/hooks/use-confirm` 与 `sonner`）；登录/登出/401 必须走 [session.ts](zev-web/apps/admin/src/router/session.ts) 无刷新切换。
3. **UI 与组件库红线**：所有视觉、配色、排版、动效与品牌规范以 [DESIGN.md](DESIGN.md) 为唯一标准；`pages/` 内严禁顶部无意义正副标题；基于 Radix 的弹出层严禁传入 `forceMount`；`Tabs` 禁回退 `@animate-ui/react/primitives/tabs` 或重新导出 `TabsContents`，`DialogContent` 须保留默认 `max-h-*` 与 `overflow-y-auto` 滚动兜底；锁定 Tailwind CSS v4（禁止 `tailwind.config.*` 与 `shadcn add chart`）。
4. **多语言与类型安全**：禁止 `any`；`zh-CN.ts` 与 `en-US.ts` 通过 `LocaleSchema` 强对齐。
5. **前后端路由同步**：各模块 `modules/*/seed/seed.json`（如 [system/seed.json](zev-go/modules/system/seed/seed.json)、[agent/seed.json](zev-go/modules/agent/seed/seed.json)、[storage/seed.json](zev-go/modules/storage/seed/seed.json)）中的页面组件必须在 [components.tsx](zev-web/apps/admin/src/router/components.tsx) 注册。

## 按需查阅文档导航（单一事实来源）

| 文档 | 职责边界与何时阅读 |
| :--- | :--- |
| [视觉与动效设计语言](DESIGN.md) | **唯一视觉宪法**：莫兰迪墨韵色阶、Token、排版、动效物理、等待分级、组件与 3D 沙盘设计标准 |
| [前后端工程规范细则](.agents/rules/code.md) | 框架用法、Animate UI 防踩坑、ZevTable 布局与列固定、后端 `pkg/` 基类用法 |
| [系统架构与 Harness 守卫手册](docs/architecture/system-map.md) | 理解模块注册、动态路由链路、10 条守卫规则与豁免语法时 |
| [文件与对象存储架构手册](docs/architecture/storage-module.md) | 理解多对象存储驱动、RustFS/S3 接入、分片续传与 `<FilePickerDialog>` 复用时 |
| [Agent 子系统架构蓝图](docs/architecture/agent-module-blueprint.md) | 规划或实施 ZEV 业务侧 Agent Harness 模块时 |
| [长任务账本模板](docs/exec-plans/TEMPLATE.md) | 跨会话大型需求需要持久化进度与交接状态时 |

## 标准作业闭环

1. **接手上下文**：跨会话大任务先运行 `node scripts/harness/cli.mjs plan status` 查看 [active/](docs/exec-plans/active/.gitkeep) 目录。
2. **小步修改与自检**：每完成一个功能块运行 `node scripts/harness/cli.mjs check`，按 `remediation` 提示修复违规。
3. **收尾验收**：提交前运行 `node scripts/harness/cli.mjs verify`，确认全部测试与类型检查通过。
