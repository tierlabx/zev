

# Zev

<p align="center">
    <img src="./images/logo-animated.svg" alt="Zev Logo" width="100" height="100" />
</p>

发音 `/zev/` 顺口。

希伯来本源：**狼**，寓意果敢沉稳、靠谱有担当。



Zev 是一个现代化的前后端分离项目，采用 Go 语言作为强大的后端支撑，React 19 作为灵活的前端展现。

## 📁 项目结构

项目采用多包分离的结构，主要分为前后端两个子项目：

- [**zev-go**](./zev-go/): 后端服务。基于 Gin + GORM 的现代化 Go 后端。
- [**zev-web**](./zev-web/): 前端工程。基于 Vite + React 19 + pnpm workspaces 搭建的 Monorepo 架构。

*(进入上述子目录可查看更详细的 `README.md`)*

## 🚀 技术栈全览

| 领域 | 核心技术选型 |
| --- | --- |
| **后端** | Go, Gin, GORM, PostgreSQL, Swaggo, Air |
| **前端框架** | React 19, TypeScript, Vite 8, TanStack Router, TanStack Query, Zustand |
| **前端 UI** | Tailwind CSS v4, shadcn/ui, animate-ui, Recharts, cmdk, Sonner, React Hook Form, Zod |
| **代码规范与预览** | Biome (格式化与 Lint 检查), Storybook 10 (组件预览工作台) |
| **部署与运行** | Docker, Docker Compose |

## 🛠️ 快速开始 (使用 Docker Compose)

本项目采用纯静态 [docker-compose.yml](./docker-compose.yml)（共享底座）+ [docker-compose.override.yml](./docker-compose.override.yml)（开发） / [docker-compose.prod.yml](./docker-compose.prod.yml)（生产）标准结构。**无论是开发模式还是生产模式，也无论使用本地存储、自建 RustFS 还是公有云 S3，只需修改 `.env` 中的开关并执行同一条命令**：

### 1. 复制并配置 `.env`
```bash
cp .env.example .env
```

重点关注 `.env` 顶部的两个核心开关：

| 变量 | 可选值 | 说明 |
| :--- | :--- | :--- |
| `COMPOSE_FILE` | `docker-compose.yml:docker-compose.override.yml`（默认开发） / `docker-compose.yml:docker-compose.prod.yml`（生产） | 在 `.env` 中解注对应行即可切换开发/生产编排 |
| `STORAGE_PROVIDER` | `local`（默认）/ `rustfs` / `s3` | `local` 使用本地卷；`rustfs` 自动拉起 RustFS 对象存储容器；`s3` 对接外部 OSS/COS/R2/AWS S3 |
| `DOCKER_MIRROR` | 留空（直连）或如 `docker.m.daocloud.io/` | 可选国内 Docker 基础镜像加速前缀（须以 `/` 结尾），可与 `GOPROXY` / `NPM_REGISTRY` 配合使用 |

> **生产安全提示**：切换为生产模式前，务必修改 `.env` 中的 `DB_PASSWORD`、`JWT_SECRET` 与 `APP_SECRET_KEY`。

### 2. 一键启动
```bash
docker compose up -d
```
（若切换了生产编排或升级代码后需重建镜像，可执行 `docker compose up -d --build`）

### 3. 各模式访问地址

- **开发模式（默认 `docker-compose.override.yml`）**：
  - **前端页面 (Vite HMR)**: [http://localhost:5173](http://localhost:5173)
  - **Storybook 组件预览台**: [http://localhost:6006](http://localhost:6006)
  - **后端 API 服务 (Air 热重载)**: [http://localhost:8080](http://localhost:8080)
  - **Swagger 接口文档**: [http://localhost:8080/swagger/index.html](http://localhost:8080/swagger/index.html)
  - **PostgreSQL 数据库**: `5432`
  - **RustFS（仅 `STORAGE_PROVIDER=rustfs` 时启动）**: S3 API `http://localhost:9000` / Web 控制台 `http://localhost:9001`
  - > 当在宿主机对 `zev-web` 增删 npm 依赖后，请执行 `docker compose up -d --build --renew-anon-volumes frontend storybook` 以刷新容器内 `node_modules` 匿名卷。
- **生产模式（`COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`）**：
  - **统一入口 (Nginx)**: [http://localhost:80](http://localhost:80)（端口可通过 `.env` 中 `WEB_PORT` 调整）
  - **内置反向代理**: Nginx 托管前端构建产物，并将 `/api/`、`/api/storage/`（大文件流式传输与 Range）以及 SSE 长连接（`/api/system/notice/stream`、`/api/agent/dashboard/stream`、`/api/agent/run/stream`）代理至内部 `backend:8080`。
  - **RustFS（仅 `STORAGE_PROVIDER=rustfs` 时启动）**: 默认仅映射 `127.0.0.1:9000` 供宿主机反向代理转发 HTTPS 域名（直连可修改 `.env` 中 `RUSTFS_BIND_HOST=0.0.0.0`）。
  - **网络隔离与安全**: 不启动 Storybook，不挂载宿主机源码，PostgreSQL (`5432`) 与 Go 后端 (`8080`) 仅在内部网络互通，默认关闭 Swagger 文档暴露（可通过 `ENABLE_SWAGGER=true` 按需开启）。

> **本地独立开发**：如果希望在宿主机本地（而非 Docker 容器内）独立启动前后端，请分别进入 `zev-go` 和 `zev-web` 目录按各自 `README.md` 启动。更多对象存储配置、多渠道热切换与通用组件用法详见 [文件存储架构手册](./docs/architecture/storage-module.md)。
