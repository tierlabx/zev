import {
	List as TabsListPrimitive,
	type TabsListProps,
	Root as TabsPrimitive,
	type TabsProps,
	Trigger as TabsTriggerPrimitive,
	type TabsTriggerProps,
} from "@animate-ui/react/primitives/radix-ui/tabs";
import { cn } from "@zev/ui/lib/utils";
import { Tabs as RadixTabs } from "radix-ui";
import type { ComponentPropsWithoutRef } from "react";

/**
 * 根容器使用 @animate-ui/react/primitives/radix-ui/tabs（保留弹簧滑动高亮指示器与 Radix 无障碍），
 * 但 TabsContent 直接使用原生 RadixTabs.Content：
 * - 未激活面板原生卸载/隐藏，不再常驻 DOM 撑爆外层容器；
 * - 彻底移除 @animate-ui/react/primitives/tabs 强制施加的 filter: blur(4px) 切换动画；
 * - 无需再额外包裹 <TabsContents> 高度测量容器，避免弹窗与虚拟滚动表格滚动链路被锁死。
 */
function Tabs({ className, ...props }: TabsProps) {
	return <TabsPrimitive className={cn("flex flex-col gap-2 min-h-0", className)} {...props} />;
}

function TabsList({ className, children, ...props }: TabsListProps) {
	return (
		<TabsListPrimitive
			className={cn(
				// 必须建立 relative isolate 层叠上下文，确保 z-index: -1 的滑动高亮指示器位于 bg-muted 之上、按钮文字之下
				"relative isolate inline-flex h-9 w-fit items-center justify-center rounded-lg bg-muted p-[3px] text-muted-foreground",
				className,
			)}
			{...props}
		>
			{children}
		</TabsListPrimitive>
	);
}

function TabsTrigger({ className, ...props }: TabsTriggerProps) {
	return (
		<TabsTriggerPrimitive
			className={cn(
				// 激活态背板/阴影类名会被 useTabsIndicator 克隆到滑动高亮元素上，按钮自身背板由 indicator 样式接管
				"relative z-[1] inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent px-2.5 py-1 text-sm font-medium text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-1 focus-visible:outline-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		/>
	);
}

type TabsContentProps = ComponentPropsWithoutRef<typeof RadixTabs.Content>;

function TabsContent({ className, ...props }: TabsContentProps) {
	return <RadixTabs.Content className={cn("flex-1 min-h-0 outline-none", className)} {...props} />;
}

export type { TabsContentProps, TabsListProps, TabsProps, TabsTriggerProps };
export { Tabs, TabsContent, TabsList, TabsTrigger };
