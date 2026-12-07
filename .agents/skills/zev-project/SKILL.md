---
name: zev-project
description: Provides core guidelines, architectural constraints, and standard operating procedures for developing the ZEV project. Triggers on requests related to "zev", "zev-web", "zev-go", or when working inside the ZEV monorepo.
---

# ZEV 项目开发指引（单一事实来源路由）

在 `zev` 单体仓库（后端 `zev-go` + 前端 `zev-web`）开展任何研发任务前，请按职责直接查阅对应唯一事实来源，避免规则漂移：

1. **总入口、架构铁律与校验命令**：阅读根目录 [AGENTS.md](../../../AGENTS.md)
2. **视觉设计系统、莫兰迪墨韵色阶、排版、Logo 与动效语言**：阅读根目录 [DESIGN.md](../../../DESIGN.md)
3. **前后端工程细则、Animate UI 防踩坑、`ZevTable` 与后端 `pkg/` 用法**：阅读 [.agents/rules/code.md](../../rules/code.md)
4. **系统模块边界与 Harness 9 条守卫细则**：阅读 [docs/architecture/system-map.md](../../../docs/architecture/system-map.md)
5. **Agent 子系统规划**：阅读 [docs/architecture/agent-module-blueprint.md](../../../docs/architecture/agent-module-blueprint.md)

## 标准验证闭环
- 前端改动后执行：`cd zev-web && pnpm lint`
- 后端改动后执行：`cd zev-go && go test ./...`
- 阶段完成后执行架构守卫：`node scripts/harness/cli.mjs check`
- 提交前执行全量验证：`node scripts/harness/cli.mjs verify`
