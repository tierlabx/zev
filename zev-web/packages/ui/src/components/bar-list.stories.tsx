import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarList } from "./bar-list";

const meta: Meta<typeof BarList> = {
	title: "UI/BarList",
	component: BarList,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof BarList>;

export const Default: Story = {
	args: {
		data: [
			{ name: "GET /api/system/user/list", value: 1280 },
			{ name: "GET /api/agent/definition/options", value: 842 },
			{ name: "GET /api/system/dict/data/list", value: 590 },
			{ name: "POST /api/agent/run/stream", value: 318 },
			{ name: "GET /api/system/menu/tree", value: 145 },
		],
		valueFormatter: (v) => `${v.toLocaleString()} 次`,
	},
	decorators: [
		(Story) => (
			<div className="w-[420px]">
				<Story />
			</div>
		),
	],
};
