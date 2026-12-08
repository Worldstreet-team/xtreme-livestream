# WorldStreet changelog

What changed in the design system, newest first. Written for people and AI agents updating a platform that already uses it.

Latest version of this file: https://raw.githubusercontent.com/Worldstreet-team/worldstreet-ds/main/CHANGELOG.md

## How to update a platform

1. Note the newest date in your local `worldstreet/CHANGELOG.md` before you pull anything. It is what the platform last synced. No local file means check every entry.
2. Read the latest version of this file. Take every entry dated on or after that date, oldest first, and skip what the platform already has.
3. Keep only the items the platform uses, plus new ones it needs. Don't install everything.
4. If any entry lists `foundation`, update it first:
   `npx shadcn@latest add @worldstreet/foundation --overwrite` then `node worldstreet/setup.mjs`
5. Preview each item before replacing it, because the platform may have edited its copy:
   `npx shadcn@latest add @worldstreet/<name> --diff`
6. Add or update it: `npx shadcn@latest add @worldstreet/<name>`. Use `--overwrite` only after carrying local edits across. It also replaces the item's dependencies.
7. Do what each **Action** says, then type-check and look at the screens at 390px and 1280px, in light and dark.

## 2026-12-07

### Added

- `foundation`: platform brand colors. Set `data-platform="<name>"` on the page root and `brand-*` and `focus-ring` change with it. Thirteen new ramps, 16 platforms, light and dark. `crypto`, `shop` and `worldmeet` use the house gold.
- `foundation`: `text-platform-<name>-on`, the readable color on a platform's identity fill.

### Changed

- `bg-platform-vsion`, `-worldmeet`, `-studio` and `-arcade` have new values.
- `foundation`: `xtream` is now red `#E3122A`, `embassy` sky blue `#00BAF4` and `worldmeet` house gold. The `aqua` and `cyan` ramps are gone; `scarlet` is new.
- `platform-rail`, `platform-switcher`: marks are dark on bright platform colors instead of always white. Action: update `foundation` first, then these items.

## 2026-12-06

### Liquid glass

- `foundation`: adds the `liquid-glass` material (a translucent tint over a blurred, saturated backdrop, a light rim and a soft lift) and `liquid-glass-clear` for use over photos and video. It turns near solid with reduced transparency or more contrast, and plain under forced colors.
  - Action: update the foundation first. It is named `liquid-glass` so it never collides with an older `.glass` class a platform already has. Never wrap a glass layer in a filter, opacity or mask; the blur stops seeing the page.
- `select`, `navigation-menu`, `sheet`, `toast`, `platform-rail`, `platform-switcher`, `family-drawer`: the floating layer is now glass instead of a solid fill and shadow.
  - Action: update each item you use. Look at it over real content in light and dark.
- `button`: new `variant="glass"` for actions floating over photos, video or scrolling content.
  - Action: update it to use the variant.
- `app-shell-01`: the header is glass, and the phone tab bar is a floating glass capsule.
  - Action: update it, and keep page content padded clear of the tab bar.

## 2026-12-05

### Removed

- `send-money-01`: the Send money pattern is gone from the registry.
  - Action: don't install or update it. A platform that already has it keeps its copy and now owns it.

### Platform links

- `platform-rail`, `platform-switcher`: every platform is now a favorite by default, not just the first six. People remove the ones they don't want.
  - Action: update both items. Platforms that save favorites keep the saved list; add the new ids to it if people should see them.
- `platform-rail`, `platform-switcher`: the live WorldStreet addresses are now built in (`platform-links.ts`), and links open in the same tab. `hrefs` is optional and only overrides. `account.href` is optional and defaults to the dashboard.
  - Action: update both items. Delete placeholder or copied `hrefs` and dashboard addresses unless the platform really needs a different one.
- `platform-rail`, `platform-switcher`: added WorldStore, Prediction, Academy, Xtream, Movie, Tap and E-Embassy, with placeholder icons. Studio is hidden until it has an address.
  - Action: if you type platform ids or store favorites, allow `shop`, `prediction`, `academy`, `xtream`, `movie`, `tap` and `embassy`.

### Added

- `platform-rail`: an app frame with a gray surround, a rounded page panel and a strip on the right. The strip holds the person's avatar (opens the dashboard), favorite platforms with counts, and an add button. It closes to a tab on the screen edge. Hidden below 768px.
  - Use when: a desktop app needs platform switching always in view.
  - Action: wrap the app shell in `PlatformRail`; pass `hrefs`, `account` and `current`. Offer `platform-switcher` in the header on phones with `className="md:hidden"`.

### Changed

- `platform-switcher`: new optional `account` prop adds a dashboard row above the platforms. The button now shows the current platform beside the dots grid, and a red dot when another platform has something new.
  - Action: pass `account={{ name, href, image }}`. Pass `badges` to get the dot. Check the header has room for the wider button.
- `app-shell-01`: takes its height from a surrounding size container, so it fits inside `PlatformRail`. Standalone use looks the same.
  - Action: update it before wrapping it in `platform-rail`.
- `social-01`, `forex-01`: now framed by `platform-rail`, with `platform-switcher` on phones.
  - Action: only if the platform started from these templates. Replace the placeholder addresses and account.

## 2026-12-04

### Breaking

- Icons: every item moved from `reicon-react` to `@worldstreet/icons`.
  - Action: update the items you use, replace your own `reicon-react` imports with named imports from `@worldstreet/icons`, then remove `reicon-react`. Don't set `weight` or `strokeWidth`.
- `product-card-01`: `appearance="outline"` is now `appearance="surface"`. The `quantity`, `optionsHint` and `onChooseOptions` props are gone, string options are gone, `options` is now `{ name, values }[]` and `onAddToCart` receives the selection.
  - Action: update every place the card is rendered and its cart handler.
- Block data files are renamed to `<slug>-data`.
  - Action: fix imports of any block data file.

### Added

- `foundation`: the item to install first. Tokens, base styles, fonts, `cn`, the design rules and an agent skill.
  - Action: install it, run `node worldstreet/setup.mjs`, then migrate Tailwind default classes such as `bg-blue-500` or `text-sm`.
- `platform-switcher`: a menu of every WorldStreet platform with editable favorites.
  - Action: needs the platform colors from `foundation`, so update that first.
- `app-shell-01`, `social-post-01`, `market-list-01`: app shell, feed post and market list patterns.
- `social-01`, `forex-01`: social and trading app templates.
- `scroll-area`, `search-input`: a scrolling region and a pill search field.
  - Action: use `SearchInput` instead of `Input type="search"`.

### Changed

- `foundation`: in app surfaces `type-display`, `type-heading-1` and `type-heading-2` are now Manrope. Hero and section heading styles and platform colors were added. Sparkle and magic wand icons are banned.
  - Action: update the foundation and check that large headings still fit.
- Components, patterns and templates were redesigned borderless: tonal surfaces, filled fields, press feedback, pending and failed states.
  - Action: update the items you use and remove card borders and dividers that only grouped content.
- Store navigation and product cards redesigned: `category-nav-01`, `flash-deals-01`, `search-filters-01`, `ecommerce-01`. The category menu gains a phone drawer.
