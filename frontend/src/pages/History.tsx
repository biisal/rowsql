import { Fragment, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PanelRight, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { listHistoryOptions } from "@/client/@tanstack/react-query.gen";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { CompactPagination, StatusBar } from "@/components/shell/StatusBar";
import { DockedInspector } from "@/components/shell/DockedInspector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import {
  formatEventTime,
  formatFullTimestamp,
  groupEventsByDay,
} from "@/lib/history";
import { parsePositivePage } from "@/lib/format";
import { cn } from "@/lib/utils";

export function History() {
  const [searchParams, setSearchParams] = useSearchParams();

  const currentPage = parsePositivePage(searchParams.get("page"));
  const [searchText, setSearchText] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );

  const {
    data: rawHistory,
    isLoading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery(listHistoryOptions({ query: { page: currentPage } }));

  const events = useMemo(
    () => (Array.isArray(rawHistory) ? rawHistory : []),
    [rawHistory],
  );

  const filteredEvents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (event) =>
        event.message.toLowerCase().includes(q) || String(event.id).includes(q),
    );
  }, [events, searchText]);

  const dayGroups = useMemo(
    () => groupEventsByDay(filteredEvents),
    [filteredEvents],
  );

  const selectedEvent = useMemo(() => {
    if (selectedId !== null) {
      const match = filteredEvents.find((event) => event.id === selectedId);
      if (match) return match;
    }
    return filteredEvents[0] ?? null;
  }, [filteredEvents, selectedId]);

  const goToPage = (page: number) => {
    const safePage = Math.max(1, page);
    setSearchParams({ page: String(safePage) });
  };

  useKeyboardShortcuts([
    {
      key: "i",
      mod: true,
      allowInEditable: true,
      handler: (event) => {
        event.preventDefault();
        setInspectorOpen((prev) => !prev);
      },
    },
    {
      key: "r",
      handler: () => {
        void refetch();
      },
    },
    {
      key: "Escape",
      handler: () => {
        if (inspectorOpen) setInspectorOpen(false);
      },
    },
  ]);

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div className="@container/workspace flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceToolbar
          left={
            <>
              <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
                History
              </h1>
              <span className="hidden text-[12px] leading-4 text-ink-3 tabular-nums @[520px]/workspace:inline">
                {filteredEvents.length} events
              </span>
            </>
          }
          right={
            <>
              <div className="relative hidden items-center @[640px]/workspace:flex">
                <Search
                  className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
                  strokeWidth={1.5}
                />
                <Input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Filter page"
                  aria-label="Filter history page"
                  className="w-[160px] pl-7"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void refetch()}
                title="Refresh (R)"
                aria-label="Refresh history"
              >
                <RefreshCw
                  className={
                    isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                  }
                  strokeWidth={1.5}
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setInspectorOpen((prev) => !prev)}
                data-active={inspectorOpen}
                title="Toggle inspector (Cmd+I)"
                aria-label="Toggle inspector"
              >
                <PanelRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            </>
          }
        />

        <div className="flex h-9 shrink-0 items-center border-b border-line bg-bar px-3 @[640px]/workspace:hidden">
          <div className="relative flex w-full items-center">
            <Search
              className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-3"
              strokeWidth={1.5}
            />
            <Input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Filter page"
              aria-label="Filter history page"
              className="pl-7"
            />
          </div>
        </div>

        <div className="macos-table-pad">
          <div className="macos-table-frame macos-zebra">
            <table className="w-full min-w-[440px] table-fixed border-separate border-spacing-0 text-[13px] leading-4">
              <thead>
                <tr>
                  <th className="sticky top-0 z-[4] h-8 w-[72px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] leading-4 font-semibold text-ink-2">
                    Time
                  </th>
                  <th className="sticky top-0 z-[4] h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] leading-4 font-semibold text-ink-2">
                    Message
                  </th>
                  <th className="sticky top-0 z-[4] h-8 w-[64px] border-b border-line-subtle bg-head px-3 text-right text-[12px] leading-4 font-semibold text-ink-2">
                    ID
                  </th>
                </tr>
              </thead>

              <tbody>
                {isLoading ? (
                  <>
                    <tr>
                      <td
                        colSpan={3}
                        className="sticky top-8 z-[3] h-8 border-b border-line bg-head px-3"
                      >
                        <Skeleton className="h-3 w-20" />
                      </td>
                    </tr>
                    {Array.from({ length: 8 }).map((_, index) => (
                      <tr
                        key={index}
                        className={cn(
                          "h-8",
                          index % 2 === 0
                            ? "[&>td]:bg-canvas"
                            : "[&>td]:bg-zebra",
                        )}
                      >
                        <td className="h-8 px-3">
                          <Skeleton className="h-3 w-10" />
                        </td>
                        <td className="h-8 px-3">
                          <Skeleton
                            className={cn(
                              "h-3",
                              ["w-3/4", "w-2/3", "w-4/5", "w-1/2"][index % 4],
                            )}
                          />
                        </td>
                        <td className="h-8 px-3 text-right">
                          <Skeleton className="ml-auto h-3 w-7" />
                        </td>
                      </tr>
                    ))}
                  </>
                ) : queryError ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="bg-canvas px-3 py-8 text-center text-[12px] text-destructive"
                    >
                      {queryError.detail || "Failed to load history."}
                    </td>
                  </tr>
                ) : dayGroups.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="bg-canvas px-3 py-10 text-center text-[12px] text-ink-3"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <span>No history events on this page.</span>
                        {currentPage > 1 && events.length === 0 && (
                          <Button
                            variant="secondary"
                            onClick={() => goToPage(currentPage - 1)}
                          >
                            Back to Page {currentPage - 1}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  dayGroups.map((group, groupIndex) => (
                    <Fragment key={group.label}>
                      <tr>
                        <td
                          colSpan={3}
                          className={cn(
                            "sticky top-8 z-[3] h-8 border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2",
                            groupIndex > 0 && "border-t border-t-line",
                          )}
                        >
                          {group.label}
                        </td>
                      </tr>
                      {group.events.map((event, rowIndex) => {
                        const isSelected = selectedEvent?.id === event.id;

                        return (
                          <tr
                            key={event.id}
                            onClick={() => {
                              setSelectedId(event.id);
                              setInspectorOpen(true);
                            }}
                            className={cn(
                              "h-8 cursor-pointer",
                              isSelected
                                ? "[&>td]:bg-row-selected [&>td]:text-row-selected-fg"
                                : rowIndex % 2 === 0
                                  ? "[&>td]:bg-canvas hover:[&>td]:bg-hover"
                                  : "[&>td]:bg-zebra hover:[&>td]:bg-hover",
                            )}
                          >
                            <td
                              title={formatFullTimestamp(event.time)}
                              className={cn(
                                "h-8 px-3 text-[12px] leading-4 tabular-nums",
                                isSelected
                                  ? "text-row-selected-muted"
                                  : "text-ink-3",
                              )}
                            >
                              {formatEventTime(event.time)}
                            </td>
                            <td
                              className={cn(
                                "h-8 truncate px-3 text-[13px] leading-4",
                                isSelected
                                  ? "text-row-selected-fg"
                                  : "text-ink",
                              )}
                            >
                              {event.message}
                            </td>
                            <td
                              className={cn(
                                "h-8 px-3 text-right text-[12px] leading-4 tabular-nums",
                                isSelected
                                  ? "text-row-selected-muted"
                                  : "text-ink-3",
                              )}
                            >
                              #{event.id}
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <StatusBar
          left={
            <span>
              Page {currentPage} · {filteredEvents.length} of {events.length}{" "}
              events shown
            </span>
          }
          right={
            <CompactPagination
              page={currentPage}
              hasPrevious={currentPage > 1}
              hasNext={events.length > 0}
              onPageChange={goToPage}
            />
          }
        />
      </div>

      <DockedInspector
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        title={selectedEvent ? `Event #${selectedEvent.id}` : "Event"}
        footer={
          selectedEvent ? (
            <Button
              variant="secondary"
              onClick={() => void copyMessage(selectedEvent.message)}
            >
              Copy Message
            </Button>
          ) : (
            <span className="text-[12px] text-ink-3">Select an event</span>
          )
        }
      >
        {selectedEvent ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex min-h-5 items-baseline gap-3">
                <span className="w-20 shrink-0 text-[12px] text-ink-3">
                  Event ID
                </span>
                <span className="flex-1 text-[12px] text-ink tabular-nums">
                  #{selectedEvent.id}
                </span>
              </div>
              <div className="flex min-h-5 items-baseline gap-3">
                <span className="w-20 shrink-0 text-[12px] text-ink-3">
                  Timestamp
                </span>
                <span className="flex-1 text-[12px] text-ink tabular-nums">
                  {formatFullTimestamp(selectedEvent.time)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-ink-2">
                Message
              </span>
              <div className="rounded-[6px] bg-field p-2.5 text-[13px] leading-5 break-words whitespace-pre-wrap text-ink">
                {selectedEvent.message}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-[12px] text-ink-3">
            Select a history event to inspect its details.
          </div>
        )}
      </DockedInspector>
    </div>
  );
}
