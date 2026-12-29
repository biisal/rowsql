import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  ActiveConnection,
  ConnectionSummary,
  ErrorModel,
  ListTablesRow,
  ResetConfigResult,
  StartupError,
} from "@/client";
import {
  connectConnectionMutation,
  disconnectConnectionMutation,
  listConnectionsOptions,
  listConnectionsQueryKey,
  listTablesOptions,
  resetConfigMutation,
} from "@/client/@tanstack/react-query.gen";
import { useIsMobile } from "@/hooks/use-mobile";

export type ConnectionStatus = "loading" | "connected" | "disconnected";

// eslint-disable-next-line react-refresh/only-export-components
export function extractApiError(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null) {
    const err = error as ErrorModel;
    const message = err.errors?.[0]?.message || err.detail || err.title;
    if (typeof message === "string" && message.trim().length > 0) {
      return message;
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

interface ShellContextValue {
  isMobile: boolean;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  closeMobileSidebar: () => void;
  quickSwitcherOpen: boolean;
  setQuickSwitcherOpen: (open: boolean) => void;
  connectionStatus: ConnectionStatus;
  connections: ConnectionSummary[];
  activeConnection: ActiveConnection | null;
  startupError: StartupError | null;
  configError: string | null;
  configMissing: boolean;
  configPath: string | null;
  connectionsLoading: boolean;
  connectionsFetching: boolean;
  connectionsError: string | null;
  retryConnections: () => void;
  isResettingConfig: boolean;
  resetConfig: () => Promise<ResetConfigResult>;
  isSwitchingConnection: boolean;
  switchingConnectionId: string | null;
  connectTo: (id: string) => Promise<void>;
  disconnect: () => Promise<void>;
  clearDatabaseQueries: () => void;
  tables: ListTablesRow[];
  tablesLoading: boolean;
  defaultSchema: string;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export function ShellProvider({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [switchingConnectionId, setSwitchingConnectionId] = useState<
    string | null
  >(null);

  const connectionsQuery = useQuery({
    ...listConnectionsOptions(),
    retry: false,
  });
  const connectionsData = connectionsQuery.data;
  const connectionsError = connectionsQuery.isError
    ? extractApiError(connectionsQuery.error, "Failed to load connections.")
    : null;
  const refetchConnections = connectionsQuery.refetch;
  const retryConnections = useCallback(() => {
    void refetchConnections();
  }, [refetchConnections]);

  const connectionStatus: ConnectionStatus =
    connectionsQuery.isPending && !connectionsData
      ? "loading"
      : connectionsData?.status === "connected" &&
          Boolean(connectionsData.activeConnection)
        ? "connected"
        : "disconnected";

  const connections = useMemo<ConnectionSummary[]>(
    () =>
      Array.isArray(connectionsData?.connections)
        ? connectionsData.connections
        : [],
    [connectionsData?.connections],
  );
  const activeConnection = connectionsData?.activeConnection ?? null;
  const startupError = connectionsData?.startupError ?? null;
  const configError = connectionsData?.configError || null;
  const configMissing = Boolean(connectionsData?.configMissing);
  const configPath = connectionsData?.configPath || null;

  const tablesQuery = useQuery({
    ...listTablesOptions(),
    enabled: connectionStatus === "connected",
  });

  const tables = useMemo<ListTablesRow[]>(
    () =>
      connectionStatus === "connected" && Array.isArray(tablesQuery.data)
        ? tablesQuery.data
        : [],
    [connectionStatus, tablesQuery.data],
  );
  const tablesLoading =
    connectionStatus === "connected" && tablesQuery.isLoading;
  const defaultSchema = tables[0]?.tableSchema || "";

  const clearDatabaseQueries = useCallback(() => {
    queryClient.removeQueries({
      predicate: (q) => {
        const first = q.queryKey[0] as { _id?: string } | undefined;
        return first?._id !== "listConnections";
      },
    });
  }, [queryClient]);

  const connectMutation = useMutation(connectConnectionMutation());
  const disconnectMutation = useMutation(disconnectConnectionMutation());
  const resetMutation = useMutation(resetConfigMutation());
  const connectAsync = connectMutation.mutateAsync;
  const disconnectAsync = disconnectMutation.mutateAsync;
  const resetConfigAsync = resetMutation.mutateAsync;

  const connectTo = useCallback(
    async (id: string) => {
      setSwitchingConnectionId(id);
      try {
        const active = await connectAsync({ path: { id } });
        clearDatabaseQueries();
        await queryClient.invalidateQueries({
          queryKey: listConnectionsQueryKey(),
        });
        if (
          location.pathname.startsWith("/tables/") ||
          location.pathname === "/new-table"
        ) {
          navigate("/", { replace: true });
        }
        toast.success(`Connected to ${active.name}`);
      } finally {
        setSwitchingConnectionId(null);
      }
    },
    [
      clearDatabaseQueries,
      connectAsync,
      location.pathname,
      navigate,
      queryClient,
    ],
  );

  const disconnect = useCallback(async () => {
    await disconnectAsync({});
    clearDatabaseQueries();
    await queryClient.invalidateQueries({
      queryKey: listConnectionsQueryKey(),
    });
    navigate("/", { replace: true });
  }, [clearDatabaseQueries, disconnectAsync, navigate, queryClient]);

  const resetConfig = useCallback(async () => {
    const result = await resetConfigAsync({});
    clearDatabaseQueries();
    await queryClient.invalidateQueries({
      queryKey: listConnectionsQueryKey(),
    });
    return result;
  }, [clearDatabaseQueries, queryClient, resetConfigAsync]);

  const isSwitchingConnection =
    connectMutation.isPending || disconnectMutation.isPending;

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
      connectionStatus,
      connections,
      activeConnection,
      startupError,
      configError,
      configMissing,
      configPath,
      connectionsLoading: connectionsQuery.isPending,
      connectionsFetching: connectionsQuery.isFetching,
      connectionsError,
      retryConnections,
      isResettingConfig: resetMutation.isPending,
      resetConfig,
      isSwitchingConnection,
      switchingConnectionId,
      connectTo,
      disconnect,
      clearDatabaseQueries,
      tables,
      tablesLoading,
      defaultSchema,
    }),
    [
      isMobile,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
      closeMobileSidebar,
      quickSwitcherOpen,
      connectionStatus,
      connections,
      activeConnection,
      startupError,
      configError,
      configMissing,
      configPath,
      connectionsQuery.isPending,
      connectionsQuery.isFetching,
      connectionsError,
      retryConnections,
      resetMutation.isPending,
      resetConfig,
      isSwitchingConnection,
      switchingConnectionId,
      connectTo,
      disconnect,
      clearDatabaseQueries,
      tables,
      tablesLoading,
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
