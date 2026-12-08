# Xstream: agent notes

## Design system: Joshua Miller's WorldStreet DS (since 8 Dec 2026)

- `worldstreet/` (styles, DESIGN.md, CHANGELOG.md), `lib/motion-tokens.ts`, `lib/breakpoints.ts`, `lib/utils.ts` and
  `.claude/skills/worldstreet-design-system/` come from the @worldstreet registry
  (`npx shadcn@latest add @worldstreet/foundation --overwrite`, registry in `components.json`). Never edit them here,
  never run `worldstreet/setup.mjs` on this app, and never `--overwrite` a DS component.
- **Token bridge.** `app/globals.css` imports the DS, then points Xstream's own token names at the DS's in the
  "Joshua Miller's WorldStreet design system" block (`--ground` → `--ws-bg-canvas`, `--surface` →
  `--ws-surface-default`, `--ink` → `--ws-text-primary`, `--chili` → `--ws-brand-solid`, `--tone-*` → the DS status
  tints …). Components keep their class names (`bg-surface`, `text-chili-hi`, `bg-tone-green` …); rebrand by
  repointing there, never in components. The DS supplies the shadcn names (`--primary`, `--ring`, `--chart-*`).
- Not bridged on purpose: Ember, Value (money gold), Heat, Foil and the glows (Xstream's own moments), and the
  corners (10px base). `data-theme="dark"` islands (sheets and players over video) keep the Afterglow values.
- `data-platform="xtream"` on `<html>` gives the scarlet brand. Dark/light: `html.dark` stays in step with
  `data-theme` (lib/theme.ts, lib/theme-script.ts); the DS switches on `.dark`.
- The DS resets Tailwind's text, weight, leading, tracking, shadow and ease scales; the ones Xstream uses come back
  in the `@theme` block right after the imports. Keep it after the DS import.
- Fonts: Geist (UI), Manrope (`font-wide`, `font-money`, `font-poppins`, text-2xl and up), Geist Mono, all from the
  DS's fontsource imports. The old `--font-display` / `--font-geist-*` names point at them in globals.css.
- Floating chrome is the DS's `liquid-glass` (GlassPopover, the phone drawer, the phone top bar). Never put it
  inside a mask, filter or opacity ancestor.
- The licence needs a visible credit: "Built with the WorldStreet design system by Joshua Miller" linking to
  https://worldstreet-ds.vercel.app, at the foot of the rail and the phone drawer. Keep it.
- Navigation is the shared kit in `ws/nav/` (vendored; never edit the copies). Icons are still the app's own set
  (components/icons), not @worldstreet/icons yet.
