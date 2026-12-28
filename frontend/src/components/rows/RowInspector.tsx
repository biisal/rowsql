import { useState } from "react";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DockedInspector } from "@/components/shell/DockedInspector";
import { RowUpsertForm } from "@/components/rows/RowUpsertForm";
import { useRowContext } from "@/hooks/useRows";
import { formatPrettyIfJson, isJsonObjectOrArray } from "@/lib/format";
import { cn } from "@/lib/utils";

const FORM_ID = "rowsql-row-upsert-form";

export function RowInspector() {
  const {
    tableName,
    rows,
    selectedRow,
    selectedIndex,
    inspectorMode,
    setInspectorMode,
    closeInspector,
    selectPrevRow,
    selectNextRow,
    deleteRow,
    isDeleting,
  } = useRowContext();

  const confirmToken = `${selectedRow?.key ?? ""}:${inspectorMode}`;
  const [confirmDeleteToken, setConfirmDeleteToken] = useState<string | null>(
    null,
  );
  const confirmDelete = confirmDeleteToken === confirmToken;
  const [submitting, setSubmitting] = useState(false);

  const open = inspectorMode !== "closed";
  const isInsert = inspectorMode === "insert";
  const isEdit = inspectorMode === "edit";

  const title = isInsert
    ? "New Row"
    : selectedRow
      ? `Row ${selectedIndex >= 0 ? selectedIndex + 1 : ""}`.trim()
      : "Inspector";

  const handleCopy = async (label: string, value: unknown) => {
    try {
      await navigator.clipboard.writeText(formatPrettyIfJson(value));
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const headerActions =
    !isInsert && rows.length > 0 ? (
      <>
        <Button
          variant="ghost"
          size="icon"
          onClick={selectPrevRow}
          disabled={selectedIndex <= 0}
          aria-label="Previous row"
          title="Previous row"
        >
          <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.6} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={selectNextRow}
          disabled={selectedIndex >= rows.length - 1}
          aria-label="Next row"
          title="Next row"
        >
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.6} />
        </Button>
      </>
    ) : null;

  const footer =
    isInsert || isEdit ? (
      <>
        <Button
          variant="secondary"
          onClick={() =>
            isEdit && selectedRow ? setInspectorMode("view") : closeInspector()
          }
        >
          Cancel
        </Button>
        <Button type="submit" form={FORM_ID} disabled={submitting}>
          {submitting ? "Saving..." : "Save"}
        </Button>
      </>
    ) : selectedRow ? (
      confirmDelete ? (
        <>
          <Button
            variant="secondary"
            disabled={isDeleting}
            onClick={() => setConfirmDeleteToken(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={() => deleteRow(selectedRow.key)}
          >
            {isDeleting ? "Deleting..." : "Confirm Delete"}
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="destructive-outline"
            onClick={() => setConfirmDeleteToken(confirmToken)}
          >
            Delete
          </Button>
          <Button onClick={() => setInspectorMode("edit")}>Edit Row</Button>
        </>
      )
    ) : (
      <span className="text-[12px] text-ink-3">Select a row to inspect</span>
    );

  return (
    <DockedInspector
      open={open}
      onClose={closeInspector}
      title={title}
      subtitle={tableName}
      headerActions={headerActions}
      footer={footer}
    >
      {isInsert ? (
        <RowUpsertForm
          formId={FORM_ID}
          tableName={tableName}
          onSuccess={closeInspector}
          onCancel={closeInspector}
          onSubmittingChange={setSubmitting}
        />
      ) : isEdit && selectedRow ? (
        <RowUpsertForm
          formId={FORM_ID}
          tableName={tableName}
          rowKey={selectedRow.key}
          onSuccess={() => setInspectorMode("view")}
          onCancel={() => setInspectorMode("view")}
          onSubmittingChange={setSubmitting}
        />
      ) : selectedRow ? (
        <div className="flex flex-col gap-3">
          {(selectedRow.columns || []).map((col) => {
            const isNull = col.value === null;
            const isJson = isJsonObjectOrArray(col.value);
            return (
              <div key={col.columnName} className="group flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[12px] leading-4 font-medium text-ink-2">
                    {col.columnName}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {!isNull && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          void handleCopy(col.columnName, col.value)
                        }
                        aria-label={`Copy ${col.columnName}`}
                        title="Copy value"
                        className="opacity-70 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Copy className="h-3 w-3" strokeWidth={1.5} />
                      </Button>
                    )}
                    <span className="font-mono text-[11px] leading-4 text-ink-3">
                      {col.columnType?.dataType}
                    </span>
                  </div>
                </div>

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
                  {isNull ? "NULL" : formatPrettyIfJson(col.value)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-8 text-center text-[12px] text-ink-3">
          Select a row to inspect its values.
        </div>
      )}
    </DockedInspector>
  );
}
