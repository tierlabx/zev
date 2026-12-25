# Zev 多方式部署手册

Zev 采用 Go 后端（`zev-go`）+ React 19 SPA 前端（`zev-web`）+ PostgreSQL 架构，提供 **4 种官方部署方式**，可按服务器环境自由选择：

| 部署方式 | 依赖环境 | 适用场景 | 推荐度 |
| :--- | :--- | :--- | :--- |
| **1. Docker Compose（开发 / 生产）** | Docker + Compose | 标准全栈一键部署（含数据库与可选 RustFS） | ★★★★★ |
| **2. 单二进制一体部署（`WEB_DIST_DIR`）** | Go 编译产物 + PostgreSQL | 轻量 VPS、内网机、Windows 服务器，无需 Docker 与 Nginx | ★★★★★ |
| **3. 裸机分离部署（systemd + Nginx / Caddy）** | Linux + Nginx/Caddy + PG | 已有宿主机 Nginx/宝塔/1Panel 的传统运维环境 | ★★★★☆ |
| **4. All-in-One 单容器镜像** | 单 Docker 容器 + 外部 PG | NAS（fnOS/群晖）、1Panel、Sealos、云 PaaS | ★★★★☆ |

---

## 方式一：Docker Compose（标准推荐）

项目通过根目录 `.env` 中的 `COMPOSE_FILE` 开关在开发编排与生产编排间切换：

```bash
cp .env.example .env
docker compose up -d
```

### 开发模式（默认 `docker-compose.yml:docker-compose.override.yml`）
- **管理后台（Vite HMR）**: `http://localhost:5173`
- **工业监控大屏（Vite HMR）**: `http://localhost:5174`（支持 `Alt+1/2/3` 切换工业能碳 / 智算中枢 / 机械之眼）
- **Storybook 组件库（静态打包 Nginx）**: `http://localhost:6006`
- **Go 后端（Air 热重载）**: `http://localhost:8080`
- **Swagger 文档**: `http://localhost:8080/swagger/index.html`
- **RustFS（`STORAGE_PROVIDER=rustfs` 时自动拉起）**: API `9000` / 控制台 `9001`

> **提示**：Storybook 已切换为静态构建（`storybook build` + `nginx:1.27-alpine`），避免开发服务器卡顿。新增或修改 `.stories.tsx` 后，执行 `docker compose up -d --build storybook` 即可刷新。

### 生产模式（`docker-compose.yml:docker-compose.prod.yml`）
在 `.env` 中切换为生产编排并修改强密码与密钥后执行：

```bash
docker compose up -d --build
```

- 统一入口：`http://localhost:80`（可通过 `WEB_PORT` 修改）
- 工业监控大屏：主站同源入口 `http://localhost:80/screen/`，或独立 Nginx 容器端口 `http://localhost:5174`（可通过 `SCREEN_PORT` 修改）
- PostgreSQL 与后端 `8080` 仅在容器内网互通，不启 Storybook，默认关闭 Swagger（可按需设置 `ENABLE_SWAGGER=true`）

---

## 方式二：单二进制一体部署（无 Docker、无 Nginx）

`zev-go` 内置静态资源托管模块（`pkg/webstatic`）：当环境变量 `WEB_DIST_DIR` 指向前端 `dist` 目录时，Go 后端会在同一端口（默认 `8080`）同时提供 API、SSE 流式接口与 React SPA 页面（含 `/assets/*` 强缓存与 History 路由回退）。

### 1. 一键构建发布包

**Linux / macOS**：
```bash
# 编译当前平台（跨平台可加 GOOS=linux GOARCH=amd64）
bash scripts/build-release.sh
```

**Windows (PowerShell)**：
```powershell
# 编译 Windows 产物（跨平台可传 -TargetOS linux -TargetArch amd64）
.\scripts\build-release.ps1
```

构建完成后会在根目录生成 `dist-release/`，包含：
- `zev-server`（或 `zev-server.exe`）
- `web-dist/`（管理后台编译产物）与 `web-dist/screen/`（工业大屏编译产物）
- `modules/{system,agent,storage}/seed/seed.json`（空库初始化种子数据）
- `deploy/`（systemd / Nginx / Caddy 配置模板）
- `.env.example`

### 2. 配置并启动

将 `dist-release/` 上传至目标机器（例如 `/opt/zev`），配置 PostgreSQL 连接信息：

```bash
cd /opt/zev
cp .env.example .env
# 编辑 .env：填写 DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME / JWT_SECRET / APP_SECRET_KEY
```

启动服务：

```bash
# Linux / macOS
GIN_MODE=release WEB_DIST_DIR=./web-dist ./zev-server
```

```powershell
# Windows PowerShell
$env:GIN_MODE = "release"
$env:WEB_DIST_DIR = "./web-dist"
.\zev-server.exe
```

访问 `http://<服务器IP>:8080` 进入管理后台，访问 `http://<服务器IP>:8080/screen/` 进入工业监控大屏，无需额外反向代理。

---

## 方式三：裸机前后端分离（systemd + Nginx / Caddy）

适合已有独立 Nginx 或 Caddy（自动 HTTPS）的 Linux 服务器。

### 1. 准备目录与 systemd 守护进程

```bash
sudo useradd -r -s /sbin/nologin zev
sudo mkdir -p /opt/zev/storage_data /opt/zev/logs
# 将 dist-release 内容复制到 /opt/zev 并配置 /opt/zev/.env（此时无需设置 WEB_DIST_DIR）
sudo chown -R zev:zev /opt/zev

sudo cp /opt/zev/deploy/systemd/zev-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now zev-backend
sudo systemctl status zev-backend
```

### 2. 配置反向代理（二选一）

- **Nginx**：复制 [deploy/nginx/zev.conf](../deploy/nginx/zev.conf) 到 `/etc/nginx/conf.d/zev.conf`，按需修改 `server_name` 与 SSL 配置，执行 `sudo nginx -t && sudo nginx -s reload`。
- **Caddy v2（推荐，自动 HTTPS）**：复制 [deploy/caddy/Caddyfile](../deploy/caddy/Caddyfile) 到 `/etc/caddy/Caddyfile`，将 `:80` 替换为你的域名后重载 Caddy。

> **反向代理关键注意事项**：
> 1. 三个 SSE 接口（`/api/system/notice/stream`、`/api/agent/dashboard/stream`、`/api/agent/run/stream`）必须关闭代理缓冲（Nginx `proxy_buffering off;` / Caddy `flush_interval -1`），否则实时通知与 AI 流式回复会卡顿或超时。
> 2. `/api/storage/` 需放宽上传体积（如 `client_max_body_size 128m;`）并关闭请求/响应缓冲，以支持大文件分片上传与音视频 Range 拖动播放。
> 3. 模板已内置 `/screen/` 工业大屏同源子路径托管（`/screen` 自动 301 至 `/screen/`，`/screen/assets/*` 强缓存）。

---

## 方式四：All-in-One 单容器镜像

项目根目录提供 [Dockerfile.allinone](../Dockerfile.allinone)，在单个 Alpine 镜像内同时打包 Go 后端、管理后台与工业大屏（默认启用 `WEB_DIST_DIR=/app/web-dist`，启动后可通过 `:8080` 与 `:8080/screen/` 同源访问），适合对接外部已有 PostgreSQL 的 NAS（fnOS / 群晖）、1Panel 或云 PaaS 平台。

### 构建镜像
```bash
docker build -f Dockerfile.allinone -t zev-allinone:latest .
# 国内加速可附加构建参数：
# docker build -f Dockerfile.allinone \
#   --build-arg DOCKER_MIRROR=docker.m.daocloud.io/ \
#   --build-arg GOPROXY=https://goproxy.cn,direct \
#   --build-arg NPM_REGISTRY=https://registry.npmmirror.com \
#   -t zev-allinone:latest .
```

### 运行容器
```bash
docker run -d --name zev --restart unless-stopped \
  -p 8080:8080 \
  -e DB_HOST=192.168.1.10 \
  -e DB_PORT=5432 \
  -e DB_USER=zev \
  -e DB_PASSWORD=your-strong-password \
  -e DB_NAME=zev \
  -e JWT_SECRET=replace-with-32-char-random-secret \
  -e APP_SECRET_KEY=replace-with-32-char-random-key \
  -v zev-storage:/app/storage_data \
  zev-allinone:latest
```

---

## 核心环境变量速查

| 变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `APP_PORT` | `8080` | Go 后端监听端口 |
| `SCREEN_PORT` | `5174` | 工业监控大屏独立端口（同时支持主站 `/screen/` 同源访问） |
| `GIN_MODE` | `debug` | 生产环境务必设为 `release` |
| `WEB_DIST_DIR` | 空 | 指向前端 `dist` 目录时由 Go 同端口直接托管 SPA |
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` | PostgreSQL 地址与端口 |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `zev` / `password` / `zev` | 数据库凭据与库名 |
| `JWT_SECRET` / `JWT_EXPIRE_HOURS` | 开发默认 / `24` | JWT 签名密钥（生产必须修改）与过期小时数 |
| `APP_SECRET_KEY` | 空 | 用于加密存储模型 API Key 与 S3 凭据（生产必须设为 32 字符以上随机串） |
| `STORAGE_PROVIDER` | `local` | 存储驱动：`local` / `rustfs` / `s3` |
| `STORAGE_LOCAL_ROOT` | `./storage_data` | 本地存储根目录（含用户上传头像 `avatars/`） |
| `ENABLE_SWAGGER` | `false`（release） | 生产模式是否开启 `/swagger/index.html` |
| `TRUSTED_PROXIES` | `127.0.0.1` | 信任的反向代理 IP，多个用逗号分隔 |

## 生产上线安全检查清单

1. 修改 `.env` 中的 `DB_PASSWORD`、`JWT_SECRET`、`APP_SECRET_KEY`（禁止使用默认开发密钥）。
2. 首次启动空库后，立即登录默认管理员账号修改初始密码。
3. 生产环境设置 `GIN_MODE=release` 且保持 `ENABLE_SWAGGER=false`。
4. 定期备份 PostgreSQL 数据库与 `STORAGE_LOCAL_ROOT`（或对象存储桶）。
