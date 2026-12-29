export const EDITOR_STORAGE_KEY = "rowsql-editor-tabs-v1";
const STORAGE_VERSION = 1;
const MAX_LOADED_TABS = 50;
const QUERY_ID_PATTERN = /^query-(\d+)$/;

export const DEFAULT_SQL = "-- Write a SQL query and press Cmd+Enter\n";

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

interface PersistedEditorTabs extends EditorTabsState {
  version: typeof STORAGE_VERSION;
}

export function createDefaultEditorState(): EditorTabsState {
  return {
    tabs: [
      {
        id: "query-1",
        title: "query_1.sql",
        sql: DEFAULT_SQL,
      },
    ],
    activeTabId: "query-1",
    nextTabNum: 2,
  };
}

export function parseEditorState(raw: string | null): EditorTabsState {
  try {
    if (!raw) return createDefaultEditorState();

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("version" in parsed) ||
      parsed.version !== STORAGE_VERSION ||
      !("tabs" in parsed) ||
      !Array.isArray(parsed.tabs)
    ) {
      return createDefaultEditorState();
    }

    const seenIds = new Set<string>();
    const tabs: QueryTab[] = [];
    for (const item of parsed.tabs) {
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

    if (tabs.length === 0) return createDefaultEditorState();

    const candidateActiveId =
      "activeTabId" in parsed && typeof parsed.activeTabId === "string"
        ? parsed.activeTabId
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
      "nextTabNum" in parsed &&
      typeof parsed.nextTabNum === "number" &&
      Number.isInteger(parsed.nextTabNum)
        ? parsed.nextTabNum
        : 0;
    const nextTabNum = Math.max(storedNext, maxIdNum + 1, 2);

    return { tabs, activeTabId, nextTabNum };
  } catch {
    return createDefaultEditorState();
  }
}

export function getEditorStorageKey(connectionId?: string | null): string {
  return connectionId
    ? `${EDITOR_STORAGE_KEY}:${connectionId}`
    : EDITOR_STORAGE_KEY;
}

export function loadEditorState(connectionId?: string | null): EditorTabsState {
  try {
    return parseEditorState(
      window.localStorage.getItem(getEditorStorageKey(connectionId)),
    );
  } catch {
    return createDefaultEditorState();
  }
}

export function areEditorStatesEqual(
  a: EditorTabsState,
  b: EditorTabsState,
): boolean {
  if (
    a.activeTabId !== b.activeTabId ||
    a.nextTabNum !== b.nextTabNum ||
    a.tabs.length !== b.tabs.length
  ) {
    return false;
  }

  for (let i = 0; i < a.tabs.length; i++) {
    const tabA = a.tabs[i];
    const tabB = b.tabs[i];
    if (
      tabA.id !== tabB.id ||
      tabA.title !== tabB.title ||
      tabA.sql !== tabB.sql
    ) {
      return false;
    }
  }

  return true;
}

export function reconcileRemoteEditorState(
  current: EditorTabsState,
  remote: EditorTabsState,
): EditorTabsState {
  const activeTabId = remote.tabs.some((tab) => tab.id === current.activeTabId)
    ? current.activeTabId
    : remote.activeTabId;
  const next: EditorTabsState = {
    tabs: remote.tabs,
    activeTabId,
    nextTabNum: remote.nextTabNum,
  };
  return areEditorStatesEqual(current, next) ? current : next;
}

export function saveEditorState(
  state: EditorTabsState,
  connectionId?: string | null,
): boolean {
  try {
    const payload: PersistedEditorTabs = {
      version: STORAGE_VERSION,
      tabs: state.tabs,
      activeTabId: state.activeTabId,
      nextTabNum: state.nextTabNum,
    };
    window.localStorage.setItem(
      getEditorStorageKey(connectionId),
      JSON.stringify(payload),
    );
    return true;
  } catch {
    return false;
  }
}

export function mergeIncomingSql(
  state: EditorTabsState,
  incomingSql?: string,
): EditorTabsState {
  const sql = incomingSql ?? "";
  const trimmed = sql.trim();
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
      tabs: [{ ...onlyTab, sql }],
      activeTabId: onlyTab.id,
    };
  }

  const nextTab: QueryTab = {
    id: `query-${state.nextTabNum}`,
    title: `query_${state.nextTabNum}.sql`,
    sql,
  };
  return {
    tabs: [...state.tabs, nextTab],
    activeTabId: nextTab.id,
    nextTabNum: state.nextTabNum + 1,
  };
}
