---
name: zev-project
description: Provides core guidelines, architectural constraints, and standard operating procedures for developing the ZEV project. Triggers on requests related to "zev", "zev-web", "zev-go", or when working inside the ZEV monorepo.
---

# ZEV 项目开发指引（单一事实来源路由）

在 `zev` 单体仓库（后端 `zev-go` + 前端 `zev-web`）开展任何研发任务前，请按职责直接查阅对应唯一事实来源，避免规则漂移：

1. **总入口、架构铁律与校验命令**：阅读根目录 [AGENTS.md](../../../AGENTS.md)
2. **视觉设计系统、莫兰迪墨韵色阶、排版、Logo 与动效语言**：阅读根目录 [DESIGN.md](../../../DESIGN.md)
3. **前后端工程细则、Animate UI 防踩坑、`ZevTable` 与后端 `pkg/` 用法**：阅读 [.agents/rules/code.md](../../rules/code.md)
4. **系统模块边界与 Harness 10 条守卫细则**：阅读 [docs/architecture/system-map.md](../../../docs/architecture/system-map.md)
5. **Agent 子系统规划**：阅读 [docs/architecture/agent-module-blueprint.md](../../../docs/architecture/agent-module-blueprint.md)

## 标准验证闭环
- 前端改动后执行：`cd zev-web && pnpm lint`
- 后端改动后执行：`cd zev-go && go test ./...`
- 阶段完成后执行架构守卫：`node scripts/harness/cli.mjs check`
- 提交前执行全量验证：`node scripts/harness/cli.mjs verify`

## 高频 UI 底座防踩坑速查
- **`Tabs`**：直接按标准 Radix 写法使用 `<Tabs><TabsList /><TabsContent /></Tabs>`，禁止包裹或重新导出 `<TabsContents>`；改动 `packages/ui/src/components/tabs.tsx` 时须保留 `TabsList` 的 `relative isolate` 与原生 `RadixTabs.Content`（无 `blur` 切换）。
- **`Dialog`**：默认已内置视口 `max-h-*` 与 `overflow-y-auto`；复杂固定头尾弹窗采用 `flex flex-col max-h-[88vh] overflow-hidden` + 内层完整 `flex-1 min-h-0` 滚动链，改动后同步更新 `*.stories.tsx`。
