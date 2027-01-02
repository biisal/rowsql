import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Clock,
  Database,
  LayoutGrid,
  Plus,
  Search,
  Settings as SettingsIcon,
  SquareTerminal,
  Table2,
  Unplug,
} from "lucide-react";
import { formatDriverLabel } from "@/components/connections/ConnectionForm";
import {
  useConnectionActions,
  useConnections,
  useTables,
} from "@/hooks/useWorkspace";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

interface QuickItem {
  id: string;
  label: string;
  hint: string;
  to?: string;
  onSelect?: () => void;
  group: "Actions" | "Tables" | "Connections";
  icon:
    | "overview"
    | "editor"
    | "history"
    | "settings"
    | "new"
    | "table"
    | "connection"
    | "disconnect";
}

function renderIcon(kind: QuickItem["icon"]) {
  switch (kind) {
    case "overview":
      return <LayoutGrid className="h-4 w-4 shrink-0 text-ink-3" />;
    case "editor":
      return <SquareTerminal className="h-4 w-4 shrink-0 text-ink-3" />;
    case "history":
      return <Clock className="h-4 w-4 shrink-0 text-ink-3" />;
    case "settings":
      return <SettingsIcon className="h-4 w-4 shrink-0 text-ink-3" />;
    case "new":
      return <Plus className="h-4 w-4 shrink-0 text-ink-3" />;
    case "table":
      return <Table2 className="h-4 w-4 shrink-0 text-ink-3" />;
    case "connection":
      return <Database className="h-4 w-4 shrink-0 text-ink-3" />;
    case "disconnect":
      return <Unplug className="h-4 w-4 shrink-0 text-ink-3" />;
  }
}

function QuickSwitcherBody({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { tables } = useTables();
  const { connections, activeConnection } = useConnections();
  const { connectTo, disconnect } = useConnectionActions();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<QuickItem[]>(() => {
    const actions: QuickItem[] = [
      {
        id: "route-overview",
        label: "Overview",
        hint: "Workspace",
        to: "/",
        group: "Actions",
        icon: "overview",
      },
      {
        id: "route-editor",
        label: "SQL Editor",
        hint: "Query",
        to: "/editor",
        group: "Actions",
        icon: "editor",
      },
      {
        id: "route-history",
        label: "History",
        hint: "Audit log",
        to: "/history",
        group: "Actions",
        icon: "history",
      },
      {
        id: "route-settings",
        label: "Settings",
        hint: "Connections",
        to: "/settings",
        group: "Actions",
        icon: "settings",
      },
      {
        id: "route-new-table",
        label: "New Table",
        hint: "Create",
        to: "/new-table",
        group: "Actions",
        icon: "new",
      },
      {
        id: "action-disconnect",
        label: "Switch / Manage Connections",
        hint: "Disconnect",
        onSelect: () => void disconnect(),
        group: "Actions",
        icon: "disconnect",
      },
    ];
    const tableItems: QuickItem[] = tables.map((table) => ({
      id: `table-${table.tableName}`,
      label: table.tableName,
      hint: table.tableSchema || "Table",
      to: `/tables/${encodeURIComponent(table.tableName)}`,
      group: "Tables",
      icon: "table",
    }));
    const connectionItems: QuickItem[] = connections
      .filter((conn) => conn.id !== activeConnection?.id)
      .map((conn) => ({
        id: `conn-${conn.id}`,
        label: conn.name,
        hint: `Switch · ${formatDriverLabel(conn.driver)}`,
        onSelect: () => void connectTo(conn.id),
        group: "Connections",
        icon: "connection",
      }));

    const q = query.trim().toLowerCase();
    const all = [...tableItems, ...connectionItems, ...actions];
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q),
    );
  }, [activeConnection?.id, connectTo, connections, disconnect, query, tables]);

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  const selectItem = (item: QuickItem | undefined) => {
    if (!item) return;
    onClose();
    if (item.onSelect) {
      item.onSelect();
      return;
    }
    if (item.to) {
      navigate(item.to);
    }
  };

  return (
    <>
      <div className="flex h-10 items-center gap-2 border-b border-line px-3">
        <Search className="h-4 w-4 shrink-0 text-ink-3" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((prev) =>
                Math.min(prev + 1, Math.max(0, items.length - 1)),
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((prev) => Math.max(prev - 1, 0));
            } else if (event.key === "Enter") {
              event.preventDefault();
              selectItem(items[safeActiveIndex]);
            }
          }}
          placeholder="Jump to table or page"
          className="h-7 flex-1 border-0 bg-transparent text-[13px] leading-4 text-ink outline-none placeholder:text-ink-3"
        />
        <span className="text-[11px] text-ink-3">Esc</span>
      </div>

      <div className="max-h-[min(320px,60dvh)] overflow-y-auto p-1">
        {items.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-ink-3">
            No matches for "{query.trim()}"
          </div>
        ) : (
          items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => selectItem(item)}
              className={cn(
                "flex h-7 w-full items-center gap-2 rounded-[6px] border-0 px-2 text-left text-[13px] leading-4",
                idx === safeActiveIndex
                  ? "bg-row-selected text-row-selected-fg"
                  : "bg-transparent text-ink",
              )}
            >
              <span
                className={cn(
                  idx === safeActiveIndex && "[&_svg]:text-row-selected-fg",
                )}
              >
                {renderIcon(item.icon)}
              </span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span
                className={cn(
                  "text-[11px]",
                  idx === safeActiveIndex
                    ? "text-row-selected-muted"
                    : "text-ink-3",
                )}
              >
                {item.hint}
              </span>
            </button>
          ))
        )}
      </div>
    </>
  );
}

export function QuickSwitcher() {
  const quickSwitcherOpen = useUiStore((state) => state.quickSwitcherOpen);
  const setQuickSwitcherOpen = useUiStore(
    (state) => state.setQuickSwitcherOpen,
  );

  return (
    <DialogPrimitive.Root
      open={quickSwitcherOpen}
      onOpenChange={setQuickSwitcherOpen}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-[10%] left-1/2 z-50 w-[min(480px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[8px] border border-line-strong bg-elevated shadow-[0_12px_32px_rgba(0,0,0,0.28)] outline-none sm:top-[18%]"
        >
          <DialogPrimitive.Title className="sr-only">
            Quick open table or page
          </DialogPrimitive.Title>
          {quickSwitcherOpen && (
            <QuickSwitcherBody onClose={() => setQuickSwitcherOpen(false)} />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
