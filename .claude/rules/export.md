---
paths:
  - "src/components/ExportView.tsx"
  - "src/components/SplitView.tsx"
  - "src/components/Dashboard.tsx"
---

# Export

## PNG

- `ExportView` is always rendered, hidden by a wrapper with `opacity: 0`, `pointerEvents: none`, `zIndex: -1`. Don't move it off-screen with `left: -9999px`: some browsers then skip rendering it.
- `SplitView` passes `exportRef` to it and calls `toPng()` from `html-to-image`. No state toggling or timing hacks.
- `ExportView` uses inline styles only, never Tailwind classes, so the capture is reliable.
- Totals come from `src/utils/calculations.ts`, the same as `BreakdownTable`. A change to what the table shows usually needs the same change here.

## JSON

- One project: the Dashboard card's download icon, or "Export JSON" in `SplitView`.
- All projects: "Export" above the Dashboard list.
- "Split Project!" downloads the PNG only. It also downloads JSON (after 800 ms, for Safari) when `VITE_EXPORT_JSON_WITH_PNG=true`.
- Import is on the Dashboard and replaces a project with the same id.
