import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { ConnectionSummary } from "@/client";
import { ConnectionForm } from "@/components/connections/ConnectionForm";
import { ConnectionList } from "@/components/connections/ConnectionList";
import { StatusBar } from "@/components/shell/StatusBar";
import { useShell } from "@/components/shell/ShellContext";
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
    configPath,
    connectionsError,
    connectionsFetching,
    retryConnections,
    isResettingConfig,
    resetConfig,
    isSwitchingConnection,
    switchingConnectionId,
    connectTo,
  } = useShell();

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
      toast.success("Old config backed up and new config.json created");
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
    <div className="@container/workspace flex h-full w-full flex-col overflow-hidden bg-bar">
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-bar px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-logo p-[2px]">
            <img
              src="/logo.png"
              alt="RowSQL"
              className="h-full w-full object-contain"
            />
          </span>
          <h1 className="m-0 truncate text-[13px] leading-4 font-semibold text-ink">
            RowSQL
          </h1>
          <span className="truncate text-[12px] leading-4 text-ink-3">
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

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-6">
        <div className="mx-auto flex w-full max-w-[920px] flex-col gap-3">
          {configError && (
            <div
              role="alert"
              className="flex flex-col gap-2.5 rounded-[6px] border border-line-strong bg-canvas px-3 py-3"
            >
              <div className="flex flex-col gap-1">
                <p className="m-0 text-[13px] leading-4 font-semibold text-ink">
                  Invalid config.json
                </p>
                <p className="m-0 text-[12px] leading-4 break-words text-destructive">
                  {configError}
                </p>
                {configPath && (
                  <p className="m-0 font-mono text-[12px] leading-4 break-all text-ink-3">
                    File: {configPath}
                  </p>
                )}
                <p className="m-0 pt-0.5 text-[12px] leading-4 text-ink-2">
                  Back up the existing file with a timestamp and create a fresh
                  config.json, or fix the file and retry.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={isResettingConfig}
                  onClick={() => void handleResetConfig()}
                >
                  {isResettingConfig
                    ? "Backing up..."
                    : "Backup & Create New Config"}
                </Button>
                <Button
                  variant="secondary"
                  disabled={connectionsFetching || isResettingConfig}
                  onClick={retryConnections}
                >
                  {connectionsFetching ? "Retrying..." : "Retry"}
                </Button>
              </div>
            </div>
          )}

          {!configError && connectionsError && (
            <div
              role="alert"
              className="flex flex-wrap items-start justify-between gap-3 rounded-[6px] border border-line-strong bg-canvas px-3 py-2.5"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="m-0 text-[13px] leading-4 font-semibold text-ink">
                  Could not load connections
                </p>
                <p className="m-0 text-[12px] leading-4 break-words text-destructive">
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
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-line bg-canvas px-3 py-2.5"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="m-0 text-[13px] leading-4 font-semibold text-ink">
                  Created a new config.json.
                </p>
                {backupNotice.backupPath && (
                  <p className="m-0 font-mono text-[12px] leading-4 break-all text-ink-2">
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
              className="flex flex-wrap items-start justify-between gap-3 rounded-[6px] border border-line-strong bg-canvas px-3 py-2.5"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="m-0 text-[13px] leading-4 font-semibold text-ink">
                  Could not connect to &ldquo;{startupError.connectionName}
                  &rdquo;
                </p>
                <p className="m-0 text-[12px] leading-4 break-words text-destructive">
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
              ? "Invalid config.json"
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
