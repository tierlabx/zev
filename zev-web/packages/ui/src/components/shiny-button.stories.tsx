import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkles } from "lucide-react";
import { ShinyButton } from "./shiny-button";

const meta: Meta<typeof ShinyButton> = {
	title: "UI/ShinyButton",
	component: ShinyButton,
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ShinyButton>;

export const Default: Story = {
	render: () => (
		<ShinyButton>
			<Sparkles className="h-4 w-4 mr-1.5" />
			启动智能体
		</ShinyButton>
	),
};
