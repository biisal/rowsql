import { create } from "zustand";
import type { RowSet } from "@/client";

export type InspectorMode = "closed" | "view" | "edit" | "insert";

export function getRowSelectionId(row: RowSet, index: number): string {
  return row.key || `row:${index}`;
}

interface RowInspectorState {
  tableName: string | null;
  selectedRowKey: string | null;
  inspectorMode: InspectorMode;
  openRowView: (tableName: string, rowKey: string) => void;
  openRowEdit: (tableName: string, rowKey: string) => void;
  openRowInsert: (tableName: string) => void;
  setInspectorMode: (tableName: string, mode: InspectorMode) => void;
  closeInspector: () => void;
  clearSelection: () => void;
  toggleInspector: (tableName: string, rows: RowSet[]) => void;
  selectPrevRow: (tableName: string, rows: RowSet[]) => void;
  selectNextRow: (tableName: string, rows: RowSet[]) => void;
}

export const useRowInspectorStore = create<RowInspectorState>()((set) => ({
  tableName: null,
  selectedRowKey: null,
  inspectorMode: "closed",
  openRowView: (tableName, rowKey) =>
    set({ tableName, selectedRowKey: rowKey, inspectorMode: "view" }),
  openRowEdit: (tableName, rowKey) =>
    set({ tableName, selectedRowKey: rowKey, inspectorMode: "edit" }),
  openRowInsert: (tableName) =>
    set((state) => ({
      tableName,
      selectedRowKey:
        state.tableName === tableName ? state.selectedRowKey : null,
      inspectorMode: "insert",
    })),
  setInspectorMode: (tableName, mode) =>
    set((state) => ({
      tableName,
      selectedRowKey:
        state.tableName === tableName ? state.selectedRowKey : null,
      inspectorMode: mode,
    })),
  closeInspector: () => set({ inspectorMode: "closed" }),
  clearSelection: () =>
    set({ tableName: null, selectedRowKey: null, inspectorMode: "closed" }),
  toggleInspector: (tableName, rows) =>
    set((state) => {
      const isSameTable = state.tableName === tableName;
      const mode = isSameTable ? state.inspectorMode : "closed";
      const currentKey = isSameTable ? state.selectedRowKey : null;

      if (mode !== "closed") {
        return { inspectorMode: "closed" };
      }
      if (
        currentKey &&
        rows.some((row, index) => getRowSelectionId(row, index) === currentKey)
      ) {
        return { tableName, selectedRowKey: currentKey, inspectorMode: "view" };
      }
      if (rows[0]) {
        return {
          tableName,
          selectedRowKey: getRowSelectionId(rows[0], 0),
          inspectorMode: "view",
        };
      }
      return { tableName, selectedRowKey: null, inspectorMode: "insert" };
    }),
  selectPrevRow: (tableName, rows) =>
    set((state) => {
      if (rows.length === 0) return state;
      const isSameTable = state.tableName === tableName;
      const currentIndex =
        isSameTable && state.selectedRowKey
          ? rows.findIndex(
              (row, index) =>
                getRowSelectionId(row, index) === state.selectedRowKey,
            )
          : -1;
      const nextIndex = currentIndex > 0 ? currentIndex - 1 : 0;
      const nextMode =
        isSameTable && state.inspectorMode === "edit"
          ? "view"
          : isSameTable
            ? state.inspectorMode
            : "view";
      return {
        tableName,
        selectedRowKey: getRowSelectionId(rows[nextIndex], nextIndex),
        inspectorMode: nextMode,
      };
    }),
  selectNextRow: (tableName, rows) =>
    set((state) => {
      if (rows.length === 0) return state;
      const isSameTable = state.tableName === tableName;
      const currentIndex =
        isSameTable && state.selectedRowKey
          ? rows.findIndex(
              (row, index) =>
                getRowSelectionId(row, index) === state.selectedRowKey,
            )
          : -1;
      const nextIndex =
        currentIndex >= 0 ? Math.min(currentIndex + 1, rows.length - 1) : 0;
      const nextMode =
        isSameTable && state.inspectorMode === "edit"
          ? "view"
          : isSameTable
            ? state.inspectorMode
            : "view";
      return {
        tableName,
        selectedRowKey: getRowSelectionId(rows[nextIndex], nextIndex),
        inspectorMode: nextMode,
      };
    }),
}));
