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
import { useConnectionActions } from "@/hooks/useWorkspace";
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
  const { clearDatabaseQueries } = useConnectionActions();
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
      <section className="@container/connlist overflow-hidden rounded-[6px] border border-line bg-canvas">
        <div className="flex h-8 items-center justify-between border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2">
          <span>Saved Connections</span>
          <span className="font-medium text-ink-3 tabular-nums">
            {connections.length}{" "}
            {connections.length === 1 ? "connection" : "connections"}
          </span>
        </div>

        <ul className="m-0 list-none divide-y divide-line-subtle p-0">
          {connections.map((conn, index) => {
            const isActive = conn.id === activeConnectionId;
            const isConnecting = switchingId === conn.id;
            return (
              <li
                key={conn.id}
                className={cn(
                  "flex flex-col gap-2 px-3 py-2.5 transition-colors @[560px]/connlist:flex-row @[560px]/connlist:items-center @[560px]/connlist:justify-between @[560px]/connlist:gap-4",
                  index % 2 === 0
                    ? "bg-canvas hover:bg-hover"
                    : "bg-zebra hover:bg-hover",
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="truncate text-[13px] leading-4 font-semibold text-ink">
                      {conn.name}
                    </span>
                    <span className="shrink-0 text-[12px] leading-4 text-ink-3">
                      {formatDriverLabel(conn.driver)}
                    </span>
                    {isActive && (
                      <span className="shrink-0 text-[12px] leading-4 text-ink-2">
                        · Active
                      </span>
                    )}
                    {conn.default && (
                      <span className="shrink-0 text-[12px] leading-4 text-ink-3">
                        · Default
                      </span>
                    )}
                  </div>
                  <div
                    title={conn.dbString}
                    className="truncate font-mono text-[12px] leading-4 text-ink-2"
                  >
                    {conn.dbString}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {isActive ? (
                    onDisconnect ? (
                      <Button
                        variant="secondary"
                        disabled={isSwitching}
                        onClick={onDisconnect}
                      >
                        Disconnect
                      </Button>
                    ) : (
                      <span className="px-1.5 text-[12px] leading-4 text-ink-3">
                        Connected
                      </span>
                    )
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={isSwitching}
                      onClick={() => onConnect(conn.id)}
                    >
                      {isConnecting ? "Connecting..." : "Connect"}
                    </Button>
                  )}
                  {!conn.default && (
                    <Button
                      variant="ghost"
                      disabled={defaultUpdatingId === conn.id}
                      onClick={() => void handleSetDefault(conn)}
                    >
                      Set Default
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => onEdit(conn)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setPendingDelete(conn)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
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
