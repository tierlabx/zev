# Zev Go Backend

Zev 项目的 Go 语言后端服务，基于 Gin + GORM + PostgreSQL 构建，采用模块化架构并支持同端口静态托管前端 SPA。

## 技术栈

- **Web 框架**: Gin
- **ORM 与数据库**: GORM + PostgreSQL
- **API 文档**: Swaggo (`gin-swagger`)
- **热重载**: Air (`v1.64.5` 兼容 Go 1.25)
- **日志与安全**: `log/slog` 结构化脱敏日志、JWT、RBAC、5 级 DataScope、AES-256-GCM 凭据加密

## 快速开始

### 1. 环境准备

- Go 1.25+
- PostgreSQL（可复用仓库根目录 `docker compose up -d db` 快速启动）

### 2. 配置环境变量

在仓库根目录（或 `zev-go/` 目录）准备 `.env` 文件（`config.LoadConfig()` 按「系统环境变量 > `zev-go/.env` > `../.env`」优先级加载）：

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=zev
DB_PASSWORD=password
DB_NAME=zev
APP_PORT=8080
TRUSTED_PROXIES=127.0.0.1
```

### 3. 启动服务

使用 `air` 热重载开发：

```bash
go install github.com/air-verse/air@v1.64.5
go mod tidy
air
```

或直接运行：

```bash
go run main.go
```

### 4. 单二进制同端口托管前端（可选）

如果希望脱离 Nginx/Docker，让 Go 后端在 `8080` 端口直接托管编译后的前端 SPA（`zev-web/apps/admin/dist`），设置 `WEB_DIST_DIR` 即可：

```bash
GIN_MODE=release WEB_DIST_DIR=../zev-web/apps/admin/dist go run main.go
```

当 `WEB_DIST_DIR` 有效时，根路径 `/` 及 SPA History 路由会直接返回前端页面，`/assets/*` 自动开启 1 年强缓存；未设置时则展示内置的 3D 导航门户页（`pkg/portal`）。完整多方式部署说明见 [docs/deployment.md](../docs/deployment.md)。

## 目录结构

```text
zev-go/
├── config/             # 环境变量与多级 .env 加载
├── docs/               # 自动生成的 Swagger 接口文档
├── modules/            # 业务模块
│   ├── system/         # 系统管理（用户/角色/菜单/部门/字典/通知/日志/在线成员/仪表盘）
│   ├── agent/          # AI Agent Harness（模型网关/编排/SSE 运行/遥测/人工审批/Eval 评测）
│   └── storage/        # 多驱动文件与对象存储（Local / RustFS / S3、分片续传）
├── pkg/                # 公共基础能力
│   ├── audit/          # 异步操作日志写入队列
│   ├── captcha/        # 图形验证码
│   ├── crud/           # CRUD 泛型工具
│   ├── database/       # GORM 初始化与连接池
│   ├── datascope/      # 5 级行级数据权限过滤
│   ├── jwtx/           # JWT 签发与校验
│   ├── logger/         # 结构化 slog 与敏感字段脱敏
│   ├── middleware/     # JWT / RBAC / DataScope / OperLog / RequestID / CORS 中间件
│   ├── noticehub/      # SSE 实时消息推送中心
│   ├── perm/           # 权限标识注册表
│   ├── portal/         # 默认 8080 根路径导航门户页
│   ├── presence/       # 近 10 分钟在线活跃成员追踪（/api/system/user/online）
│   ├── response/       # 统一 JSON 响应封装
│   ├── secret/         # AES-256-GCM 凭据加解密
│   ├── storage/        # 对象存储驱动抽象与热切换管理器
│   ├── swagger/        # Swagger 自动化生成控制
│   └── webstatic/      # 可选前端 SPA 静态托管（WEB_DIST_DIR）
├── main.go             # 服务入口与优雅停机
└── .air.toml           # Air 热重载配置
```

> 注意：各模块下的 `seed/seed.json` 仅在空库首次启动及幂等回填时使用。

## 接口文档 (Swagger)

- 非生产模式下启动后访问：`http://localhost:8080/swagger/index.html`
- 服务启动时会自动执行 `swag init` 刷新文档；如需手动生成：

```bash
go run github.com/swaggo/swag/cmd/swag@latest init --parseDependency --parseInternal
```

- 生产模式（`GIN_MODE=release`）默认关闭 Swagger，可通过 `ENABLE_SWAGGER=true` 按需开启。
