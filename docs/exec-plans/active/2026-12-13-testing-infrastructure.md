# ZEV 全栈测试体系与 CI 门禁建设计划

- **状态**: `active`
- **创建日期**: 2026-12-13
- **关联模块**: `.github/workflows` / `scripts/harness` / `zev-go` / `zev-web` / `e2e`

## 1. 目标与非目标

### 目标
- **CI 门禁落地**：新增 GitHub Actions 流水线，在 PR 合并前自动执行 Harness 架构守卫、前后端单测、竞态检测、构建与高危依赖漏洞扫描。
- **后端核心安全与集成测试补齐（`zev-go`）**：
  - `go test -race ./...` 全绿，覆盖 `pkg/jwtx`、`pkg/middleware/{auth,rbac,datascope}`、`pkg/crud` 及核心业务 Service/Controller。
  - 建立基于真实 PostgreSQL 18 的集成测试基座（`//go:build integration`），验证 RBAC 鉴权、DataScope 5 种数据范围隔离、Seed 幂等性与核心 HTTP 路由链路。
  - `pkg/*` 与核心 `service` 语句覆盖率 ≥ 70%。
- **前端测试底座与高价值用例补齐（`zev-web`）**：
  - 在 `zev-web` monorepo 接入 Vitest + React Testing Library + MSW。
  - 覆盖路由守卫、动态路由转换、权限 Hook、分片上传与哈希、Zustand Store、Zod Schema、`@zev/bot-avatar` 物理算法及核心业务组件，核心纯逻辑与 Store 覆盖率 ≥ 70%。
- **跨端 E2E 与契约兜底**：
  - 建立 Playwright 黄金路径 E2E（控制在 5 条核心链路，单次运行 ≤ 3 分钟）。
  - 扩展 `scripts/harness/checks/contract.mjs`，补充 Swagger/OpenAPI 契约漂移检查。
  - 按需补充并发 `Benchmark*`、`Fuzz*` 与 k6 压测脚本。

### 非目标（Explicit Non-Goals）
- 不追求 100% 覆盖率，不对纯展示页面、Shadcn 原始 UI 原语、Three.js/WebGL 像素级渲染编写脆弱单测。
- 初期不引入付费或重型视觉回归平台（如 Chromatic），先以 Storybook 人工预览 + Playwright 关键页冒烟兜底。
- 不在 CI 集成测试或 E2E 中调用真实第三方 LLM API（统一通过本地 `httptest` 或 MSW Mock）。

## 2. 原子任务清单

### Phase 1：工程基座与 CI 门禁
- [ ] 任务 1.1：升级 `scripts/harness/cli.mjs` 的 `verify` 命令，将 `go test ./...` 升级为 `go test -race -coverprofile=coverage.out ./...` 并预留前端 `pnpm test` 钩子（验收方式：`node scripts/harness/cli.mjs verify` 本地通过并生成覆盖率文件）
- [ ] 任务 1.2：新建 `.github/workflows/ci.yml`，拆分 `harness`、`backend-unit`、`frontend-check`、`backend-integration` 四个并行 Job，集成 `govulncheck` 与 `pnpm audit --audit-level=high`（验收方式：YAML 语法校验通过，push/PR 触发全绿）

### Phase 2：后端安全链路与真实 DB 集成测试（`zev-go`）
- [ ] 任务 2.1：补齐 `zev-go/pkg/jwtx/jwt_test.go` 与 `zev-go/pkg/middleware/auth_test.go`，覆盖 Token 签发/解析/过期/篡改、缺 Header、非 Bearer 格式与上下文注入（验收方式：`go test -v -race ./pkg/jwtx ./pkg/middleware` 全绿）
- [ ] 任务 2.2：补齐 `zev-go/pkg/crud/crud_test.go` 及 `modules/agent/service/*_test.go`（`agent`/`approval`/`eval`/`provider`/`run`）纯逻辑单测（验收方式：`go test -race ./pkg/crud ./modules/agent/...` 全绿）
- [ ] 任务 2.3：新建 `zev-go/pkg/testutil/db.go`（`//go:build integration`），封装 PostgreSQL 18 测试库连接、自动迁移与事务回滚/清理辅助函数（验收方式：本地 `docker-compose-db.yml` 启动后可稳定运行基础连接测试）
- [ ] 任务 2.4：编写 `pkg/middleware/rbac_integration_test.go`、`pkg/datascope/datascope_integration_test.go` 与 `modules/system/seed/seed_integration_test.go`，实测 RBAC 越权拦截、5 种 DataScope 行级过滤与 Seed 幂等性（验收方式：`go test -v -race -tags=integration ./pkg/middleware ./pkg/datascope ./modules/system/seed` 全绿）
- [ ] 任务 2.5：使用 `httptest` + 真实 Gin 路由补齐 `system`（登录验证码/RBAC CRUD）、`storage`（分片上传/策略拦截/签名校验）、`agent`（Run + Approval 审批流）关键 Controller 集成冒烟测试（验收方式：`go test -race -tags=integration ./...` 全绿）

### Phase 3：前端单测、组件测试与 API Mock（`zev-web`）
- [ ] 任务 3.1：在 `zev-web` 接入 Vitest（兼容 Vite 8 + React 19）、`@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom`、`happy-dom` 与 `msw`，配置 `vitest.config.ts` 并在根 `package.json` 暴露 `test`/`test:watch`/`test:coverage` 脚本，同时接入 `harness verify`（验收方式：`pnpm test` 正常执行并退出码为 0）
- [ ] 任务 3.2：编写首批纯逻辑单测：`router/dynamic-routes.test.ts`、`router/route-guards.test.ts`、`hooks/use-permission.test.ts`、`components/storage/{format,file-hash,upload-store}.test.ts`、`store/{tags,agent-chat}.test.ts`、`agent-form-schema.test.ts`、`packages/bot-avatar/src/physics.test.ts`、`ShaderKoiBackground/wave-math.test.ts`（验收方式：`pnpm test` 全绿，核心逻辑覆盖率 ≥ 70%）
- [ ] 任务 3.3：使用 Vitest + RTL + MSW 编写关键业务组件与网络层测试：`components/auth/index.test.tsx`、`components/zev-table/index.test.tsx`、`components/agent/ApprovalActionCard.test.tsx`、`hooks/use-notice-stream.test.ts`、`api/request.test.ts`（验收方式：`pnpm test` 全绿且无控制台未捕获异常）

### Phase 4：E2E 黄金路径、契约校验与性能/模糊测试
- [ ] 任务 4.1：新建 `e2e/` 目录接入 Playwright，编写 5 条黄金路径冒烟用例：`auth.spec.ts`（登录/会话/登出）、`rbac.spec.ts`（角色菜单与 403 拦截）、`system.spec.ts`（系统管理 CRUD 闭环）、`storage.spec.ts`（目录/上传/预览/删除）、`agent.spec.ts`（Mock LLM 对话与 Trace 查看）（验收方式：`pnpm --dir e2e test` 在联调环境全绿且耗时 ≤ 3 分钟）
- [ ] 任务 4.2：扩展 `scripts/harness/checks/contract.mjs`，增加 `zev-go/docs/swagger.yaml` 与后端路由/前端 DTO 关键路径的一致性校验（验收方式：`node scripts/harness/cli.mjs check` 0 errors）
- [ ] 任务 4.3：为 `pkg/noticehub`、`modules/agent/engine/runtime/telemetry_hub`、`pkg/datascope` 补 `Benchmark*`；为 `pkg/jwtx`、`modules/agent/engine/guardrail`、`modules/storage/service` 签名校验补 `Fuzz*`；在 `scripts/loadtest/` 提供 k6 压测脚本（验收方式：`go test -bench=. -benchmem` 与短时 `-fuzz` 运行无异常/panic）

## 3. 关键决策与踩坑记录

- 2026-12-13（基线盘点）: `zev-go` 当前有 29 个 `*_test.go`（80 个 `Test*` 函数），主要集中在 `pkg/*`（40）与 `modules/agent/engine/*`（16），但鉴权中间件（`jwtx`/`auth`/`rbac`/`datascope`）与绝大多数 Controller 为 0 覆盖，且无真实 DB 集成测试；`zev-web` 当前有 Biome + `tsc -b` + 6 个 Storybook 文件，但自动化测试文件为 0；全仓缺少 `.github/workflows` CI 门禁。
- 2026-12-13（隔离策略）: 后端真实 PostgreSQL 18 集成测试统一使用 `//go:build integration` 标签与日常单测隔离，保证本地 `go test ./...` 秒级完成，CI 通过 `services: postgres:18-alpine` 执行完整集成套件。
- 2026-12-13（前端兼容性）: `zev-web/apps/admin` 使用 Vite 8（含 `rolldownOptions`）+ React 19，配置 Vitest 时需独立维护 `vitest.config.ts` 或确认与 Vite 8 兼容的 Vitest 版本，避免直接继承生产构建配置导致解析报错。
- 2026-12-13（E2E 稳定性）: 验证码与 LLM Provider 在测试环境中必须可确定性 Mock，避免 CI 出现 Flaky 或消耗外部 API 额度。

## 4. 最新验证证据

```text
尚未运行验证（基线盘点完成：zev-go 29 个测试文件 / 80 个 Test 函数；zev-web 0 个测试文件；.github/workflows 缺失）
```

## Session Handoff

- **当前进度**: 初始化计划，已完成全仓测试现状盘点与 4 阶段任务拆解。
- **下一步指令**: 从 Phase 1 开始执行：升级 `scripts/harness/cli.mjs` 的 `verify` 步骤（加入 `go test -race`），并创建 `.github/workflows/ci.yml`。
- **待确认风险**:
  1. `zev-web` 当前基于 Vite 8，安装 Vitest 时需先验证与 Vite 8 / React 19 的 peerDependency 兼容性。
  2. `zev-go` 集成测试与 E2E 需约定测试环境验证码 bypass 机制（或测试态内存读取方式），避免绕过逻辑泄露到生产环境。
