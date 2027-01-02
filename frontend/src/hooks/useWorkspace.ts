import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ConnectionSummary, ListTablesRow } from "@/client";
import {
  connectConnectionMutation,
  disconnectConnectionMutation,
  listConnectionsOptions,
  listConnectionsQueryKey,
  listTablesOptions,
  resetConfigMutation,
} from "@/client/@tanstack/react-query.gen";
import { extractApiError } from "@/lib/api-error";
import { useRowInspectorStore } from "@/stores/row-inspector-store";
import { useUiStore } from "@/stores/ui-store";

export type ConnectionStatus = "loading" | "connected" | "disconnected";

export function useConnections() {
  const connectionsQuery = useQuery({
    ...listConnectionsOptions(),
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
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
    connectionsQuery.isPending &&
    connectionsQuery.errorUpdateCount === 0 &&
    !connectionsData
      ? "loading"
      : connectionsData?.status === "connected" &&
          Boolean(connectionsData.activeConnection)
        ? "connected"
        : "disconnected";

  const rawConnections = connectionsData?.connections;
  const connections = useMemo<ConnectionSummary[]>(
    () => (Array.isArray(rawConnections) ? rawConnections : []),
    [rawConnections],
  );

  return {
    connectionStatus,
    connections,
    activeConnection: connectionsData?.activeConnection ?? null,
    startupError: connectionsData?.startupError ?? null,
    configError: connectionsData?.configError || null,
    configMissing: Boolean(connectionsData?.configMissing),
    configPath: connectionsData?.configPath || null,
    connectionsLoading: connectionsQuery.isPending,
    connectionsFetching: connectionsQuery.isFetching,
    connectionsError,
    retryConnections,
  };
}

export function useTables() {
  const { connectionStatus } = useConnections();
  const tablesQuery = useQuery({
    ...listTablesOptions(),
    enabled: connectionStatus === "connected",
    retryOnMount: false,
    refetchOnMount: false,
  });

  const tables = useMemo<ListTablesRow[]>(
    () =>
      connectionStatus === "connected" && Array.isArray(tablesQuery.data)
        ? tablesQuery.data
        : [],
    [connectionStatus, tablesQuery.data],
  );

  return {
    tables,
    tablesLoading: connectionStatus === "connected" && tablesQuery.isLoading,
    defaultSchema: tables[0]?.tableSchema || "",
  };
}

export function useConnectionActions() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const switchingConnectionId = useUiStore(
    (state) => state.switchingConnectionId,
  );
  const isDisconnecting = useUiStore((state) => state.isDisconnecting);
  const setSwitchingConnectionId = useUiStore(
    (state) => state.setSwitchingConnectionId,
  );
  const setDisconnecting = useUiStore((state) => state.setDisconnecting);

  const connectMutation = useMutation(connectConnectionMutation());
  const disconnectMutation = useMutation(disconnectConnectionMutation());
  const resetMutation = useMutation(resetConfigMutation());
  const connectAsync = connectMutation.mutateAsync;
  const disconnectAsync = disconnectMutation.mutateAsync;
  const resetConfigAsync = resetMutation.mutateAsync;

  const clearDatabaseQueries = useCallback(() => {
    queryClient.removeQueries({
      predicate: (q) => {
        const first = q.queryKey[0] as { _id?: string } | undefined;
        return first?._id !== "listConnections";
      },
    });
    useRowInspectorStore.getState().clearSelection();
  }, [queryClient]);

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
      setSwitchingConnectionId,
    ],
  );

  const disconnect = useCallback(async () => {
    setDisconnecting(true);
    try {
      await disconnectAsync({});
      clearDatabaseQueries();
      await queryClient.invalidateQueries({
        queryKey: listConnectionsQueryKey(),
      });
      navigate("/", { replace: true });
    } finally {
      setDisconnecting(false);
    }
  }, [
    clearDatabaseQueries,
    disconnectAsync,
    navigate,
    queryClient,
    setDisconnecting,
  ]);

  const resetConfig = useCallback(async () => {
    const result = await resetConfigAsync({});
    clearDatabaseQueries();
    await queryClient.invalidateQueries({
      queryKey: listConnectionsQueryKey(),
    });
    return result;
  }, [clearDatabaseQueries, queryClient, resetConfigAsync]);

  return {
    connectTo,
    disconnect,
    resetConfig,
    clearDatabaseQueries,
    isSwitchingConnection: switchingConnectionId !== null || isDisconnecting,
    switchingConnectionId,
    isResettingConfig: resetMutation.isPending,
  };
}
