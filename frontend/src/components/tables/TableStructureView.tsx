import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import type { TableStructure } from "@/client";
import { SqlCodeBlock } from "@/components/data/SqlCodeBlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StructureSectionProps {
  title: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
}

function StructureSection({
  title,
  meta,
  actions,
  children,
}: StructureSectionProps) {
  return (
    <section className="overflow-hidden rounded-md border border-border bg-background">
      <div className="flex h-8 items-center justify-between gap-3 border-b border-border bg-muted px-3 text-xs font-semibold text-muted-foreground">
        <span className="truncate">{title}</span>
        {actions ? (
          <div className="flex shrink-0 items-center gap-3">{actions}</div>
        ) : meta ? (
          <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
            {meta}
          </span>
        ) : null}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

interface KeyValueRowProps {
  label: string;
  value: ReactNode;
  mono?: boolean;
  tabular?: boolean;
}

function KeyValueRow({ label, value, mono, tabular }: KeyValueRowProps) {
  return (
    <div className="flex min-h-5 items-baseline gap-3">
      <span className="w-24 shrink-0 text-xs text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 text-xs break-words",
          mono && "font-mono",
          tabular && "tabular-nums",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function copyText(text: string, label: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`Copied ${label}`))
    .catch(() => toast.error("Failed to copy"));
}

interface TableStructureViewProps {
  tableName: string;
  structure?: TableStructure;
  isLoading: boolean;
  error: string | null;
}

export function TableStructureView({
  tableName,
  structure,
  isLoading,
  error,
}: TableStructureViewProps) {
  const navigate = useNavigate();

  if (error) {
    return (
      <div className="flex flex-1 flex-col bg-muted p-2 sm:p-3">
        <div className="flex flex-1 items-center justify-center rounded-md border border-border bg-background p-6">
          <p className="font-mono text-xs leading-5 whitespace-pre-wrap text-destructive">
            {error}
          </p>
        </div>
      </div>
    );
  }

  const columns = Array.isArray(structure?.columns) ? structure.columns : [];
  const indexes = Array.isArray(structure?.indexes) ? structure.indexes : [];
  const foreignKeys = Array.isArray(structure?.foreignKeys)
    ? structure.foreignKeys
    : [];
  const createDefinition = structure?.createDefinition ?? "";
  const pkColumns = Array.isArray(structure?.primaryKey?.columns)
    ? structure.primaryKey.columns
    : [];
  const pkLabel =
    pkColumns.length > 0
      ? structure?.primaryKey?.name
        ? `${pkColumns.join(", ")} (${structure.primaryKey.name})`
        : pkColumns.join(", ")
      : "None";
  const engineInfo = structure?.engineInfo;

  const overviewRows: KeyValueRowProps[] = [
    { label: "Table", value: structure?.tableName || tableName },
    ...(structure?.tableSchema
      ? [{ label: "Schema", value: structure.tableSchema }]
      : []),
    { label: "Primary key", value: pkLabel, mono: pkColumns.length > 0 },
    { label: "Columns", value: columns.length, tabular: true },
    { label: "Indexes", value: indexes.length, tabular: true },
    { label: "Foreign keys", value: foreignKeys.length, tabular: true },
  ];

  const engineRows: KeyValueRowProps[] = [];
  if (engineInfo) {
    if (engineInfo.engine) {
      engineRows.push({ label: "Engine", value: engineInfo.engine });
    }
    if (engineInfo.charset) {
      engineRows.push({
        label: "Charset",
        value: engineInfo.charset,
        mono: true,
      });
    }
    if (engineInfo.collation) {
      engineRows.push({
        label: "Collation",
        value: engineInfo.collation,
        mono: true,
      });
    }
    if (typeof engineInfo.rowCount === "number") {
      engineRows.push({
        label: "Est. rows",
        value: engineInfo.rowCount.toLocaleString(),
        tabular: true,
      });
    }
    if (typeof engineInfo.autoIncrement === "number") {
      engineRows.push({
        label: "Auto inc.",
        value: engineInfo.autoIncrement.toLocaleString(),
        tabular: true,
      });
    }
    if (typeof engineInfo.dataBytes === "number") {
      engineRows.push({
        label: "Data size",
        value: formatBytes(engineInfo.dataBytes),
        tabular: true,
      });
    }
    if (typeof engineInfo.indexBytes === "number") {
      engineRows.push({
        label: "Index size",
        value: formatBytes(engineInfo.indexBytes),
        tabular: true,
      });
    }
    if (typeof engineInfo.totalBytes === "number") {
      engineRows.push({
        label: "Total size",
        value: formatBytes(engineInfo.totalBytes),
        tabular: true,
      });
    }
    if (engineInfo.comment) {
      engineRows.push({ label: "Comment", value: engineInfo.comment });
    }
  }

  const pkCount = columns.filter((col) => col.isPrimaryKey).length;
  const hasComments = columns.some((col) => Boolean(col.comment));
  const hasIndexTypes = indexes.some((idx) => Boolean(idx.type));
  const hasIndexPredicates = indexes.some((idx) => Boolean(idx.predicate));
  const hasIndexDefinitions = indexes.some((idx) => Boolean(idx.definition));

  return (
    <div className="flex flex-1 flex-col gap-3 bg-muted p-2 sm:p-3">
      <StructureSection
        title="Columns"
        meta={`${columns.length} ${columns.length === 1 ? "column" : "columns"}`}
      >
        <table className="w-full min-w-[680px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="h-8 w-11 border-r border-b border-border/60 bg-muted px-2 text-right text-xs font-medium text-muted-foreground tabular-nums">
                #
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Column
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Data Type
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Nullable
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Key
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Default
              </th>
              <th
                className={cn(
                  "h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground",
                  hasComments && "border-r",
                )}
              >
                Extra
              </th>
              {hasComments && (
                <th className="h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                  Comment
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr
                  key={index}
                  className={cn(
                    "h-8",
                    index % 2 === 0
                      ? "[&>td]:bg-background"
                      : "[&>td]:bg-muted/45",
                  )}
                >
                  <td className="h-8 px-2 text-right">
                    <Skeleton className="ml-auto h-3 w-4" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton
                      className={cn(
                        "h-3",
                        ["w-20", "w-28", "w-24", "w-32", "w-16", "w-24"][index],
                      )}
                    />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-24" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-14" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-10" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-16" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-20" />
                  </td>
                </tr>
              ))
            ) : columns.length === 0 ? (
              <tr className="h-11">
                <td
                  colSpan={hasComments ? 8 : 7}
                  className="bg-background px-3 text-xs text-muted-foreground"
                >
                  No columns found.
                </td>
              </tr>
            ) : (
              columns.map((col, index) => {
                const keyLabel = col.isPrimaryKey
                  ? pkCount > 1 && col.primaryKeyPosition
                    ? `PK #${col.primaryKeyPosition}`
                    : "PK"
                  : col.isUnique
                    ? "UNIQUE"
                    : "—";
                const defaultLabel =
                  col.default !== undefined && col.default !== null
                    ? col.default
                    : "—";
                const extraLabel =
                  col.extra || (col.autoIncrement ? "auto_increment" : "—");

                return (
                  <tr
                    key={col.name}
                    className={cn(
                      "h-8",
                      index % 2 === 0 ? "bg-background" : "bg-muted/45",
                    )}
                  >
                    <td className="h-8 px-2 text-right text-xs text-muted-foreground tabular-nums">
                      {col.ordinalPosition}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {col.isPrimaryKey && (
                          <KeyRound
                            className="h-3 w-3 shrink-0 text-muted-foreground"
                            strokeWidth={1.6}
                          />
                        )}
                        <span>{col.name}</span>
                      </span>
                    </td>
                    <td className="h-8 px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {col.dataType}
                    </td>
                    <td
                      className={cn(
                        "h-8 px-3 whitespace-nowrap",
                        col.nullable
                          ? "text-muted-foreground"
                          : "text-foreground",
                      )}
                    >
                      {col.nullable ? "YES" : "NOT NULL"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-muted-foreground">
                      {keyLabel}
                    </td>
                    <td className="h-8 max-w-[200px] truncate px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {defaultLabel}
                    </td>
                    <td className="h-8 max-w-[240px] truncate px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {extraLabel}
                    </td>
                    {hasComments && (
                      <td className="h-8 max-w-[220px] truncate px-3 text-xs whitespace-nowrap text-muted-foreground">
                        {col.comment || "—"}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </StructureSection>

      <StructureSection
        title="Indexes"
        meta={`${indexes.length} ${indexes.length === 1 ? "index" : "indexes"}`}
      >
        <table className="w-full min-w-[560px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Name
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Columns
              </th>
              <th
                className={cn(
                  "h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground",
                  (hasIndexTypes ||
                    hasIndexPredicates ||
                    hasIndexDefinitions) &&
                    "border-r",
                )}
              >
                Uniqueness
              </th>
              {hasIndexTypes && (
                <th
                  className={cn(
                    "h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground",
                    (hasIndexPredicates || hasIndexDefinitions) && "border-r",
                  )}
                >
                  Type
                </th>
              )}
              {hasIndexPredicates && (
                <th
                  className={cn(
                    "h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground",
                    hasIndexDefinitions && "border-r",
                  )}
                >
                  Predicate
                </th>
              )}
              {hasIndexDefinitions && (
                <th className="h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                  Definition
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 2 }).map((_, index) => (
                <tr
                  key={index}
                  className={cn(
                    "h-8",
                    index % 2 === 0
                      ? "[&>td]:bg-background"
                      : "[&>td]:bg-muted/45",
                  )}
                >
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-32" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-24" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-16" />
                  </td>
                </tr>
              ))
            ) : indexes.length === 0 ? (
              <tr className="h-11">
                <td
                  colSpan={
                    3 +
                    (hasIndexTypes ? 1 : 0) +
                    (hasIndexPredicates ? 1 : 0) +
                    (hasIndexDefinitions ? 1 : 0)
                  }
                  className="bg-background px-3 text-xs text-muted-foreground"
                >
                  No indexes defined on this table.
                </td>
              </tr>
            ) : (
              indexes.map((idx, index) => {
                const indexCols = Array.isArray(idx.columns) ? idx.columns : [];
                const uniqueness = idx.isPrimary
                  ? "Primary"
                  : idx.isUnique
                    ? "Unique"
                    : "Non-unique";
                return (
                  <tr
                    key={idx.name}
                    className={cn(
                      "group h-8",
                      index % 2 === 0 ? "bg-background" : "bg-muted/45",
                    )}
                  >
                    <td className="h-8 px-3 font-mono text-xs whitespace-nowrap">
                      {idx.name}
                    </td>
                    <td className="h-8 px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {indexCols.join(",") || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-muted-foreground">
                      {uniqueness}
                    </td>
                    {hasIndexTypes && (
                      <td className="h-8 px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {idx.type || "—"}
                      </td>
                    )}
                    {hasIndexPredicates && (
                      <td className="h-8 max-w-[200px] truncate px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {idx.predicate || "—"}
                      </td>
                    )}
                    {hasIndexDefinitions && (
                      <td className="h-8 max-w-[300px] px-3 font-mono text-xs text-muted-foreground">
                        {idx.definition ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              title={idx.definition}
                              className="min-w-0 flex-1 truncate"
                            >
                              {idx.definition}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                copyText(idx.definition || "", idx.name)
                              }
                              aria-label={`Copy definition for ${idx.name}`}
                              title="Copy definition"
                              className="shrink-0 opacity-70 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <Copy className="h-3 w-3" strokeWidth={1.5} />
                            </Button>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </StructureSection>

      <StructureSection
        title="Foreign Keys"
        meta={`${foreignKeys.length} ${foreignKeys.length === 1 ? "foreign key" : "foreign keys"}`}
      >
        <table className="w-full min-w-[600px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Name
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                Columns
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                References
              </th>
              <th className="h-8 border-r border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                On Update
              </th>
              <th className="h-8 border-b border-border/60 bg-muted px-3 text-left text-xs font-semibold text-muted-foreground">
                On Delete
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 2 }).map((_, index) => (
                <tr
                  key={index}
                  className={cn(
                    "h-8",
                    index % 2 === 0
                      ? "[&>td]:bg-background"
                      : "[&>td]:bg-muted/45",
                  )}
                >
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-28" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-20" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-32" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-16" />
                  </td>
                  <td className="h-8 px-3">
                    <Skeleton className="h-3 w-16" />
                  </td>
                </tr>
              ))
            ) : foreignKeys.length === 0 ? (
              <tr className="h-11">
                <td
                  colSpan={5}
                  className="bg-background px-3 text-xs text-muted-foreground"
                >
                  No foreign keys defined on this table.
                </td>
              </tr>
            ) : (
              foreignKeys.map((fk, index) => {
                const srcCols = Array.isArray(fk.columns) ? fk.columns : [];
                const refCols = Array.isArray(fk.referencedColumns)
                  ? fk.referencedColumns
                  : [];
                const refTarget = fk.referencedSchema
                  ? `${fk.referencedSchema}.${fk.referencedTable}`
                  : fk.referencedTable;
                return (
                  <tr
                    key={fk.name}
                    className={cn(
                      "h-8",
                      index % 2 === 0 ? "bg-background" : "bg-muted/45",
                    )}
                  >
                    <td className="h-8 px-3 font-mono text-xs whitespace-nowrap">
                      {fk.name}
                    </td>
                    <td className="h-8 px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {srcCols.join(",") || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-muted-foreground">
                      <Link
                        to={`/tables/${encodeURIComponent(fk.referencedTable)}`}
                        className="macos-inline-link"
                      >
                        {refTarget}
                      </Link>
                      {refCols.length > 0 && (
                        <span className="ml-1 font-mono text-xs text-muted-foreground">
                          ({refCols.join(",")})
                        </span>
                      )}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-muted-foreground">
                      {fk.onUpdate || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-muted-foreground">
                      {fk.onDelete || "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </StructureSection>

      <StructureSection
        title="Create Definition"
        actions={
          <>
            <Button
              variant="link"
              disabled={isLoading || !createDefinition}
              onClick={() => copyText(createDefinition, "DDL")}
            >
              Copy DDL
            </Button>
            <Button
              variant="link"
              disabled={isLoading || !createDefinition}
              onClick={() =>
                navigate("/editor", { state: { sql: createDefinition } })
              }
            >
              Open in Editor
            </Button>
          </>
        }
      >
        {isLoading ? (
          <div className="flex flex-col gap-2 bg-background p-3">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ) : createDefinition ? (
          <SqlCodeBlock
            sql={createDefinition}
            className="rounded-none border-0"
          />
        ) : (
          <div className="bg-background px-3 py-3 text-xs leading-5 text-muted-foreground">
            No CREATE TABLE definition available.
          </div>
        )}
      </StructureSection>

      <StructureSection
        title="Details"
        meta={structure?.tableSchema || undefined}
      >
        {isLoading ? (
          <div className="flex flex-col gap-1.5 bg-background p-3">
            {["w-28", "w-20", "w-24", "w-10", "w-10", "w-10"].map(
              (width, index) => (
                <div key={index} className="flex min-h-5 items-center gap-3">
                  <Skeleton className="h-3 w-20 shrink-0" />
                  <Skeleton className={cn("h-3", width)} />
                </div>
              ),
            )}
          </div>
        ) : (
          <div
            className={cn(
              "grid grid-cols-1 divide-y divide-border bg-background",
              engineRows.length > 0 &&
                "@[680px]/workspace:grid-cols-2 @[680px]/workspace:divide-x @[680px]/workspace:divide-y-0",
            )}
          >
            <div className="flex flex-col gap-1.5 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                Overview
              </span>
              {overviewRows.map((row) => (
                <KeyValueRow key={row.label} {...row} />
              ))}
            </div>
            {engineRows.length > 0 && (
              <div className="flex flex-col gap-1.5 p-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Engine &amp; Storage
                </span>
                {engineRows.map((row) => (
                  <KeyValueRow key={row.label} {...row} />
                ))}
              </div>
            )}
          </div>
        )}
      </StructureSection>
    </div>
  );
}
