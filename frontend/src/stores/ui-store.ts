import { useCallback } from "react";
import { create } from "zustand";
import { useIsMobile } from "@/hooks/use-mobile";

interface UiState {
  desktopSidebarOpen: boolean;
  mobileSidebarOpen: boolean;
  quickSwitcherOpen: boolean;
  switchingConnectionId: string | null;
  isDisconnecting: boolean;
  setSidebarOpen: (open: boolean, isMobile: boolean) => void;
  toggleSidebar: (isMobile: boolean) => void;
  closeMobileSidebar: () => void;
  setQuickSwitcherOpen: (open: boolean) => void;
  setSwitchingConnectionId: (id: string | null) => void;
  setDisconnecting: (disconnecting: boolean) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  desktopSidebarOpen: true,
  mobileSidebarOpen: false,
  quickSwitcherOpen: false,
  switchingConnectionId: null,
  isDisconnecting: false,
  setSidebarOpen: (open, isMobile) =>
    set(isMobile ? { mobileSidebarOpen: open } : { desktopSidebarOpen: open }),
  toggleSidebar: (isMobile) =>
    set((state) =>
      isMobile
        ? { mobileSidebarOpen: !state.mobileSidebarOpen }
        : { desktopSidebarOpen: !state.desktopSidebarOpen },
    ),
  closeMobileSidebar: () => set({ mobileSidebarOpen: false }),
  setQuickSwitcherOpen: (open) => set({ quickSwitcherOpen: open }),
  setSwitchingConnectionId: (id) => set({ switchingConnectionId: id }),
  setDisconnecting: (disconnecting) => set({ isDisconnecting: disconnecting }),
}));

export function useSidebarState() {
  const isMobile = useIsMobile();
  const sidebarOpen = useUiStore((state) =>
    isMobile ? state.mobileSidebarOpen : state.desktopSidebarOpen,
  );
  const setSidebarOpenAction = useUiStore((state) => state.setSidebarOpen);
  const toggleSidebarAction = useUiStore((state) => state.toggleSidebar);
  const closeMobileSidebar = useUiStore((state) => state.closeMobileSidebar);

  const setSidebarOpen = useCallback(
    (open: boolean) => setSidebarOpenAction(open, isMobile),
    [isMobile, setSidebarOpenAction],
  );

  const toggleSidebar = useCallback(
    () => toggleSidebarAction(isMobile),
    [isMobile, toggleSidebarAction],
  );

  return {
    isMobile,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar,
    closeMobileSidebar,
  };
}
