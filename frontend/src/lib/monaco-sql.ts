import type { BeforeMount } from "@monaco-editor/react";
import type * as monacoEditor from "monaco-editor";

const READONLY_PREFIX = /^(SELECT|WITH|EXPLAIN|SHOW|PRAGMA|DESCRIBE)\b/i;

export function isReadOnlyQuery(sql: string): boolean {
  const stripped = sql.replace(/^\s*(--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*/, "");
  return READONLY_PREFIX.test(stripped);
}

export const SQL_EDITOR_OPTIONS: monacoEditor.editor.IStandaloneEditorConstructionOptions =
  {
    automaticLayout: true,
    fontSize: 13,
    lineHeight: 20,
    fontFamily:
      '"Google Sans Code", ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace',
    fontLigatures: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    renderLineHighlight: "line",
    lineNumbersMinChars: 3,
    padding: { top: 12, bottom: 12 },
    overviewRulerLanes: 0,
  };

export const registerSqlEditorThemes: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("rowsql-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "7a3e9d" },
      { token: "keyword.sql", foreground: "7a3e9d" },
      { token: "predefined.sql", foreground: "2f5d8a" },
      { token: "string.sql", foreground: "8a4b08" },
      { token: "string", foreground: "8a4b08" },
      { token: "number", foreground: "1f6f5c" },
      { token: "comment", foreground: "767676" },
      { token: "operator.sql", foreground: "5c5c5c" },
    ],
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#171717",
      "editorLineNumber.foreground": "#9a9a9a",
      "editorLineNumber.activeForeground": "#171717",
      "editor.lineHighlightBackground": "#f6f6f6",
      "editor.selectionBackground": "#e4e4e4",
      "editorCursor.foreground": "#171717",
    },
  });

  monaco.editor.defineTheme("rowsql-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "c3a6e0" },
      { token: "keyword.sql", foreground: "c3a6e0" },
      { token: "predefined.sql", foreground: "8fb4d9" },
      { token: "string.sql", foreground: "d9b38c" },
      { token: "string", foreground: "d9b38c" },
      { token: "number", foreground: "8cc7b5" },
      { token: "comment", foreground: "808080" },
      { token: "operator.sql", foreground: "a3a3a3" },
    ],
    colors: {
      "editor.background": "#101012",
      "editor.foreground": "#f5f5f5",
      "editorLineNumber.foreground": "#636369",
      "editorLineNumber.activeForeground": "#f5f5f5",
      "editor.lineHighlightBackground": "#19191c",
      "editor.selectionBackground": "#2c2c31",
      "editorCursor.foreground": "#f5f5f5",
    },
  });
};
