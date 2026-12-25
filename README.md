# Zev

<p align="center">
    <img src="./images/logo-animated.svg" alt="Zev Logo" width="100" height="100" />
</p>

发音 `/zev/` 顺口。希伯来本源：**狼**，寓意果敢沉稳、靠谱有担当。

Zev 是一个现代化的全栈管理底座与 AI Agent Harness 平台，采用 **Go 1.25（Gin + GORM）** 作为后端引擎、**React 19（Vite 8 + pnpm Monorepo）** 作为前端工作台，支持多种部署方式与高度可定制的视觉交互体验。

## ✨ 核心特性

- **RBAC 权限与组织体系**：用户、角色、菜单、部门（树形结构 + 连接线与展开动画）、字典管理，内置 **5 级行级数据权限（DataScope）**、二次输入确认高危删除、表格状态/角色筛选与无权限自动隐藏操作列。
- **AI Agent Harness 子系统**：多模型供应商网关（加密凭据存储与连通性测试）、智能体编排与工具目录、SSE 流式对话（含仪表盘底部悬浮对话胶囊）、高危工具人工审批、Trace Span 瀑布流钻取、Eval 评测数据集与自动执行。
- **3D 莫兰迪沙盘仪表盘**：全画幅 3D 实时可观测拓扑舞台，接入 `/api/agent/dashboard/stream` SSE 遥测流联动节点光环与流向脉冲。
- **工业数字孪生与实时监控大屏（`apps/screen`）**：独立 Three.js WebGL2 大屏子应用，提供 **工业能碳总控**（3D 厂区实体/线框双态 + 构成下钻 + 5 大工序管线）、**智算中枢**（48 座液冷 GPU 机柜 + 弧形 RDMA 飞线 + 32×H200 热力矩阵）、**机械之眼**（主机遥测终端）三块专属固定配色大屏与顶部多屏切换菜单。
- **多驱动文件存储中心**：统一抽象 `Local` / 自建 `RustFS` / 公有云 `S3`（OSS/COS/R2/AWS），支持运行时热切换、启动期密钥变更自愈与自动建桶、大文件分片续传、音视频 Range 拖动预览与全局文件选择器。
- **实时消息与在线协同**：基于 SSE 的实时站内通知与私信收件箱；侧边栏底部集成**在线成员 Avatar Group**（近 10 分钟活跃追踪，支持超员 `+N` 折叠与浮层查看）。
- **精致视觉与组件体系**：
  - `@zev/bot-avatar`：支持扁平 / 毛绒双风格、8 种表情、15 种状态动效与 3 种过渡风格，支持个人中心头像工作台自定义与持久化。
  - **5 层景深水彩语言切换卡片**：统一单 rAF 物理引擎渲染江南烟雨与泰晤士都会昼夜切换。
  - **16 套主题色卡与微交互**：支持横向扇形 / 纵向画廊 / 3D 书架切换（含第 16 套纯矢量程序化「深空工业」），集成 UI Moments（蓄力发送、触感主题涟漪、潮汐进度、阻尼温度拨盘、石子评分）与 ThreeUI 思考能量球。
  - **Storybook 10 组件工作台**：内置 21 个组件示例（覆盖 `@zev/bot-avatar`、`@zev/ui` 与管理后台业务组件），支持静态打包高速浏览。
  - **健壮的 API 封装**：内置并发 GET 请求去重（共享在途 Promise）、4xx/403 禁重试与 Toast 去重。

## 📁 项目结构

- [**zev-go**](./zev-go/)：Go 1.25 后端服务（`system` / `agent` / `storage` 三大业务模块 + `webstatic` 单二进制前端托管）。
- [**zev-web**](./zev-web/)：pnpm Monorepo 前端工程（`apps/admin` 管理后台、`apps/screen` 工业数字孪生与实时监控大屏、`packages/ui` 共享组件库、`packages/bot-avatar` 动态形象引擎）。
- [**deploy**](./deploy/)：裸机部署配置模板（`systemd`、`Nginx`、`Caddy`）。
- [**scripts**](./scripts/)：跨平台一键构建发布包脚本（`build-release.sh` / `build-release.ps1`）。
- [**docs**](./docs/)：部署手册与架构设计文档。

## 🚀 技术栈全览

| 领域 | 核心技术选型 |
| :--- | :--- |
| **后端** | Go 1.25, Gin, GORM, PostgreSQL 18, Swaggo, Air, slog |
| **前端框架** | React 19, TypeScript, Vite 8, TanStack Router, TanStack Query, TanStack Table / Virtual, Zustand |
| **前端 UI 与动效** | Tailwind CSS v4, shadcn/ui, animate-ui, Motion, Three.js / WebGL, Recharts, cmdk, Sonner |
| **工程规范与预览** | Biome (Lint & Format), Storybook 10 (静态构建部署) |
| **部署方式** | Docker Compose (开发/生产)、单二进制一体部署、systemd + Nginx/Caddy、All-in-One 单容器 |

## 🛠️ 快速开始

### 方式 A：Docker Compose 一键启动（默认推荐）

```bash
cp .env.example .env
docker compose up -d
```

- **开发模式（默认）**：
  - 管理后台（Vite HMR）：`http://localhost:5173`
  - 工业监控大屏（Vite HMR）：`http://localhost:5174`
  - Storybook（静态打包）：`http://localhost:6006`
  - 后端 API（Air 热重载）：`http://localhost:8080`
  - Swagger 文档：`http://localhost:8080/swagger/index.html`
- **生产模式**：在 `.env` 中切换 `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml` 并修改密钥后执行 `docker compose up -d --build`，管理后台统一访问 `http://localhost:80`，工业大屏可访问 `http://localhost:80/screen/` 或独立端口 `http://localhost:5174`。

### 方式 B：单二进制一体部署 / 裸机 Nginx & Caddy / All-in-One 单容器

支持通过 `scripts/build-release.sh`（或 `.ps1`）打包发布，使用 `WEB_DIST_DIR=./web-dist` 由 Go 单进程同端口托管前后端；或使用 [Dockerfile.allinone](./Dockerfile.allinone) 单容器部署到 NAS / 1Panel / PaaS。

完整步骤与环境变量说明见 **[多方式部署手册](./docs/deployment.md)**。

## 📚 相关文档

- [多方式部署手册（Docker / 单二进制 / systemd + Nginx & Caddy / All-in-One）](./docs/deployment.md)
- [后端开发说明（zev-go）](./zev-go/README.md)
- [前端开发说明（zev-web）](./zev-web/README.md)
- [系统架构地图](./docs/architecture/system-map.md)
- [AI Agent 模块蓝图](./docs/architecture/agent-module-blueprint.md)
- [文件存储架构手册](./docs/architecture/storage-module.md)
