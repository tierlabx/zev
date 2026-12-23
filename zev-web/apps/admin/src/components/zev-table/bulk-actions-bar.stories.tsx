import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@zev/ui/components/button";
import { Trash2, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { BulkActionsBar } from "./bulk-actions-bar";

const meta: Meta<typeof BulkActionsBar> = {
	title: "Admin/BulkActionsBar",
	component: BulkActionsBar,
	parameters: {
		layout: "fullscreen",
	},
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof BulkActionsBar>;

export const Default: Story = {
	render: () => {
		const [count, setCount] = useState(3);
		return (
			<div className="relative h-56 w-full flex items-center justify-center bg-background p-6">
				<div className="flex gap-2">
					<Button variant="outline" size="sm" onClick={() => setCount((c) => c + 1)}>
						选中 +1
					</Button>
					<Button variant="outline" size="sm" onClick={() => setCount(0)}>
						清空
					</Button>
				</div>
				<BulkActionsBar selectedCount={count} entityName="用户" onClearSelection={() => setCount(0)}>
					<Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" title="批量启用">
						<UserCheck className="h-4 w-4" />
					</Button>
					<Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" title="批量禁用">
						<UserX className="h-4 w-4" />
					</Button>
					<Button variant="destructive" size="icon" className="h-8 w-8 rounded-lg" title="批量删除">
						<Trash2 className="h-4 w-4" />
					</Button>
				</BulkActionsBar>
			</div>
		);
	},
};
