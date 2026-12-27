---
name: design-review
description: Review a money_splitter screen, flow or proposed change from three sides at once - the user, the product designer and the UI/UX designer - and merge it into one ranked list. Use when the user asks to review, critique or improve the UI/UX or a feature.
---

# Design review

Argument: what to review (a screen, a flow, or a change described in words). With none, review the screens changed on the current branch.

1. If you take screenshots, use invented data only, on your own server started with `MONEY_SPLITTER_DATA=` set to empty. Do not touch a server the user is running.
2. Run three agents in parallel with the same description and screenshot paths: `user`, `product-designer`, `ui-ux`.
3. Merge their findings into one list, most impact first. Where they disagree, say so and recommend one side. Drop anything that conflicts with `CLAUDE.md`.
4. For each item give: what, why, effort (small, medium, large) and who raised it.
5. Ask which items to build.
