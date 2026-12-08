# ZEV 文件管理与多对象存储中心实施账本

- **状态**: `completed`
- **创建日期**: 2026-12-08
- **关联模块**: `zev-go/pkg/secret`, `zev-go/pkg/storage`, `zev-go/modules/storage`, `zev-web/apps/admin/src/pages/storage`, `zev-web/apps/admin/src/components/storage`

## 1. 目标与非目标

### 目标
- 抽离公共凭据加密底座 `zev-go/pkg/secret`，统一支撑 `agent` 与 `storage` 模块敏感凭据加密与临时签名 URL 校验。
- 在 Docker Compose 中通过 `profiles: ["storage"]` 按需集成 RustFS（方案 A），默认保持 `local` 驱动开箱即用。
- 实现 `zev-go/pkg/storage` 统一对象存储抽象（Local 驱动 + 基于 `aws-sdk-go-v2` 的通用 S3 驱动），支持多存储配置后台动态热切换、内外网双 Endpoint 预签名直传与一键 CORS 配置。
- 实现 `zev-go/modules/storage` 业务模块：多渠道配置、虚拟目录树、文件标签、哈希秒传、小文件上传、大文件分片断点续传、回收站与引用计数物理安全删除、Range 流式预览下载。
- 实现前端「文件存储」一级目录（「文件中心」「存储配置」）、全局多任务悬浮上传队列、多类型在线预览弹窗及抽离可复用的通用 `<FilePickerDialog>` 组件。

### 非目标（Explicit Non-Goals）
- 不引入 MinIO 服务端；不强依赖 RustFS 才能启动基础服务。
- 本期暂不改动历史业务模块（如头像、Agent）已有表单来接入 `<FilePickerDialog>`，仅确保 `<FilePickerDialog>` API 完整可用且开箱即插即用。

## 2. 原子任务清单

- [x] 任务 1：建立执行账本并抽离 `pkg/secret` 与日志脱敏适配（验收：`go test ./pkg/secret ./modules/agent/engine/crypto ./pkg/logger` 通过）
- [x] 任务 2：完成 RustFS Docker Compose 编排与环境模板更新（验收：`docker-compose.yml` / `override` / `prod` / `.env.example` 配置完成）
- [x] 任务 3：引入 AWS SDK v2 并实现 `zev-go/pkg/storage`（Local / S3 / Manager）及单测（验收：`go test ./pkg/storage` 通过）
- [x] 任务 4：实现 `zev-go/modules/storage`（Entity / DTO / Service / Controller / Seed / Init / 审计日志适配）与单测（验收：`go test ./...` 与 `archcheck` 通过）
- [x] 任务 5：实现前端存储 API、Zustand 上传队列（含纯 TS 增量 SHA-256 兜底）、悬浮托盘、预览器、`<FilePickerDialog>`、存储配置页、文件中心页与双语词条（验收：`pnpm lint` 与 `pnpm --filter admin build` 通过）
- [x] 任务 6：运行 `node scripts/harness/cli.mjs check` 与 `node scripts/harness/cli.mjs verify` 全量闭环验收
- [x] 任务 7：完成 Docker Compose `.env` 统一单命令编排（`COMPOSE_FILE` + `STORAGE_PROVIDER`）、生产 Nginx 大文件流式代理、后端首次启动自动引导以及 Swagger 与架构手册全量同步
- [x] 任务 8：移除动态 `include` 变量路径并还原为纯静态三文件 Compose + `.env` 原生 `COMPOSE_FILE` 编排，消除 Docker Compose GUI (Kiri) 变量校验警告

## 3. 关键决策与踩坑记录

- 2026-12-08: 采用方案 A（`profiles: ["storage"]` 按需拉起 RustFS，默认自动初始化本地存储），新建一级目录「文件存储」，直接抽离 `<FilePickerDialog>` 与 `pkg/secret`。
- 2026-12-08: 为解决 Docker 内网（`http://rustfs:9000`）与浏览器外网（`http://localhost:9000`）对 S3 v4 签名 Host 头的冲突，在 `pkg/storage/s3.go` 拆分内/外网双 Client；前端 SHA-256 计算实现纯 TS 增量算法兜底，兼容非 HTTPS 内网环境。

## 4. 最新验证证据

```text
node scripts/harness/cli.mjs check  -> PASS ZEV Architecture Check (0 violations, 993ms)
pnpm --filter admin build           -> vite v8.1.4 built in 870ms (0 errors)
node scripts/harness/cli.mjs verify -> ALL VERIFY STAGES PASSED (0 errors, total 29218ms, 0 pending)
node scripts/harness/cli.mjs entropy -> 0 error, 0 warn (ENTROPY-DOC-LINKS / ENTROPY-SWAGGER-DRIFT 已清零)
  - archcheck: 0 violations
  - go vet ./...: PASS
  - go test ./...: PASS
  - pnpm lint (biome check + tsc -b): PASS
  - pnpm run typecheck: PASS
  - docker compose config: 4 种组合 (dev+local / dev+rustfs / prod+s3 / prod+rustfs) 均校验通过（静态 COMPOSE_FILE + COMPOSE_PROFILES 兼容 Kiri）
```

## Session Handoff

- **当前进度**: 全部开发与验证阶段已完成
- **下一步指令**: 若启用 RustFS，可执行 `docker compose --profile storage up -d`，随后在后台「文件存储 → 存储配置」点击「新增存储渠道 → RustFS（推荐）」填写账号密钥测试连通并配置 CORS 即可。
- **待确认风险**: 无
