import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { ErrorModel, ListRowsResponse, RowSet } from "@/client";
import {
  deleteRowMutation,
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listRowsOptions,
  listRowsQueryKey,
} from "@/client/@tanstack/react-query.gen";
import { parsePositivePage } from "@/lib/format";

export type InspectorMode = "closed" | "view" | "edit" | "insert";

interface RowContextValue {
  tableName: string;
  data?: ListRowsResponse;
  rows: RowSet[];
  isLoading: boolean;
  isFetching: boolean;
  rowFetchError: ErrorModel | null;
  page: number;
  sortCol: string | null;
  sortDir: "ASC" | "DESC" | null;
  selectedRow: RowSet | null;
  selectedRowKey: string | null;
  selectedIndex: number;
  inspectorMode: InspectorMode;
  setInspectorMode: (mode: InspectorMode) => void;
  openRowView: (row: RowSet) => void;
  openRowEdit: (row: RowSet) => void;
  openRowInsert: () => void;
  closeInspector: () => void;
  toggleInspector: () => void;
  selectPrevRow: () => void;
  selectNextRow: () => void;
  deleteRow: (key: string) => void;
  isDeleting: boolean;
  refetchRows: () => void;
}

const RowContext = createContext<RowContextValue | null>(null);

export function RowProvider({
  children,
  tableName,
}: {
  children: ReactNode;
  tableName: string;
}) {
  const [searchParams] = useSearchParams();
  const page = parsePositivePage(searchParams.get("page"));
  const sortCol = searchParams.get("col");
  const rawOrder = searchParams.get("order")?.toUpperCase();
  const sortDir: "ASC" | "DESC" | null =
    rawOrder === "ASC" || rawOrder === "DESC" ? rawOrder : null;

  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>("closed");

  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    isFetching,
    error: rowFetchError,
    refetch,
  } = useQuery(
    listRowsOptions({
      path: { tableName },
      query: {
        page,
        column: sortCol || undefined,
        order: sortDir || undefined,
      },
    }),
  );

  const rows = useMemo(
    () => (Array.isArray(data?.rows) ? data.rows : []),
    [data],
  );

  const selectedIndex = useMemo(() => {
    if (!selectedRowKey) return -1;
    return rows.findIndex((row) => row.key === selectedRowKey);
  }, [rows, selectedRowKey]);

  const selectedRow = selectedIndex >= 0 ? rows[selectedIndex] : null;

  const openRowView = (row: RowSet) => {
    setSelectedRowKey(row.key);
    setInspectorMode("view");
  };

  const openRowEdit = (row: RowSet) => {
    setSelectedRowKey(row.key);
    setInspectorMode("edit");
  };

  const openRowInsert = () => {
    setInspectorMode("insert");
  };

  const closeInspector = () => {
    setInspectorMode("closed");
  };

  const toggleInspector = () => {
    if (inspectorMode !== "closed") {
      setInspectorMode("closed");
      return;
    }
    if (selectedRow) {
      setInspectorMode("view");
      return;
    }
    if (rows[0]) {
      setSelectedRowKey(rows[0].key);
      setInspectorMode("view");
      return;
    }
    setInspectorMode("insert");
  };

  const selectPrevRow = () => {
    if (rows.length === 0) return;
    const nextIdx = selectedIndex > 0 ? selectedIndex - 1 : 0;
    setSelectedRowKey(rows[nextIdx].key);
    if (inspectorMode === "edit") setInspectorMode("view");
  };

  const selectNextRow = () => {
    if (rows.length === 0) return;
    const nextIdx =
      selectedIndex >= 0 ? Math.min(selectedIndex + 1, rows.length - 1) : 0;
    setSelectedRowKey(rows[nextIdx].key);
    if (inspectorMode === "edit") setInspectorMode("view");
  };

  const deleteMutation = useMutation({
    ...deleteRowMutation(),
    onSuccess: async () => {
      toast.success("Row deleted");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: listRowsQueryKey({ path: { tableName } }),
        }),
        queryClient.invalidateQueries({ queryKey: listHistoryQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: listRecentHistoryQueryKey(),
        }),
      ]);
      setSelectedRowKey(null);
      setInspectorMode("closed");
    },
  });

  const deleteRow = (key: string) => {
    deleteMutation.mutate({
      path: { tableName, key },
    });
  };

  const refetchRows = () => {
    void refetch();
  };

  const value: RowContextValue = {
    tableName,
    data,
    rows,
    isLoading,
    isFetching,
    rowFetchError: rowFetchError ?? null,
    page,
    sortCol,
    sortDir,
    selectedRow,
    selectedRowKey,
    selectedIndex,
    inspectorMode,
    setInspectorMode,
    openRowView,
    openRowEdit,
    openRowInsert,
    closeInspector,
    toggleInspector,
    selectPrevRow,
    selectNextRow,
    deleteRow,
    isDeleting: deleteMutation.isPending,
    refetchRows,
  };

  return <RowContext.Provider value={value}>{children}</RowContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRowContext() {
  const ctx = useContext(RowContext);
  if (!ctx) throw new Error("useRowContext must be used within RowProvider");
  return ctx;
}
