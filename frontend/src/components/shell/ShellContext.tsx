import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import type { ListTablesRow } from "@/client";
import { listTablesOptions } from "@/client/@tanstack/react-query.gen";
import { useIsMobile } from "@/hooks/use-mobile";

interface ShellContextValue {
  isMobile: boolean;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  closeMobileSidebar: () => void;
  quickSwitcherOpen: boolean;
  setQuickSwitcherOpen: (open: boolean) => void;
  tables: ListTablesRow[];
  tablesLoading: boolean;
  defaultSchema: string;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export function ShellProvider({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);

  const { data, isLoading } = useQuery(listTablesOptions());
  const tables = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const defaultSchema = tables[0]?.tableSchema || "";

  const sidebarOpen = isMobile ? mobileSidebarOpen : desktopSidebarOpen;

  const setSidebarOpen = useCallback(
    (open: boolean) => {
      if (isMobile) {
        setMobileSidebarOpen(open);
      } else {
        setDesktopSidebarOpen(open);
      }
    },
    [isMobile],
  );

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => !prev);
    }
  }, [isMobile]);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      isMobile,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      closeMobileSidebar,
      quickSwitcherOpen,
      setQuickSwitcherOpen,
      tables,
      tablesLoading: isLoading,
      defaultSchema,
    }),
    [
      isMobile,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      closeMobileSidebar,
      quickSwitcherOpen,
      tables,
      isLoading,
      defaultSchema,
    ],
  );

  return (
    <ShellContext.Provider value={value}>{children}</ShellContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used within ShellProvider");
  return ctx;
}
