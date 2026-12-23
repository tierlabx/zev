import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileTypeIllustration } from "./FileTypeIllustration";

const meta: Meta<typeof FileTypeIllustration> = {
	title: "Admin/Storage/FileTypeIllustration",
	component: FileTypeIllustration,
	parameters: {
		layout: "centered",
	},
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof FileTypeIllustration>;

const categories = ["image", "video", "audio", "document", "archive", "other"] as const;

export const Gallery: Story = {
	render: () => (
		<div className="grid grid-cols-3 gap-6 p-4">
			{categories.map((category) => (
				<div key={category} className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-4">
					<FileTypeIllustration category={category} ext={category === "document" ? "pdf" : undefined} />
					<span className="font-mono text-xs text-muted-foreground">{category}</span>
				</div>
			))}
		</div>
	),
};
