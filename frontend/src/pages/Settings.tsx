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
    <div className="@container/workspace flex h-full w-full flex-col overflow-hidden">
      <WorkspaceToolbar
        left={
          <>
            <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
              Settings
            </h1>
            <span className="hidden text-[12px] leading-4 text-ink-3 sm:inline">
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

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="grid grid-cols-[100px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 border-b border-line bg-canvas px-3 py-4 sm:grid-cols-[120px_minmax(0,1fr)]">
          <span className="text-right text-[12px] leading-4 text-ink-2">
            Active
          </span>
          <span className="truncate text-[13px] leading-4 text-ink">
            {activeConnection?.name || "—"}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Driver
          </span>
          <span className="truncate text-[13px] leading-4 text-ink">
            {formatDriverLabel(activeConnection?.driver)}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Config file
          </span>
          <span
            title={configPath || "~/.rowsql/config.json"}
            className="truncate font-mono text-[12px] leading-4 text-ink-2"
          >
            {configPath || "~/.rowsql/config.json"}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-3 bg-bar p-3">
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
