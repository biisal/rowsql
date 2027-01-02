import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useDefaultLayout } from "react-resizable-panels";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-mobile";
import { layoutStorage } from "@/lib/layout-storage";

const INSPECTOR_OVERLAY_QUERY = "(max-width: 1023px)";
const INSPECTOR_PANEL_IDS = ["workspace", "inspector"];

// eslint-disable-next-line react-refresh/only-export-components
export function isDesktopInspectorViewport(): boolean {
  return typeof window !== "undefined"
    ? !window.matchMedia(INSPECTOR_OVERLAY_QUERY).matches
    : true;
}

interface InspectorPanelProps {
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function InspectorPanel({
  onClose,
  title,
  subtitle,
  headerActions,
  footer,
  children,
}: InspectorPanelProps) {
  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-muted pr-2 pl-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-semibold">{title}</span>
          {subtitle && (
            <span className="truncate text-xs text-muted-foreground">
              {subtitle}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close inspector"
            title="Close inspector (Esc)"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>

      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-border bg-muted px-3">
        {footer}
      </div>
    </>
  );
}

interface WorkspaceSplitProps {
  inspectorOpen: boolean;
  onCloseInspector: () => void;
  inspector: ReactNode;
  children: ReactNode;
}

export function WorkspaceSplit({
  inspectorOpen,
  onCloseInspector,
  inspector,
  children,
}: WorkspaceSplitProps) {
  const isOverlay = useMediaQuery(INSPECTOR_OVERLAY_QUERY);
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: "rowsql-inspector",
    panelIds: INSPECTOR_PANEL_IDS,
    storage: layoutStorage,
  });

  if (isOverlay) {
    return (
      <div className="flex h-dvh w-full overflow-hidden">
        <div className="@container/workspace flex h-full w-full min-w-0 flex-col overflow-hidden">
          {children}
        </div>
        <Sheet
          open={inspectorOpen}
          onOpenChange={(next) => {
            if (!next) onCloseInspector();
          }}
        >
          <SheetContent side="right" className="w-[min(360px,100vw)]">
            <SheetTitle className="sr-only">Inspector</SheetTitle>
            {inspectorOpen ? inspector : null}
          </SheetContent>
        </Sheet>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-hidden">
      <ResizablePanelGroup
        orientation="horizontal"
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
      >
        <ResizablePanel
          id="workspace"
          minSize="50%"
          style={{ overflow: "hidden" }}
        >
          <div className="@container/workspace flex h-full w-full min-w-0 flex-col overflow-hidden">
            {children}
          </div>
        </ResizablePanel>

        {inspectorOpen && (
          <>
            <ResizableHandle
              aria-label="Resize inspector panel"
              title="Drag to resize, double-click to reset"
            />
            <ResizablePanel
              id="inspector"
              defaultSize="340px"
              minSize="280px"
              maxSize="680px"
              groupResizeBehavior="preserve-pixel-size"
              style={{ overflow: "hidden" }}
            >
              <aside className="flex h-full min-w-0 flex-col overflow-hidden bg-background">
                {inspector}
              </aside>
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
    </div>
  );
}
