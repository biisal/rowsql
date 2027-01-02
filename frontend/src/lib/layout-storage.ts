import type { LayoutStorage } from "react-resizable-panels";

const LIBRARY_PREFIX = "react-resizable-panels:";

function toRowSqlKey(key: string): string {
  const suffix = key.startsWith(LIBRARY_PREFIX)
    ? key.slice(LIBRARY_PREFIX.length)
    : key;
  return suffix.startsWith("rowsql-") ? suffix : `rowsql-${suffix}`;
}

function isValidLayoutJson(raw: string): boolean {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return false;
  }
  const values = Object.values(parsed);
  if (values.length < 2) {
    return false;
  }
  return values.every(
    (value) =>
      typeof value === "number" &&
      Number.isFinite(value) &&
      value > 0 &&
      value <= 100,
  );
}

export const layoutStorage: LayoutStorage = {
  getItem(key: string): string | null {
    try {
      const raw = window.localStorage.getItem(toRowSqlKey(key));
      if (!raw) return null;
      return isValidLayoutJson(raw) ? raw : null;
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (!isValidLayoutJson(value)) return;
      window.localStorage.setItem(toRowSqlKey(key), value);
    } catch {
      // Ignore storage access errors (e.g. private browsing).
    }
  },
};
