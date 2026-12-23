import type { Meta, StoryObj } from "@storybook/react-vite";
import { DeltaBadge } from "./delta-badge";

const meta: Meta<typeof DeltaBadge> = {
	title: "UI/DeltaBadge",
	component: DeltaBadge,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof DeltaBadge>;

export const Variants: Story = {
	render: () => (
		<div className="flex flex-wrap items-center gap-3">
			<DeltaBadge value={12.4} label="较上周" />
			<DeltaBadge value={-3.8} label="较上周" />
			<DeltaBadge value={0} label="持平" />
			<DeltaBadge value={null} label="无基准" />
		</div>
	),
};
