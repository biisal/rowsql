import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Editor as MonacoEditor, type OnMount } from "@monaco-editor/react";
import type * as monacoEditor from "monaco-editor";
import { useDefaultLayout } from "react-resizable-panels";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { ErrorModel, RunSqlQueryOutputBody } from "@/client";
import {
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listTablesQueryKey,
  runSqlQueryMutation,
} from "@/client/@tanstack/react-query.gen";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import {
  InspectorPanel,
  WorkspaceSplit,
} from "@/components/shell/WorkspaceSplit";
import { InspectorField } from "@/components/shell/InspectorField";
import { DataGrid, type DataGridColumn } from "@/components/data/DataGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useConnections, useTables } from "@/hooks/useWorkspace";
import { formatInlineValue, rowsToCsv, rowsToJson } from "@/lib/format";
import { layoutStorage } from "@/lib/layout-storage";
import {
  isReadOnlyQuery,
  registerSqlEditorThemes,
  SQL_EDITOR_OPTIONS,
} from "@/lib/monaco-sql";
import { DEFAULT_WORKSPACE_STATE, useEditorStore } from "@/stores/editor-store";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

type SqlRow = (unknown[] | null) | undefined;

const EDITOR_SPLIT_PANEL_IDS = ["sql-editor", "sql-results"];

export function Editor() {
  const { activeConnection } = useConnections();
  const connectionId = activeConnection?.id ?? null;
  return (
    <EditorWorkspace
      key={connectionId ?? "default"}
      connectionId={connectionId}
    />
  );
}

function EditorWorkspace({ connectionId }: { connectionId: string | null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { resolvedTheme } = useTheme();
  const { tables } = useTables();
  const workspaceKey = connectionId ?? "default";

  const initialSqlFromState =
    (location.state as { sql?: string } | null)?.sql || "";

  const workspace = useEditorStore(
    (state) => state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE,
  );
  const updateActiveSqlAction = useEditorStore(
    (state) => state.updateActiveSql,
  );
  const selectTabAction = useEditorStore((state) => state.selectTab);
  const addTabAction = useEditorStore((state) => state.addTab);
  const closeTabAction = useEditorStore((state) => state.closeTab);
  const openIncomingSql = useEditorStore((state) => state.openIncomingSql);

  const { tabs, activeTabId } = workspace;
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  const {
    defaultLayout: editorSplitLayout,
    onLayoutChanged: onEditorSplitChanged,
  } = useDefaultLayout({
    id: "rowsql-editor-split",
    panelIds: EDITOR_SPLIT_PANEL_IDS,
    storage: layoutStorage,
  });

  const [queryResult, setQueryResult] = useState<RunSqlQueryOutputBody | null>(
    null,
  );
  const [queryError, setQueryError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [runLabel, setRunLabel] = useState<"Run Query" | "Run Selected">(
    "Run Query",
  );
  const [resultFilter, setResultFilter] = useState("");
  const [selectedResultIndex, setSelectedResultIndex] = useState<number | null>(
    null,
  );

  const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(
    null,
  );
  const monacoRef = useRef<typeof monacoEditor | null>(null);
  const completionDisposableRef = useRef<monacoEditor.IDisposable | null>(null);
  const tablesRef = useRef(tables);

  useEffect(() => {
    tablesRef.current = tables;
  }, [tables]);

  useEffect(() => {
    if (!initialSqlFromState) return;
    openIncomingSql(workspaceKey, initialSqlFromState);
    navigate(location.pathname, { replace: true, state: null });
  }, [
    initialSqlFromState,
    location.pathname,
    navigate,
    openIncomingSql,
    workspaceKey,
  ]);

  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;

    const activeModel = editorRef.current?.getModel();
    const prefix = `${workspaceKey}/`;
    const openPaths = new Set(tabs.map((tab) => `${prefix}${tab.id}`));

    for (const model of monaco.editor.getModels()) {
      const path = model.uri.path.replace(/^\/+/, "");
      if (!path.startsWith(prefix)) continue;
      if (!openPaths.has(path) && model !== activeModel) {
        model.dispose();
      }
    }
  }, [tabs, workspaceKey]);

  useEffect(() => {
    return () => {
      completionDisposableRef.current?.dispose();
    };
  }, []);

  useKeyboardShortcuts([
    {
      key: "Escape",
      allowInEditable: false,
      handler: () => {
        if (selectedResultIndex !== null) setSelectedResultIndex(null);
      },
    },
  ]);

  const mutation = useMutation({
    ...runSqlQueryMutation(),
    meta: { suppressErrorToast: true },
  });

  const runActiveQuery = () => {
    const editor = editorRef.current;
    let query = activeTab.sql;
    if (editor) {
      const model = editor.getModel();
      const selection = editor.getSelection();
      if (model && selection && !selection.isEmpty()) {
        query = model.getValueInRange(selection);
      } else if (model) {
        query = model.getValue();
      }
    }

    const trimmed = query.trim();
    if (!trimmed) return;

    const startedAt = performance.now();
    mutation.mutate(
      { body: { query: trimmed } },
      {
        onSuccess: async (data) => {
          setElapsedMs(Math.max(0, performance.now() - startedAt));
          setQueryError(null);
          setQueryResult(data);
          setSelectedResultIndex(null);

          if (!isReadOnlyQuery(trimmed)) {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: listTablesQueryKey() }),
              queryClient.invalidateQueries({
                queryKey: listHistoryQueryKey(),
              }),
              queryClient.invalidateQueries({
                queryKey: listRecentHistoryQueryKey(),
              }),
              queryClient.invalidateQueries({
                predicate: (q) => {
                  const first = q.queryKey[0] as { _id?: string } | undefined;
                  return (
                    first?._id === "listRows" ||
                    first?._id === "listColumns" ||
                    first?._id === "getTableStructure"
                  );
                },
              }),
            ]);
          } else {
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: listHistoryQueryKey(),
              }),
              queryClient.invalidateQueries({
                queryKey: listRecentHistoryQueryKey(),
              }),
            ]);
          }
        },
        onError: (error) => {
          setElapsedMs(Math.max(0, performance.now() - startedAt));
          const err = error as unknown as ErrorModel;
          setQueryResult(null);
          setQueryError(
            err.errors?.[0]?.message || err.detail || "Query execution failed.",
          );
        },
      },
    );
  };

  const runRef = useRef(runActiveQuery);
  useEffect(() => {
    runRef.current = runActiveQuery;
  });

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.onDidChangeCursorSelection((event) => {
      setRunLabel(event.selection.isEmpty() ? "Run Query" : "Run Selected");
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runRef.current();
    });

    completionDisposableRef.current?.dispose();
    completionDisposableRef.current =
      monaco.languages.registerCompletionItemProvider("sql", {
        triggerCharacters: [" ", "."],
        provideCompletionItems: (
          model: monacoEditor.editor.ITextModel,
          position: monacoEditor.Position,
        ) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          const suggestions: monacoEditor.languages.CompletionItem[] =
            tablesRef.current.map((table) => ({
              label: table.tableName,
              kind: monaco.languages.CompletionItemKind.Class,
              insertText: table.tableName,
              range,
            }));

          return { suggestions };
        },
      });
  };

  const updateActiveSql = (value: string | undefined) => {
    updateActiveSqlAction(workspaceKey, value ?? "");
  };

  const resultColumns = useMemo<DataGridColumn<SqlRow>[]>(() => {
    const cols = queryResult?.columns ?? [];
    return cols.map((col, colIndex) => ({
      id: col || `col_${colIndex}`,
      header: col || `col_${colIndex}`,
      accessorFn: (row) => row?.[colIndex],
    }));
  }, [queryResult?.columns]);

  const rawRows = useMemo<SqlRow[]>(
    () => (Array.isArray(queryResult?.rows) ? queryResult.rows : []),
    [queryResult],
  );

  const filteredRows = useMemo(() => {
    const q = resultFilter.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((row) =>
      (row ?? []).some((cell) =>
        formatInlineValue(cell).toLowerCase().includes(q),
      ),
    );
  }, [rawRows, resultFilter]);

  const selectedRowValues =
    selectedResultIndex !== null
      ? (filteredRows[selectedResultIndex] ?? null)
      : null;

  const copyExport = async (format: "csv" | "json") => {
    if (!queryResult?.columns?.length) return;
    const text =
      format === "csv"
        ? rowsToCsv(queryResult.columns, filteredRows as (unknown[] | null)[])
        : rowsToJson(queryResult.columns, filteredRows as (unknown[] | null)[]);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${format.toUpperCase()}`);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const inspectorOpen =
    selectedRowValues !== null && Boolean(queryResult?.columns?.length);

  const inspector = (
    <InspectorPanel
      onClose={() => setSelectedResultIndex(null)}
      title={
        selectedResultIndex !== null
          ? `Row ${selectedResultIndex + 1}`
          : "Result"
      }
      subtitle="Query result"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              if (!selectedRowValues || !queryResult?.columns) return;
              const obj = Object.fromEntries(
                queryResult.columns.map((c, idx) => [
                  c,
                  selectedRowValues[idx] ?? null,
                ]),
              );
              void navigator.clipboard
                .writeText(JSON.stringify(obj, null, 2))
                .then(() => toast.success("Copied JSON"))
                .catch(() => toast.error("Failed to copy"));
            }}
          >
            Copy JSON
          </Button>
          <Button onClick={() => setSelectedResultIndex(null)}>Done</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {(queryResult?.columns ?? []).map((col, idx) => (
          <InspectorField
            key={`${col}-${idx}`}
            label={col}
            value={selectedRowValues?.[idx]}
          />
        ))}
      </div>
    </InspectorPanel>
  );

  return (
    <WorkspaceSplit
      inspectorOpen={inspectorOpen}
      onCloseInspector={() => setSelectedResultIndex(null)}
      inspector={inspector}
    >
      <WorkspaceToolbar
        left={
          <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
            SQL Editor
          </h1>
        }
        right={
          <>
            <Button variant="secondary" onClick={() => updateActiveSql("")}>
              Clear
            </Button>
            <Button
              disabled={mutation.isPending}
              onClick={runActiveQuery}
              title="Run query (Cmd+Enter)"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>{mutation.isPending ? "Running..." : runLabel}</span>
            </Button>
          </>
        }
      />

      <div className="flex h-7 shrink-0 items-stretch overflow-x-auto border-b border-line bg-head">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => selectTabAction(workspaceKey, tab.id)}
              className={cn(
                "flex min-w-[112px] max-w-[200px] cursor-pointer items-center justify-between gap-2 border-r border-line px-3 text-[12px] leading-4 whitespace-nowrap sm:min-w-[140px]",
                isActive
                  ? "bg-canvas font-semibold text-ink"
                  : "bg-head font-medium text-ink-2 hover:text-ink",
              )}
            >
              <span className="truncate">{tab.title}</span>
              {tabs.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon-xxs"
                  aria-label={`Close ${tab.title}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    closeTabAction(workspaceKey, tab.id);
                  }}
                  className="text-ink-3"
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
          );
        })}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => addTabAction(workspaceKey)}
          aria-label="New query tab"
          title="New query tab"
          className="rounded-none border-r border-line bg-head"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <ResizablePanelGroup
          orientation="vertical"
          defaultLayout={editorSplitLayout}
          onLayoutChanged={onEditorSplitChanged}
        >
          <ResizablePanel
            id="sql-editor"
            defaultSize="48%"
            minSize="20%"
            style={{ overflow: "hidden" }}
          >
            <div className="h-full w-full bg-sql">
              <MonacoEditor
                height="100%"
                language="sql"
                path={`${workspaceKey}/${activeTab.id}`}
                value={activeTab.sql}
                onChange={updateActiveSql}
                beforeMount={registerSqlEditorThemes}
                onMount={handleMount}
                theme={
                  resolvedTheme === "dark" ? "rowsql-dark" : "rowsql-light"
                }
                options={SQL_EDITOR_OPTIONS}
              />
            </div>
          </ResizablePanel>

          <ResizableHandle />

          <ResizablePanel
            id="sql-results"
            minSize="20%"
            style={{ overflow: "hidden" }}
          >
            <div className="flex h-full flex-col overflow-hidden bg-canvas">
              <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line bg-bar px-3">
                <div className="relative flex min-w-0 max-w-[200px] flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
                    strokeWidth={1.5}
                  />
                  <Input
                    type="search"
                    value={resultFilter}
                    onChange={(event) => {
                      setResultFilter(event.target.value);
                      setSelectedResultIndex(null);
                    }}
                    placeholder="Filter results"
                    aria-label="Filter query results"
                    className="pl-7"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <Button
                    variant="secondary"
                    title="Copy CSV"
                    disabled={!queryResult?.columns?.length}
                    onClick={() => void copyExport("csv")}
                  >
                    <span className="hidden @[440px]/workspace:inline">
                      Copy{" "}
                    </span>
                    CSV
                  </Button>
                  <Button
                    variant="secondary"
                    title="Copy JSON"
                    disabled={!queryResult?.columns?.length}
                    onClick={() => void copyExport("json")}
                  >
                    <span className="hidden @[440px]/workspace:inline">
                      Copy{" "}
                    </span>
                    JSON
                  </Button>
                </div>
              </div>

              {mutation.isPending ? (
                <DataGrid
                  columns={resultColumns}
                  rows={[]}
                  getRowId={(_, i) => String(i)}
                  loading
                  isResults
                />
              ) : queryError ? (
                <DataGrid
                  columns={[]}
                  rows={[]}
                  getRowId={(_, i) => String(i)}
                  error={queryError}
                  isResults
                />
              ) : !queryResult ? (
                <DataGrid
                  columns={[]}
                  rows={[]}
                  getRowId={(_, i) => String(i)}
                  emptyMessage="Run a query to inspect results."
                  isResults
                />
              ) : !queryResult.columns?.length ? (
                <DataGrid
                  columns={[]}
                  rows={[]}
                  getRowId={(_, i) => String(i)}
                  emptyMessage="Statement executed successfully."
                  isResults
                />
              ) : (
                <DataGrid
                  columns={resultColumns}
                  rows={filteredRows}
                  getRowId={(_, index) => String(index)}
                  selectedId={
                    selectedResultIndex !== null
                      ? String(selectedResultIndex)
                      : null
                  }
                  onSelectRow={(_, index) => setSelectedResultIndex(index)}
                  emptyMessage="No rows match your filter."
                  isResults
                />
              )}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <StatusBar
        left={
          queryError ? (
            <span className="text-destructive">Query failed</span>
          ) : queryResult ? (
            <span>
              {filteredRows.length} row{filteredRows.length === 1 ? "" : "s"}
              {queryResult.columns?.length
                ? ` · ${queryResult.columns.length} column${queryResult.columns.length === 1 ? "" : "s"}`
                : ""}
              {elapsedMs !== null
                ? ` · ${elapsedMs.toFixed(1)} ms (client)`
                : ""}
            </span>
          ) : (
            <span>Ready</span>
          )
        }
        right={
          queryResult?.truncated ? (
            <span className="text-warn">Truncated at 1,000 rows</span>
          ) : (
            <span className="hidden sm:inline">1,000 row query limit</span>
          )
        }
      />
    </WorkspaceSplit>
  );
}
