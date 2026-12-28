import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  deleteTableMutation,
  listHistoryQueryKey,
  listRecentHistoryQueryKey,
  listTablesQueryKey,
} from "@/client/@tanstack/react-query.gen";

function normalizeQuery(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

export function DeleteAlert({ tableName }: { tableName: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [verificationQuery, setVerificationQuery] = useState("");
  const [open, setOpen] = useState(false);

  const expected = `DROP TABLE ${tableName}`;
  const matches = normalizeQuery(verificationQuery) === expected;

  const deleteMutation = useMutation({
    ...deleteTableMutation(),
    onSuccess: async () => {
      toast.success(`Dropped table ${tableName}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listTablesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: listHistoryQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: listRecentHistoryQueryKey(),
        }),
      ]);
      setOpen(false);
      navigate("/");
    },
  });

  function handleDelete(event: React.MouseEvent) {
    event.preventDefault();
    if (!matches) return;
    deleteMutation.mutate({
      body: {
        tableName,
        verificationQuery,
      },
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setVerificationQuery("");
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="destructive-outline" title="Drop Table">
          Drop<span className="hidden @[520px]/workspace:inline"> Table</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-[8px] border border-line-strong bg-elevated p-5 shadow-[0_12px_32px_rgba(0,0,0,0.28)] sm:max-w-[420px]">
        <AlertDialogHeader className="gap-2">
          <AlertDialogTitle className="text-[15px] leading-5 font-semibold text-ink">
            Drop table "{tableName}"?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-[13px] leading-5 text-ink-2">
            This permanently deletes the table and all rows. Type{" "}
            <code className="rounded-[4px] bg-head px-1 py-0.5 font-mono text-[12px] text-ink">
              DROP TABLE {tableName}
            </code>{" "}
            to confirm.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Input
          value={verificationQuery}
          onChange={(event) => setVerificationQuery(event.target.value)}
          placeholder={`DROP TABLE ${tableName}`}
          className="h-8 font-mono text-[12px]"
          autoFocus
        />

        <AlertDialogFooter className="gap-2">
          <AlertDialogPrimitive.Cancel asChild>
            <Button
              variant="secondary"
              size="md"
              disabled={deleteMutation.isPending}
              className="mt-0"
            >
              Cancel
            </Button>
          </AlertDialogPrimitive.Cancel>
          <AlertDialogPrimitive.Action asChild onClick={handleDelete}>
            <Button
              variant="destructive"
              size="md"
              disabled={deleteMutation.isPending || !matches}
            >
              {deleteMutation.isPending ? "Dropping..." : "Drop Table"}
            </Button>
          </AlertDialogPrimitive.Action>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
