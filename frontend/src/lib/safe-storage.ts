import type { StateStorage } from "zustand/middleware";

interface SyncStateStorage extends StateStorage {
  getItem: (name: string) => string | null;
  setItem: (name: string, value: string) => void;
  removeItem: (name: string) => void;
}

export const safeLocalStorage: SyncStateStorage = {
  getItem(name: string): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem(name: string, value: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Ignore storage access errors (e.g. private browsing).
    }
  },
  removeItem(name: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore storage access errors (e.g. private browsing).
    }
  },
};

export function createDebouncedStorage(delayMs = 300): {
  storage: StateStorage;
  cancelPending: (name: string) => void;
  setSuppressWrite: (suppress: boolean) => void;
} {
  const pending = new Map<string, string>();
  const timers = new Map<string, number>();
  let suppressWrite = false;

  const clearTimer = (name: string) => {
    const timer = timers.get(name);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.delete(name);
    }
  };

  const flush = (name: string) => {
    clearTimer(name);
    if (!pending.has(name)) return;
    const value = pending.get(name);
    pending.delete(name);
    if (value !== undefined) {
      safeLocalStorage.setItem(name, value);
    }
  };

  const flushAll = () => {
    for (const name of Array.from(pending.keys())) {
      flush(name);
    }
  };

  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flushAll();
      }
    });
    window.addEventListener("pagehide", flushAll);
  }

  const storage: StateStorage = {
    getItem(name: string): string | null {
      if (pending.has(name)) {
        return pending.get(name) ?? null;
      }
      return safeLocalStorage.getItem(name);
    },
    setItem(name: string, value: string): void {
      if (suppressWrite) return;
      pending.set(name, value);
      clearTimer(name);
      if (typeof window === "undefined") {
        flush(name);
        return;
      }
      timers.set(
        name,
        window.setTimeout(() => flush(name), delayMs),
      );
    },
    removeItem(name: string): void {
      clearTimer(name);
      pending.delete(name);
      safeLocalStorage.removeItem(name);
    },
  };

  return {
    storage,
    cancelPending(name: string) {
      clearTimer(name);
      pending.delete(name);
    },
    setSuppressWrite(suppress: boolean) {
      suppressWrite = suppress;
    },
  };
}
