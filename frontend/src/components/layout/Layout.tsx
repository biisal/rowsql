import { useMemo } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Clock,
  LayoutGrid,
  PanelLeftClose,
  Plus,
  Search,
  Settings as SettingsIcon,
  SquareTerminal,
} from "lucide-react";
import { Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ShellProvider, useShell } from "@/components/shell/ShellContext";
import { QuickSwitcher } from "@/components/shell/QuickSwitcher";
import { Connections } from "@/pages/Connections";
import { useTableSearch } from "@/hooks/useTableSearch";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

function SidebarInner({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    toggleSidebar,
    tables,
    tablesLoading,
    defaultSchema,
    connections,
    activeConnection,
    isSwitchingConnection,
    connectTo,
    disconnect,
  } = useShell();

  const { searchText, setSearchText, filteredTables, isSearching } =
    useTableSearch(tables);

  const activeTableName = useMemo(() => {
    const match = location.pathname.match(/^\/tables\/([^/]+)/);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }, [location.pathname]);

  const navItems = [
    {
      to: "/",
      label: "Overview",
      icon: LayoutGrid,
      active: location.pathname === "/",
    },
    {
      to: "/editor",
      label: "SQL Editor",
      icon: SquareTerminal,
      active: location.pathname === "/editor",
    },
    {
      to: "/history",
      label: "History",
      icon: Clock,
      active: location.pathname === "/history",
    },
    {
      to: "/settings",
      label: "Settings",
      icon: SettingsIcon,
      active: location.pathname === "/settings",
    },
  ];

  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-sidebar pr-2 pl-4">
        <Link
          to="/"
          onClick={() => onNavigate?.()}
          className="flex h-6 min-w-0 items-center gap-2 no-underline"
        >
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-logo p-[2px]">
            <img
              src="/logo.png"
              alt="RowSQL"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="truncate text-[13px] leading-4 font-semibold text-ink">
            RowSQL
          </span>
          {defaultSchema && (
            <span className="truncate text-[11px] leading-4 text-ink-3">
              {defaultSchema}
            </span>
          )}
        </Link>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              onNavigate?.();
              navigate("/new-table");
            }}
            title="New Table"
            aria-label="New Table"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            title="Hide sidebar (Cmd+B)"
            aria-label="Hide sidebar"
          >
            <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Button>
        </div>
      </div>

      <div className="flex h-9 shrink-0 items-center border-b border-line bg-sidebar px-2">
        <select
          aria-label="Active connection"
          className="macos-select w-full min-w-0 truncate"
          value={activeConnection?.id ?? ""}
          disabled={isSwitchingConnection}
          onChange={(event) => {
            const nextId = event.target.value;
            if (!nextId || nextId === activeConnection?.id) return;
            onNavigate?.();
            if (nextId === "__disconnect__") {
              void disconnect();
              return;
            }
            void connectTo(nextId);
          }}
        >
          {connections.map((conn) => (
            <option key={conn.id} value={conn.id}>
              {conn.name}
            </option>
          ))}
          <option value="__disconnect__">
            Disconnect / Manage Connections...
          </option>
        </select>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-2">
        <nav className="flex flex-col" aria-label="Workspace">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => onNavigate?.()}
                className={cn(
                  "mx-2 flex h-7 items-center gap-2 rounded-[6px] px-2 text-[13px] leading-4 no-underline transition-colors",
                  item.active
                    ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                    : "text-ink hover:bg-hover",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    item.active ? "text-sidebar-active-icon" : "text-ink-3",
                  )}
                  strokeWidth={1.4}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col">
          <div className="flex h-7 items-center justify-between pr-3 pl-4 text-[11px] leading-4 font-semibold text-ink-3">
            <span>Tables</span>
            <span className="font-medium tabular-nums">{tables.length}</span>
          </div>

          {tablesLoading ? (
            <div className="flex flex-col">
              {["w-24", "w-32", "w-20", "w-28"].map((widthClass, index) => (
                <div key={index} className="mx-2 flex h-7 items-center px-2">
                  <Skeleton className={cn("h-3", widthClass)} />
                </div>
              ))}
            </div>
          ) : filteredTables.length === 0 ? (
            <div className="px-4 py-2 text-[12px] text-ink-3">
              {isSearching
                ? `No tables match "${searchText.trim()}"`
                : "No tables yet"}
            </div>
          ) : (
            filteredTables.map((table) => {
              const isActive = activeTableName === table.tableName;
              return (
                <Link
                  key={table.tableName}
                  to={`/tables/${encodeURIComponent(table.tableName)}`}
                  onClick={() => onNavigate?.()}
                  className={cn(
                    "mx-2 flex h-7 items-center rounded-[6px] px-2 text-[13px] leading-4 no-underline transition-colors",
                    isActive
                      ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                      : "text-ink hover:bg-hover",
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {table.tableName}
                  </span>
                </Link>
              );
            })
          )}
        </div>
      </div>

      <div className="flex h-9 shrink-0 items-center border-t border-line bg-sidebar px-2">
        <div className="relative flex w-full items-center">
          <Search
            className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
            strokeWidth={1.5}
          />
          <Input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Filter tables"
            aria-label="Filter tables"
            className="pl-7"
          />
        </div>
      </div>
    </>
  );
}

function Sidebar() {
  const {
    isMobile,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar,
    closeMobileSidebar,
    setQuickSwitcherOpen,
  } = useShell();

  useKeyboardShortcuts([
    {
      key: "b",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        toggleSidebar();
      },
    },
    {
      key: "k",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        setQuickSwitcherOpen(true);
      },
    },
  ]);

  if (isMobile) {
    return (
      <DialogPrimitive.Root open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(264px,85vw)] flex-col overflow-hidden border-r border-line bg-sidebar shadow-lg outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              Navigation
            </DialogPrimitive.Title>
            <SidebarInner onNavigate={closeMobileSidebar} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  if (!sidebarOpen) return null;

  return (
    <aside className="flex h-full w-[224px] shrink-0 flex-col overflow-hidden border-r border-line bg-sidebar">
      <SidebarInner />
    </aside>
  );
}

function LoadingShell() {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      <aside className="hidden h-full w-[224px] shrink-0 flex-col border-r border-line bg-sidebar sm:flex">
        <div className="flex h-11 items-center border-b border-line px-4">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex h-9 items-center border-b border-line px-2">
          <Skeleton className="h-7 w-full" />
        </div>
        <div className="flex flex-col gap-2 p-2">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-7 w-3/4" />
        </div>
      </aside>
      <main className="flex h-full min-w-0 flex-1 flex-col bg-bar">
        <div className="flex h-11 items-center border-b border-line bg-bar px-3">
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex flex-1 flex-col gap-3 p-3">
          <Skeleton className="h-24 w-full rounded-[6px]" />
          <Skeleton className="h-48 w-full rounded-[6px]" />
        </div>
      </main>
    </div>
  );
}

function LayoutShell() {
  const { resolvedTheme } = useTheme();
  const { connectionStatus } = useShell();

  if (connectionStatus === "loading") {
    return (
      <>
        <LoadingShell />
        <Toaster theme={resolvedTheme} position="bottom-right" />
      </>
    );
  }

  if (connectionStatus === "disconnected") {
    return (
      <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
        <Connections />
        <Toaster theme={resolvedTheme} position="bottom-right" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      <Sidebar />
      <main className="flex h-full min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
      <QuickSwitcher />
      <Toaster theme={resolvedTheme} position="bottom-right" />
    </div>
  );
}

export function Layout() {
  return (
    <ShellProvider>
      <LayoutShell />
    </ShellProvider>
  );
}
