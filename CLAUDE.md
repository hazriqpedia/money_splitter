# Money Splitter

A browser-only bill-splitting tool: React 19, TypeScript 6, Vite 8, Tailwind v4. No backend, no auth.

## Hard rules

- **No hosted backend, no external calls, no required environment variables.** The app must work when statically hosted, using `localStorage` alone. The one exception is optional disk storage, off unless `MONEY_SPLITTER_DATA` is set, whose only `fetch` calls are same-origin `/api`.
- **Never put real names or amounts in the repo.** Tests and examples use invented data and write only to temp dirs. Git hooks enforce this; never bypass them with `--no-verify`, fix the file.
- **Imported and stored text is untrusted.** Render it as text. ESLint bans `eval`, `dangerouslySetInnerHTML` and `innerHTML`.

## Before calling a change done

1. `npm run test:run`
2. `npm run lint`
3. `npm run build` (the only type check)

All three must pass. CI (`.github/workflows/check.yml`) runs them on Node 24 with `TZ=Asia/Kuala_Lumpur`, plus `npm audit --audit-level=high`.

`npm run dev` serves on 5173 and `npm run preview` on 4173. Both ports are strict because the sibling app `money_personal` uses 5174/4174. The server refuses `--host`.

## Map

```
src/App.tsx              Header/footer; picks Dashboard, SplitView or About (URL hash)
src/types.ts             Project → friends[], receipts[] → items[] → splits {friendId: amount}
src/store/               ProjectContext.tsx (all state), context.ts, useProject.ts, diskApi.ts
src/components/          Dashboard, SplitView, BreakdownTable, SplitItemRow,
                         ValidationTable, ExportView, About
src/utils/               calculations, date, navigate, cn
server/                  Vite plugin for disk storage (Node, not bundled)
.githooks/guard.mjs      Personal-data guard
```

Tests sit next to the code as `*.test.ts(x)`.

## Conventions

- **State:** edit a project by passing the whole new object to `updateProject`. Create, delete and import have their own context methods.
- **Routing:** the active project is the URL hash (`#<id>`, `#about`). Change it with `setActiveProject` or `navigate()`, which keep the Back button working.
- **Money:** all arithmetic lives in `src/utils/calculations.ts` as pure functions; don't repeat it in components. Tax applies on top of each person's subtotal. `splitEvenly` works in whole cents.
- **Dates:** `Project.date` is an ISO timestamp. Convert with `src/utils/date.ts` so the local day doesn't shift.
- **IDs:** `uuidv4()`. Disk storage accepts only `[A-Za-z0-9_-]`.
- **Classes:** `clsx(...)`, or `cn` from `src/utils/cn.ts` when classes may conflict. No string concatenation.
- **Default friends:** `createProject` pre-seeds "Hazriq" and "Friend 2". Intentional.

## Dependencies

`.npmrc` pins exact versions, blocks install scripts and refuses releases younger than 7 days. After a fresh clone run `npm run prepare` once to switch on the git hooks.

## More detail

These load automatically when you work on matching files; read them directly if you're only planning.

- `.claude/rules/ui.md`: visual language
- `.claude/rules/export.md`: PNG and JSON export
- `.claude/rules/storage.md`: localStorage, disk mode, data guard

## Agents and skills

- `/design-review` runs the `user`, `product-designer` and `ui-ux` agents on a screen or idea and merges their findings.
- `product-builder` implements an agreed change.
