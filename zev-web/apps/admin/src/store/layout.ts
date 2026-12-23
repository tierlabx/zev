import { create } from "zustand";

interface LayoutState {
	sidebarCollapsed: boolean;
	immersive: boolean;
	commandOpen: boolean;
	toggleSidebar: () => void;
	setImmersive: (value: boolean) => void;
	toggleImmersive: () => void;
	setCommandOpen: (open: boolean) => void;
	openCommandPalette: () => void;
	toggleCommandPalette: () => void;
}

export const useLayoutStore = create<LayoutState>((set) => ({
	sidebarCollapsed: false,
	immersive: false,
	commandOpen: false,
	toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
	setImmersive: (value) => set({ immersive: value }),
	toggleImmersive: () => set((state) => ({ immersive: !state.immersive })),
	setCommandOpen: (open) => set({ commandOpen: open }),
	openCommandPalette: () => set({ commandOpen: true }),
	toggleCommandPalette: () => set((state) => ({ commandOpen: !state.commandOpen })),
}));
