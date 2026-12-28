import {
  useEffect,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-mobile";
import { useShell } from "@/components/shell/ShellContext";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "rowsql-inspector-width";
const DEFAULT_WIDTH = 340;
const MIN_WIDTH = 280;
const MAX_WIDTH = 680;
const KEYBOARD_STEP = 16;

function clampWidth(value: number, maxWidth: number): number {
  return Math.round(Math.min(maxWidth, Math.max(MIN_WIDTH, value)));
}

function readStoredWidth(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw.trim() === "") {
      return DEFAULT_WIDTH;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return clampWidth(parsed, MAX_WIDTH);
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing).
  }
  return DEFAULT_WIDTH;
}

function writeStoredWidth(width: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(width));
  } catch {
    // Ignore storage access errors.
  }
}

interface DockedInspectorProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

function InspectorInner({
  onClose,
  title,
  subtitle,
  headerActions,
  footer,
  children,
}: Omit<DockedInspectorProps, "open">) {
  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-bar pr-2 pl-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[13px] leading-4 font-semibold text-ink">
            {title}
          </span>
          {subtitle && (
            <span className="truncate text-[12px] leading-4 text-ink-3">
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

      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-line bg-bar px-3">
        {footer}
      </div>
    </>
  );
}

export function DockedInspector({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  footer,
  children,
}: DockedInspectorProps) {
  const isOverlay = useMediaQuery("(max-width: 1023px)");
  const { sidebarOpen, isMobile } = useShell();
  const [width, setWidth] = useState<number>(() => readStoredWidth());
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1440,
  );
  const [dragStart, setDragStart] = useState<{
    startX: number;
    startWidth: number;
  } | null>(null);

  const sidebarWidth = sidebarOpen && !isMobile ? 224 : 0;
  const availableWidth = viewportWidth - sidebarWidth;
  const maxWidth = Math.max(
    MIN_WIDTH,
    Math.min(MAX_WIDTH, availableWidth - 440, Math.floor(availableWidth * 0.5)),
  );
  const clampedWidth = clampWidth(width, maxWidth);

  useEffect(() => {
    if (!open || isOverlay || !dragStart) return;

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    let latestWidth = dragStart.startWidth;

    const onPointerMove = (event: PointerEvent) => {
      latestWidth = clampWidth(
        dragStart.startWidth + (dragStart.startX - event.clientX),
        maxWidth,
      );
      setWidth(latestWidth);
    };

    const finish = () => {
      writeStoredWidth(latestWidth);
      setDragStart(null);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);

    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [open, isOverlay, dragStart, maxWidth]);

  useEffect(() => {
    const onResize = () => {
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setDragStart({ startX: event.clientX, startWidth: clampedWidth });
  };

  const handleReset = () => {
    const next = clampWidth(DEFAULT_WIDTH, maxWidth);
    setWidth(next);
    writeStoredWidth(next);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      const next = clampWidth(clampedWidth + KEYBOARD_STEP, maxWidth);
      setWidth(next);
      writeStoredWidth(next);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      const next = clampWidth(clampedWidth - KEYBOARD_STEP, maxWidth);
      setWidth(next);
      writeStoredWidth(next);
    } else if (event.key === "Home") {
      event.preventDefault();
      handleReset();
    }
  };

  if (!open) return null;

  if (isOverlay) {
    return (
      <DialogPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 right-0 z-50 flex w-[min(360px,100vw)] flex-col border-l border-line bg-canvas shadow-lg outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              Inspector
            </DialogPrimitive.Title>
            <InspectorInner
              onClose={onClose}
              title={title}
              subtitle={subtitle}
              headerActions={headerActions}
              footer={footer}
            >
              {children}
            </InspectorInner>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  return (
    <aside
      style={{ width: `${clampedWidth}px` }}
      className="relative flex h-full shrink-0 border-l border-line bg-canvas"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize inspector panel"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={maxWidth}
        aria-valuenow={clampedWidth}
        tabIndex={0}
        title="Drag to resize, double-click to reset"
        onPointerDown={handlePointerDown}
        onDoubleClick={handleReset}
        onKeyDown={handleKeyDown}
        className="group absolute inset-y-0 -left-[3px] z-20 flex w-[7px] cursor-col-resize touch-none items-stretch justify-center outline-none"
      >
        <span
          aria-hidden="true"
          className={cn(
            "w-[2px] transition-colors",
            dragStart
              ? "bg-line-strong"
              : "bg-transparent group-hover:bg-line-strong group-focus-visible:bg-focus",
          )}
        />
      </div>
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <InspectorInner
          onClose={onClose}
          title={title}
          subtitle={subtitle}
          headerActions={headerActions}
          footer={footer}
        >
          {children}
        </InspectorInner>
      </div>
    </aside>
  );
}
