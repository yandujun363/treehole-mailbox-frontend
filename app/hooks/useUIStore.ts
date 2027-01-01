import { create } from "zustand";

interface UIState {
	// Email currently open in the reading pane.
	selectedEmailId: string | null;
	selectEmail: (id: string | null) => void;
	closePanel: () => void;

	// Mobile sidebar.
	isSidebarOpen: boolean;
	openSidebar: () => void;
	closeSidebar: () => void;
	toggleSidebar: () => void;
}

export const useUIStore = create<UIState>((set, get) => ({
	selectedEmailId: null,
	selectEmail: (id) => set({ selectedEmailId: id }),
	closePanel: () => set({ selectedEmailId: null }),

	isSidebarOpen: false,
	openSidebar: () => set({ isSidebarOpen: true }),
	closeSidebar: () => set({ isSidebarOpen: false }),
	toggleSidebar: () => set({ isSidebarOpen: !get().isSidebarOpen }),
}));
