import { cn } from "@/lib/utils";

const SQL_KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "ORDER",
  "BY",
  "GROUP",
  "HAVING",
  "ASC",
  "DESC",
  "LIMIT",
  "OFFSET",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "ALTER",
  "DROP",
  "TRUNCATE",
  "TABLE",
  "PRIMARY",
  "KEY",
  "AUTO_INCREMENT",
  "AUTOINCREMENT",
  "NOT",
  "NULL",
  "UNIQUE",
  "DEFAULT",
  "CURRENT_TIMESTAMP",
  "CURRENT_DATE",
  "CURRENT_TIME",
  "TRUE",
  "FALSE",
  "AS",
  "AND",
  "OR",
  "IS",
  "IN",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "ON",
  "WITH",
  "EXPLAIN",
  "SHOW",
  "PRAGMA",
  "DESCRIBE",
]);

function renderHighlightedLine(line: string) {
  if (line.trimStart().startsWith("--")) {
    return <span className="text-sql-comment">{line}</span>;
  }

  const parts: React.ReactNode[] = [];
  const tokenRegex =
    /('[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("'") || token.startsWith('"')) {
      parts.push(
        <span key={match.index} className="text-sql-str">
          {token}
        </span>,
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={match.index} className="text-sql-num">
          {token}
        </span>,
      );
    } else if (SQL_KEYWORDS.has(token.toUpperCase())) {
      parts.push(
        <span key={match.index} className="text-sql-kw">
          {token}
        </span>,
      );
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

export function SqlCodeBlock({
  sql,
  className,
}: {
  sql: string;
  className?: string;
}) {
  const lines = sql.split("\n");
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-md border border-border bg-background py-2 font-mono text-2xs leading-[18px]",
        className,
      )}
    >
      {lines.map((line, index) => (
        <div
          key={index}
          className="grid grid-cols-[28px_minmax(0,1fr)] break-words whitespace-pre-wrap"
        >
          <span className="pr-1.5 text-right text-muted-foreground/70 tabular-nums select-none">
            {index + 1}
          </span>
          <span className="px-2">{renderHighlightedLine(line)}</span>
        </div>
      ))}
    </div>
  );
}
