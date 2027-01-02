import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { ConnectionSummary } from "@/client";
import { ConfigErrorCard } from "@/components/connections/ConfigErrorCard";
import {
  ConnectionForm,
  formatDriverLabel,
} from "@/components/connections/ConnectionForm";
import { ConnectionList } from "@/components/connections/ConnectionList";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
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

export function Settings() {
  const {
    connections,
    activeConnection,
    configError,
    configMissing,
    configPath,
    connectionsFetching,
    retryConnections,
  } = useConnections();
  const {
    isResettingConfig,
    resetConfig,
    isSwitchingConnection,
    switchingConnectionId,
    connectTo,
    disconnect,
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

  const dialogOpen = formMode !== "closed";
  const isEditing = formMode === "edit" && editingConnection !== null;

  return (
    <div className="@container/workspace flex min-h-dvh w-full min-w-0 flex-col">
      <WorkspaceToolbar
        left={
          <>
            <h1 className="m-0 font-semibold">Settings</h1>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Connections
            </span>
          </>
        }
        right={
          <Button onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Add Connection</span>
          </Button>
        }
      />

      <div className="grid grid-cols-[100px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 border-b border-border bg-background px-3 py-4 sm:grid-cols-[120px_minmax(0,1fr)]">
        <span className="text-right text-xs text-muted-foreground">Active</span>
        <span className="truncate">{activeConnection?.name || "—"}</span>

        <span className="text-right text-xs text-muted-foreground">Driver</span>
        <span className="truncate">
          {formatDriverLabel(activeConnection?.driver)}
        </span>

        <span className="text-right text-xs text-muted-foreground">
          Config file
        </span>
        <span
          title={configPath || "~/.rowsql/config.json"}
          className="truncate font-mono text-xs text-muted-foreground"
        >
          {configPath || "~/.rowsql/config.json"}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 bg-muted p-3">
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

        <ConnectionList
          connections={connections}
          activeConnectionId={activeConnection?.id ?? null}
          onEdit={openEdit}
          onConnect={(id) => void connectTo(id)}
          onDisconnect={() => void disconnect()}
          isSwitching={isSwitchingConnection}
          switchingId={switchingConnectionId}
        />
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
            {connections.length} saved{" "}
            {connections.length === 1 ? "connection" : "connections"}
            {activeConnection ? ` · Active: ${activeConnection.name}` : ""}
          </span>
        }
        right={<span className="hidden sm:inline">Connections settings</span>}
      />
    </div>
  );
}
