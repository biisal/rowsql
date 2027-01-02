import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { ConnectionSummary } from "@/client";
import { ConfigErrorCard } from "@/components/connections/ConfigErrorCard";
import { ConnectionForm } from "@/components/connections/ConnectionForm";
import { ConnectionList } from "@/components/connections/ConnectionList";
import { StatusBar } from "@/components/shell/StatusBar";
import { useConnectionActions, useConnections } from "@/hooks/useWorkspace";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function Connections() {
  const {
    connections,
    activeConnection,
    startupError,
    configError,
    configMissing,
    configPath,
    connectionsError,
    connectionsFetching,
    retryConnections,
  } = useConnections();
  const {
    isResettingConfig,
    resetConfig,
    isSwitchingConnection,
    switchingConnectionId,
    connectTo,
  } = useConnectionActions();

  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">(
    "closed",
  );
  const [editingConnection, setEditingConnection] =
    useState<ConnectionSummary | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    backupPath?: string;
    configPath: string;
  } | null>(null);

  const failedConnection = startupError
    ? (connections.find((conn) => conn.id === startupError.connectionId) ??
      null)
    : null;

  const openCreate = () => {
    setEditingConnection(null);
    setFormMode("create");
  };

  const openEdit = (conn: ConnectionSummary) => {
    setEditingConnection(conn);
    setFormMode("edit");
  };

  const closeForm = () => {
    setEditingConnection(null);
    setFormMode("closed");
  };

  const handleResetConfig = async () => {
    try {
      const result = await resetConfig();
      setBackupNotice({
        backupPath: result.backupPath,
        configPath: result.configPath,
      });
      closeForm();
      toast.success(
        result.backupPath
          ? "Old config backed up and new config.json created"
          : "Created a new config.json",
      );
    } catch {
      // MutationCache handles error toast display.
    }
  };

  const hasBlockingConfigIssue = Boolean(configError || connectionsError);
  const showEmptyCreateInline =
    !hasBlockingConfigIssue && connections.length === 0;
  const dialogOpen = connections.length > 0 && formMode !== "closed";
  const isEditing = formMode === "edit" && editingConnection !== null;

  return (
    <div className="@container/workspace flex min-h-dvh w-full min-w-0 flex-col bg-muted">
      <header className="sticky top-0 z-10 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-muted px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src="/logo-dark.png"
            alt="RowSQL"
            className="h-6 w-6 shrink-0 object-contain"
          />
          <h1 className="m-0 truncate font-semibold">RowSQL</h1>
          <span className="truncate text-xs text-muted-foreground">
            Connections
          </span>
        </div>

        {connections.length > 0 && (
          <Button onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Add Connection</span>
          </Button>
        )}
      </header>

      <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col gap-3 p-3 sm:p-6">
        {configError && (
          <ConfigErrorCard
            configError={configError}
            configMissing={configMissing}
            configPath={configPath}
            isResetting={isResettingConfig}
            isRetrying={connectionsFetching}
            onReset={() => void handleResetConfig()}
            onRetry={retryConnections}
          />
        )}

        {!configError && connectionsError && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-input bg-background px-3 py-2.5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="m-0 font-semibold">Could not load connections</p>
              <p className="m-0 text-xs break-words text-destructive">
                {connectionsError}
              </p>
            </div>
            <Button
              variant="secondary"
              disabled={connectionsFetching}
              onClick={retryConnections}
            >
              {connectionsFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        )}

        {backupNotice && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2.5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="m-0 font-semibold">Created a new config.json.</p>
              {backupNotice.backupPath && (
                <p className="m-0 font-mono text-xs break-all text-muted-foreground">
                  Previous config backed up to {backupNotice.backupPath}
                </p>
              )}
            </div>
            <Button variant="ghost" onClick={() => setBackupNotice(null)}>
              Dismiss
            </Button>
          </div>
        )}

        {startupError && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-input bg-background px-3 py-2.5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="m-0 font-semibold">
                Could not connect to &ldquo;{startupError.connectionName}
                &rdquo;
              </p>
              <p className="m-0 text-xs break-words text-destructive">
                {startupError.message}
              </p>
            </div>
            {failedConnection && (
              <Button
                variant="secondary"
                onClick={() => openEdit(failedConnection)}
              >
                Edit Connection
              </Button>
            )}
          </div>
        )}

        {connections.length > 0 && (
          <ConnectionList
            connections={connections}
            activeConnectionId={activeConnection?.id ?? null}
            onEdit={openEdit}
            onConnect={(id) => void connectTo(id)}
            isSwitching={isSwitchingConnection}
            switchingId={switchingConnectionId}
          />
        )}

        {showEmptyCreateInline && (
          <ConnectionForm
            key="new"
            mode="create"
            onSaved={closeForm}
            onSavedAndConnected={closeForm}
          />
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) closeForm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Edit Connection" : "Add Connection"}
            </DialogTitle>
            <DialogDescription>SQLite, PostgreSQL, or MySQL</DialogDescription>
          </DialogHeader>
          {dialogOpen && (
            <ConnectionForm
              key={isEditing ? editingConnection.id : "new"}
              embedded
              mode={isEditing ? "edit" : "create"}
              initialConnection={isEditing ? editingConnection : null}
              showCancel
              onCancel={closeForm}
              onSaved={closeForm}
              onSavedAndConnected={closeForm}
            />
          )}
        </DialogContent>
      </Dialog>

      <StatusBar
        left={
          <span>
            {configError
              ? configMissing
                ? "Config file not found"
                : "Invalid config.json"
              : connectionsError
                ? "Error loading connections"
                : `${connections.length} saved ${connections.length === 1 ? "connection" : "connections"} · Disconnected`}
          </span>
        }
        right={<span className="hidden sm:inline">RowSQL local workspace</span>}
      />
    </div>
  );
}
