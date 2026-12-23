import type { Meta, StoryObj } from "@storybook/react-vite";
import { Bubble, BubbleContent, BubbleGroup } from "./bubble";
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockLine,
	CodeBlockTitle,
} from "./code-block";
import { Marker, MarkerContent } from "./marker";
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from "./message";

const meta: Meta = {
	title: "UI/ChatPrimitives",
	tags: ["autodocs"],
};

export default meta;
type Story = StoryObj;

export const ConversationAndCode: Story = {
	render: () => (
		<div className="w-[520px] space-y-4">
			<Marker variant="separator">
				<MarkerContent>今天 14:30</MarkerContent>
			</Marker>

			<MessageGroup>
				<Message align="end">
					<MessageContent>
						<BubbleGroup align="end">
							<Bubble variant="default">
								<BubbleContent>帮我查一下在线成员接口是否需要权限？</BubbleContent>
							</Bubble>
						</BubbleGroup>
					</MessageContent>
				</Message>

				<Message align="start">
					<MessageAvatar>
						<span className="text-xs font-semibold">Z</span>
					</MessageAvatar>
					<MessageContent>
						<MessageHeader>Zev Assistant</MessageHeader>
						<BubbleGroup align="start">
							<Bubble variant="muted">
								<BubbleContent>不需要 RBAC 权限，只要通过登录鉴权即可调用。</BubbleContent>
							</Bubble>
						</BubbleGroup>
						<CodeBlock size="sm">
							<CodeBlockHeader>
								<CodeBlockTitle>init.go</CodeBlockTitle>
								<CodeBlockActions>
									<CodeBlockCopyButton code='userGroup.GET("/online", userController.OnlineUsers)' />
								</CodeBlockActions>
							</CodeBlockHeader>
							<CodeBlockContent>
								<CodeBlockLine>userGroup.GET("/online", userController.OnlineUsers)</CodeBlockLine>
							</CodeBlockContent>
						</CodeBlock>
						<MessageFooter>14:31</MessageFooter>
					</MessageContent>
				</Message>
			</MessageGroup>
		</div>
	),
};
