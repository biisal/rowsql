import { Fragment, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { listRecentHistoryOptions } from "@/client/@tanstack/react-query.gen";
import { WorkspaceToolbar } from "@/components/shell/WorkspaceToolbar";
import { StatusBar } from "@/components/shell/StatusBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDriverLabel } from "@/components/connections/ConnectionForm";
import { useConnections, useTables } from "@/hooks/useWorkspace";
import {
  formatEventTime,
  formatFullTimestamp,
  groupEventsByDay,
} from "@/lib/history";
import { cn } from "@/lib/utils";

export function Home() {
  const navigate = useNavigate();
  const { tables, tablesLoading, defaultSchema } = useTables();
  const { activeConnection } = useConnections();
  const { data: recentRaw, isLoading: historyLoading } = useQuery(
    listRecentHistoryOptions(),
  );

  const recentEvents = useMemo(
    () => (Array.isArray(recentRaw) ? recentRaw.slice(0, 7) : []),
    [recentRaw],
  );

  const dayGroups = useMemo(
    () => groupEventsByDay(recentEvents),
    [recentEvents],
  );

  const origin =
    typeof window !== "undefined" ? window.location.host : "localhost";

  return (
    <div className="@container/workspace flex h-full w-full flex-col overflow-hidden">
      <WorkspaceToolbar
        left={
          <>
            <h1 className="m-0 text-[13px] leading-4 font-semibold text-ink">
              Overview
            </h1>
            {defaultSchema && (
              <span className="hidden text-[12px] leading-4 text-ink-3 sm:inline">
                {defaultSchema} schema
              </span>
            )}
          </>
        }
        right={
          <>
            <Button variant="secondary" onClick={() => navigate("/editor")}>
              SQL Editor
            </Button>
            <Button onClick={() => navigate("/new-table")}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>New Table</span>
            </Button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="grid grid-cols-[100px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 border-b border-line bg-canvas px-3 py-4 sm:grid-cols-[120px_minmax(0,1fr)]">
          <span className="text-right text-[12px] leading-4 text-ink-2">
            Connection
          </span>
          <span className="truncate text-[13px] leading-4 text-ink">
            {activeConnection?.name || "—"}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Driver
          </span>
          <span className="truncate text-[13px] leading-4 text-ink">
            {formatDriverLabel(activeConnection?.driver)}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Schema
          </span>
          <span className="truncate text-[13px] leading-4 text-ink">
            {defaultSchema || "Default"}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Tables
          </span>
          <span className="truncate text-[13px] leading-4 text-ink tabular-nums">
            {tablesLoading ? "Loading..." : tables.length}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Recent events
          </span>
          <span className="truncate text-[13px] leading-4 text-ink tabular-nums">
            {historyLoading
              ? "Loading..."
              : `${Array.isArray(recentRaw) ? recentRaw.length : 0} loaded (latest page)`}
          </span>

          <span className="text-right text-[12px] leading-4 text-ink-2">
            Server origin
          </span>
          <span className="truncate text-[13px] leading-4 text-ink tabular-nums">
            {origin}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-3 bg-bar p-3">
          <section className="overflow-hidden rounded-[6px] border border-line bg-canvas">
            <div className="flex h-8 items-center justify-between border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2">
              <span>Tables</span>
              <span className="font-medium text-ink-3 tabular-nums">
                {tables.length} {tables.length === 1 ? "table" : "tables"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] table-fixed border-separate border-spacing-0 text-[13px] leading-4">
                <thead>
                  <tr>
                    <th className="h-8 w-[200px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2 sm:w-[240px]">
                      Table
                    </th>
                    <th className="h-8 w-[120px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2 sm:w-[140px]">
                      Schema
                    </th>
                    <th className="h-8 border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tablesLoading ? (
                    Array.from({ length: 4 }).map((_, index) => (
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
                          <Skeleton
                            className={cn(
                              "h-3",
                              ["w-28", "w-24", "w-32", "w-20"][index % 4],
                            )}
                          />
                        </td>
                        <td className="h-8 px-3">
                          <Skeleton className="h-3 w-14" />
                        </td>
                        <td className="h-8 px-3">
                          <div className="flex items-center gap-3">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="h-3 w-14" />
                            <Skeleton className="h-3 w-10" />
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : tables.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="h-12 bg-canvas px-3 text-[12px] text-ink-3"
                      >
                        No tables yet.{" "}
                        <Link to="/new-table" className="macos-inline-link">
                          Create your first table
                        </Link>
                      </td>
                    </tr>
                  ) : (
                    tables.map((table, index) => (
                      <tr
                        key={table.tableName}
                        className={cn(
                          "h-8",
                          index % 2 === 0 ? "bg-canvas" : "bg-zebra",
                        )}
                      >
                        <td className="h-8 truncate px-3 text-ink">
                          {table.tableName}
                        </td>
                        <td className="h-8 truncate px-3 text-ink-2">
                          {table.tableSchema || "—"}
                        </td>
                        <td className="h-8 px-3">
                          <div className="flex items-center gap-3">
                            <Link
                              to={`/tables/${encodeURIComponent(table.tableName)}`}
                              className="macos-inline-link"
                            >
                              Browse Data
                            </Link>
                            <Link
                              to={`/tables/${encodeURIComponent(table.tableName)}?tab=structure`}
                              className="macos-inline-link"
                            >
                              Structure
                            </Link>
                            <Button
                              variant="link"
                              onClick={() =>
                                navigate("/editor", {
                                  state: {
                                    sql: `SELECT * FROM ${table.tableName} LIMIT 50;`,
                                  },
                                })
                              }
                            >
                              Query
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-[6px] border border-line bg-canvas">
            <div className="flex h-8 items-center justify-between border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2">
              <span>Recent Activity</span>
              <Link to="/history" className="macos-inline-link">
                Show All
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] table-fixed border-separate border-spacing-0 text-[13px] leading-4">
                <thead>
                  <tr>
                    <th className="h-8 w-[72px] border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                      Time
                    </th>
                    <th className="h-8 border-r border-b border-line-subtle bg-head px-3 text-left text-[12px] font-semibold text-ink-2">
                      Message
                    </th>
                    <th className="h-8 w-[64px] border-b border-line-subtle bg-head px-3 text-right text-[12px] font-semibold text-ink-2">
                      ID
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {historyLoading ? (
                    Array.from({ length: 5 }).map((_, index) => (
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
                              ["w-3/4", "w-2/3", "w-1/2"][index % 3],
                            )}
                          />
                        </td>
                        <td className="h-8 px-3 text-right">
                          <Skeleton className="ml-auto h-3 w-7" />
                        </td>
                      </tr>
                    ))
                  ) : dayGroups.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="h-12 bg-canvas px-3 text-[12px] text-ink-3"
                      >
                        No recent activity yet.
                      </td>
                    </tr>
                  ) : (
                    dayGroups.map((group, groupIndex) => (
                      <Fragment key={group.label}>
                        <tr>
                          <td
                            colSpan={3}
                            className={cn(
                              "h-8 border-b border-line bg-head px-3 text-[12px] leading-4 font-semibold text-ink-2",
                              groupIndex > 0 && "border-t border-t-line",
                            )}
                          >
                            {group.label}
                          </td>
                        </tr>
                        {group.events.map((event, rowIndex) => (
                          <tr
                            key={event.id}
                            onClick={() => navigate("/history")}
                            className={cn(
                              "h-8 cursor-pointer",
                              rowIndex % 2 === 0
                                ? "bg-canvas hover:bg-hover"
                                : "bg-zebra hover:bg-hover",
                            )}
                          >
                            <td
                              title={formatFullTimestamp(event.time)}
                              className="h-8 px-3 text-[12px] text-ink-3 tabular-nums"
                            >
                              {formatEventTime(event.time)}
                            </td>
                            <td className="h-8 truncate px-3 text-ink">
                              {event.message}
                            </td>
                            <td className="h-8 px-3 text-right text-[12px] text-ink-3 tabular-nums">
                              #{event.id}
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      <StatusBar
        left={
          <span>
            {tables.length} {tables.length === 1 ? "table" : "tables"}
            {defaultSchema ? ` · schema: ${defaultSchema}` : ""}
          </span>
        }
        right={<span className="hidden sm:inline">RowSQL local workspace</span>}
      />
    </div>
  );
}
