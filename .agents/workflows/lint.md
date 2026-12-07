---
description: 前端格式化、Lint、类型检查与仓库架构守卫校验
---

前端代码每次修改后，请在 `zev-web` 目录下执行 `pnpm lint`（已包含 `biome check --write .` 与 `pnpm run typecheck`），并在仓库根目录执行 `node scripts/harness/cli.mjs check` 修复所有发现的问题。
