import { useMemo } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  Clock,
  Plus,
  Search,
  Settings as SettingsIcon,
  SquarePen,
  type LucideIcon,
} from "lucide-react";
import { Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { QuickSwitcher } from "@/components/shell/QuickSwitcher";
import { Connections } from "@/pages/Connections";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import {
  useConnectionActions,
  useConnections,
  useTables,
} from "@/hooks/useWorkspace";
import { useTheme } from "@/components/theme-provider";
import { useSidebarState, useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

const sidebarRow =
  "h-[30px] w-full min-w-0 justify-start gap-2.5 rounded-[8px] px-2.5 text-[13px] leading-4 font-medium text-ink no-underline [&_svg]:text-ink-2";
const sidebarRowActive =
  "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent";

function SidebarInner({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const setQuickSwitcherOpen = useUiStore(
    (state) => state.setQuickSwitcherOpen,
  );
  const { tables, tablesLoading } = useTables();
  const { connections, activeConnection } = useConnections();
  const { isSwitchingConnection, connectTo, disconnect } =
    useConnectionActions();

  const activeTableName = useMemo(() => {
    const match = location.pathname.match(/^\/tables\/([^/]+)/);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }, [location.pathname]);

  const navLink = (to: string, label: string, Icon: LucideIcon) => (
    <Button
      asChild
      variant="ghost"
      className={cn(sidebarRow, location.pathname === to && sidebarRowActive)}
    >
      <Link to={to} onClick={() => onNavigate?.()}>
        <Icon className="h-4 w-4" strokeWidth={1.5} />
        <span className="truncate">{label}</span>
      </Link>
    </Button>
  );

  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-2 pr-2 pl-[18px]">
        <Link
          to="/"
          onClick={() => onNavigate?.()}
          className="flex h-6 min-w-0 items-center gap-2 no-underline"
        >
          <img
            src="/logo-dark.png"
            alt=""
            className="h-6 w-6 shrink-0 object-contain"
          />
          <span className="truncate text-[13px] leading-4 font-semibold text-ink">
            RowSQL
          </span>
        </Link>
      </div>

      <div className="flex shrink-0 px-2 pb-2">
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

      <nav className="flex shrink-0 flex-col px-2" aria-label="Workspace">
        <div className="flex items-center gap-0.5">
          {navLink("/editor", "SQL Editor", SquarePen)}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              onNavigate?.();
              setQuickSwitcherOpen(true);
            }}
            title="Search (Cmd+K)"
            aria-label="Search"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
        {navLink("/history", "History", Clock)}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
        <div className="mt-5 mb-1 flex h-7 shrink-0 items-center justify-between pl-2.5 text-[12px] leading-4 text-ink-3">
          <span className="tabular-nums">Tables ({tables.length})</span>
          <Button
            asChild
            variant="ghost"
            size="icon"
            title="New table"
            aria-label="New table"
          >
            <Link to="/new-table" onClick={() => onNavigate?.()}>
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </Button>
        </div>

        {tablesLoading ? (
          ["w-24", "w-28", "w-20", "w-24"].map((width, index) => (
            <div key={index} className="flex h-[30px] items-center px-2.5">
              <Skeleton className={cn("h-3", width)} />
            </div>
          ))
        ) : tables.length === 0 ? (
          <div className="flex h-[30px] items-center px-2.5 text-[12px] text-ink-3">
            No tables yet
          </div>
        ) : (
          tables.map((table) => (
            <Button
              key={table.tableName}
              asChild
              variant="ghost"
              className={cn(
                sidebarRow,
                "shrink-0",
                activeTableName === table.tableName && sidebarRowActive,
              )}
            >
              <Link
                to={`/tables/${encodeURIComponent(table.tableName)}`}
                onClick={() => onNavigate?.()}
              >
                <span className="truncate">{table.tableName}</span>
              </Link>
            </Button>
          ))
        )}
      </div>

      <div className="flex shrink-0 flex-col p-2">
        {navLink("/settings", "Settings", SettingsIcon)}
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
  } = useSidebarState();
  const setQuickSwitcherOpen = useUiStore(
    (state) => state.setQuickSwitcherOpen,
  );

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
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-[min(264px,85vw)] bg-sidebar">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarInner onNavigate={closeMobileSidebar} />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      data-slot="sidebar"
      data-state={sidebarOpen ? "expanded" : "collapsed"}
      className={cn(
        "relative h-full shrink-0 overflow-hidden transition-[width] duration-200 ease-out motion-reduce:transition-none",
        sidebarOpen ? "w-[224px]" : "w-0",
      )}
    >
      <aside
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen}
        className={cn(
          "flex h-full w-[224px] flex-col overflow-hidden border-r border-line bg-sidebar transition-transform duration-200 ease-out motion-reduce:transition-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <SidebarInner />
      </aside>
    </div>
  );
}

function LoadingShell() {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      <aside className="hidden h-full w-[224px] shrink-0 flex-col border-r border-line bg-sidebar sm:flex">
        <div className="flex h-11 items-center px-[18px]">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="px-2 pb-2">
          <Skeleton className="h-7 w-full" />
        </div>
        <div className="flex flex-col gap-0.5 px-2">
          <Skeleton className="h-[30px] w-full" />
          <Skeleton className="h-[30px] w-4/5" />
          <Skeleton className="h-[30px] w-3/4" />
        </div>
        <div className="mt-6 flex flex-col gap-0.5 px-2">
          <Skeleton className="h-[30px] w-2/3" />
          <Skeleton className="h-[30px] w-1/2" />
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

export function Layout() {
  const { resolvedTheme } = useTheme();
  const { connectionStatus } = useConnections();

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
