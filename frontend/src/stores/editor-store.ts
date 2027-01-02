import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createDebouncedStorage } from "@/lib/safe-storage";

export const DEFAULT_SQL = "-- Write a SQL query and press Cmd+Enter\n";

const EDITOR_STORAGE_KEY = "rowsql-editor-tabs";
const MAX_LOADED_TABS = 50;
const QUERY_ID_PATTERN = /^query-(\d+)$/;

export interface QueryTab {
  id: string;
  title: string;
  sql: string;
}

export interface EditorTabsState {
  tabs: QueryTab[];
  activeTabId: string;
  nextTabNum: number;
}

export const DEFAULT_WORKSPACE_STATE: EditorTabsState = Object.freeze({
  tabs: Object.freeze([
    Object.freeze({
      id: "query-1",
      title: "query_1.sql",
      sql: DEFAULT_SQL,
    }),
  ]) as unknown as QueryTab[],
  activeTabId: "query-1",
  nextTabNum: 2,
});

function sanitizeWorkspaceState(
  raw: unknown,
  currentActiveTabId?: string,
): EditorTabsState {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("tabs" in raw) ||
    !Array.isArray(raw.tabs)
  ) {
    return DEFAULT_WORKSPACE_STATE;
  }

  const seenIds = new Set<string>();
  const tabs: QueryTab[] = [];
  for (const item of raw.tabs) {
    if (tabs.length >= MAX_LOADED_TABS) break;
    if (typeof item !== "object" || item === null) continue;

    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id !== "string" ||
      candidate.id.trim().length === 0 ||
      typeof candidate.title !== "string" ||
      candidate.title.trim().length === 0 ||
      typeof candidate.sql !== "string"
    ) {
      continue;
    }

    if (seenIds.has(candidate.id)) continue;
    seenIds.add(candidate.id);
    tabs.push({
      id: candidate.id,
      title: candidate.title,
      sql: candidate.sql,
    });
  }

  if (tabs.length === 0) return DEFAULT_WORKSPACE_STATE;

  const candidateActiveId =
    currentActiveTabId && seenIds.has(currentActiveTabId)
      ? currentActiveTabId
      : "activeTabId" in raw && typeof raw.activeTabId === "string"
        ? raw.activeTabId
        : "";
  const activeTabId = seenIds.has(candidateActiveId)
    ? candidateActiveId
    : tabs[0].id;

  let maxIdNum = 0;
  for (const tab of tabs) {
    const match = QUERY_ID_PATTERN.exec(tab.id);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isInteger(num) && num > maxIdNum) {
        maxIdNum = num;
      }
    }
  }

  const storedNext =
    "nextTabNum" in raw &&
    typeof raw.nextTabNum === "number" &&
    Number.isInteger(raw.nextTabNum)
      ? raw.nextTabNum
      : 0;
  const nextTabNum = Math.max(storedNext, maxIdNum + 1, 2);

  return { tabs, activeTabId, nextTabNum };
}

function sanitizeWorkspaces(
  raw: unknown,
  current: Record<string, EditorTabsState>,
): Record<string, EditorTabsState> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return current;
  }

  const result: Record<string, EditorTabsState> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!key) continue;
    result[key] = sanitizeWorkspaceState(value, current[key]?.activeTabId);
  }
  return result;
}

function mergeIncomingSql(
  state: EditorTabsState,
  incomingSql: string,
): EditorTabsState {
  const trimmed = incomingSql.trim();
  if (!trimmed) return state;

  const existing = state.tabs.find((tab) => tab.sql.trim() === trimmed);
  if (existing) {
    return existing.id === state.activeTabId
      ? state
      : { ...state, activeTabId: existing.id };
  }

  if (state.tabs.length === 1 && state.tabs[0].sql === DEFAULT_SQL) {
    const onlyTab = state.tabs[0];
    return {
      ...state,
      tabs: [{ ...onlyTab, sql: incomingSql }],
      activeTabId: onlyTab.id,
    };
  }

  const nextTab: QueryTab = {
    id: `query-${state.nextTabNum}`,
    title: `query_${state.nextTabNum}.sql`,
    sql: incomingSql,
  };
  return {
    tabs: [...state.tabs, nextTab],
    activeTabId: nextTab.id,
    nextTabNum: state.nextTabNum + 1,
  };
}

const editorStorage = createDebouncedStorage(300);

interface EditorStore {
  workspaces: Record<string, EditorTabsState>;
  updateActiveSql: (workspaceKey: string, sql: string) => void;
  selectTab: (workspaceKey: string, tabId: string) => void;
  addTab: (workspaceKey: string) => void;
  closeTab: (workspaceKey: string, tabId: string) => void;
  openIncomingSql: (workspaceKey: string, incomingSql: string) => void;
}

export const useEditorStore = create<EditorStore>()(
  persist(
    (set) => ({
      workspaces: {},
      updateActiveSql: (workspaceKey, sql) =>
        set((state) => {
          const workspace =
            state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE;
          const active = workspace.tabs.find(
            (tab) => tab.id === workspace.activeTabId,
          );
          if (!active || active.sql === sql) return state;
          return {
            workspaces: {
              ...state.workspaces,
              [workspaceKey]: {
                ...workspace,
                tabs: workspace.tabs.map((tab) =>
                  tab.id === workspace.activeTabId ? { ...tab, sql } : tab,
                ),
              },
            },
          };
        }),
      selectTab: (workspaceKey, tabId) =>
        set((state) => {
          const workspace =
            state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE;
          if (workspace.activeTabId === tabId) return state;
          return {
            workspaces: {
              ...state.workspaces,
              [workspaceKey]: { ...workspace, activeTabId: tabId },
            },
          };
        }),
      addTab: (workspaceKey) =>
        set((state) => {
          const workspace =
            state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE;
          const num = workspace.nextTabNum;
          const nextTab: QueryTab = {
            id: `query-${num}`,
            title: `query_${num}.sql`,
            sql: "",
          };
          return {
            workspaces: {
              ...state.workspaces,
              [workspaceKey]: {
                tabs: [...workspace.tabs, nextTab],
                activeTabId: nextTab.id,
                nextTabNum: num + 1,
              },
            },
          };
        }),
      closeTab: (workspaceKey, tabId) =>
        set((state) => {
          const workspace =
            state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE;
          if (workspace.tabs.length <= 1) return state;
          const index = workspace.tabs.findIndex((tab) => tab.id === tabId);
          if (index === -1) return state;
          const nextTabs = workspace.tabs.filter((tab) => tab.id !== tabId);
          const nextActiveTabId =
            workspace.activeTabId === tabId
              ? nextTabs[Math.max(0, index - 1)].id
              : workspace.activeTabId;
          return {
            workspaces: {
              ...state.workspaces,
              [workspaceKey]: {
                ...workspace,
                tabs: nextTabs,
                activeTabId: nextActiveTabId,
              },
            },
          };
        }),
      openIncomingSql: (workspaceKey, incomingSql) =>
        set((state) => {
          const workspace =
            state.workspaces[workspaceKey] ?? DEFAULT_WORKSPACE_STATE;
          const nextWorkspace = mergeIncomingSql(workspace, incomingSql);
          if (nextWorkspace === workspace) return state;
          return {
            workspaces: {
              ...state.workspaces,
              [workspaceKey]: nextWorkspace,
            },
          };
        }),
    }),
    {
      name: EDITOR_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => editorStorage.storage),
      partialize: (state) => ({ workspaces: state.workspaces }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        workspaces: sanitizeWorkspaces(
          (persistedState as { workspaces?: unknown } | null)?.workspaces,
          currentState.workspaces,
        ),
      }),
    },
  ),
);

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.storageArea !== window.localStorage) return;
    if (event.key !== null && event.key !== EDITOR_STORAGE_KEY) return;
    if (event.newValue === event.oldValue) return;

    editorStorage.cancelPending(EDITOR_STORAGE_KEY);
    editorStorage.setSuppressWrite(true);
    const result = useEditorStore.persist.rehydrate();
    if (result instanceof Promise) {
      void result.finally(() => editorStorage.setSuppressWrite(false));
    } else {
      editorStorage.setSuppressWrite(false);
    }
  });
}
