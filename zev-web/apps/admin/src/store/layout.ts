import { create } from "zustand";

interface LayoutState {
	sidebarCollapsed: boolean;
	immersive: boolean;
	toggleSidebar: () => void;
	setImmersive: (value: boolean) => void;
	toggleImmersive: () => void;
}

export const useLayoutStore = create<LayoutState>((set) => ({
	sidebarCollapsed: false,
	immersive: false,
	toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
	setImmersive: (value) => set({ immersive: value }),
	toggleImmersive: () => set((state) => ({ immersive: !state.immersive })),
}));
