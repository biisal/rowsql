export function isJsonObjectOrArray(value: unknown): boolean {
  if (typeof value === "object" && value !== null) return true;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (
    !(trimmed.startsWith("{") && trimmed.endsWith("}")) &&
    !(trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    return false;
  }
  try {
    const parsed = JSON.parse(trimmed);
    return typeof parsed === "object" && parsed !== null;
  } catch {
    return false;
  }
}

export function formatPrettyIfJson(value: unknown): string {
  if (value === null) return "NULL";
  if (value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  if (typeof value === "string" && isJsonObjectOrArray(value)) {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return String(value);
}

export function formatInlineValue(value: unknown): string {
  if (value === null) return "NULL";
  if (value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function isNumericColumnType(dataType?: string): boolean {
  if (!dataType) return false;
  return /^(int|integer|bigint|smallint|tinyint|serial|bigserial|smallserial|numeric|decimal|real|float|double)/i.test(
    dataType,
  );
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(
  columns: string[],
  rows: (unknown[] | null)[],
): string {
  const header = columns.map(escapeCsvCell).join(",");
  const body = rows.map((row) =>
    columns.map((_, index) => escapeCsvCell(row?.[index])).join(","),
  );
  return [header, ...body].join("\n");
}

export function rowsToJson(
  columns: string[],
  rows: (unknown[] | null)[],
): string {
  const objects = rows.map((row) =>
    Object.fromEntries(
      columns.map((col, index) => [col, row?.[index] ?? null]),
    ),
  );
  return JSON.stringify(objects, null, 2);
}

export function parsePositivePage(raw: string | null): number {
  const parsed = Number.parseInt(raw || "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${BYTE_UNITS[unitIndex]}`;
}
