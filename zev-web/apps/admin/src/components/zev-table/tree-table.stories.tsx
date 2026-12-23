import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@zev/ui/components/badge";
import { Button } from "@zev/ui/components/button";
import { Building2, FolderTree, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { collectAllNodeIds, flattenTreeWithLevel } from "@/utils/tree";
import { TreeTableCell, ZevTable } from "./index";

interface SampleDept {
	ID: number;
	name: string;
	code: string;
	leader: string;
	status: number;
	children: SampleDept[];
}

const sampleDepts: SampleDept[] = [
	{
		ID: 1,
		name: "ZEV 科技集团",
		code: "zev-hq",
		leader: "张总",
		status: 0,
		children: [
			{
				ID: 2,
				name: "研发中心",
				code: "rd-center",
				leader: "林架构",
				status: 0,
				children: [
					{ ID: 3, name: "后端架构组", code: "rd-backend", leader: "陈工", status: 0, children: [] },
					{ ID: 4, name: "前端工程组", code: "rd-frontend", leader: "周工", status: 0, children: [] },
				],
			},
			{
				ID: 5,
				name: "运营中心",
				code: "ops-center",
				leader: "李主管",
				status: 0,
				children: [{ ID: 6, name: "市场推广组", code: "ops-mkt", leader: "王经理", status: 0, children: [] }],
			},
		],
	},
];

const meta: Meta<typeof TreeTableCell> = {
	title: "Admin/ZevTable/TreeTable",
	component: TreeTableCell,
	parameters: {
		layout: "padded",
	},
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof TreeTableCell>;

export const InteractiveTree: Story = {
	render: () => {
		const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set(collectAllNodeIds(sampleDepts)));
		const allIds = useMemo(() => collectAllNodeIds(sampleDepts), []);
		const allExpanded = allIds.every((id) => expandedIds.has(id));

		const toggle = (id: number) => {
			setExpandedIds((prev) => {
				const next = new Set(prev);
				if (next.has(id)) next.delete(id);
				else next.add(id);
				return next;
			});
		};

		const data = useMemo(() => flattenTreeWithLevel(sampleDepts, expandedIds), [expandedIds]);

		return (
			<ZevTable
				className="h-[400px]"
				pagination={false}
				data={data}
				toolbarLeft={
					<Button
						size="sm"
						variant="outline"
						className="h-8 text-xs"
						onClick={() => setExpandedIds(allExpanded ? new Set() : new Set(allIds))}
					>
						{allExpanded ? "全部折叠" : "全部展开"}
					</Button>
				}
				columns={[
					{
						accessorKey: "name",
						header: "部门名称",
						size: 280,
						cell: ({ row }) => {
							const Icon = row.original.level === 0 ? Building2 : row.original.hasChildren ? FolderTree : Users;
							return (
								<TreeTableCell
									level={row.original.level}
									hasChildren={row.original.hasChildren}
									isExpanded={expandedIds.has(row.original.ID)}
									ancestorLines={row.original.ancestorLines}
									isLast={row.original.isLast}
									onToggle={() => toggle(row.original.ID)}
									icon={Icon}
									childCount={row.original.children.length}
								>
									{row.original.name}
								</TreeTableCell>
							);
						},
					},
					{
						accessorKey: "code",
						header: "编码",
						cell: ({ row }) => (
							<Badge variant="outline" className="font-mono text-[11px] font-normal">
								{row.original.code}
							</Badge>
						),
					},
					{ accessorKey: "leader", header: "负责人" },
				]}
			/>
		);
	},
};
