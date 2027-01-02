import { useEffect } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ColValue } from "@/client";
import {
  insertOrUpdateRowMutation,
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listRowsQueryKey,
  rowInsertOrUpdateFormOptions,
} from "@/client/@tanstack/react-query.gen";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

interface RowFormField {
  columnName: string;
  columnType: ColValue["columnType"];
  defaultValue?: unknown;
  rawValue: string;
  boolValue: boolean;
  setNull: boolean;
  useDefault: boolean;
  useAutoIncrement: boolean;
}

interface RowFormValues {
  cols: RowFormField[];
}

function toFormFields(cols: ColValue[], isInsert: boolean): RowFormField[] {
  return cols.map((col) => {
    const isBool = col.columnType.inputType === "checkbox";
    const isNullValue = col.value === null || col.value === undefined;
    const rawValue = isNullValue
      ? ""
      : typeof col.value === "object"
        ? JSON.stringify(col.value, null, 2)
        : String(col.value);

    return {
      columnName: col.columnName,
      columnType: col.columnType,
      defaultValue: col.defaultValue,
      rawValue,
      boolValue: isBool ? Boolean(col.value) : false,
      setNull: !isInsert && col.columnType.isNull && col.value === null,
      useDefault: false,
      useAutoIncrement: isInsert && Boolean(col.columnType.hasAutoIncrement),
    };
  });
}

interface RowUpsertFormProps {
  formId: string;
  tableName: string;
  rowKey?: string;
  onSuccess: () => void;
  onCancel: () => void;
  onSubmittingChange?: (submitting: boolean) => void;
}

export function RowUpsertForm({
  formId,
  tableName,
  rowKey,
  onSuccess,
  onCancel,
  onSubmittingChange,
}: RowUpsertFormProps) {
  const isInsert = !rowKey;
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery(
    rowInsertOrUpdateFormOptions({
      path: { tableName },
      query: { key: rowKey || undefined },
    }),
  );

  const mutation = useMutation(insertOrUpdateRowMutation());

  const form = useForm<RowFormValues>({
    defaultValues: { cols: [] },
    mode: "onSubmit",
  });

  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "cols",
  });

  useEffect(() => {
    if (data?.cols) {
      replace(toFormFields(data.cols, isInsert));
    }
  }, [data, isInsert, replace]);

  useEffect(() => {
    onSubmittingChange?.(mutation.isPending);
  }, [mutation.isPending, onSubmittingChange]);

  const submitForm = (values: RowFormValues) => {
    const payload: ColValue[] = [];
    let hasError = false;

    values.cols.forEach((col, index) => {
      if (col.useDefault || col.useAutoIncrement) {
        return;
      }

      if (col.setNull && col.columnType.isNull) {
        payload.push({
          columnName: col.columnName,
          columnType: col.columnType,
          value: null,
        });
        return;
      }

      if (col.columnType.inputType === "checkbox") {
        payload.push({
          columnName: col.columnName,
          columnType: col.columnType,
          value: col.boolValue,
        });
        return;
      }

      if (col.columnType.inputType === "number") {
        const trimmed = col.rawValue.trim();
        if (trimmed === "") {
          if (col.columnType.isNull) {
            payload.push({
              columnName: col.columnName,
              columnType: col.columnType,
              value: null,
            });
            return;
          }
          form.setError(`cols.${index}.rawValue`, {
            message: "Value is required",
          });
          hasError = true;
          return;
        }
        const numeric = Number(trimmed);
        if (!Number.isFinite(numeric)) {
          form.setError(`cols.${index}.rawValue`, {
            message: "Enter a valid number",
          });
          hasError = true;
          return;
        }
        payload.push({
          columnName: col.columnName,
          columnType: col.columnType,
          value: numeric,
        });
        return;
      }

      if (col.columnType.inputType === "json") {
        const trimmed = col.rawValue.trim();
        if (trimmed === "" && col.columnType.isNull) {
          payload.push({
            columnName: col.columnName,
            columnType: col.columnType,
            value: null,
          });
          return;
        }
        try {
          JSON.parse(trimmed);
        } catch {
          form.setError(`cols.${index}.rawValue`, {
            message: "Invalid JSON syntax",
          });
          hasError = true;
          return;
        }
        payload.push({
          columnName: col.columnName,
          columnType: col.columnType,
          value: trimmed,
        });
        return;
      }

      payload.push({
        columnName: col.columnName,
        columnType: col.columnType,
        value: col.rawValue,
      });
    });

    if (hasError) return;

    mutation.mutate(
      {
        path: { tableName },
        body: payload,
        query: { key: rowKey || undefined },
      },
      {
        onSuccess: async () => {
          toast.success(isInsert ? "Row inserted" : "Row updated");
          await Promise.all([
            queryClient.invalidateQueries({
              queryKey: listRowsQueryKey({ path: { tableName } }),
            }),
            queryClient.invalidateQueries({ queryKey: listHistoryQueryKey() }),
            queryClient.invalidateQueries({
              queryKey: listRecentHistoryQueryKey(),
            }),
          ]);
          onSuccess();
        },
      },
    );
  };

  useKeyboardShortcuts([
    {
      key: "s",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        void form.handleSubmit(submitForm)();
      },
    },
    {
      key: "Escape",
      allowInEditable: true,
      handler: () => {
        onCancel();
      },
    },
  ]);

  if (isPending) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <Skeleton
                className={
                  ["h-3 w-16", "h-3 w-24", "h-3 w-20", "h-3 w-28", "h-3 w-14"][
                    index % 5
                  ]
                }
              />
              <Skeleton className="h-3 w-10" />
            </div>
            <Skeleton className="h-7 w-full rounded-[7px]" />
          </div>
        ))}
      </div>
    );
  }

  if (fields.length === 0) {
    return (
      <div className="py-8 text-center text-[12px] text-ink-3">
        No columns found for this table.
      </div>
    );
  }

  return (
    <form
      id={formId}
      onSubmit={form.handleSubmit(submitForm)}
      className="flex flex-col gap-3"
    >
      {fields.map((field, index) => {
        // eslint-disable-next-line react-hooks/incompatible-library
        const useDefault = form.watch(`cols.${index}.useDefault`);
        const useAutoIncrement = form.watch(`cols.${index}.useAutoIncrement`);
        const setNull = form.watch(`cols.${index}.setNull`);
        const isDisabled = useDefault || useAutoIncrement || setNull;
        const { columnName, columnType } = field;
        const fieldError = form.formState.errors.cols?.[index]?.rawValue;

        return (
          <div key={field.id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor={`row-field-${columnName}`}
                className="truncate text-[12px] leading-4 font-medium text-ink-2"
              >
                {columnName}
              </label>
              <span className="shrink-0 font-mono text-[11px] leading-4 text-ink-3">
                {columnType.dataType}
              </span>
            </div>

            {(columnType.hasAutoIncrement ||
              columnType.hasDefault ||
              columnType.isNull) && (
              <div className="flex flex-wrap items-center gap-3 py-0.5 text-[11px] leading-4 text-ink-2">
                {columnType.hasAutoIncrement && (
                  <Controller
                    control={form.control}
                    name={`cols.${index}.useAutoIncrement`}
                    render={({ field: f }) => (
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          className="macos-checkbox"
                          checked={f.value}
                          onChange={(e) => {
                            f.onChange(e.target.checked);
                            if (e.target.checked) {
                              form.setValue(`cols.${index}.useDefault`, false);
                              form.setValue(`cols.${index}.setNull`, false);
                            }
                          }}
                        />
                        Auto
                      </label>
                    )}
                  />
                )}
                {columnType.hasDefault && (
                  <Controller
                    control={form.control}
                    name={`cols.${index}.useDefault`}
                    render={({ field: f }) => (
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          className="macos-checkbox"
                          checked={f.value}
                          onChange={(e) => {
                            f.onChange(e.target.checked);
                            if (e.target.checked) {
                              form.setValue(
                                `cols.${index}.useAutoIncrement`,
                                false,
                              );
                              form.setValue(`cols.${index}.setNull`, false);
                            }
                          }}
                        />
                        Default
                      </label>
                    )}
                  />
                )}
                {columnType.isNull && (
                  <Controller
                    control={form.control}
                    name={`cols.${index}.setNull`}
                    render={({ field: f }) => (
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          className="macos-checkbox"
                          checked={f.value}
                          onChange={(e) => {
                            f.onChange(e.target.checked);
                            if (e.target.checked) {
                              form.setValue(`cols.${index}.useDefault`, false);
                              form.setValue(
                                `cols.${index}.useAutoIncrement`,
                                false,
                              );
                            }
                          }}
                        />
                        NULL
                      </label>
                    )}
                  />
                )}
              </div>
            )}

            {columnType.inputType === "checkbox" ? (
              <Controller
                control={form.control}
                name={`cols.${index}.boolValue`}
                render={({ field: f }) => (
                  <label className="flex h-7 cursor-pointer items-center gap-2 rounded-[6px] bg-field px-2.5 text-[13px] leading-4 text-ink transition-colors hover:bg-field-focus">
                    <input
                      id={`row-field-${columnName}`}
                      type="checkbox"
                      disabled={isDisabled}
                      className="macos-checkbox"
                      checked={f.value}
                      onChange={(e) => f.onChange(e.target.checked)}
                    />
                    <span className={isDisabled ? "text-ink-3" : ""}>
                      {f.value ? "true" : "false"}
                    </span>
                  </label>
                )}
              />
            ) : columnType.inputType === "textarea" ||
              columnType.inputType === "json" ? (
              <Controller
                control={form.control}
                name={`cols.${index}.rawValue`}
                render={({ field: f }) => (
                  <Textarea
                    {...f}
                    id={`row-field-${columnName}`}
                    disabled={isDisabled}
                    placeholder={
                      useAutoIncrement
                        ? "Auto generated"
                        : useDefault
                          ? "Database default"
                          : setNull
                            ? "NULL"
                            : columnType.inputType === "json"
                              ? "{}"
                              : ""
                    }
                    className="font-mono text-[12px] leading-4"
                  />
                )}
              />
            ) : (
              <Controller
                control={form.control}
                name={`cols.${index}.rawValue`}
                render={({ field: f }) => (
                  <Input
                    {...f}
                    id={`row-field-${columnName}`}
                    type={columnType.inputType === "number" ? "number" : "text"}
                    step={columnType.inputType === "number" ? "any" : undefined}
                    disabled={isDisabled}
                    placeholder={
                      useAutoIncrement
                        ? "Auto generated"
                        : useDefault
                          ? "Database default"
                          : setNull
                            ? "NULL"
                            : ""
                    }
                    className="tabular-nums"
                  />
                )}
              />
            )}

            {fieldError?.message && (
              <span className="text-[11px] leading-4 text-destructive">
                {fieldError.message}
              </span>
            )}
          </div>
        );
      })}
    </form>
  );
}
