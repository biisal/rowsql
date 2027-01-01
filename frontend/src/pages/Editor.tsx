import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Editor as MonacoEditor,
  type BeforeMount,
  type OnMount,
} from "@monaco-editor/react";
import type * as monacoEditor from "monaco-editor";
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
import { DockedInspector } from "@/components/shell/DockedInspector";
import { useShell } from "@/components/shell/ShellContext";
import { DataGrid, type DataGridColumn } from "@/components/data/DataGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useTheme } from "@/components/theme-provider";
import {
  getEditorStorageKey,
  loadEditorState,
  mergeIncomingSql,
  parseEditorState,
  reconcileRemoteEditorState,
  saveEditorState,
  type EditorTabsState,
  type QueryTab,
} from "@/lib/editor-storage";
import {
  formatInlineValue,
  formatPrettyIfJson,
  isJsonObjectOrArray,
  rowsToCsv,
  rowsToJson,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type SqlRow = (unknown[] | null) | undefined;

const SAVE_DEBOUNCE_MS = 300;
const READONLY_PREFIX = /^(SELECT|WITH|EXPLAIN|SHOW|PRAGMA|DESCRIBE)\b/i;

function isReadOnlyQuery(sql: string): boolean {
  const stripped = sql.replace(/^\s*(--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*/, "");
  return READONLY_PREFIX.test(stripped);
}

const registerGraphiteThemes: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("rowsql-graphite-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "7a3e9d" },
      { token: "keyword.sql", foreground: "7a3e9d" },
      { token: "predefined.sql", foreground: "2f5d8a" },
      { token: "string.sql", foreground: "8a4b08" },
      { token: "string", foreground: "8a4b08" },
      { token: "number", foreground: "1f6f5c" },
      { token: "comment", foreground: "767676" },
      { token: "operator.sql", foreground: "5c5c5c" },
    ],
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#171717",
      "editorLineNumber.foreground": "#9a9a9a",
      "editorLineNumber.activeForeground": "#171717",
      "editor.lineHighlightBackground": "#f6f6f6",
      "editor.selectionBackground": "#e6e6e6",
      "editorCursor.foreground": "#171717",
    },
  });

  monaco.editor.defineTheme("rowsql-graphite-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "c3a6e0" },
      { token: "keyword.sql", foreground: "c3a6e0" },
      { token: "predefined.sql", foreground: "8fb4d9" },
      { token: "string.sql", foreground: "d9b38c" },
      { token: "string", foreground: "d9b38c" },
      { token: "number", foreground: "8cc7b5" },
      { token: "comment", foreground: "808080" },
      { token: "operator.sql", foreground: "a3a3a3" },
    ],
    colors: {
      "editor.background": "#111111",
      "editor.foreground": "#ededed",
      "editorLineNumber.foreground": "#5e5e5e",
      "editorLineNumber.activeForeground": "#ededed",
      "editor.lineHighlightBackground": "#171717",
      "editor.selectionBackground": "#2a2a2e",
      "editorCursor.foreground": "#ededed",
    },
  });
};

export function Editor() {
  const { activeConnection } = useShell();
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
  const { tables } = useShell();
  const storageKey = getEditorStorageKey(connectionId);
  const modelPrefix = connectionId ?? "default";

  const initialSqlFromState =
    (location.state as { sql?: string } | null)?.sql || "";

  const [editorState, setEditorState] = useState<EditorTabsState>(() =>
    mergeIncomingSql(loadEditorState(connectionId), initialSqlFromState),
  );
  const { tabs, activeTabId } = editorState;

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
  const pendingDisposeIdsRef = useRef<string[]>([]);
  const latestEditorStateRef = useRef(editorState);
  const lastSyncedStateRef = useRef<EditorTabsState | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const hasPendingSaveRef = useRef(false);
  const storageWarnedRef = useRef(false);
  const completionDisposableRef = useRef<monacoEditor.IDisposable | null>(null);
  const tablesRef = useRef(tables);

  const persistState = useCallback(
    (state: EditorTabsState) => {
      const saved = saveEditorState(state, connectionId);
      if (!saved && !storageWarnedRef.current) {
        storageWarnedRef.current = true;
        toast.warning("Could not save editor tabs to local storage.");
      } else if (saved) {
        storageWarnedRef.current = false;
      }
    },
    [connectionId],
  );

  useEffect(() => {
    tablesRef.current = tables;
  }, [tables]);

  useEffect(() => {
    if (initialSqlFromState) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialSqlFromState, location.pathname, navigate]);

  useEffect(() => {
    latestEditorStateRef.current = editorState;
    if (lastSyncedStateRef.current === editorState) {
      lastSyncedStateRef.current = null;
      return;
    }
    hasPendingSaveRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      hasPendingSaveRef.current = false;
      persistState(latestEditorStateRef.current);
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [editorState, persistState]);

  useEffect(() => {
    const flushPendingSave = () => {
      if (!hasPendingSaveRef.current) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      hasPendingSaveRef.current = false;
      persistState(latestEditorStateRef.current);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingSave();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== storageKey) return;

      const current = latestEditorStateRef.current;
      const remote = parseEditorState(event.newValue);
      const next = reconcileRemoteEditorState(current, remote);
      if (next === current) return;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      hasPendingSaveRef.current = false;

      const nextIds = new Set(next.tabs.map((tab) => tab.id));
      for (const tab of current.tabs) {
        if (!nextIds.has(tab.id)) {
          pendingDisposeIdsRef.current.push(tab.id);
        }
      }

      lastSyncedStateRef.current = next;
      latestEditorStateRef.current = next;
      setEditorState(next);
    };

    window.addEventListener("beforeunload", flushPendingSave);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("beforeunload", flushPendingSave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
      flushPendingSave();
    };
  }, [persistState, storageKey]);

  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco || pendingDisposeIdsRef.current.length === 0) return;

    const idsToDispose = pendingDisposeIdsRef.current.splice(0);
    const activeModel = editorRef.current?.getModel();
    const openIds = new Set(tabs.map((tab) => tab.id));

    for (const id of idsToDispose) {
      if (openIds.has(id)) continue;
      const model = monaco.editor.getModel(
        monaco.Uri.parse(`${modelPrefix}/${id}`),
      );
      if (model && model !== activeModel) {
        model.dispose();
      }
    }
  }, [modelPrefix, tabs]);

  useEffect(() => {
    return () => {
      completionDisposableRef.current?.dispose();
    };
  }, []);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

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
                    first?._id === "listRows" || first?._id === "listColumns"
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

  const updateActiveSql = useCallback((value: string | undefined) => {
    const nextSql = value ?? "";
    setEditorState((prev) => {
      const current = prev.tabs.find((tab) => tab.id === prev.activeTabId);
      if (!current || current.sql === nextSql) return prev;
      return {
        ...prev,
        tabs: prev.tabs.map((tab) =>
          tab.id === prev.activeTabId ? { ...tab, sql: nextSql } : tab,
        ),
      };
    });
  }, []);

  const selectTab = (id: string) => {
    setEditorState((prev) =>
      prev.activeTabId === id ? prev : { ...prev, activeTabId: id },
    );
  };

  const addTab = () => {
    setEditorState((prev) => {
      const num = prev.nextTabNum;
      const next: QueryTab = {
        id: `query-${num}`,
        title: `query_${num}.sql`,
        sql: "",
      };
      return {
        tabs: [...prev.tabs, next],
        activeTabId: next.id,
        nextTabNum: num + 1,
      };
    });
  };

  const closeTab = (id: string) => {
    if (tabs.length <= 1) return;
    pendingDisposeIdsRef.current.push(id);
    setEditorState((prev) => {
      if (prev.tabs.length <= 1) return prev;
      const index = prev.tabs.findIndex((tab) => tab.id === id);
      if (index === -1) return prev;
      const nextTabs = prev.tabs.filter((tab) => tab.id !== id);
      const nextActiveTabId =
        prev.activeTabId === id
          ? nextTabs[Math.max(0, index - 1)].id
          : prev.activeTabId;
      return {
        ...prev,
        tabs: nextTabs,
        activeTabId: nextActiveTabId,
      };
    });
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

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div className="@container/workspace flex h-full min-w-0 flex-1 flex-col overflow-hidden">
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
                onClick={() => selectTab(tab.id)}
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
                      closeTab(tab.id);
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
            onClick={addTab}
            aria-label="New query tab"
            title="New query tab"
            className="rounded-none border-r border-line bg-head"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize="48%" minSize="20%">
              <div className="h-full w-full bg-sql">
                <MonacoEditor
                  height="100%"
                  language="sql"
                  path={`${modelPrefix}/${activeTab.id}`}
                  value={activeTab.sql}
                  onChange={updateActiveSql}
                  beforeMount={registerGraphiteThemes}
                  onMount={handleMount}
                  theme={
                    resolvedTheme === "dark"
                      ? "rowsql-graphite-dark"
                      : "rowsql-graphite-light"
                  }
                  options={{
                    automaticLayout: true,
                    fontSize: 13,
                    lineHeight: 20,
                    fontFamily:
                      'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace',
                    fontLigatures: false,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    renderLineHighlight: "line",
                    lineNumbersMinChars: 3,
                    padding: { top: 12, bottom: 12 },
                    overviewRulerLanes: 0,
                  }}
                />
              </div>
            </ResizablePanel>

            <ResizableHandle className="h-px bg-line hover:bg-line-strong" />

            <ResizablePanel defaultSize="52%" minSize="20%">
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
      </div>

      <DockedInspector
        open={
          selectedRowValues !== null && Boolean(queryResult?.columns?.length)
        }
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
          {(queryResult?.columns ?? []).map((col, idx) => {
            const val = selectedRowValues?.[idx];
            const isNull = val === null || val === undefined;
            const isJson = isJsonObjectOrArray(val);
            return (
              <div key={`${col}-${idx}`} className="flex flex-col gap-1">
                <span className="truncate text-[12px] leading-4 font-medium text-ink-2">
                  {col}
                </span>
                <div
                  className={cn(
                    "min-h-7 rounded-[6px] bg-field px-2.5 py-1.5 text-[13px] leading-4 break-words",
                    isNull && "font-mono text-[12px] text-ink-3",
                    isJson &&
                      "min-h-[80px] overflow-x-auto p-2 font-mono text-[12px] whitespace-pre text-ink",
                    !isNull &&
                      !isJson &&
                      "flex items-center text-ink tabular-nums",
                  )}
                >
                  {isNull ? "NULL" : formatPrettyIfJson(val)}
                </div>
              </div>
            );
          })}
        </div>
      </DockedInspector>
    </div>
  );
}
