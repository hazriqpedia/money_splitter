# Money Splitter — Claude Context

A browser-only bill-splitting tool. No backend, no auth. Everything runs in React, persisted to `localStorage`.

## Design philosophy

**Minimal, dark, and modern.** The entire UI is built on a `#09090b` (zinc-950) background. Surfaces use `zinc-900` / `zinc-800`. Text hierarchy: `zinc-100` (primary) → `zinc-300` (secondary) → `zinc-500` (muted). Interactive elements use subtle hover states — no heavy shadows, no gradients, no color accents. The only "bright" element is the white `bg-zinc-100` primary action button. When in doubt: less is more.

This visual language is shared with its sibling app, `money_personal` (see Dev commands below for the port-pinning relationship) — both intentionally use the same zinc dark theme for a consistent feel across the two tools.

## Dev commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server at `http://localhost:5173` |
| `npm run build` | TypeScript check + Vite production build → `dist/` |
| `npm run preview` | Serve the `dist/` build at `http://localhost:4173` |
| `npm run lint` | ESLint check |
| `npm test` | Vitest in watch mode |
| `npm run test:run` | Vitest single run (CI) |

VS Code quick launch — two options:
- **Run & Debug** (`Cmd+Shift+D`): select `Dev Server + Chrome` compound — starts Vite and opens Chrome with full source-map debugging attached
- **Tasks** (`Cmd+Shift+P → Tasks: Run Task`): `Dev Server` + `Open Dev in Safari` if you prefer Safari; `Preview Build` for a production preview

**Ports are pinned, not Vite's defaults.** `vite.config.ts` sets `server.port: 5173` / `preview.port: 4173` with `strictPort: true`, so the dev server fails loudly instead of silently shifting ports if 5173 is taken — important since this app is meant to run alongside `money_personal` (pinned to 5174/4174) without either one's URL silently changing and breaking a bookmark.

## Stack

- React 19, TypeScript 6, Vite 8
- Tailwind CSS v4 (via `@tailwindcss/vite` — no `tailwind.config.js` needed)
- `dom-to-image-more` for PNG export
- `uuid` for all IDs
- `clsx` + `tailwind-merge` for conditional class merging

## File layout

```
src/
├── App.tsx                     # Root — switches Dashboard ↔ SplitView based on activeProject
├── main.tsx                    # React entry point
├── types.ts                    # Shared interfaces (Friend, Item, Receipt, Project)
├── index.css                   # Global styles + Tailwind import
├── store/
│   ├── ProjectContext.tsx      # React Context, all mutations, localStorage or disk sync
│   └── diskApi.ts              # Same-origin /api client for disk mode
└── components/
    ├── Dashboard.tsx            # Project list; create / import JSON / export JSON
    ├── SplitView.tsx            # Active project shell + PNG/JSON export trigger
    ├── BreakdownTable.tsx       # Main editable split table with per-item cost assignment + tax
    ├── ExportView.tsx           # Always-rendered off-screen PNG target (inline styles only)
    └── ValidationTable.tsx     # Per-receipt expected-vs-calculated diff panel
server/                         # Vite plugin for optional disk storage (Node, not bundled)
utils/
    └── calculations.ts          # Pure functions: calculateReceiptTotals, calculateGrandTotals
test/
    └── setup.ts                 # @testing-library/jest-dom matchers
```

## Data model

```ts
Project
  ├── id: string           // uuid
  ├── name: string
  ├── date: string         // ISO timestamp of creation
  ├── tags?: string[]
  ├── friends: Friend[]    // { id, name }
  └── receipts: Receipt[]
        ├── id, name
        ├── expectedTotal: number   // printed total on physical receipt
        ├── taxPercentage: number   // applied on top of each person's subtotal
        └── items: Item[]
              ├── id, name
              └── splits: Record<friendId, amount>  // how much each friend owes for this item
```

`localStorage` keys: `moneySplitter_projects` (JSON array), `moneySplitter_activeProjectId` (string).

## Storage

Two modes, picked at startup by `GET /api/storage` (`src/store/diskApi.ts`):

- **Browser (default)** — `localStorage`, as described under Data model. Used by static builds and any machine with nothing configured.
- **Disk (opt-in, per machine)** — set `MONEY_SPLITTER_DATA` in the environment or in a git-ignored `.env` (see `.env.example`). It follows how `main-quest` finds its data (`MAIN_QUEST_DATA`). The author points it at `~/Documents/Private/main-quest/money-splitter`, inside the synced data folder and outside every repo. Each project is one file, `<folder>/projects/<project-id>.json`, written atomically (`.tmp` then rename).

Disk mode is served by a Vite plugin (`server/dataPlugin.ts`, helpers in `server/storage.ts`) on both `npm run dev` and `npm run preview`: `GET /api/storage`, `GET /api/projects`, `PUT|DELETE /api/projects/:id`. Writes need a same-host `Origin`; ids are `[A-Za-z0-9_-]` only. The plugin is off under Vitest so tests never touch real data. If the folder's parent is missing the server refuses to start (a synced folder may not have downloaded yet).

In disk mode `ProjectContext` loads from disk, then saves by diffing `projects` against what the disk holds (debounced 300 ms, one write at a time, flushed on `pagehide`) — PUT for changed, DELETE for removed. The first time, if the disk is empty, the existing `localStorage` projects are uploaded once (`moneySplitter_diskMigrated` marks it). `localStorage` is left untouched in disk mode. The Dashboard footer shows which mode is active. iCloud does not merge: use one Mac at a time.

Tests must use invented names and amounts, never real ones from the data folder, and write only to temp dirs.

## Personal-data guard

Git hooks in `.githooks/` (switched on by `npm run prepare`; `.npmrc` turns install scripts off) block personal data at commit, commit message and push. `guard.mjs` holds no private values; it reads them at run time from the projects in the `MONEY_SPLITTER_DATA` folder and from `private-terms.txt` beside it, and never prints a match. It refuses: `.env`, anything under `data/` or `projects/`, CSV/PDF/spreadsheet/zip files, images not listed in `REVIEWED_IMAGES`, files that look like a saved project (`friends` + `receipts`), IC numbers, emails, tokens, and any friend or project name or distinctive amount found in your real projects. Public words (e.g. the default friend) go in `.githooks/allowed-terms.txt`. If the data folder is named but missing or empty (iCloud still syncing) the commit is refused, not weakened. `npm run guard` audits every file and all history. Never bypass with `--no-verify`; fix the file.

## State management

All state lives in `ProjectContext`. The single mutation entry point is `updateProject(project: Project)` — pass the full updated project object. It calls `setProjects` which triggers a `useEffect` that writes to `localStorage`.

Other context methods: `createProject(name, date?)` (`date` is `YYYY-MM-DD`, default today), `deleteProject(id)`, `importProject(project)`, `setActiveProject(id | null)`.

## Export flows

**JSON export** — available in two places:
- **Dashboard** — hover a project card → download icon → `<project-name>.json`
- **SplitView** — "Export JSON" button in header, or automatically alongside PNG when "Split Project!" is clicked

**PNG export flow**

`ExportView` (`src/components/ExportView.tsx`) is always rendered off-screen at `left: -9999px`. It uses only inline styles (CSS classes are not reliably captured by `dom-to-image-more`). `SplitView` holds `exportRef` pointing to it and calls `domtoimage.toBlob()` — no state toggling, no timing hacks. "Split Project!" downloads both PNG and JSON.

## Key patterns

- **Conditional classes**: use `clsx(...)` or `twMerge(clsx(...))` — never string concatenation.
- **IDs**: always `uuidv4()` from the `uuid` package.
- **No hosted backend**: never add a deployed server, calls to external APIs, or required environment variables. The app must keep working when statically hosted, using `localStorage` alone. The one exception is the optional local disk storage (see "Storage" below): it is off unless `MONEY_SPLITTER_DATA` is set, and its only `fetch` calls are same-origin `/api` on the Vite dev/preview server.
- **Inline styles in ExportView**: `ExportView` must use only inline styles — CSS utility classes are not reliably captured by `dom-to-image-more`. Never add Tailwind classes there.
- **Calculations are pure**: `calculateReceiptTotals` and `calculateGrandTotals` live in `src/utils/calculations.ts`. Both `BreakdownTable` and `ExportView` import from there — do not duplicate the logic.

## Development workflow

After completing any feature, bug fix, or non-trivial change:

1. **Run tests** — `npm run test:run`. All tests must pass before considering the task done.
2. **Run lint** — `npm run lint`. Fix any lint errors before finishing.
3. **TypeScript check** — `npm run build` catches type errors. Run it if you touched types or added new files.

Never report a task as complete if tests or lint are failing.

## Things to watch out for

- `dom-to-image-more` has no TypeScript types — `@ts-ignore` is intentional on its import and usage.
- Tailwind v4 uses a CSS-first config (no JS config file). Add custom tokens directly in `index.css` with `@theme`.
- `createProject` pre-seeds two friends (one named "Hazriq"). This is intentional default state.
