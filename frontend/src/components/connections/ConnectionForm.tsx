import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ConnectionSummary } from "@/client";
import {
  createConnectionMutation,
  listConnectionsQueryKey,
  testConnectionMutation,
  updateConnectionMutation,
} from "@/client/@tanstack/react-query.gen";
import { useConnectionActions } from "@/hooks/useWorkspace";
import { extractApiError } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// eslint-disable-next-line react-refresh/only-export-components
export function formatDriverLabel(driver?: string | null): string {
  switch (driver) {
    case "pgx":
      return "PostgreSQL";
    case "mysql":
      return "MySQL";
    case "sqlite":
      return "SQLite";
    default:
      return "—";
  }
}

interface TestFeedback {
  ok: boolean;
  driver?: string;
  message: string;
}

interface ConnectionFormProps {
  mode: "create" | "edit";
  initialConnection?: ConnectionSummary | null;
  onSaved?: (saved: ConnectionSummary) => void;
  onSavedAndConnected?: (saved: ConnectionSummary) => void;
  onCancel?: () => void;
  showCancel?: boolean;
  embedded?: boolean;
}

export function ConnectionForm({
  mode,
  initialConnection,
  onSaved,
  onSavedAndConnected,
  onCancel,
  showCancel = false,
  embedded = false,
}: ConnectionFormProps) {
  const queryClient = useQueryClient();
  const { connectTo } = useConnectionActions();

  const [name, setName] = useState(initialConnection?.name ?? "");
  const [dbString, setDbString] = useState(initialConnection?.dbString ?? "");
  const [isDefault, setIsDefault] = useState(
    initialConnection?.default ?? false,
  );
  const [testFeedback, setTestFeedback] = useState<TestFeedback | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [formAction, setFormAction] = useState<"save" | "connect" | null>(null);

  const testMutation = useMutation({
    ...testConnectionMutation(),
    meta: { suppressErrorToast: true },
  });
  const createMutation = useMutation({
    ...createConnectionMutation(),
    meta: { suppressErrorToast: true },
  });
  const updateMutation = useMutation({
    ...updateConnectionMutation(),
    meta: { suppressErrorToast: true },
  });

  const isBusy =
    formAction !== null ||
    testMutation.isPending ||
    createMutation.isPending ||
    updateMutation.isPending;

  const handleTest = async () => {
    setSubmitError(null);
    const trimmed = dbString.trim();
    if (!trimmed) {
      setTestFeedback({
        ok: false,
        message: "Enter a connection string before testing.",
      });
      return;
    }

    try {
      const result = await testMutation.mutateAsync({
        body: { dbString: trimmed },
      });
      setTestFeedback({
        ok: result.ok,
        driver: result.driver,
        message: result.message,
      });
    } catch (error) {
      setTestFeedback({
        ok: false,
        message: extractApiError(error, "Connection test failed."),
      });
    }
  };

  const persistConnection = async (): Promise<ConnectionSummary | null> => {
    const trimmedName = name.trim();
    const trimmedDB = dbString.trim();
    if (!trimmedName || !trimmedDB) {
      setSubmitError("Name and connection string are required.");
      return null;
    }

    const body = {
      name: trimmedName,
      dbString: trimmedDB,
      default: isDefault,
    };

    const saved =
      mode === "edit" && initialConnection
        ? await updateMutation.mutateAsync({
            path: { id: initialConnection.id },
            body,
          })
        : await createMutation.mutateAsync({ body });

    await queryClient.invalidateQueries({
      queryKey: listConnectionsQueryKey(),
    });
    return saved;
  };

  const handleSave = async (connectAfter: boolean) => {
    setSubmitError(null);
    setFormAction(connectAfter ? "connect" : "save");
    try {
      const saved = await persistConnection();
      if (!saved) return;

      if (connectAfter) {
        await connectTo(saved.id);
        onSavedAndConnected?.(saved);
      } else {
        toast.success(
          mode === "edit" ? "Connection updated" : "Connection saved",
        );
        onSaved?.(saved);
      }
    } catch (error) {
      setSubmitError(
        extractApiError(
          error,
          connectAfter
            ? "Failed to save and connect."
            : "Failed to save connection.",
        ),
      );
    } finally {
      setFormAction(null);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSave(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex flex-col gap-3",
        !embedded && "rounded-[6px] border border-line bg-canvas p-3 sm:p-4",
      )}
    >
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[13px] leading-4 font-semibold text-ink">
            {mode === "edit" ? "Edit Connection" : "Add Connection"}
          </h2>
          <span className="text-[12px] leading-4 text-ink-3">
            SQLite, PostgreSQL, or MySQL
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-center sm:gap-y-2.5">
        <label
          htmlFor="conn-name"
          className="text-[12px] leading-4 font-medium text-ink-2 sm:text-right"
        >
          Name
        </label>
        <Input
          id="conn-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (submitError) setSubmitError(null);
          }}
          placeholder="Local SQLite"
          disabled={isBusy}
          autoComplete="off"
        />

        <label
          htmlFor="conn-db-string"
          className="text-[12px] leading-4 font-medium text-ink-2 sm:text-right"
        >
          Connection string
        </label>
        <Input
          id="conn-db-string"
          value={dbString}
          onChange={(event) => {
            setDbString(event.target.value);
            if (testFeedback) setTestFeedback(null);
            if (submitError) setSubmitError(null);
          }}
          placeholder="~/data/app.db or postgres://user:pass@localhost:5432/db"
          disabled={isBusy}
          autoComplete="off"
          spellCheck={false}
          className="font-mono text-[12px]"
        />

        <span className="hidden sm:block" />
        <label className="flex w-fit cursor-pointer items-center gap-2 text-[12px] leading-4 text-ink">
          <input
            type="checkbox"
            className="macos-checkbox"
            checked={isDefault}
            onChange={(event) => setIsDefault(event.target.checked)}
            disabled={isBusy}
          />
          <span>Set as default on startup</span>
        </label>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-[6px] bg-bar px-3 py-2 text-[12px] leading-4 break-words text-destructive"
        >
          {submitError}
        </div>
      )}

      {testFeedback && (
        <div
          role="status"
          className={cn(
            "rounded-[6px] bg-bar px-3 py-2 text-[12px] leading-4 break-words",
            testFeedback.ok ? "text-ok" : "text-destructive",
          )}
        >
          {testFeedback.ok && testFeedback.driver
            ? `${formatDriverLabel(testFeedback.driver)}: ${testFeedback.message}`
            : testFeedback.message}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <Button
          variant="secondary"
          disabled={isBusy || !dbString.trim()}
          onClick={() => void handleTest()}
        >
          {testMutation.isPending ? "Testing..." : "Test Connection"}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {showCancel && onCancel && (
            <Button variant="ghost" disabled={isBusy} onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={isBusy || !name.trim() || !dbString.trim()}
            onClick={() => void handleSave(false)}
          >
            {formAction === "save" ? "Saving..." : "Save"}
          </Button>
          <Button
            type="submit"
            disabled={isBusy || !name.trim() || !dbString.trim()}
          >
            {formAction === "connect" ? "Connecting..." : "Save & Connect"}
          </Button>
        </div>
      </div>
    </form>
  );
}
