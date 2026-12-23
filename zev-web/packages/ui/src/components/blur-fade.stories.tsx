import type { Meta, StoryObj } from "@storybook/react-vite";
import { BlurFade } from "./blur-fade";

const meta: Meta<typeof BlurFade> = {
	title: "UI/BlurFade",
	component: BlurFade,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof BlurFade>;

export const StaggeredList: Story = {
	render: () => (
		<div className="w-[360px] space-y-2.5">
			{["系统概览", "智能体调度", "文件存储", "审计日志"].map((label, idx) => (
				<BlurFade key={label} delay={idx * 0.08}>
					<div className="rounded-lg border bg-card px-4 py-3 text-sm font-medium">{label}</div>
				</BlurFade>
			))}
		</div>
	),
};
