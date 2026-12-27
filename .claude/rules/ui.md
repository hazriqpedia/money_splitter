---
paths:
  - "src/components/**"
  - "src/App.tsx"
  - "src/index.css"
---

# Visual language

Minimal, dark, modern. Shared with the sibling app `money_personal`, so keep the two consistent. When in doubt, do less.

- Page background `#09090b` (zinc-950); surfaces `zinc-900` / `zinc-800`.
- Text: `zinc-100` primary, `zinc-300` secondary, `zinc-500` muted.
- Subtle hover states. No gradients, no accent colours, no heavy new shadows. Red appears only on destructive hovers.
- The one bright element is the white `bg-zinc-100` primary button.
- Icons come from `lucide-react`.
- Tailwind v4 is configured in CSS: add tokens with `@theme` in `src/index.css`. There is no `tailwind.config.js`.
- `ExportView.tsx` is the exception to Tailwind classes: see `export.md`.

If behaviour described to users changes, update `About.tsx` and `README.md` too.
