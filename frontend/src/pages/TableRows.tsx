import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PanelRight, Plus, RefreshCw, Search } from "lucide-react";
import type { ColValue, RowSet } from "@/client";
import {
  listColumnsOptions,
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
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useTables } from "@/hooks/useWorkspace";
import { formatInlineValue, parsePositivePage } from "@/lib/format";
import { useRowInspectorStore } from "@/stores/row-inspector-store";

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

  const isSameTable = storeTableName === tableName;
  const selectedRowKey = isSameTable ? rawSelectedRowKey : null;
  const inspectorMode = isSameTable ? rawInspectorMode : "closed";
  const selectedRow = useMemo(() => {
    if (!selectedRowKey) return null;
    return rows.find((row) => row.key === selectedRowKey) ?? null;
  }, [rows, selectedRowKey]);

  const refetchRows = () => {
    void refetch();
  };

  const tabParam = searchParams.get("tab");
  const activeTab: TableTab = tabParam === "structure" ? "structure" : "data";
  const [pageFilter, setPageFilter] = useState("");

  const {
    data: structureData,
    isLoading: structureLoading,
    error: structureError,
  } = useQuery({
    ...listColumnsOptions({ path: { tableName } }),
    enabled: activeTab === "structure",
  });

  const structureCols = useMemo(
    () => (Array.isArray(structureData) ? structureData : []),
    [structureData],
  );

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

  const structureGridCols = useMemo<DataGridColumn<ColValue>[]>(
    () => [
      {
        id: "columnName",
        header: "Column",
        accessorFn: (col) => col.columnName,
        isPk: false,
      },
      {
        id: "dataType",
        header: "Data Type",
        accessorFn: (col) => col.columnType?.dataType,
        renderCell: (val) => (
          <span className="font-mono text-[12px] leading-4 text-ink-2">
            {String(val ?? "")}
          </span>
        ),
      },
      {
        id: "nullable",
        header: "Nullable",
        accessorFn: (col) => (col.columnType?.isNull ? "YES" : "NOT NULL"),
        renderCell: (val) => (
          <span className={val === "YES" ? "text-ink-2" : "text-ink"}>
            {String(val)}
          </span>
        ),
      },
      {
        id: "key",
        header: "Key",
        accessorFn: (col) =>
          col.columnType?.isPk
            ? "PK"
            : col.columnType?.isUnique
              ? "UNIQUE"
              : "—",
        renderCell: (val) => <span className="text-ink-2">{String(val)}</span>,
      },
      {
        id: "default",
        header: "Default",
        accessorFn: (col) => (col.columnType?.hasDefault ? "Has default" : "—"),
        renderCell: (val) => <span className="text-ink-2">{String(val)}</span>,
      },
      {
        id: "autoInc",
        header: "Auto Inc",
        accessorFn: (col) => (col.columnType?.hasAutoIncrement ? "Yes" : "—"),
        renderCell: (val) => <span className="text-ink-2">{String(val)}</span>,
      },
      {
        id: "inputType",
        header: "Form Input",
        accessorFn: (col) => col.columnType?.inputType,
        renderCell: (val) => (
          <span className="text-ink-2">{String(val ?? "")}</span>
        ),
      },
    ],
    [],
  );

  useKeyboardShortcuts([
    {
      key: "i",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        if (activeTab === "data") toggleInspector(tableName, rows);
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
        if (activeTab === "data" && selectedRow) {
          openRowEdit(tableName, selectedRow.key);
        }
      },
    },
    {
      key: "r",
      handler: () => {
        refetchRows();
      },
    },
    {
      key: "Escape",
      handler: () => {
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
  const pkCount = structureCols.filter((c) => c.columnType?.isPk).length;
  const uniqueCount = structureCols.filter(
    (c) => c.columnType?.isUnique,
  ).length;

  return (
    <WorkspaceSplit
      inspectorOpen={activeTab === "data" && inspectorMode !== "closed"}
      onCloseInspector={closeInspector}
      inspector={<RowInspector tableName={tableName} rows={rows} />}
    >
      <WorkspaceToolbar
        left={
          <>
            {defaultSchema && (
              <>
                <span className="hidden text-[12px] leading-4 text-ink-3 @[540px]/workspace:inline">
                  {defaultSchema}
                </span>
                <span className="hidden text-[12px] leading-4 text-ink-3 @[540px]/workspace:inline">
                  /
                </span>
              </>
            )}
            <h1 className="m-0 truncate text-[13px] leading-4 font-semibold text-ink">
              {tableName}
            </h1>
            <span className="hidden text-[12px] leading-4 text-ink-3 tabular-nums @[720px]/workspace:inline">
              {activeTab === "data"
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
            {activeTab === "data" && (
              <div className="relative hidden items-center @[820px]/workspace:flex">
                <Search
                  className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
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
              onClick={refetchRows}
              title="Refresh (R)"
              aria-label="Refresh"
            >
              <RefreshCw
                className={
                  isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                }
                strokeWidth={1.5}
              />
            </Button>
            <DeleteAlert tableName={tableName} />
            <Button onClick={handleInsertRow} title="Insert Row (N)">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>
                <span className="hidden @[480px]/workspace:inline">
                  Insert{" "}
                </span>
                Row
              </span>
            </Button>
            {activeTab === "data" && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleInspector(tableName, rows)}
                data-active={inspectorMode !== "closed"}
                title="Toggle inspector (Cmd+I)"
                aria-label="Toggle inspector"
              >
                <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            )}
          </>
        }
      />

      {activeTab === "data" ? (
        <>
          <div className="flex h-9 shrink-0 items-center border-b border-line bg-bar px-3 @[820px]/workspace:hidden">
            <div className="relative flex w-full items-center">
              <Search
                className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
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
            getRowId={(row) => row.key}
            selectedId={selectedRowKey}
            onSelectRow={(row) => openRowView(tableName, row.key)}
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
        </>
      ) : (
        <>
          <DataGrid
            columns={structureGridCols}
            rows={structureCols}
            getRowId={(col) => col.columnName}
            loading={structureLoading}
            error={structureError?.detail || null}
            emptyMessage="No columns found."
          />
          <StatusBar
            left={
              <span>
                {structureCols.length} columns · {pkCount} primary key ·{" "}
                {uniqueCount} unique
              </span>
            }
            right={
              <Button
                variant="secondary"
                onClick={() =>
                  navigate("/editor", {
                    state: {
                      sql: `-- Alter schema for ${tableName}\nSELECT * FROM ${tableName} LIMIT 50;`,
                    },
                  })
                }
              >
                <span className="hidden sm:inline">Open in </span>SQL Editor
              </Button>
            }
          />
        </>
      )}
    </WorkspaceSplit>
  );
}

export function TablePage() {
  const { tableName } = useParams<{ tableName: string }>();

  if (!tableName) {
    return (
      <div className="flex flex-1 items-center justify-center text-[13px] text-destructive">
        Table name is missing.
      </div>
    );
  }

  return <TablePageContent key={tableName} tableName={tableName} />;
}
