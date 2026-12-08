---
name: worldstreet-design-system
description: Use whenever building, redesigning or reviewing any UI in this project. WorldStreet is content first, borderless and app-like by default. Read worldstreet/DESIGN.md before writing UI.
---

# WorldStreet design system

Read `worldstreet/DESIGN.md` before writing or changing UI. It is the source of truth; this file is only the order of work.

## Check the setup once

1. The global stylesheet imports `worldstreet/styles/index.css`. If not, run `node worldstreet/setup.mjs`.
2. `components.json` lists the `@worldstreet` registry:

```json
{
  "registries": {
    "@worldstreet": "https://raw.githubusercontent.com/Worldstreet-team/worldstreet-ds/main/public/r/{name}.json"
  }
}
```

## Check for updates

When asked what is new, to update or upgrade the design system, or before building something it may now provide:

1. Read the newest date in `worldstreet/CHANGELOG.md`: that is what this project last synced.
2. Fetch the latest changelog: https://raw.githubusercontent.com/Worldstreet-team/worldstreet-ds/main/CHANGELOG.md
3. Follow its "How to update a platform" steps. Tell the person what is new and which of it affects this project before changing files.

## Build

1. Name the flow and each screen's one purpose.
2. Choose the experience: app unless the product should not behave like a mobile app.
3. Look for an existing template, pattern or component before writing one: `npx shadcn@latest search @worldstreet`.
4. Add it with `npx shadcn@latest add @worldstreet/<name>`. Prefer these over hand-written look-alikes.
5. Compose with token classes only.
6. Build pending, failed, empty and offline states with success.

## Before you say it is done

Run the checklist in `worldstreet/DESIGN.md`. Look at the screen at 390px and 1280px, in dark and light.

## Never

- Outline a card, row, panel or field to group content.
- Use raw colors, arbitrary sizes, another icon library or a second `cn` helper.
- Show only the success path for something that can fail.
