import {
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronDown, ChevronUp, KeyRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatInlineValue,
  isJsonObjectOrArray,
  isNumericColumnType,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const SKELETON_HEADER_WIDTHS = ["w-14", "w-24", "w-20", "w-28", "w-16"];
const SKELETON_CELL_WIDTHS = ["w-16", "w-28", "w-20", "w-36", "w-24", "w-32"];

export interface DataGridColumn<T> {
  id: string;
  header: string;
  accessorFn: (row: T) => unknown;
  dataType?: string;
  isPk?: boolean;
  align?: "left" | "right";
  width?: number;
  renderCell?: (value: unknown, row: T, selected: boolean) => React.ReactNode;
}

interface DataGridProps<T> {
  columns: DataGridColumn<T>[];
  rows: T[];
  getRowId: (row: T, index: number) => string;
  rowNumberOffset?: number;
  selectedId?: string | null;
  onSelectRow?: (row: T, index: number) => void;
  sortCol?: string | null;
  sortDir?: "ASC" | "DESC" | null;
  onServerSort?: (columnId: string) => void;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  isResults?: boolean;
  showRowNumbers?: boolean;
  className?: string;
}

function DefaultCell({
  value,
  align,
  selected,
}: {
  value: unknown;
  align: "left" | "right";
  selected: boolean;
}) {
  if (value === null) {
    return (
      <span
        className={cn(
          "font-mono text-xs",
          selected ? "text-selection-foreground/75" : "text-muted-foreground",
        )}
      >
        NULL
      </span>
    );
  }
  if (value === undefined) return null;
  if (typeof value === "boolean") {
    return (
      <span
        className={cn(
          selected
            ? value
              ? "text-selection-foreground"
              : "text-selection-foreground/75"
            : value
              ? "text-foreground"
              : "text-muted-foreground",
        )}
      >
        {value ? "true" : "false"}
      </span>
    );
  }
  if (typeof value === "number") {
    return <span className="tabular-nums">{value}</span>;
  }
  if (isJsonObjectOrArray(value)) {
    return (
      <span
        className={cn(
          "font-mono text-xs",
          selected ? "text-selection-foreground/75" : "text-muted-foreground",
        )}
      >
        {formatInlineValue(value)}
      </span>
    );
  }
  return (
    <span className={cn(align === "right" && "tabular-nums")}>
      {formatInlineValue(value)}
    </span>
  );
}

export function DataGrid<T>({
  columns,
  rows,
  getRowId,
  rowNumberOffset = 0,
  selectedId = null,
  onSelectRow,
  sortCol,
  sortDir,
  onServerSort,
  loading = false,
  error = null,
  emptyMessage = "No rows to display.",
  isResults = false,
  showRowNumbers = true,
  className,
}: DataGridProps<T>) {
  const [clientSorting, setClientSorting] = useState<SortingState>([]);

  const colDefs = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((col) => {
        const align =
          col.align ?? (isNumericColumnType(col.dataType) ? "right" : "left");
        return {
          id: col.id,
          header: col.header,
          accessorFn: col.accessorFn,
          meta: {
            dataType: col.dataType,
            isPk: col.isPk,
            align,
            width: col.width,
            renderCell: col.renderCell,
          },
        };
      }),
    [columns],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns: colDefs,
    state: onServerSort ? undefined : { sorting: clientSorting },
    onSortingChange: onServerSort ? undefined : setClientSorting,
    manualSorting: Boolean(onServerSort),
    getRowId: (row, index) => getRowId(row, index),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: onServerSort ? undefined : getSortedRowModel(),
  });

  const visibleRows = table.getRowModel().rows;
  const showPlaceholderCols = loading && columns.length === 0;
  const visibleHeaders = table.getHeaderGroups()[0]?.headers ?? [];

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!onSelectRow || visibleRows.length === 0) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const currentIndex = visibleRows.findIndex((row) => row.id === selectedId);
    const nextIndex =
      event.key === "ArrowDown"
        ? Math.min(currentIndex + 1, visibleRows.length - 1)
        : Math.max(currentIndex <= 0 ? 0 : currentIndex - 1, 0);
    const target = visibleRows[nextIndex];
    if (target) onSelectRow(target.original, nextIndex);
  };

  if (error) {
    return (
      <div
        className={cn("macos-table-pad", isResults && "is-results", className)}
      >
        <div className="macos-table-frame flex items-center justify-center p-6">
          <p className="font-mono text-xs leading-5 whitespace-pre-wrap text-destructive">
            {error}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn("macos-table-pad", isResults && "is-results", className)}
    >
      <div
        tabIndex={onSelectRow ? 0 : undefined}
        onKeyDown={handleKeyDown}
        className="macos-table-frame macos-zebra outline-none focus-visible:outline-2 focus-visible:outline-ring"
      >
        <table className="w-full border-separate border-spacing-0">
          <thead>
            {showPlaceholderCols ? (
              <tr>
                {showRowNumbers && (
                  <th className="sticky top-0 z-[4] h-8 w-11 border-r border-b border-border/60 bg-muted px-2 text-right text-xs font-medium text-muted-foreground tabular-nums select-none">
                    #
                  </th>
                )}
                {SKELETON_HEADER_WIDTHS.map((widthClass, colIndex) => (
                  <th
                    key={colIndex}
                    className="sticky top-0 z-[4] h-8 border-r border-b border-border/60 bg-muted px-3 text-left last:border-r-0"
                  >
                    <Skeleton className={cn("h-3", widthClass)} />
                  </th>
                ))}
              </tr>
            ) : (
              table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {showRowNumbers && (
                    <th className="sticky top-0 z-[4] h-8 w-11 border-r border-b border-border/60 bg-muted px-2 text-right text-xs font-medium text-muted-foreground tabular-nums select-none">
                      #
                    </th>
                  )}
                  {headerGroup.headers.map((header) => {
                    const meta = header.column.columnDef.meta as {
                      dataType?: string;
                      isPk?: boolean;
                      align: "left" | "right";
                      width?: number;
                    };
                    const activeSort = onServerSort
                      ? sortCol === header.column.id
                        ? sortDir === "DESC"
                          ? "desc"
                          : sortDir === "ASC"
                            ? "asc"
                            : false
                        : false
                      : header.column.getIsSorted();

                    return (
                      <th
                        key={header.id}
                        title={meta.dataType || header.column.id}
                        onClick={() => {
                          if (onServerSort) onServerSort(header.column.id);
                          else header.column.toggleSorting();
                        }}
                        style={
                          meta.width ? { width: `${meta.width}px` } : undefined
                        }
                        className={cn(
                          "sticky top-0 z-[4] h-8 cursor-pointer border-r border-b border-border/60 bg-muted px-3 text-xs font-semibold whitespace-nowrap text-muted-foreground select-none last:border-r-0 hover:text-foreground",
                          meta.align === "right" ? "text-right" : "text-left",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex items-center gap-1",
                            meta.align === "right" && "w-full justify-end",
                          )}
                        >
                          {meta.isPk && (
                            <KeyRound
                              className="h-3 w-3 shrink-0 text-muted-foreground"
                              strokeWidth={1.6}
                            />
                          )}
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                          </span>
                          {activeSort === "asc" && (
                            <ChevronUp
                              className="h-3 w-3 shrink-0"
                              strokeWidth={1.8}
                            />
                          )}
                          {activeSort === "desc" && (
                            <ChevronDown
                              className="h-3 w-3 shrink-0"
                              strokeWidth={1.8}
                            />
                          )}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              ))
            )}
          </thead>

          <tbody>
            {loading ? (
              Array.from({ length: 10 }).map((_, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={cn(
                    "h-8",
                    rowIndex % 2 === 0
                      ? "[&>td]:bg-background"
                      : "[&>td]:bg-muted/45",
                  )}
                >
                  {showRowNumbers && (
                    <td className="h-8 w-11 px-2 text-right">
                      <Skeleton className="ml-auto h-3 w-4" />
                    </td>
                  )}
                  {showPlaceholderCols
                    ? SKELETON_HEADER_WIDTHS.map((_, colIndex) => (
                        <td key={colIndex} className="h-8 px-3">
                          <Skeleton
                            className={cn(
                              "h-3",
                              SKELETON_CELL_WIDTHS[
                                (rowIndex + colIndex) %
                                  SKELETON_CELL_WIDTHS.length
                              ],
                            )}
                          />
                        </td>
                      ))
                    : visibleHeaders.map((header, colIndex) => {
                        const meta = header.column.columnDef.meta as {
                          align: "left" | "right";
                        };
                        return (
                          <td key={header.id} className="h-8 px-3">
                            <Skeleton
                              className={cn(
                                "h-3",
                                SKELETON_CELL_WIDTHS[
                                  (rowIndex + colIndex) %
                                    SKELETON_CELL_WIDTHS.length
                                ],
                                meta.align === "right" && "ml-auto",
                              )}
                            />
                          </td>
                        );
                      })}
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr className="h-24">
                <td
                  colSpan={Math.max(
                    1,
                    columns.length + (showRowNumbers ? 1 : 0),
                  )}
                  className="bg-background px-3 text-center text-xs text-muted-foreground"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rowIndex) => {
                const isSelected = selectedId === row.id;
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelectRow?.(row.original, rowIndex)}
                    className={cn(
                      "h-8",
                      onSelectRow && "cursor-pointer",
                      isSelected
                        ? "[&>td]:bg-selection [&>td]:text-selection-foreground"
                        : rowIndex % 2 === 0
                          ? "[&>td]:bg-background hover:[&>td]:bg-accent/60"
                          : "[&>td]:bg-muted/45 hover:[&>td]:bg-accent/60",
                    )}
                  >
                    {showRowNumbers && (
                      <td
                        className={cn(
                          "h-8 w-11 px-2 text-right text-xs tabular-nums",
                          isSelected
                            ? "text-selection-foreground/75"
                            : "text-muted-foreground",
                        )}
                      >
                        {rowNumberOffset + rowIndex + 1}
                      </td>
                    )}
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta as {
                        align: "left" | "right";
                        renderCell?: (
                          value: unknown,
                          row: T,
                          selected: boolean,
                        ) => React.ReactNode;
                      };
                      const val = cell.getValue();
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            "h-8 max-w-[180px] truncate px-3 whitespace-nowrap sm:max-w-[260px]",
                            meta.align === "right" ? "text-right" : "text-left",
                          )}
                        >
                          {meta.renderCell ? (
                            meta.renderCell(val, row.original, isSelected)
                          ) : (
                            <DefaultCell
                              value={val}
                              align={meta.align}
                              selected={isSelected}
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
