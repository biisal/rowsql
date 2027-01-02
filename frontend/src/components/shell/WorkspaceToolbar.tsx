import type { ReactNode } from "react";
import { PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebarState } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

interface WorkspaceToolbarProps {
  left: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function WorkspaceToolbar({
  left,
  center,
  right,
  className,
}: WorkspaceToolbarProps) {
  const { sidebarOpen, toggleSidebar } = useSidebarState();

  return (
    <header
      className={cn(
        center
          ? "sticky top-0 z-10 flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-border bg-muted px-3 py-1.5 @[640px]/workspace:h-11 @[640px]/workspace:flex-nowrap @[640px]/workspace:py-0 @[1080px]/workspace:grid @[1080px]/workspace:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          : "sticky top-0 z-10 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-muted px-3",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2",
          center && "@[1080px]/workspace:flex-initial",
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          title={sidebarOpen ? "Hide sidebar (Cmd+B)" : "Show sidebar (Cmd+B)"}
          aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
          aria-expanded={sidebarOpen}
          className="-ml-1 self-center"
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
        </Button>
        <div className="flex min-w-0 items-baseline gap-2">{left}</div>
      </div>

      {center && (
        <div className="order-last flex w-full shrink-0 items-center justify-center @[640px]/workspace:order-none @[640px]/workspace:w-auto">
          {center}
        </div>
      )}

      <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
        {right}
      </div>
    </header>
  );
}
