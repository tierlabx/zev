import type { Meta, StoryObj } from "@storybook/react-vite";
import { ZevLogo } from "./ZevLogo";

const meta: Meta<typeof ZevLogo> = {
	title: "Admin/ZevLogo",
	component: ZevLogo,
	parameters: {
		layout: "centered",
	},
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ZevLogo>;

export const Sizes: Story = {
	render: () => (
		<div className="flex items-end gap-6">
			<ZevLogo size={24} />
			<ZevLogo size={36} />
			<ZevLogo size={56} />
			<ZevLogo size={88} />
		</div>
	),
};
