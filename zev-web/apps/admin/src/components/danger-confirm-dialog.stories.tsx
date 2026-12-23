import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@zev/ui/components/button";
import { useState } from "react";
import { DangerConfirmDialog } from "./danger-confirm-dialog";

const meta: Meta<typeof DangerConfirmDialog> = {
	title: "Admin/DangerConfirmDialog",
	component: DangerConfirmDialog,
	parameters: {
		layout: "centered",
	},
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof DangerConfirmDialog>;

export const DeleteUser: Story = {
	render: () => {
		const [open, setOpen] = useState(true);
		return (
			<div>
				<Button variant="destructive" onClick={() => setOpen(true)}>
					打开删除用户确认框
				</Button>
				<DangerConfirmDialog
					open={open}
					onOpenChange={setOpen}
					title="删除用户"
					description={
						<>
							<p>
								您确定要删除 <span className="font-semibold text-foreground">citlalli.spinka45</span> 吗？
							</p>
							<p>
								此操作将永久从系统中移除角色为 <span className="font-semibold text-foreground uppercase">MANAGER</span>{" "}
								的该用户，且无法撤销。
							</p>
						</>
					}
					confirmLabel="用户名"
					confirmValue="citlalli.spinka45"
					confirmPlaceholder="输入用户名以确认删除。"
					warningTitle="警告！"
					warningMessage="请谨慎操作，此删除无法回滚。"
					onConfirm={() => setOpen(false)}
				/>
			</div>
		);
	},
};
