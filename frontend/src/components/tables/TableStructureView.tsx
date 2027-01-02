import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import type { TableStructure } from "@/client";
import { SqlCodeBlock } from "@/components/data/SqlCodeBlock";
import { InspectorPanel } from "@/components/shell/WorkspaceSplit";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StructureSectionProps {
  title: string;
  meta: string;
  children: ReactNode;
}

function StructureSection({ title, meta, children }: StructureSectionProps) {
  return (
    <section className="overflow-hidden rounded-[6px] border border-line bg-canvas">
      <div className="flex h-8 items-center justify-between border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2">
        <span>{title}</span>
        <span className="font-medium text-ink-3 tabular-nums">{meta}</span>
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
      <span className="w-24 shrink-0 text-[12px] leading-4 text-ink-3">
        {label}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 text-[12px] leading-4 break-words text-ink",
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
  structure?: TableStructure;
  isLoading: boolean;
  error: string | null;
}

export function TableStructureView({
  structure,
  isLoading,
  error,
}: TableStructureViewProps) {
  if (error) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-bar p-2 sm:p-3">
        <div className="flex flex-1 items-center justify-center rounded-[6px] border border-line bg-canvas p-6">
          <p className="font-mono text-[12px] leading-5 whitespace-pre-wrap text-destructive">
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

  const pkCount = columns.filter((col) => col.isPrimaryKey).length;
  const hasComments = columns.some((col) => Boolean(col.comment));
  const hasIndexTypes = indexes.some((idx) => Boolean(idx.type));
  const hasIndexPredicates = indexes.some((idx) => Boolean(idx.predicate));
  const hasIndexDefinitions = indexes.some((idx) => Boolean(idx.definition));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-bar p-2 sm:p-3">
      <StructureSection
        title="Columns"
        meta={`${columns.length} ${columns.length === 1 ? "column" : "columns"}`}
      >
        <table className="w-full min-w-[680px] border-separate border-spacing-0 text-[13px] leading-4">
          <thead>
            <tr>
              <th className="h-8 w-11 border-r border-b border-line-subtle bg-head px-2 text-right text-[12px] font-medium text-ink-3 tabular-nums">
                #
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Column
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Data Type
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Nullable
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Key
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Default
              </th>
              <th
                className={cn(
                  "h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2",
                  hasComments && "border-r",
                )}
              >
                Extra
              </th>
              {hasComments && (
                <th className="h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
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
                    index % 2 === 0 ? "[&>td]:bg-canvas" : "[&>td]:bg-zebra",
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
                  className="bg-canvas px-3 text-[12px] text-ink-3"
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
                      index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                    )}
                  >
                    <td className="h-8 px-2 text-right text-[12px] text-ink-3 tabular-nums">
                      {col.ordinalPosition}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        {col.isPrimaryKey && (
                          <KeyRound
                            className="h-3 w-3 shrink-0 text-ink-3"
                            strokeWidth={1.6}
                          />
                        )}
                        <span>{col.name}</span>
                      </span>
                    </td>
                    <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                      {col.dataType}
                    </td>
                    <td
                      className={cn(
                        "h-8 px-3 whitespace-nowrap",
                        col.nullable ? "text-ink-2" : "text-ink",
                      )}
                    >
                      {col.nullable ? "YES" : "NOT NULL"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink-2">
                      {keyLabel}
                    </td>
                    <td className="h-8 max-w-[200px] truncate px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                      {defaultLabel}
                    </td>
                    <td className="h-8 max-w-[240px] truncate px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                      {extraLabel}
                    </td>
                    {hasComments && (
                      <td className="h-8 max-w-[220px] truncate px-3 text-[12px] whitespace-nowrap text-ink-2">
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
        <table className="w-full min-w-[560px] border-separate border-spacing-0 text-[13px] leading-4">
          <thead>
            <tr>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Name
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Columns
              </th>
              <th
                className={cn(
                  "h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2",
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
                    "h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2",
                    (hasIndexPredicates || hasIndexDefinitions) && "border-r",
                  )}
                >
                  Type
                </th>
              )}
              {hasIndexPredicates && (
                <th
                  className={cn(
                    "h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2",
                    hasIndexDefinitions && "border-r",
                  )}
                >
                  Predicate
                </th>
              )}
              {hasIndexDefinitions && (
                <th className="h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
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
                    index % 2 === 0 ? "[&>td]:bg-canvas" : "[&>td]:bg-zebra",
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
                  className="bg-canvas px-3 text-[12px] text-ink-3"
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
                      index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                    )}
                  >
                    <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink">
                      {idx.name}
                    </td>
                    <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                      {indexCols.join(", ") || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink-2">
                      {uniqueness}
                    </td>
                    {hasIndexTypes && (
                      <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                        {idx.type || "—"}
                      </td>
                    )}
                    {hasIndexPredicates && (
                      <td className="h-8 max-w-[200px] truncate px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                        {idx.predicate || "—"}
                      </td>
                    )}
                    {hasIndexDefinitions && (
                      <td className="h-8 max-w-[300px] px-3 font-mono text-[12px] text-ink-2">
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
        <table className="w-full min-w-[600px] border-separate border-spacing-0 text-[13px] leading-4">
          <thead>
            <tr>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Name
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                Columns
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                References
              </th>
              <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                On Update
              </th>
              <th className="h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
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
                    index % 2 === 0 ? "[&>td]:bg-canvas" : "[&>td]:bg-zebra",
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
                  className="bg-canvas px-3 text-[12px] text-ink-3"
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
                      index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                    )}
                  >
                    <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink">
                      {fk.name}
                    </td>
                    <td className="h-8 px-3 font-mono text-[12px] whitespace-nowrap text-ink-2">
                      {srcCols.join(", ") || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink-2">
                      <Link
                        to={`/tables/${encodeURIComponent(fk.referencedTable)}`}
                        className="macos-inline-link"
                      >
                        {refTarget}
                      </Link>
                      {refCols.length > 0 && (
                        <span className="ml-1 font-mono text-[12px] text-ink-2">
                          ({refCols.join(", ")})
                        </span>
                      )}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink-2">
                      {fk.onUpdate || "—"}
                    </td>
                    <td className="h-8 px-3 whitespace-nowrap text-ink-2">
                      {fk.onDelete || "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </StructureSection>
    </div>
  );
}

interface TableStructureInspectorProps {
  tableName: string;
  structure?: TableStructure;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
}

export function TableStructureInspector({
  tableName,
  structure,
  isLoading,
  error,
  onClose,
}: TableStructureInspectorProps) {
  const navigate = useNavigate();

  const createDefinition = structure?.createDefinition ?? "";
  const columns = Array.isArray(structure?.columns) ? structure.columns : [];
  const indexes = Array.isArray(structure?.indexes) ? structure.indexes : [];
  const foreignKeys = Array.isArray(structure?.foreignKeys)
    ? structure.foreignKeys
    : [];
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

  return (
    <InspectorPanel
      onClose={onClose}
      title="Table Definition"
      subtitle={structure?.tableSchema || "DDL"}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={!createDefinition}
            onClick={() => copyText(createDefinition, "DDL")}
          >
            Copy DDL
          </Button>
          <Button
            disabled={!createDefinition}
            onClick={() =>
              navigate("/editor", { state: { sql: createDefinition } })
            }
          >
            Open in Editor
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-ink-2">
            Create Definition
          </span>
          {isLoading ? (
            <div className="flex flex-col gap-2 rounded-[6px] border border-line bg-sql p-3">
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ) : error ? (
            <div className="rounded-[6px] bg-field p-3 font-mono text-[12px] leading-5 break-words text-destructive">
              {error}
            </div>
          ) : createDefinition ? (
            <SqlCodeBlock sql={createDefinition} />
          ) : (
            <div className="rounded-[6px] bg-field p-3 text-[12px] leading-5 text-ink-3">
              No CREATE TABLE definition available.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-ink-2">Overview</span>
          <KeyValueRow
            label="Table"
            value={structure?.tableName || tableName}
          />
          {structure?.tableSchema && (
            <KeyValueRow label="Schema" value={structure.tableSchema} />
          )}
          <KeyValueRow
            label="Primary key"
            value={pkLabel}
            mono={pkColumns.length > 0}
          />
          <KeyValueRow label="Columns" value={columns.length} tabular />
          <KeyValueRow label="Indexes" value={indexes.length} tabular />
          <KeyValueRow
            label="Foreign keys"
            value={foreignKeys.length}
            tabular
          />
        </div>

        {engineInfo && (
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-ink-2">
              Engine &amp; Storage
            </span>
            {engineInfo.engine && (
              <KeyValueRow label="Engine" value={engineInfo.engine} />
            )}
            {engineInfo.charset && (
              <KeyValueRow label="Charset" value={engineInfo.charset} mono />
            )}
            {engineInfo.collation && (
              <KeyValueRow
                label="Collation"
                value={engineInfo.collation}
                mono
              />
            )}
            {typeof engineInfo.rowCount === "number" && (
              <KeyValueRow
                label="Est. rows"
                value={engineInfo.rowCount.toLocaleString()}
                tabular
              />
            )}
            {typeof engineInfo.autoIncrement === "number" && (
              <KeyValueRow
                label="Auto inc."
                value={engineInfo.autoIncrement.toLocaleString()}
                tabular
              />
            )}
            {typeof engineInfo.dataBytes === "number" && (
              <KeyValueRow
                label="Data size"
                value={formatBytes(engineInfo.dataBytes)}
                tabular
              />
            )}
            {typeof engineInfo.indexBytes === "number" && (
              <KeyValueRow
                label="Index size"
                value={formatBytes(engineInfo.indexBytes)}
                tabular
              />
            )}
            {typeof engineInfo.totalBytes === "number" && (
              <KeyValueRow
                label="Total size"
                value={formatBytes(engineInfo.totalBytes)}
                tabular
              />
            )}
            {engineInfo.comment && (
              <KeyValueRow label="Comment" value={engineInfo.comment} />
            )}
          </div>
        )}
      </div>
    </InspectorPanel>
  );
}
