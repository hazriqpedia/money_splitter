# Money Splitter — Free Bill Splitting App for Groups

> Split restaurant bills, trip expenses, and shared costs by item — no sign-up, no server, no spreadsheet chaos.

A minimal, privacy-first bill splitter that runs entirely in your browser. Perfect for dinners, road trips, holidays, and any group outing where you need to know exactly who owes what.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

![Money Splitter screenshot](docs/screenshot.png)

---

## Features

- **Item-by-item splitting** — assign each line item to one person, split it evenly, or use any custom split across friends
- **Tax support** — set a tax percentage per receipt; it's applied proportionally on top of each person's subtotal
- **Live validation** — enter the printed total from a physical receipt and the app flags any discrepancy in real time
- **PNG export** — generates a clean, shareable summary image ready to paste into a group chat
- **JSON import / export** — save a project as JSON, share it, or reload it later
- **Fully offline** — no accounts, no backend, no data leaving your device; everything persists to `localStorage`
- **Multi-receipt projects** — group multiple receipts under one project (e.g. all spending across a weekend trip)

---

## Using the app

No installation needed — just open it in your browser and start splitting.

1. **Create a project** — give it a name (e.g. "Ipoh Trip 2026") from the Dashboard.
2. **Add friends** — type each person's name and press Enter to add them as a column.
3. **Add receipts** — create one receipt per physical bill. Set the printed total and tax percentage.
4. **Assign costs** — for each line item, type how much each person owes. Leave it blank if they didn't order it.
5. **Check the validation panel** — the right-hand panel compares the receipt's printed total against your entered amounts. Aim for a zero difference.
6. **Export** — hit **Split Project!** to download a PNG summary (ready to drop into a group chat) and a JSON backup.

> **Tip:** your projects are saved automatically in your browser. Come back any time and everything will still be there.
>
> Running it yourself and want the data to survive clearing browser data? See [Saving to a folder](#saving-to-a-folder-optional).

---

## Saving to a folder (optional)

By default projects live in your browser's `localStorage`. When you run the app with `npm run dev` or `npm run preview`, you can keep them as plain JSON files in a folder instead, for example one that a cloud drive syncs:

```bash
cp .env.example .env   # then edit the path; git ignores .env
```

```
MONEY_SPLITTER_DATA=~/Documents/Private/main-quest/money-splitter
```

Restart the server. Each project becomes `<folder>/projects/<id>.json`. The first time, projects already in your browser are copied into the folder (the browser copy is left alone). The Dashboard footer says whether it is saving to disk or to the browser. Leave the variable out to go back to browser storage. Static hosting has no API, so it always uses the browser. Use one computer at a time: synced folders do not merge edits.

---

## Quickstart (for developers)

```bash
# Install dependencies
npm install
npm run prepare   # switches on the git hooks; install scripts are off (.npmrc)

# Start dev server (http://localhost:5173)
npm run dev
```

```bash
# Production build
npm run build

# Preview the production build
npm run preview
```

No environment variables or backend setup needed.

---

## Tech stack

| Layer           | Choice                |
| --------------- | --------------------- |
| Framework       | React 19              |
| Language        | TypeScript 6          |
| Build tool      | Vite 8                |
| Styling         | Tailwind CSS v4       |
| Icons           | lucide-react          |
| Class utilities | clsx + tailwind-merge |
| PNG export      | dom-to-image-more     |
| ID generation   | uuid                  |

---

## Code structure

```
src/
├── App.tsx                  # Root — switches between Dashboard and SplitView
├── types.ts                 # Shared interfaces: Friend, Item, Receipt, Project
├── store/
│   └── ProjectContext.tsx   # React Context + localStorage persistence
└── components/
    ├── Dashboard.tsx         # Project list, create / import / export JSON
    ├── SplitView.tsx         # Active project editor shell + PNG export trigger
    ├── BreakdownTable.tsx    # Editable split table with per-item cost assignment + tax
    ├── ValidationTable.tsx   # Per-receipt expected vs. calculated diff panel
    └── ExportView.tsx        # Off-screen PNG-optimised render (inline styles only)
```

### Data model

```ts
Project
  ├── id, name, date, tags[]
  ├── friends: Friend[]          // { id, name }
  └── receipts: Receipt[]
        ├── id, name, expectedTotal, taxPercentage
        └── items: Item[]        // { id, name, splits: { friendId → amount } }
```

State lives in `ProjectContext`. All mutations go through `updateProject`, which writes to `localStorage` on every change.

### Export flow

`ExportView` is always rendered off-screen (`left: -9999px`). When the user clicks **Split Project!**, `SplitView` calls `domtoimage.toPng()` on the hidden ref and triggers a browser download. Inline styles are used throughout `ExportView` because CSS utility classes are not reliably captured by `dom-to-image-more`.

---

## Contributing

Issues and PRs are welcome. Please keep changes minimal and consistent with the existing dark, no-frills design language.

---

Made with &lt;3 in KL by [@Hazriq](https://github.com/hazriqpedia). Also, thanks Claude for the help.
