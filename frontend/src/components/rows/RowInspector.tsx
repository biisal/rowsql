import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import type { RowSet } from "@/client";
import {
  deleteRowMutation,
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listRowsQueryKey,
} from "@/client/@tanstack/react-query.gen";
import { Button } from "@/components/ui/button";
import { InspectorField } from "@/components/shell/InspectorField";
import { InspectorPanel } from "@/components/shell/WorkspaceSplit";
import { RowUpsertForm } from "@/components/rows/RowUpsertForm";
import {
  getRowSelectionId,
  useRowInspectorStore,
} from "@/stores/row-inspector-store";

const FORM_ID = "rowsql-row-upsert-form";

interface RowInspectorProps {
  tableName: string;
  rows: RowSet[];
}

export function RowInspector({ tableName, rows }: RowInspectorProps) {
  const queryClient = useQueryClient();
  const storeTableName = useRowInspectorStore((state) => state.tableName);
  const rawSelectedRowKey = useRowInspectorStore(
    (state) => state.selectedRowKey,
  );
  const rawInspectorMode = useRowInspectorStore((state) => state.inspectorMode);
  const setInspectorMode = useRowInspectorStore(
    (state) => state.setInspectorMode,
  );
  const closeInspector = useRowInspectorStore((state) => state.closeInspector);
  const clearSelection = useRowInspectorStore((state) => state.clearSelection);
  const selectPrevRow = useRowInspectorStore((state) => state.selectPrevRow);
  const selectNextRow = useRowInspectorStore((state) => state.selectNextRow);

  const isSameTable = storeTableName === tableName;
  const selectedRowKey = isSameTable ? rawSelectedRowKey : null;
  const inspectorMode = isSameTable ? rawInspectorMode : "closed";
  const selectedIndex = selectedRowKey
    ? rows.findIndex(
        (row, index) => getRowSelectionId(row, index) === selectedRowKey,
      )
    : -1;
  const selectedRow = selectedIndex >= 0 ? rows[selectedIndex] : null;
  const canMutateRow = Boolean(selectedRow?.key);

  const confirmToken = `${selectedRowKey ?? ""}:${inspectorMode}`;
  const [confirmDeleteToken, setConfirmDeleteToken] = useState<string | null>(
    null,
  );
  const confirmDelete = confirmDeleteToken === confirmToken;
  const [submitting, setSubmitting] = useState(false);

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
      clearSelection();
    },
  });

  const isInsert = inspectorMode === "insert";
  const isEdit = inspectorMode === "edit" && canMutateRow;

  const title = isInsert
    ? "New Row"
    : selectedRow
      ? `Row ${selectedIndex >= 0 ? selectedIndex + 1 : ""}`.trim()
      : "Inspector";

  const headerActions =
    !isInsert && rows.length > 0 ? (
      <>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => selectPrevRow(tableName, rows)}
          disabled={selectedIndex <= 0}
          aria-label="Previous row"
          title="Previous row"
        >
          <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.6} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => selectNextRow(tableName, rows)}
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
            isEdit && selectedRow
              ? setInspectorMode(tableName, "view")
              : closeInspector()
          }
        >
          Cancel
        </Button>
        <Button type="submit" form={FORM_ID} disabled={submitting}>
          {submitting ? "Saving..." : "Save"}
        </Button>
      </>
    ) : selectedRow ? (
      !canMutateRow ? (
        <span className="text-xs text-muted-foreground">
          Read-only · Add a primary or unique key to edit or delete rows
        </span>
      ) : confirmDelete ? (
        <>
          <Button
            variant="secondary"
            disabled={deleteMutation.isPending}
            onClick={() => setConfirmDeleteToken(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={deleteMutation.isPending}
            onClick={() =>
              deleteMutation.mutate({
                path: { tableName, key: selectedRow.key },
              })
            }
          >
            {deleteMutation.isPending ? "Deleting..." : "Confirm Delete"}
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
          <Button onClick={() => setInspectorMode(tableName, "edit")}>
            Edit Row
          </Button>
        </>
      )
    ) : (
      <span className="text-xs text-muted-foreground">
        Select a row to inspect
      </span>
    );

  return (
    <InspectorPanel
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
          onSuccess={() => setInspectorMode(tableName, "view")}
          onCancel={() => setInspectorMode(tableName, "view")}
          onSubmittingChange={setSubmitting}
        />
      ) : selectedRow ? (
        <div className="flex flex-col gap-3">
          {(selectedRow.columns || []).map((col) => (
            <InspectorField
              key={col.columnName}
              label={col.columnName}
              value={col.value}
              dataType={col.columnType?.dataType}
            />
          ))}
        </div>
      ) : (
        <div className="py-8 text-center text-xs text-muted-foreground">
          Select a row to inspect its values.
        </div>
      )}
    </InspectorPanel>
  );
}
