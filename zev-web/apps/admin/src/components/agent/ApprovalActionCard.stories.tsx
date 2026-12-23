import type { Meta, StoryObj } from "@storybook/react-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { AgentApproval } from "@/api/agent";
import { ApprovalActionCard } from "./ApprovalActionCard";

const qc = new QueryClient({
	defaultOptions: { queries: { retry: false } },
});

const baseApproval: AgentApproval = {
	id: 101,
	run_id: 88,
	agent_id: 1,
	agent_name: "运维巡检 Agent",
	tool_name: "system.delete_user",
	tool_args_json: JSON.stringify({ userId: 42, username: "demo_user" }, null, 2),
	risk_level: "high",
	reason: "智能体尝试执行高危操作：永久删除测试账号 demo_user，需要人工复核。",
	status: "pending",
	requester_id: 1,
	requester_name: "系统管理员",
	approver_id: 0,
	approver_name: "",
	decision_comment: "",
	expires_at: "2026-12-22T12:30:00Z",
	created_at: "2026-12-22T12:00:00Z",
};

const meta: Meta<typeof ApprovalActionCard> = {
	title: "Admin/Agent/ApprovalActionCard",
	component: ApprovalActionCard,
	tags: ["autodocs"],
	decorators: [
		(Story) => (
			<QueryClientProvider client={qc}>
				<div className="w-[460px]">
					<Story />
				</div>
			</QueryClientProvider>
		),
	],
};

export default meta;
type Story = StoryObj<typeof ApprovalActionCard>;

export const Pending: Story = {
	render: () => {
		const [approval, setApproval] = useState(baseApproval);
		return <ApprovalActionCard approval={approval} highlighted onDecided={setApproval} />;
	},
};

export const Approved: Story = {
	args: {
		approval: { ...baseApproval, status: "approved" },
		onDecided: () => {},
	},
};

export const Rejected: Story = {
	args: {
		approval: { ...baseApproval, status: "rejected" },
		onDecided: () => {},
	},
};
