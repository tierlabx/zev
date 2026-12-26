import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@zev/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@zev/ui/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zev/ui/components/tabs";

const meta: Meta<typeof Tabs> = {
	title: "UI/Tabs",
	component: Tabs,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const CrispSwitching: Story = {
	render: () => (
		<Tabs defaultValue="overview" className="w-full max-w-xl">
			<TabsList>
				<TabsTrigger value="overview">概览</TabsTrigger>
				<TabsTrigger value="config">配置</TabsTrigger>
				<TabsTrigger value="logs">日志</TabsTrigger>
			</TabsList>
			<TabsContent value="overview" className="rounded-lg border border-border bg-card p-4 text-sm">
				仅渲染当前激活的 Tab 面板，无 `filter: blur()` 模糊切页动画，也无需包裹额外的 `TabsContents`。
			</TabsContent>
			<TabsContent value="config" className="rounded-lg border border-border bg-card p-4 text-sm">
				配置面板按需挂载，切换时保留顶部 `TabsList` 弹簧滑动高亮指示器。
			</TabsContent>
			<TabsContent value="logs" className="rounded-lg border border-border bg-card p-4 text-sm">
				未激活面板不会停留在 DOM 文档流中，也不会撑破外层弹性布局或弹窗滚动区域。
			</TabsContent>
		</Tabs>
	),
};

export const LongTabsInsideDefaultDialog: Story = {
	render: () => (
		<Dialog>
			<DialogTrigger asChild>
				<Button variant="outline">打开默认滚动弹窗（含多标签长内容）</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>默认视口边界与滚动验证</DialogTitle>
					<DialogDescription>未手写 max-h 或 overflow-y-auto 时，弹窗仍应自动限制高度并支持滚动。</DialogDescription>
				</DialogHeader>
				<Tabs defaultValue="tab-1">
					<TabsList className="grid w-full grid-cols-3">
						<TabsTrigger value="tab-1">标签一</TabsTrigger>
						<TabsTrigger value="tab-2">标签二</TabsTrigger>
						<TabsTrigger value="tab-3">标签三</TabsTrigger>
					</TabsList>
					<TabsContent value="tab-1" className="space-y-2 pt-2">
						{Array.from({ length: 18 }, (_, i) => (
							<div key={`t1-${i + 1}`} className="rounded-md border border-border p-3 text-sm">
								标签一 · 配置项 #{i + 1}
							</div>
						))}
					</TabsContent>
					<TabsContent value="tab-2" className="space-y-2 pt-2">
						<div className="rounded-md border border-border p-4 text-sm">
							短面板内容，不应被标签一的高度撑开或出现下方模糊残影。
						</div>
					</TabsContent>
					<TabsContent value="tab-3" className="space-y-2 pt-2">
						{Array.from({ length: 10 }, (_, i) => (
							<div key={`t3-${i + 1}`} className="rounded-md border border-border p-3 text-sm">
								标签三 · 审计字段 #{i + 1}
							</div>
						))}
					</TabsContent>
				</Tabs>
				<DialogFooter>
					<Button type="button">保存</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	),
};
