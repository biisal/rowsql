import type { ErrorModel } from "@/client";

export function extractApiError(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null) {
    const err = error as ErrorModel;
    const message = err.errors?.[0]?.message || err.detail || err.title;
    if (typeof message === "string" && message.trim().length > 0) {
      return message;
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
