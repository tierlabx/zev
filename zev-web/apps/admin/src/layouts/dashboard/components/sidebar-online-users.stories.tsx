import type { Meta, StoryObj } from "@storybook/react-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SidebarOnlineUsers } from "./sidebar-online-users";

function makeMockQueryClient() {
	const qc = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
	});
	qc.setQueryData(["onlineUsers"], {
		total: 8,
		list: [
			{
				id: 1,
				username: "admin",
				nickname: "系统管理员",
				avatar: "",
				role_name: "超级管理员",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 2,
				username: "lin",
				nickname: "林青",
				avatar: "",
				role_name: "后端架构",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 3,
				username: "zhou",
				nickname: "周凡",
				avatar: "",
				role_name: "前端工程",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 4,
				username: "chen",
				nickname: "陈澈",
				avatar: "",
				role_name: "产品设计",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 5,
				username: "wang",
				nickname: "王磊",
				avatar: "",
				role_name: "运维主管",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 6,
				username: "zhao",
				nickname: "赵敏",
				avatar: "",
				role_name: "测试工程",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 7,
				username: "sun",
				nickname: "孙悦",
				avatar: "",
				role_name: "数据分析",
				last_active_at: new Date().toISOString(),
			},
			{
				id: 8,
				username: "li",
				nickname: "李明",
				avatar: "",
				role_name: "普通用户",
				last_active_at: new Date().toISOString(),
			},
		],
	});
	return qc;
}

const meta: Meta<typeof SidebarOnlineUsers> = {
	title: "Admin/SidebarOnlineUsers",
	component: SidebarOnlineUsers,
	tags: ["autodocs"],
	decorators: [
		(Story) => (
			<QueryClientProvider client={makeMockQueryClient()}>
				<Story />
			</QueryClientProvider>
		),
	],
};

export default meta;
type Story = StoryObj<typeof SidebarOnlineUsers>;

export const Expanded: Story = {
	render: () => (
		<div className="w-[220px]">
			<SidebarOnlineUsers collapsed={false} maxVisible={5} />
		</div>
	),
};

export const Collapsed: Story = {
	render: () => (
		<div className="w-[64px]">
			<SidebarOnlineUsers collapsed maxVisible={5} />
		</div>
	),
};

export const DarkMode: Story = {
	render: () => (
		<div className="w-[220px] rounded-xl bg-zinc-900 p-3">
			<SidebarOnlineUsers collapsed={false} dark maxVisible={5} />
		</div>
	),
};
