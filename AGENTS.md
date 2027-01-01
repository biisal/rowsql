# RowSQL Agent Guidelines

Strict rules, visual standards, architecture boundaries, and workflow discipline for working on RowSQL. Follow these on every change.

## 1. Engineering Mindset

- Build to senior craft standards: calm, clean, standard, data-dense UX rather than generic AI-generated templates.
- Fix root structural or layout problems instead of layering patches onto a flawed layout.
- Choose the cleanest, simplest, most efficient solution. Prefer native platform, browser, and language primitives over extra dependencies or abstractions.
- Keep every change UX-first: legibility, contrast, density, responsiveness, and tactile consistency matter on every screen.
- Communicate concisely and directly. No filler, buzzwords, or extra options the user did not ask for.

## 2. UI & Visual Strictness (Anti-Slop)

- **Aesthetic:** solid macOS native desktop feel in RowSQL's monochrome theme (light and dark). Never use "liquid glass", neon or purple gradients, decorative KPI card grids, or noisy badges.
- **Radius discipline:** stay on a tight, restrained scale (`4px` / `6px` / `8px`). Never use excessive roundness, pill buttons, or puffy cards.
- **Zero visual slop:**
  - Never add decorative status dots or parsed verb/status badges to log or list rows.
  - Never add left accent stripes to navigation or sidebar items; indicate active state with clean solid tonal fill.
  - Never repeat identical decorative icons next to every item in a list or sidebar.
- **Spacing, alignment & breathing room:** keep padding and bar heights consistent and aligned across sibling panes. Never cram tables or content containers edge-to-edge without container padding.
- **Typography & sizing:** use native system font stacks only (no external web fonts). Keep normal body text legible (medium weight `500`), use `tabular-nums` for numbers, timestamps, and counts, and keep interactive controls at comfortable desktop sizing (`28px` / `h-7`) rather than cramped miniature controls.
- **Inputs & loading states:**
  - Keep inputs clean and borderless (tonal fill shift on hover/focus, with no harsh borders or focus outlines on active inputs).
  - Loading skeletons must match the real layout and row rhythm of the view they replace; never drop in mismatched boxes or generic spinners.
- **Responsiveness:** every view must work cleanly across mobile and desktop widths with zero horizontal overflow, clipped controls, or colliding headers. Use container queries, `min-w-0` with `truncate`, `shrink-0`, and overlays or drawers on small viewports.

## 3. Frontend Code Strictness

- **Tailwind CSS v4 tokens only:** register all semantic colors, surfaces, borders, inks, shadows, and radii in `@theme inline` (`frontend/src/index.css`) with light (`:root`) and dark (`.dark`) pairs. **Never** write arbitrary CSS-variable utilities (`text-[var(--...)]`, `bg-[var(--...)]`, `border-[var(--...)]`) and never hardcode raw colors that can lose contrast or turn invisible in either theme.
- **Reuse shared UI primitives:** always use existing components under `frontend/src/components/ui/`, `frontend/src/components/shell/`, and `frontend/src/components/data/`. Never write ad-hoc raw `<button>` or `<input>` markup for standard UI controls.
- **Follow standard framework patterns cleanly:** do not add manual inline scripts to `frontend/index.html` or brittle workarounds when React, Vite, or library patterns solve the problem cleanly. Keep UI controls minimal; do not add extra menu modes when a single action suffices.
- **Event-driven state, never polling:** do not use `setInterval` when browser or DOM events apply. Persist only lightweight UI state in browser storage (prefixed with `rowsql-`); keep large or volatile server data in memory. Always validate, wrap storage access in `try/catch`, and avoid write-back loops on cross-tab sync.
- **React Compiler & lint rules (`frontend/eslint.config.js`):**
  - Never call `setState` synchronously inside `useEffect`.
  - Never read or write `ref.current` during render.
  - Keep state updater functions pure.
  - Zero unused imports (`unused-imports/no-unused-imports: error`).
- **Package manager:** always use `pnpm` in `frontend/`. Never hand-edit generated files (`frontend/openapi.json`, `frontend/src/client/**`).

## 4. Backend & Architecture Boundaries

- **Backend is the single source of truth for SQL, DDL, and dialect behavior.** Never approximate or duplicate dialect-specific SQL generation on the frontend. When the frontend needs generated SQL or previews, expose a backend endpoint sharing the exact same builder path as execution.
- **Never parse free-form backend strings on the frontend.** Do not regex-parse backend messages to extract verbs, table names, or metadata; that silently turns into dead or broken code when backend wording changes. When the frontend needs structured metadata, add typed fields to the backend API contract.
- **Go strictness (`.golangci.yml`, Go 1.26+):**
  - Enforce `120`-character max line length in non-test files (`lll`) and format with `gofmt` and `golines`.
  - Satisfy all enabled linters: `bodyclose`, `errorlint`, `gocritic`, `lll`, `nilerr`, `noctx`, `rowserrcheck`.
  - Isolate SQL dialect differences in `internal/database/queries/`.

## 5. Repository Structure (Where Code Belongs)

Keep strict layer separation. Do not bypass layers or mix responsibilities:

- `cmd/`: entrypoints only (`server` binary, `schema` OpenAPI generator).
- `configs/`: config loading, defaults, and CLI prompts.
- `internal/command/`: Cobra CLI flags and subcommands.
- `internal/server/`: HTTP server bootstrap, listener, shutdown, browser launch, updater.
- `internal/router/`: Huma v2 route registration, HTTP handlers, middleware, HTTP tests.
- `internal/service/`: application/domain service layer.
- `internal/database/`: dialect query builders (`queries/`), repositories (`repo/`), models, row keys, error mapping.
- `frontend/src/`: `pages/` (route views), `components/ui/` (primitives), `components/shell/` (layout chrome), `components/data/` (grids and code blocks), `components/layout/` (app shell), `hooks/`, `lib/` (pure utilities and storage).

## 6. Pre-Ship Audit, Verification & Git Discipline

- **Audit before shipping:** inspect every changed and related file for dead files, unused code, redundant helpers, and illogical branches. Simplify cleanly without changing behavior.
- **Prove every change works** before reporting completion:
  - Go: `go test ./...` and `golangci-lint run`
  - Frontend (`frontend/`): `pnpm run lint`, `pnpm run format:check`, and `pnpm run build`
- **Git & PR hygiene:**
  - Commit logically step by step on feature branches (no messy catch-all commits).
  - Split independent backend and frontend work into separate branches and PRs.
  - Never modify, stage, or revert unrelated user changes in the working tree.
