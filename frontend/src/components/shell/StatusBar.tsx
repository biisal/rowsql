import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";
import { cn } from "@/lib/utils";

interface StatusBarProps {
  left: ReactNode;
  right?: ReactNode;
  showThemeToggle?: boolean;
  className?: string;
}

export function StatusBar({
  left,
  right,
  showThemeToggle = true,
  className,
}: StatusBarProps) {
  return (
    <footer
      className={cn(
        "sticky bottom-0 z-10 flex h-9 shrink-0 items-center justify-between gap-2 border-t border-border bg-muted px-3 text-xs text-muted-foreground tabular-nums",
        className,
      )}
    >
      <div className="min-w-0 flex-1 truncate">{left}</div>
      <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
        {right}
        {showThemeToggle && <ModeToggle />}
      </div>
    </footer>
  );
}

interface CompactPaginationProps {
  page: number;
  totalPages?: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPageChange: (nextPage: number) => void;
}

export function CompactPagination({
  page,
  totalPages,
  hasPrevious,
  hasNext,
  onPageChange,
}: CompactPaginationProps) {
  return (
    <div className="inline-flex items-center gap-1">
      <Button
        variant="secondary"
        size="icon"
        disabled={!hasPrevious}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
      </Button>
      <span className="px-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        <span className="hidden sm:inline">Page </span>
        {page}
        {totalPages && totalPages > 0 ? (
          <>
            <span className="hidden sm:inline"> of </span>
            <span className="sm:hidden">/</span>
            {totalPages}
          </>
        ) : (
          ""
        )}
      </span>
      <Button
        variant="secondary"
        size="icon"
        disabled={!hasNext}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
      </Button>
    </div>
  );
}
