import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { PanelRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  previewCreateTable,
  type ColValue,
  type ErrorModel,
  type VarianDataType,
} from "@/client";
import {
  createNewTableMutation,
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listTablesQueryKey,
  newTableFormFiledsOptions,
} from "@/client/@tanstack/react-query.gen";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import { DockedInspector } from "@/components/shell/DockedInspector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SqlCodeBlock } from "@/components/data/SqlCodeBlock";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { cn } from "@/lib/utils";

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function isValidSqlIdentifier(name: string): boolean {
  return IDENTIFIER_PATTERN.test(name.trim());
}

function buildCreateTableInputs(
  columns: DraftColumn[],
  typeMetaByName: Map<string, VarianDataType>,
): ColValue[] {
  return columns.map((col) => {
    const meta = typeMetaByName.get(col.dataType);
    const parsedSize =
      meta?.hasSize && col.size.trim() !== ""
        ? Number.parseInt(col.size, 10)
        : undefined;
    const trimmedDefault = col.defaultValue.trim();
    let defaultValue: unknown = undefined;
    if (trimmedDefault !== "") {
      if (meta?.isNumeric) {
        const numeric = Number(trimmedDefault);
        defaultValue = Number.isFinite(numeric) ? numeric : trimmedDefault;
      } else {
        defaultValue = trimmedDefault;
      }
    }
    return {
      columnName: col.columnName.trim(),
      defaultValue,
      size:
        parsedSize && Number.isFinite(parsedSize) && parsedSize > 0
          ? parsedSize
          : undefined,
      columnType: {
        dataType: col.dataType,
        hasAutoIncrement: col.hasAutoIncrement && col.isPk,
        hasDefault: trimmedDefault !== "",
        hasDigit: Boolean(meta?.hasDigit),
        hasSize: Boolean(meta?.hasSize),
        hasValues: Boolean(meta?.hasValues),
        inputType: meta?.isNumeric ? "number" : "text",
        isNull: col.isPk ? false : col.isNull,
        isPk: col.isPk,
        isUnique: col.isUnique,
      },
    };
  });
}

interface DraftColumn {
  id: string;
  columnName: string;
  dataType: string;
  size: string;
  defaultValue: string;
  isPk: boolean;
  isNull: boolean;
  isUnique: boolean;
  hasAutoIncrement: boolean;
}

function makeDraftColumn(typeMeta?: VarianDataType): DraftColumn {
  return {
    id: crypto.randomUUID(),
    columnName: "",
    dataType: typeMeta?.type || "TEXT",
    size: "",
    defaultValue: "",
    isPk: false,
    isNull: true,
    isUnique: false,
    hasAutoIncrement: false,
  };
}

export function TableForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: serverDataTypes, isLoading } = useQuery(
    newTableFormFiledsOptions(),
  );

  const numericTypes = useMemo(
    () => serverDataTypes?.numericType ?? [],
    [serverDataTypes],
  );
  const stringTypes = useMemo(
    () => serverDataTypes?.stringType ?? [],
    [serverDataTypes],
  );
  const allTypes = useMemo(
    () => [...numericTypes, ...stringTypes],
    [numericTypes, stringTypes],
  );

  const [tableName, setTableName] = useState("");
  const [columns, setColumns] = useState<DraftColumn[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );

  const effectiveColumns = useMemo(() => {
    if (columns.length > 0) return columns;
    if (allTypes.length === 0) return [];
    const first = makeDraftColumn(allTypes[0]);
    first.columnName = "id";
    first.isPk = true;
    first.isNull = false;
    first.hasAutoIncrement = Boolean(allTypes[0].hasAutoIncrement);
    return [first];
  }, [columns, allTypes]);

  const typeMetaByName = useMemo(
    () => new Map(allTypes.map((item) => [item.type, item])),
    [allTypes],
  );

  const updateColumn = (id: string, patch: Partial<DraftColumn>) => {
    setColumns((prev) => {
      const base = prev.length > 0 ? prev : effectiveColumns;
      return base.map((col) => (col.id === id ? { ...col, ...patch } : col));
    });
  };

  const addColumn = () => {
    setColumns((prev) => {
      const base = prev.length > 0 ? prev : effectiveColumns;
      const defaultType = stringTypes[0] || allTypes[0];
      return [...base, makeDraftColumn(defaultType)];
    });
  };

  const removeColumn = (id: string) => {
    setColumns((prev) => {
      const base = prev.length > 0 ? prev : effectiveColumns;
      if (base.length <= 1) return base;
      return base.filter((col) => col.id !== id);
    });
  };

  const validationError = useMemo(() => {
    if (!tableName.trim()) return "Enter a table name.";
    if (!isValidSqlIdentifier(tableName)) {
      return "Use letters, numbers, and underscores only (cannot start with a number).";
    }
    if (effectiveColumns.length === 0) return "Add at least one column.";
    const seen = new Set<string>();
    for (const col of effectiveColumns) {
      const trimmed = col.columnName.trim();
      if (!trimmed) return "Every column needs a name.";
      if (!isValidSqlIdentifier(trimmed)) {
        return `Invalid column name "${trimmed}".`;
      }
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) return `Duplicate column name "${trimmed}".`;
      seen.add(lower);
    }
    return null;
  }, [tableName, effectiveColumns]);

  const createTableInputs = useMemo(
    () => buildCreateTableInputs(effectiveColumns, typeMetaByName),
    [effectiveColumns, typeMetaByName],
  );

  const previewBody = useMemo(
    () => ({
      tableName: tableName.trim(),
      inputs: createTableInputs,
    }),
    [tableName, createTableInputs],
  );

  const [debouncedPreviewBody, setDebouncedPreviewBody] = useState(previewBody);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPreviewBody(previewBody);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [previewBody]);

  const hasLivePreviewInput =
    previewBody.tableName.length > 0 &&
    previewBody.inputs.some((c) => c.columnName !== "");
  const canQueryPreview =
    inspectorOpen &&
    hasLivePreviewInput &&
    debouncedPreviewBody.tableName.length > 0 &&
    debouncedPreviewBody.inputs.some((c) => c.columnName !== "");

  const previewQuery = useQuery({
    queryKey: ["previewCreateTable", debouncedPreviewBody],
    queryFn: async ({ signal }) => {
      const { data } = await previewCreateTable({
        body: debouncedPreviewBody,
        signal,
        throwOnError: true,
      });
      return data.query;
    },
    enabled: canQueryPreview,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 30_000,
  });

  const previewSql =
    hasLivePreviewInput && !previewQuery.isError
      ? (previewQuery.data ?? "")
      : "";
  const previewError = previewQuery.error as unknown as ErrorModel | null;
  const previewErrorMessage =
    hasLivePreviewInput && previewQuery.isError
      ? previewError?.errors?.[0]?.message ||
        previewError?.detail ||
        "Unable to preview SQL."
      : null;

  const createMutation = useMutation(createNewTableMutation());

  const handleSubmit = () => {
    if (validationError) {
      toast.error(validationError);
      return;
    }

    createMutation.mutate(
      {
        body: {
          tableName: tableName.trim(),
          inputs: createTableInputs,
        },
      },
      {
        onSuccess: async () => {
          toast.success(`Created table ${tableName.trim()}`);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: listTablesQueryKey() }),
            queryClient.invalidateQueries({ queryKey: listHistoryQueryKey() }),
            queryClient.invalidateQueries({
              queryKey: listRecentHistoryQueryKey(),
            }),
          ]);
          navigate(`/tables/${encodeURIComponent(tableName.trim())}`);
        },
      },
    );
  };

  useKeyboardShortcuts([
    {
      key: "i",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        setInspectorOpen((prev) => !prev);
      },
    },
    {
      key: "s",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        if (!validationError && !createMutation.isPending) handleSubmit();
      },
    },
  ]);

  const pkNames = effectiveColumns
    .filter((c) => c.isPk && c.columnName.trim())
    .map((c) => c.columnName.trim())
    .join(", ");

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div className="@container/workspace flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceToolbar
          left={
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="m-0 whitespace-nowrap text-[13px] leading-4 font-semibold text-ink">
                New Table
              </h1>
              <Input
                type="text"
                value={tableName}
                onChange={(event) => setTableName(event.target.value)}
                placeholder="table_name"
                aria-label="Table name"
                className="hidden w-[160px] @[640px]/workspace:block @[760px]/workspace:w-[184px]"
              />
            </div>
          }
          right={
            <>
              <Button
                variant="secondary"
                title="Add Column"
                onClick={addColumn}
                disabled={allTypes.length === 0}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span>
                  Add
                  <span className="hidden @[480px]/workspace:inline">
                    {" "}
                    Column
                  </span>
                </span>
              </Button>
              <Button
                disabled={Boolean(validationError) || createMutation.isPending}
                title={validationError || "Create table (Cmd+S)"}
                onClick={handleSubmit}
              >
                {createMutation.isPending ? (
                  "Creating..."
                ) : (
                  <>
                    Create
                    <span className="hidden @[480px]/workspace:inline">
                      {" "}
                      Table
                    </span>
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setInspectorOpen((prev) => !prev)}
                data-active={inspectorOpen}
                title="Toggle DDL preview (Cmd+I)"
                aria-label="Toggle DDL preview"
              >
                <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            </>
          }
        />

        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-bar px-3 @[640px]/workspace:hidden">
          <label
            htmlFor="mobile-table-name"
            className="shrink-0 text-[12px] font-medium text-ink-2"
          >
            Table name
          </label>
          <Input
            id="mobile-table-name"
            type="text"
            value={tableName}
            onChange={(event) => setTableName(event.target.value)}
            placeholder="table_name"
            className="flex-1"
          />
        </div>

        <div className="macos-table-pad">
          <div className="macos-table-frame macos-zebra-36">
            <table className="w-full min-w-[852px] table-fixed border-separate border-spacing-0 text-[13px] leading-4">
              <thead>
                <tr>
                  <th className="sticky top-0 z-[4] h-8 w-11 border-r border-b border-line-subtle bg-head px-2 text-right text-[12px] font-medium text-ink-3">
                    #
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[180px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                    Column Name
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[144px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                    Data Type
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[72px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                    Size
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[144px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                    Default
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[48px] border-r border-b border-line-subtle bg-head px-1 text-center text-[12px] font-semibold text-ink-2">
                    PK
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[64px] border-r border-b border-line-subtle bg-head px-1 text-center text-[12px] font-semibold text-ink-2">
                    Not Null
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[56px] border-r border-b border-line-subtle bg-head px-1 text-center text-[12px] font-semibold text-ink-2">
                    Unique
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[64px] border-r border-b border-line-subtle bg-head px-1 text-center text-[12px] font-semibold text-ink-2">
                    Auto Inc
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-9 border-b border-line-subtle bg-head" />
                </tr>
              </thead>

              <tbody>
                {isLoading
                  ? Array.from({ length: 3 }).map((_, index) => (
                      <tr
                        key={index}
                        className={cn(
                          "h-10",
                          index % 2 === 0
                            ? "[&>td]:bg-canvas"
                            : "[&>td]:bg-zebra",
                        )}
                      >
                        <td className="h-10 px-2 text-right">
                          <Skeleton className="ml-auto h-3 w-4" />
                        </td>
                        <td className="h-10 px-2">
                          <Skeleton
                            className={cn(
                              "h-5",
                              ["w-24", "w-32", "w-28"][index % 3],
                            )}
                          />
                        </td>
                        <td className="h-10 px-2">
                          <Skeleton className="h-6 w-full" />
                        </td>
                        <td className="h-10 px-2">
                          <Skeleton className="h-5 w-10" />
                        </td>
                        <td className="h-10 px-2">
                          <Skeleton className="h-5 w-16" />
                        </td>
                        <td className="h-10 text-center">
                          <Skeleton className="mx-auto h-3.5 w-3.5" />
                        </td>
                        <td className="h-10 text-center">
                          <Skeleton className="mx-auto h-3.5 w-3.5" />
                        </td>
                        <td className="h-10 text-center">
                          <Skeleton className="mx-auto h-3.5 w-3.5" />
                        </td>
                        <td className="h-10 text-center">
                          <Skeleton className="mx-auto h-3.5 w-3.5" />
                        </td>
                        <td className="h-10 text-center">
                          <Skeleton className="mx-auto h-5 w-5" />
                        </td>
                      </tr>
                    ))
                  : effectiveColumns.map((col, index) => {
                      const meta = typeMetaByName.get(col.dataType);
                      const canSize = Boolean(meta?.hasSize);
                      const canAutoInc = Boolean(meta?.hasAutoIncrement);

                      return (
                        <tr
                          key={col.id}
                          className={cn(
                            "h-10",
                            index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                          )}
                        >
                          <td className="h-10 px-2 text-right text-[12px] text-ink-3 tabular-nums">
                            {index + 1}
                          </td>
                          <td className="h-10 px-2">
                            <Input
                              type="text"
                              value={col.columnName}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  columnName: event.target.value,
                                })
                              }
                              placeholder="column_name"
                              className="rounded-[4px] bg-transparent px-1.5 hover:bg-field focus:bg-field-focus"
                            />
                          </td>
                          <td className="h-10 px-2">
                            <select
                              value={col.dataType}
                              onChange={(event) => {
                                const nextType = event.target.value;
                                const nextMeta = typeMetaByName.get(nextType);
                                updateColumn(col.id, {
                                  dataType: nextType,
                                  size: nextMeta?.hasSize ? col.size : "",
                                  hasAutoIncrement: nextMeta?.hasAutoIncrement
                                    ? col.hasAutoIncrement
                                    : false,
                                });
                              }}
                              className="macos-select w-full"
                            >
                              {numericTypes.length > 0 && (
                                <optgroup label="Numeric">
                                  {numericTypes.map((item) => (
                                    <option key={item.type} value={item.type}>
                                      {item.type}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {stringTypes.length > 0 && (
                                <optgroup label="String">
                                  {stringTypes.map((item) => (
                                    <option key={item.type} value={item.type}>
                                      {item.type}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                          </td>
                          <td className="h-10 px-2">
                            <Input
                              type="number"
                              disabled={!canSize}
                              value={col.size}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  size: event.target.value,
                                })
                              }
                              placeholder={canSize ? "255" : "—"}
                              className="rounded-[4px] bg-transparent px-1.5 text-[12px] tabular-nums hover:bg-field focus:bg-field-focus disabled:opacity-40 disabled:hover:bg-transparent"
                            />
                          </td>
                          <td className="h-10 px-2">
                            <Input
                              type="text"
                              value={col.defaultValue}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  defaultValue: event.target.value,
                                })
                              }
                              placeholder="None"
                              className="rounded-[4px] bg-transparent px-1.5 font-mono text-[12px] hover:bg-field focus:bg-field-focus"
                            />
                          </td>
                          <td className="h-10 text-center">
                            <input
                              type="checkbox"
                              className="macos-checkbox"
                              checked={col.isPk}
                              aria-label={`${col.columnName || "Column"} primary key`}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  isPk: event.target.checked,
                                  isNull: event.target.checked
                                    ? false
                                    : col.isNull,
                                  hasAutoIncrement: event.target.checked
                                    ? col.hasAutoIncrement
                                    : false,
                                })
                              }
                            />
                          </td>
                          <td className="h-10 text-center">
                            <input
                              type="checkbox"
                              className="macos-checkbox"
                              checked={col.isPk ? true : !col.isNull}
                              disabled={col.isPk}
                              aria-label={`${col.columnName || "Column"} not null`}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  isNull: !event.target.checked,
                                })
                              }
                            />
                          </td>
                          <td className="h-10 text-center">
                            <input
                              type="checkbox"
                              className="macos-checkbox"
                              checked={col.isUnique}
                              aria-label={`${col.columnName || "Column"} unique`}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  isUnique: event.target.checked,
                                })
                              }
                            />
                          </td>
                          <td className="h-10 text-center">
                            <input
                              type="checkbox"
                              className="macos-checkbox"
                              checked={col.hasAutoIncrement}
                              disabled={!canAutoInc}
                              aria-label={`${col.columnName || "Column"} auto increment`}
                              onChange={(event) =>
                                updateColumn(col.id, {
                                  hasAutoIncrement: event.target.checked,
                                  isPk: event.target.checked ? true : col.isPk,
                                  isNull: event.target.checked
                                    ? false
                                    : col.isNull,
                                })
                              }
                            />
                          </td>
                          <td className="h-10 text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={effectiveColumns.length <= 1}
                              onClick={() => removeColumn(col.id)}
                              aria-label="Remove column"
                              className="mx-auto"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>

        <StatusBar
          left={
            <span>
              {effectiveColumns.length}{" "}
              {effectiveColumns.length === 1 ? "column" : "columns"}
            </span>
          }
          right={
            validationError ? (
              <span
                title={validationError}
                className="max-w-[200px] truncate text-warn sm:max-w-[360px] md:max-w-none"
              >
                {validationError}
              </span>
            ) : (
              <span
                title="Valid table definition"
                className="max-w-[200px] truncate text-ok sm:max-w-[360px] md:max-w-none"
              >
                Valid table definition
              </span>
            )
          }
        />
      </div>

      <DockedInspector
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        title="DDL Preview"
        subtitle="SQL"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={!previewSql}
              onClick={() =>
                void navigator.clipboard
                  .writeText(previewSql)
                  .then(() => toast.success("Copied DDL"))
                  .catch(() => toast.error("Failed to copy"))
              }
            >
              Copy SQL
            </Button>
            <Button
              disabled={!previewSql}
              onClick={() =>
                navigate("/editor", { state: { sql: previewSql } })
              }
            >
              Open in Editor
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] font-medium text-ink-2">
                Generated SQL
              </span>
              <span className="font-mono text-[11px] text-ink-3">
                {hasLivePreviewInput && previewQuery.isFetching
                  ? "Updating..."
                  : tableName.trim() || "new_table"}
              </span>
            </div>
            {!hasLivePreviewInput ? (
              <div className="rounded-[6px] bg-field p-3 text-[12px] leading-5 text-ink-3">
                Enter a table name to preview the exact SQL that will run.
              </div>
            ) : previewErrorMessage ? (
              <div className="rounded-[6px] bg-field p-3 font-mono text-[12px] leading-5 break-words text-destructive">
                {previewErrorMessage}
              </div>
            ) : !previewSql ? (
              <div className="flex flex-col gap-2 rounded-[6px] border border-line bg-sql p-3">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ) : (
              <SqlCodeBlock sql={previewSql} />
            )}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex min-h-5 items-baseline gap-3">
              <span className="w-20 shrink-0 text-[12px] text-ink-3">
                Table name
              </span>
              <span className="flex-1 text-[12px] text-ink">
                {tableName.trim() || "—"}
              </span>
            </div>
            <div className="flex min-h-5 items-baseline gap-3">
              <span className="w-20 shrink-0 text-[12px] text-ink-3">
                Columns
              </span>
              <span className="flex-1 text-[12px] text-ink tabular-nums">
                {effectiveColumns.length} defined
              </span>
            </div>
            <div className="flex min-h-5 items-baseline gap-3">
              <span className="w-20 shrink-0 text-[12px] text-ink-3">
                Primary key
              </span>
              <span className="flex-1 text-[12px] text-ink">
                {pkNames || "None"}
              </span>
            </div>
            <div className="flex min-h-5 items-baseline gap-3">
              <span className="w-20 shrink-0 text-[12px] text-ink-3">
                Validation
              </span>
              <span
                className={cn(
                  "flex-1 text-[12px]",
                  previewErrorMessage
                    ? "text-destructive"
                    : validationError
                      ? "text-warn"
                      : "text-ok",
                )}
              >
                {previewErrorMessage
                  ? "Invalid"
                  : validationError
                    ? "Incomplete"
                    : "Ready to create"}
              </span>
            </div>
          </div>
        </div>
      </DockedInspector>
    </div>
  );
}
