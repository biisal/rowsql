export const ROWSQL_VERSION = "v0.2.2";
export const ROWSQL_GITHUB_URL = "https://github.com/biisal/rowsql";
export const ROWSQL_RELEASES_URL = "https://github.com/biisal/rowsql/releases";
export const ROWSQL_LICENSE_URL =
  "https://github.com/biisal/rowsql/blob/main/LICENSE";
export const ROWSQL_AUTHOR_X_URL = "https://x.com/biisal18";
export const ROWSQL_INSTALL_COMMAND =
  "curl -fsSL https://raw.githubusercontent.com/biisal/rowsql/main/install | bash";

export interface HeroShowcaseItem {
  id: string;
  label: string;
  src: string;
  alt: string;
}

export const HERO_SHOWCASE_ITEMS: readonly HeroShowcaseItem[] = [
  {
    id: "browser",
    label: "Table Browser",
    src: "/work/table-browser-dark.png",
    alt: "RowSQL table browser in dark mode showing sorted customer rows beside the docked row inspector with formatted JSON",
  },
  {
    id: "editor",
    label: "SQL Editor",
    src: "/work/sql-editor-dark.png",
    alt: "RowSQL multi-tab Monaco SQL editor in dark mode with revenue aggregation query and results grid",
  },
  {
    id: "designer",
    label: "Table Designer",
    src: "/work/table-designer-dark.png",
    alt: "RowSQL visual table designer creating a webhooks table with live backend-generated SQL DDL preview",
  },
  {
    id: "connections",
    label: "Connections",
    src: "/work/connections-light.png",
    alt: "RowSQL connections settings view in light mode listing SQLite, PostgreSQL, and MySQL connections",
  },
];

export interface NavLinkItem {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { href: "#features", label: "Features" },
  { href: "#themes", label: "Themes" },
  { href: "#install", label: "Install" },
  { href: "#faq", label: "FAQ" },
];

export interface EngineCardItem {
  id: string;
  name: string;
  description: string;
  href: string;
  lead?: boolean;
  icon: "binary" | "sqlite" | "postgres" | "mysql" | "shield";
}

export const ARCHITECTURE_CARDS: readonly EngineCardItem[] = [
  {
    id: "free-mit",
    name: "Free, open source, MIT",
    description:
      "You get every feature, and so does your whole team. No paywalled dark mode, no Pro tier for CSV exports, no accounts, and nobody sees an invoice.",
    href: ROWSQL_GITHUB_URL,
    lead: true,
    icon: "shield",
  },
  {
    id: "postgres",
    name: "PostgreSQL",
    description:
      "Browse schemas, sort tables, read pretty-printed JSON, and preview exact PostgreSQL DDL before creating a table.",
    href: "#install",
    icon: "postgres",
  },
  {
    id: "mysql",
    name: "MySQL",
    description:
      "Test connection strings before saving, pick a default startup database, and switch live without restarting.",
    href: "#install",
    icon: "mysql",
  },
  {
    id: "sqlite",
    name: "SQLite",
    description:
      "Point RowSQL at any local .db file and start browsing rows, editing fields, and running queries right away.",
    href: "#install",
    icon: "sqlite",
  },
  {
    id: "local-only",
    name: "Stays on your machine",
    description:
      "Listens on 127.0.0.1 with a fresh per-session token. Your credentials, rows, and query history never leave localhost.",
    href: "#faq",
    icon: "shield",
  },
];

export interface InstallTabItem {
  id: string;
  label: string;
  notePrefix: string;
  noteCode?: string;
  noteSuffix: string;
  commands: readonly string[];
}

export const INSTALL_TABS: readonly InstallTabItem[] = [
  {
    id: "quick",
    label: "macOS & Linux",
    notePrefix: "One line installs it on macOS and Linux into ",
    noteCode: "~/.rowsql/bin",
    noteSuffix: ". Paste it in your terminal, then run rowsql.",
    commands: [ROWSQL_INSTALL_COMMAND, "rowsql"],
  },
  {
    id: "source",
    label: "From Source",
    notePrefix: "Prefer building it yourself? Clone the repo and compile ",
    noteCode: "bin/rowsql",
    noteSuffix: " locally.",
    commands: [
      "git clone https://github.com/biisal/rowsql.git && cd rowsql",
      "make install && make build",
    ],
  },
  {
    id: "flags",
    label: "Port & Config",
    notePrefix: "Point RowSQL at any config file or port, or pass ",
    noteCode: "--dev",
    noteSuffix: " when you want debug logs locally.",
    commands: [
      "rowsql --config ~/.rowsql/config.json --port 8080",
      "rowsql --dev",
    ],
  },
];

export interface PlatformTileItem {
  name: string;
  href: string;
  icon: "sqlite" | "postgres" | "mysql" | "terminal" | "windows";
}

export const PLATFORM_TILES: readonly PlatformTileItem[] = [
  { name: "SQLite", href: "#architecture", icon: "sqlite" },
  { name: "PostgreSQL", href: "#architecture", icon: "postgres" },
  { name: "MySQL", href: "#architecture", icon: "mysql" },
  { name: "macOS & Linux", href: ROWSQL_RELEASES_URL, icon: "terminal" },
  { name: "Windows", href: ROWSQL_RELEASES_URL, icon: "windows" },
];

export interface SwitcherResultItem {
  name: string;
  meta: string;
  shortcut: string;
  icon: "table" | "code" | "history" | "settings";
}

export const SWITCHER_RESULTS: readonly SwitcherResultItem[] = [
  {
    name: "customers",
    meta: "28 rows · Acme SaaS",
    shortcut: "↵",
    icon: "table",
  },
  {
    name: "revenue_by_plan.sql",
    meta: "Open in SQL Editor",
    shortcut: "⌘↵",
    icon: "code",
  },
  {
    name: "Billing Replica",
    meta: "MySQL · Switch connection",
    shortcut: "⌘K",
    icon: "settings",
  },
];

export interface DdlCheckItem {
  id: string;
  note: string;
  status: "fail" | "warn";
}

export const DDL_CHECKS: readonly DdlCheckItem[] = [
  {
    id: "id",
    note: "integer NOT NULL PRIMARY KEY AUTOINCREMENT",
    status: "warn",
  },
  {
    id: "customer_id",
    note: "integer NOT NULL reference slot",
    status: "warn",
  },
  {
    id: "endpoint_url",
    note: "text UNIQUE NOT NULL constraint",
    status: "warn",
  },
  {
    id: "active",
    note: "boolean NOT NULL DEFAULT 1",
    status: "warn",
  },
  {
    id: "created_at",
    note: "datetime NOT NULL DEFAULT CURRENT_TIMESTAMP",
    status: "warn",
  },
];

export interface EditorKpiItem {
  label: string;
  value: string;
  delta: string;
}

export const EDITOR_KPIS: readonly EditorKpiItem[] = [
  { label: "Rows", value: "3", delta: "limit 1,000" },
  { label: "Columns", value: "4", delta: "plan, usd" },
  { label: "Time", value: "20.4ms", delta: "local" },
];

export interface ActivityBarItem {
  day: string;
  count: number;
}

export const ACTIVITY_BARS: readonly ActivityBarItem[] = [
  { day: "Mon", count: 42 },
  { day: "Tue", count: 53 },
  { day: "Wed", count: 38 },
  { day: "Thu", count: 64 },
  { day: "Fri", count: 59 },
  { day: "Sat", count: 81 },
  { day: "Sun", count: 47 },
];

export interface InspectorRowItem {
  id: string;
  name: string;
  detail: string;
  metric: string;
  active?: boolean;
}

export const INSPECTOR_ROWS: readonly InspectorRowItem[] = [
  {
    id: "01",
    name: "Northwind Logistics",
    detail: "enterprise · US",
    metric: "$4,800",
    active: true,
  },
  {
    id: "02",
    name: "Meridian Health",
    detail: "enterprise · US",
    metric: "$3,900",
  },
  {
    id: "03",
    name: "Helios Energy",
    detail: "enterprise · DE",
    metric: "$3,400",
  },
];

export interface ThemePairItem {
  id: "browser" | "editor";
  label: string;
  lightSrc: string;
  lightAlt: string;
  darkSrc: string;
  darkAlt: string;
  nextLabel: string;
}

export const THEME_PAIRS: Record<"browser" | "editor", ThemePairItem> = {
  browser: {
    id: "browser",
    label: "Table Browser",
    lightSrc: "/work/table-browser-light.png",
    lightAlt: "RowSQL table browser and row inspector in Light mode",
    darkSrc: "/work/table-browser-dark.png",
    darkAlt: "RowSQL table browser and row inspector in Dark mode",
    nextLabel: "View SQL Editor",
  },
  editor: {
    id: "editor",
    label: "SQL Editor",
    lightSrc: "/work/sql-editor-light.png",
    lightAlt: "RowSQL Monaco SQL editor and results grid in Light mode",
    darkSrc: "/work/sql-editor-dark.png",
    darkAlt: "RowSQL Monaco SQL editor and results grid in Dark mode",
    nextLabel: "View Table Browser",
  },
};

export interface WorkspaceStepItem {
  label: string;
  meta: string;
  swatches?: readonly string[];
}

export const WORKSPACE_STEPS: readonly WorkspaceStepItem[] = [
  { label: "Opened Acme SaaS", meta: "SQLite" },
  {
    label: "Switched to Dark mode",
    meta: "swatches",
    swatches: ["#161616", "#2e2e2e", "#5bb974", "#ededed"],
  },
  { label: "Loaded 5 tables", meta: "customers, orders" },
  { label: "Previewed CREATE TABLE SQL", meta: "webhooks" },
  { label: "Ran revenue_by_plan.sql", meta: "20.4 ms" },
  { label: "Saved entry to History", meta: "Today" },
];

export const WORKSPACE_TABLES: readonly string[] = [
  "customers",
  "invoices",
  "orders",
  "products",
  "subscriptions",
];

export const WORKSPACE_DIFF_FILES: ReadonlyArray<readonly [string, string]> = [
  ["schema/webhooks.sql", "+8"],
  ["queries/revenue_by_plan.sql", "+10"],
  ["config.json", "+4"],
];

export interface SqlDiffToken {
  kind: "k" | "s" | "n" | "p";
  text: string;
}

export const WORKSPACE_DDL_LINES: ReadonlyArray<readonly SqlDiffToken[]> = [
  [
    { kind: "k", text: "CREATE TABLE " },
    { kind: "s", text: '"webhooks"' },
    { kind: "p", text: " (" },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"id"' },
    { kind: "k", text: " integer PRIMARY KEY AUTOINCREMENT" },
    { kind: "p", text: "," },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"customer_id"' },
    { kind: "k", text: " integer NOT NULL" },
    { kind: "p", text: "," },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"endpoint_url"' },
    { kind: "k", text: " text UNIQUE NOT NULL" },
    { kind: "p", text: "," },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"events"' },
    { kind: "k", text: " json NOT NULL" },
    { kind: "p", text: "," },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"active"' },
    { kind: "k", text: " boolean NOT NULL DEFAULT " },
    { kind: "n", text: "1" },
    { kind: "p", text: "," },
  ],
  [
    { kind: "p", text: "  " },
    { kind: "s", text: '"created_at"' },
    { kind: "k", text: " datetime DEFAULT CURRENT_TIMESTAMP" },
  ],
  [{ kind: "p", text: ");" }],
];

export const WORKSPACE_SCREENS: ReadonlyArray<{ src: string; alt: string }> = [
  {
    src: "/work/table-browser-dark.png",
    alt: "RowSQL table browser dark screenshot",
  },
  {
    src: "/work/sql-editor-dark.png",
    alt: "RowSQL SQL editor dark screenshot",
  },
  {
    src: "/work/table-designer-dark.png",
    alt: "RowSQL table designer dark screenshot",
  },
];

export interface FaqItem {
  question: string;
  answer: string;
  code?: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "What’s the catch?",
    answer:
      "There isn’t one. RowSQL is free and open source under MIT. Every feature works out of the box with no paid tier, no login wall, and no tracking.",
  },
  {
    question: "Who sees my data?",
    answer:
      "Only you. RowSQL runs locally on 127.0.0.1 with a fresh per-session token. Your connections, rows, and SQL queries never touch a third-party server.",
  },
  {
    question: "Will it run on my machine?",
    answer:
      "Yes. Prebuilt downloads ship for macOS, Linux, and Windows on GitHub Releases, and the UI opens straight in the browser you already use.",
  },
  {
    question: "Which databases work today?",
    answer:
      "PostgreSQL, MySQL, and SQLite. Add connections in Settings, test a connection string before saving, and switch live from the sidebar or Cmd/Ctrl+K.",
  },
  {
    question: "Can I see the SQL before creating a table?",
    answer:
      "Yes. The Table Designer renders the exact CREATE TABLE statement for your active database dialect as you edit columns. Copy the SQL or open it straight in the editor.",
  },
  {
    question: "Does it track what I changed?",
    answer:
      "Yes. The History page groups inserts, updates, deletes, DDL changes, and executed queries by day, complete with filters and a detail inspector.",
  },
  {
    question: "What if my config file breaks?",
    answer:
      "Saved connections live in ~/.rowsql/config.json by default. If the file is missing or invalid, RowSQL backs it up and helps you create a clean one right in Settings.",
  },
  {
    question: "How do I stay up to date?",
    answer:
      "Release builds check for updates automatically, or re-run the one-line install script whenever you want the latest release.",
  },
];

export interface ShortcutItem {
  keys: string;
  action: string;
}

export const KEYBOARD_SHORTCUTS: readonly ShortcutItem[] = [
  { keys: "⌘K", action: "Command palette" },
  { keys: "⌘B", action: "Toggle sidebar" },
  { keys: "⌘I", action: "Toggle inspector" },
  { keys: "⌘↵", action: "Run query or selection" },
  { keys: "⌘S", action: "Create table" },
  { keys: "N", action: "Insert new row" },
  { keys: "E", action: "Edit selected row" },
  { keys: "R", action: "Refresh view" },
  { keys: "Esc", action: "Close panel or filter" },
];

export interface TechPillarItem {
  title: string;
  badge: string;
  description: string;
  href: string;
  icon: "shield" | "layers";
}

export const TECH_PILLARS: readonly TechPillarItem[] = [
  {
    title: "Safe on live data",
    badge: "two-step delete · live DDL preview",
    description:
      "Deletes ask twice, the Table Designer shows exact dialect SQL before anything runs, and every edit or query lands in your day-grouped History log.",
    href: ROWSQL_GITHUB_URL,
    icon: "shield",
  },
  {
    title: "Everything included, zero nagging",
    badge: "$0 · MIT · no accounts",
    description:
      "Multi-tab SQL with table autocomplete, pretty JSON inspection, one-click CSV and JSON copy, light and dark themes, and live connection switching.",
    href: ROWSQL_GITHUB_URL,
    icon: "layers",
  },
];
