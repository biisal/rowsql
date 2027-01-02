import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PanelRight, Plus, RefreshCw, Search } from "lucide-react";
import type { RowSet } from "@/client";
import {
  getTableStructureOptions,
  listRowsOptions,
} from "@/client/@tanstack/react-query.gen";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { CompactPagination, StatusBar } from "@/components/shell/StatusBar";
import { WorkspaceSplit } from "@/components/shell/WorkspaceSplit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DataGrid, type DataGridColumn } from "@/components/data/DataGrid";
import { RowInspector } from "@/components/rows/RowInspector";
import { DeleteAlert } from "@/components/tables/DeleteAlert";
import { TableStructureView } from "@/components/tables/TableStructureView";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useTables } from "@/hooks/useWorkspace";
import { formatInlineValue, parsePositivePage } from "@/lib/format";
import {
  getRowSelectionId,
  useRowInspectorStore,
} from "@/stores/row-inspector-store";

type TableTab = "data" | "structure";

function TablePageContent({ tableName }: { tableName: string }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { defaultSchema } = useTables();
  const page = parsePositivePage(searchParams.get("page"));
  const sortCol = searchParams.get("col");
  const rawOrder = searchParams.get("order")?.toUpperCase();
  const sortDir: "ASC" | "DESC" | null =
    rawOrder === "ASC" || rawOrder === "DESC" ? rawOrder : null;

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

  const storeTableName = useRowInspectorStore((state) => state.tableName);
  const rawSelectedRowKey = useRowInspectorStore(
    (state) => state.selectedRowKey,
  );
  const rawInspectorMode = useRowInspectorStore((state) => state.inspectorMode);
  const setInspectorMode = useRowInspectorStore(
    (state) => state.setInspectorMode,
  );
  const openRowView = useRowInspectorStore((state) => state.openRowView);
  const openRowEdit = useRowInspectorStore((state) => state.openRowEdit);
  const openRowInsert = useRowInspectorStore((state) => state.openRowInsert);
  const closeInspector = useRowInspectorStore((state) => state.closeInspector);
  const toggleInspector = useRowInspectorStore(
    (state) => state.toggleInspector,
  );

  const rowIdMap = useMemo(() => {
    const map = new Map<RowSet, string>();
    rows.forEach((row, index) => {
      map.set(row, getRowSelectionId(row, index));
    });
    return map;
  }, [rows]);

  const isSameTable = storeTableName === tableName;
  const selectedRowKey = isSameTable ? rawSelectedRowKey : null;
  const inspectorMode = isSameTable ? rawInspectorMode : "closed";
  const selectedRow = useMemo(() => {
    if (!selectedRowKey) return null;
    return (
      rows.find(
        (row, index) => getRowSelectionId(row, index) === selectedRowKey,
      ) ?? null
    );
  }, [rows, selectedRowKey]);

  const refetchRows = () => {
    void refetch();
  };

  const tabParam = searchParams.get("tab");
  const activeTab: TableTab = tabParam === "structure" ? "structure" : "data";
  const isDataTab = activeTab === "data";
  const [pageFilter, setPageFilter] = useState("");

  const {
    data: structureData,
    isLoading: structureLoading,
    isFetching: structureFetching,
    error: structureError,
    refetch: refetchStructure,
  } = useQuery({
    ...getTableStructureOptions({ path: { tableName } }),
    enabled: activeTab === "structure",
  });

  const structureCols = Array.isArray(structureData?.columns)
    ? structureData.columns
    : [];
  const structureIndexes = Array.isArray(structureData?.indexes)
    ? structureData.indexes
    : [];
  const structureForeignKeys = Array.isArray(structureData?.foreignKeys)
    ? structureData.foreignKeys
    : [];

  const setActiveTab = (tab: TableTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === "data") next.delete("tab");
      else next.set("tab", tab);
      return next;
    });
  };

  const handleInsertRow = () => {
    if (activeTab !== "data") setActiveTab("data");
    openRowInsert(tableName);
  };

  const handleServerSort = (columnId: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (sortCol !== columnId) {
        next.set("col", columnId);
        next.set("order", "ASC");
      } else if (sortDir === "ASC") {
        next.set("col", columnId);
        next.set("order", "DESC");
      } else {
        next.delete("col");
        next.delete("order");
      }
      next.set("page", "1");
      return next;
    });
  };

  const dataColumns = useMemo<DataGridColumn<RowSet>[]>(
    () =>
      (data?.cols || []).map((col) => ({
        id: col.columnName,
        header: col.columnName,
        dataType: col.columnType?.dataType,
        isPk: col.columnType?.isPk,
        accessorFn: (row) =>
          row.columns?.find((c) => c.columnName === col.columnName)?.value,
      })),
    [data?.cols],
  );

  const filteredRows = useMemo(() => {
    const q = pageFilter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      (row.columns || []).some((col) =>
        formatInlineValue(col.value).toLowerCase().includes(q),
      ),
    );
  }, [rows, pageFilter]);

  useKeyboardShortcuts([
    {
      key: "i",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        if (isDataTab) {
          event.preventDefault();
          toggleInspector(tableName, rows);
        }
      },
    },
    {
      key: "n",
      handler: () => {
        handleInsertRow();
      },
    },
    {
      key: "e",
      handler: () => {
        if (isDataTab && selectedRow?.key) {
          openRowEdit(tableName, selectedRow.key);
        }
      },
    },
    {
      key: "r",
      handler: () => {
        if (isDataTab) refetchRows();
        else void refetchStructure();
      },
    },
    {
      key: "Escape",
      handler: () => {
        if (!isDataTab) return;
        if (inspectorMode === "edit" && selectedRow) {
          setInspectorMode(tableName, "view");
        } else if (inspectorMode !== "closed") {
          closeInspector();
        } else if (pageFilter) {
          setPageFilter("");
        }
      },
    },
  ]);

  const totalRows = data?.rowCount ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const schemaLabel = isDataTab
    ? defaultSchema
    : structureData?.tableSchema || defaultSchema;
  const inspectorOpen = isDataTab && inspectorMode !== "closed";

  const toolbar = (
    <WorkspaceToolbar
      left={
        <>
          {schemaLabel && (
            <>
              <span className="hidden text-xs text-muted-foreground @[540px]/workspace:inline">
                {schemaLabel}
              </span>
              <span className="hidden text-xs text-muted-foreground @[540px]/workspace:inline">
                /
              </span>
            </>
          )}
          <h1 className="m-0 truncate font-semibold">{tableName}</h1>
          <span className="hidden text-xs text-muted-foreground tabular-nums @[720px]/workspace:inline">
            {isDataTab
              ? `${totalRows.toLocaleString()} rows`
              : `${structureCols.length} columns`}
          </span>
        </>
      }
      center={
        <SegmentedControl
          ariaLabel="Table view"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "data", label: "Data" },
            { value: "structure", label: "Structure" },
          ]}
        />
      }
      right={
        <>
          {isDataTab && (
            <div className="relative hidden items-center @[820px]/workspace:flex">
              <Search
                className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-muted-foreground"
                strokeWidth={1.5}
              />
              <Input
                type="search"
                value={pageFilter}
                onChange={(event) => setPageFilter(event.target.value)}
                placeholder="Filter page"
                aria-label="Filter loaded page"
                className="w-[128px] pl-7 @[960px]/workspace:w-[148px]"
              />
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (isDataTab) refetchRows();
              else void refetchStructure();
            }}
            title="Refresh (R)"
            aria-label="Refresh"
          >
            <RefreshCw
              className={
                (isDataTab ? isFetching : structureFetching)
                  ? "h-3.5 w-3.5 animate-spin"
                  : "h-3.5 w-3.5"
              }
              strokeWidth={1.5}
            />
          </Button>
          <DeleteAlert tableName={tableName} />
          <Button onClick={handleInsertRow} title="Insert Row (N)">
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>
              <span className="hidden @[480px]/workspace:inline">Insert </span>
              Row
            </span>
          </Button>
          {isDataTab && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => toggleInspector(tableName, rows)}
              data-active={inspectorOpen}
              title="Toggle inspector (Cmd+I)"
              aria-label="Toggle inspector"
            >
              <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          )}
        </>
      }
    />
  );

  if (!isDataTab) {
    return (
      <div className="@container/workspace flex min-h-dvh w-full min-w-0 flex-col">
        {toolbar}
        <TableStructureView
          tableName={tableName}
          structure={structureData}
          isLoading={structureLoading}
          error={structureError?.detail || null}
        />
        <StatusBar
          left={
            <span>
              {structureCols.length}{" "}
              {structureCols.length === 1 ? "column" : "columns"} ·{" "}
              {structureIndexes.length}{" "}
              {structureIndexes.length === 1 ? "index" : "indexes"} ·{" "}
              {structureForeignKeys.length}{" "}
              {structureForeignKeys.length === 1
                ? "foreign key"
                : "foreign keys"}
              {structureData?.engineInfo?.engine
                ? ` · ${structureData.engineInfo.engine}`
                : ""}
            </span>
          }
          right={
            <Button
              variant="secondary"
              onClick={() =>
                navigate("/editor", {
                  state: {
                    sql:
                      structureData?.createDefinition ||
                      `-- Alter schema for ${tableName}\nSELECT * FROM ${tableName} LIMIT 50;`,
                  },
                })
              }
            >
              <span className="hidden sm:inline">Open in </span>SQL Editor
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <WorkspaceSplit
      inspectorOpen={inspectorOpen}
      onCloseInspector={closeInspector}
      inspector={<RowInspector tableName={tableName} rows={rows} />}
    >
      {toolbar}
      <div className="flex h-9 shrink-0 items-center border-b border-border bg-muted px-3 @[820px]/workspace:hidden">
        <div className="relative flex w-full items-center">
          <Search
            className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-muted-foreground"
            strokeWidth={1.5}
          />
          <Input
            type="search"
            value={pageFilter}
            onChange={(event) => setPageFilter(event.target.value)}
            placeholder="Filter page"
            aria-label="Filter loaded page"
            className="pl-7"
          />
        </div>
      </div>
      <DataGrid
        columns={dataColumns}
        rows={filteredRows}
        getRowId={(row, index) =>
          rowIdMap.get(row) ?? getRowSelectionId(row, index)
        }
        selectedId={selectedRowKey}
        onSelectRow={(row, index) =>
          openRowView(
            tableName,
            rowIdMap.get(row) ?? getRowSelectionId(row, index),
          )
        }
        sortCol={sortCol}
        sortDir={sortDir}
        onServerSort={handleServerSort}
        loading={isLoading}
        error={rowFetchError?.detail || null}
        emptyMessage={
          pageFilter
            ? `No rows on this page match "${pageFilter}".`
            : "This table has no rows yet."
        }
      />
      <StatusBar
        left={
          <span>
            {filteredRows.length === 0
              ? `0 of ${totalRows.toLocaleString()} rows`
              : `${filteredRows.length} shown of ${totalRows.toLocaleString()} rows`}
            {sortCol && sortDir ? ` · Sorted by ${sortCol} ${sortDir}` : ""}
            {pageFilter ? " · Page filter active" : ""}
          </span>
        }
        right={
          <CompactPagination
            page={page}
            totalPages={totalPages}
            hasPrevious={page > 1}
            hasNext={Boolean(data?.hasNextPage)}
            onPageChange={(nextPage) =>
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set("page", String(nextPage));
                return next;
              })
            }
          />
        }
      />
    </WorkspaceSplit>
  );
}

export function TablePage() {
  const { tableName } = useParams<{ tableName: string }>();

  if (!tableName) {
    return (
      <div className="flex flex-1 items-center justify-center text-destructive">
        Table name is missing.
      </div>
    );
  }

  return <TablePageContent key={tableName} tableName={tableName} />;
}
