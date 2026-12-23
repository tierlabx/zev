import type { Meta, StoryObj } from "@storybook/react-vite";
import { Inbox } from "lucide-react";
import { Button } from "./button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./empty";

const meta: Meta<typeof Empty> = {
	title: "UI/Empty",
	component: Empty,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Empty>;

export const Default: Story = {
	render: () => (
		<div className="w-[420px] rounded-xl border bg-card">
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Inbox />
					</EmptyMedia>
					<EmptyTitle>暂无数据</EmptyTitle>
					<EmptyDescription>当前筛选条件下没有找到匹配的记录，请尝试调整关键词或新建一条数据。</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button size="sm">新建记录</Button>
				</EmptyContent>
			</Empty>
		</div>
	),
};
