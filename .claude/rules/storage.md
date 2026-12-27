---
paths:
  - "src/store/**"
  - "server/**"
  - "vite.config.ts"
  - ".githooks/**"
  - ".env.example"
---

# Storage

The mode is picked at startup by `GET /api/storage` (`src/store/diskApi.ts`).

**Browser (default).** `localStorage` key `moneySplitter_projects` (JSON array). Used by static builds and machines with nothing configured.

**Disk (opt-in per machine).** `MONEY_SPLITTER_DATA`, from the environment or the git-ignored `.env`, names a folder outside every repo. Each project is `<folder>/projects/<id>.json`, written atomically (`.tmp`, then rename). If the folder's parent is missing the server refuses to start, as a synced folder may not have downloaded yet.

- `ProjectContext` loads from disk, then diffs `projects` against what the disk holds: debounced 300 ms, one write at a time, flushed on `pagehide`. PUT for changed, DELETE for removed.
- On the first run with an empty disk, the `localStorage` projects are uploaded once (`moneySplitter_diskMigrated` marks it). `localStorage` is otherwise left untouched in disk mode.
- The plugin serves dev and preview, and is off under Vitest so tests never touch real data.
- iCloud does not merge: one Mac at a time.

## Server protections (keep them)

Reads must be same-origin, writes need a same-host `Origin`, `cors` is off, a Content-Security-Policy limits the page to this server, `--host` is refused and the data folder is never served as a static file.

# Personal-data guard

Hooks in `.githooks/` check at commit, commit message and push. `guard.mjs` reads private names and amounts at run time from the data folder and `private-terms.txt` beside it, and never prints a match. It also refuses data files, spreadsheets, PDFs, unreviewed images (`REVIEWED_IMAGES`), IC numbers, emails and tokens. Public words go in `.githooks/allowed-terms.txt`. If the data folder is named but empty or missing, the commit is refused. A name that matches an old, already pushed commit by chance can be accepted by the user in `guard-reviewed-history.txt`, beside `private-terms.txt`; only the `all` audit reads it. Never add an entry without asking.

`npm run guard` audits every file and all history.
