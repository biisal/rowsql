import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ConnectionSummary } from "@/client";
import {
  deleteConnectionMutation,
  listConnectionsQueryKey,
  updateConnectionMutation,
} from "@/client/@tanstack/react-query.gen";
import { formatDriverLabel } from "@/components/connections/ConnectionForm";
import { useShell } from "@/components/shell/ShellContext";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ConnectionListProps {
  connections: ConnectionSummary[];
  activeConnectionId?: string | null;
  onEdit: (conn: ConnectionSummary) => void;
  onConnect: (id: string) => void;
  onDisconnect?: () => void;
  isSwitching?: boolean;
  switchingId?: string | null;
}

export function ConnectionList({
  connections,
  activeConnectionId,
  onEdit,
  onConnect,
  onDisconnect,
  isSwitching = false,
  switchingId = null,
}: ConnectionListProps) {
  const queryClient = useQueryClient();
  const { clearDatabaseQueries } = useShell();
  const [pendingDelete, setPendingDelete] = useState<ConnectionSummary | null>(
    null,
  );
  const [defaultUpdatingId, setDefaultUpdatingId] = useState<string | null>(
    null,
  );

  const updateMutation = useMutation(updateConnectionMutation());
  const deleteMutation = useMutation(deleteConnectionMutation());

  const handleSetDefault = async (conn: ConnectionSummary) => {
    setDefaultUpdatingId(conn.id);
    try {
      await updateMutation.mutateAsync({
        path: { id: conn.id },
        body: {
          name: conn.name,
          dbString: conn.dbString,
          default: true,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: listConnectionsQueryKey(),
      });
      toast.success(`"${conn.name}" set as default`);
    } catch {
      // MutationCache handles error toast display.
    } finally {
      setDefaultUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    try {
      await deleteMutation.mutateAsync({ path: { id: target.id } });
      if (target.id === activeConnectionId) {
        clearDatabaseQueries();
      }
      await queryClient.invalidateQueries({
        queryKey: listConnectionsQueryKey(),
      });
      setPendingDelete(null);
      toast.success("Connection deleted");
    } catch {
      // MutationCache handles error toast display.
    }
  };

  return (
    <>
      <section className="overflow-hidden rounded-[6px] border border-line bg-canvas">
        <div className="flex h-8 items-center justify-between border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2">
          <span>Saved Connections</span>
          <span className="font-medium text-ink-3 tabular-nums">
            {connections.length}{" "}
            {connections.length === 1 ? "connection" : "connections"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0 text-[13px] leading-4">
            <thead>
              <tr>
                <th className="h-8 w-[190px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                  Name
                </th>
                <th className="h-8 w-[104px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                  Driver
                </th>
                <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                  Connection string
                </th>
                <th className="h-8 w-[228px] border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {connections.map((conn, index) => {
                const isActive = conn.id === activeConnectionId;
                const isConnecting = switchingId === conn.id;
                return (
                  <tr
                    key={conn.id}
                    className={cn(
                      "h-8",
                      index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                    )}
                  >
                    <td className="h-8 px-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-ink">{conn.name}</span>
                        {isActive && (
                          <span className="shrink-0 text-[11px] text-ink-3">
                            Active
                          </span>
                        )}
                        {conn.default && (
                          <span className="shrink-0 text-[11px] text-ink-3">
                            Default
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="h-8 truncate px-3 text-[12px] text-ink-2">
                      {formatDriverLabel(conn.driver)}
                    </td>
                    <td
                      title={conn.dbString}
                      className="h-8 truncate px-3 font-mono text-[12px] text-ink-2"
                    >
                      {conn.dbString}
                    </td>
                    <td className="h-8 px-3">
                      <div className="flex items-center gap-3">
                        {isActive ? (
                          onDisconnect ? (
                            <Button
                              variant="link"
                              disabled={isSwitching}
                              onClick={onDisconnect}
                            >
                              Disconnect
                            </Button>
                          ) : (
                            <span className="text-[12px] text-ink-3">
                              Connected
                            </span>
                          )
                        ) : (
                          <Button
                            variant="link"
                            disabled={isSwitching}
                            onClick={() => onConnect(conn.id)}
                          >
                            {isConnecting ? "Connecting..." : "Connect"}
                          </Button>
                        )}
                        {!conn.default && (
                          <Button
                            variant="link"
                            disabled={defaultUpdatingId === conn.id}
                            onClick={() => void handleSetDefault(conn)}
                          >
                            Set Default
                          </Button>
                        )}
                        <Button variant="link" onClick={() => onEdit(conn)}>
                          Edit
                        </Button>
                        <Button
                          variant="link"
                          className="text-destructive decoration-destructive/40 hover:decoration-destructive"
                          onClick={() => setPendingDelete(conn)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="border-line bg-elevated p-4">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[15px] leading-5 font-semibold text-ink">
              Delete connection?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-5 text-ink-2">
              {pendingDelete
                ? `Remove "${pendingDelete.name}" from config.json. Your database file or server data will not be deleted.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="secondary"
              disabled={deleteMutation.isPending}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => void handleConfirmDelete()}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
