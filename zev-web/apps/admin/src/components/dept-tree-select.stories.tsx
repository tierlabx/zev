import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { DeptTreeNode } from "@/api/system/dept";
import { DeptCheckboxTree, DeptSelect } from "./dept-tree-select";

const mockDepts: DeptTreeNode[] = [
	{
		ID: 1,
		CreatedAt: "2026-01-01T00:00:00Z",
		UpdatedAt: "2026-01-01T00:00:00Z",
		parent_id: 0,
		ancestors: "0",
		name: "ZEV 科技集团",
		code: "ZEV",
		leader: "张明",
		phone: "13800000001",
		email: "admin@zev.dev",
		sort: 1,
		status: 0,
		children: [
			{
				ID: 2,
				CreatedAt: "2026-01-01T00:00:00Z",
				UpdatedAt: "2026-01-01T00:00:00Z",
				parent_id: 1,
				ancestors: "0,1",
				name: "研发中心",
				code: "RD",
				leader: "李雷",
				phone: "13800000002",
				email: "rd@zev.dev",
				sort: 1,
				status: 0,
				children: [
					{
						ID: 3,
						CreatedAt: "2026-01-01T00:00:00Z",
						UpdatedAt: "2026-01-01T00:00:00Z",
						parent_id: 2,
						ancestors: "0,1,2",
						name: "后端架构组",
						code: "RD_BE",
						leader: "王五",
						phone: "13800000003",
						email: "be@zev.dev",
						sort: 1,
						status: 0,
						children: [],
					},
					{
						ID: 4,
						CreatedAt: "2026-01-01T00:00:00Z",
						UpdatedAt: "2026-01-01T00:00:00Z",
						parent_id: 2,
						ancestors: "0,1,2",
						name: "前端工程组",
						code: "RD_FE",
						leader: "赵六",
						phone: "13800000004",
						email: "fe@zev.dev",
						sort: 2,
						status: 0,
						children: [],
					},
				],
			},
			{
				ID: 5,
				CreatedAt: "2026-01-01T00:00:00Z",
				UpdatedAt: "2026-01-01T00:00:00Z",
				parent_id: 1,
				ancestors: "0,1",
				name: "运营中心",
				code: "OPS",
				leader: "陈七",
				phone: "13800000005",
				email: "ops@zev.dev",
				sort: 2,
				status: 0,
				children: [],
			},
		],
	},
];

const meta: Meta<typeof DeptSelect> = {
	title: "Admin/DeptTreeSelect",
	component: DeptSelect,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof DeptSelect>;

export const SingleSelect: Story = {
	render: () => {
		const [value, setValue] = useState(3);
		return (
			<div className="w-[320px]">
				<DeptSelect value={value} onChange={setValue} depts={mockDepts} />
			</div>
		);
	},
};

export const CheckboxTree: Story = {
	render: () => {
		const [ids, setIds] = useState<number[]>([3, 4]);
		return (
			<div className="w-[360px] rounded-xl border bg-card p-3">
				<DeptCheckboxTree depts={mockDepts} selectedIds={ids} onChange={setIds} />
			</div>
		);
	},
};
