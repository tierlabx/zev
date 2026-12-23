import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { NumberStepper } from "./number-stepper";

const meta: Meta<typeof NumberStepper> = {
	title: "UI/NumberStepper",
	component: NumberStepper,
	tags: ["autodocs"],
	argTypes: {
		min: { control: "number" },
		max: { control: "number" },
		step: { control: "number" },
		disabled: { control: "boolean" },
	},
};

export default meta;
type Story = StoryObj<typeof NumberStepper>;

export const Default: Story = {
	render: (args) => {
		const [value, setValue] = useState(12);
		return <NumberStepper {...args} value={value} onChange={setValue} />;
	},
	args: {
		min: 0,
		max: 100,
		step: 1,
		disabled: false,
	},
};

export const LargeStep: Story = {
	render: (args) => {
		const [value, setValue] = useState(20);
		return <NumberStepper {...args} value={value} onChange={setValue} />;
	},
	args: {
		min: 0,
		max: 200,
		step: 10,
	},
};

export const Disabled: Story = {
	render: (args) => {
		const [value, setValue] = useState(5);
		return <NumberStepper {...args} value={value} onChange={setValue} />;
	},
	args: {
		min: 0,
		max: 10,
		disabled: true,
	},
};
