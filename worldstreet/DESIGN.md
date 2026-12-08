# WorldStreet design system

The rules for every WorldStreet screen, component, pattern and template. People and AI agents follow the same document. Values live in the token classes; this file says how to use them.

## Philosophy

**Content first, borderless, universal.** Content decides the layout. One system serves very different products: marketplaces, social, trading, CRM and more.

1. Content defines the layout. Start from what the person reads and does, not from containers.
2. Borderless, not boundaryless. Grouping, state and what can be pressed stay obvious.
3. Use the weakest signal that works, in this order: order, alignment, type, space, tone, size, icon, motion, divider, enclosure.
4. A surface must earn its place.
5. Platforms share tokens, states and wording; navigation, layout and motion follow how the product behaves.
6. Motion explains what happened. Frequent and keyboard actions don't animate.

## Principles

Every screen and component answers to these before any visual rule.

1. **Focus before breadth.** One clear purpose per screen. Show the relevant action without asking people to understand the whole ecosystem.
2. **The experience changes, the system stays familiar.** Each product looks and behaves in the way that suits it; identity, states, interactions and wording stay the same.
3. **Components come from flows.** Patterns come from real journeys. Foundations and basic controls don't need one.
4. **State must always be clear.** Words, icons, layout and actions together, never color alone. A failure says what happened and what to do next.
5. **Money and trust clarity beats visual cleverness.** Balances, sources, destinations, fees, rates and outcomes are explicit.
6. **Recovery is part of the primary design.** Pending, failed and interrupted states are built with success, not after it.
7. **Work under imperfect conditions.** Small screens, weak or lost connections, assistive technology, reduced motion.

## Experience: app or website

Every platform is a web product.

| | App (default) | Website (exception) |
| --- | --- | --- |
| Use for | Anything people use like a phone app: social, trading, wallets, messaging, dashboards on the go | Products that should not behave like a mobile app, for example the ecommerce marketplace |
| Declare | Nothing | `data-experience="website"` on the page root |
| Phone navigation | Bottom tabs, top bar with title and back | Top bar with search and menu |
| Desktop navigation | Icon rail, one centered column, optional side panel | Top navigation, breadcrumbs, footer |
| Choices on a phone | Bottom sheets | Popovers and dialogs |
| Feedback | Press states first; nothing depends on hover | Hover as an extra |
| Start from | `app-shell-01` | The storefront template |

A website on a phone stays a responsive website.

The ecommerce marketplace is light only. Give it no theme switch and never set the `dark` class on it; with `next-themes`, pass `forcedTheme="light"`. Product photos and the gold brand bar are designed for a light page.

## Navigation levels

Navigation is chrome, not content, and how much of it there is decides how it is set apart.

| Levels | Treatment |
| --- | --- |
| One (a header, a tab bar) | No fill of its own, except what floats over scrolling content |
| Two on a website: primary (logo, search, account) and secondary (categories, service links) | Primary takes `data-tone="brand"`, the second takes `data-tone="band"` |

- `data-tone="brand"` fills the bar gold. Text, hover, focus ring, primary buttons and counts flip to the color made for gold, and a search field inside stays white. One per page, websites only.
- `data-tone="band"` is one tonal step that runs edge to edge. It separates the navigation block from the page without a line.
- Neither is a card: no radius, no border, no shadow, full width.
- Exception, ecommerce storefront only: the second level sits on `bg-canvas` with a `border-b border-line-subtle` line under it, not on `data-tone="band"`.
- On a phone the second level moves behind a menu button; don't stack two bars.

## Surfaces and edges

Default to no container: content sits on the canvas.

Use a surface (`bg-surface-default`, borderless) only when:

1. the object is picked up, moved, selected or dismissed as one thing,
2. it floats over other content,
3. different kinds of content would run into each other,
4. it prevents a mistake, such as separating a payment or destructive area, or
5. the experience expects it, such as grouped settings.

| Element | Fill | Edge |
| --- | --- | --- |
| Content, lists, sections, footers, a single header | None | None: space separates |
| Primary and secondary navigation together | `data-tone="brand"`, `data-tone="band"` | None |
| Product or listing in a collection, grid or row | None | None. A surface only if it must read as one object |
| Object that needs a boundary | `bg-surface-default` | None |
| Field | `bg-surface-hover` | None. Invalid only: red tint and a 2px red bottom line |
| Tonal button, chip | `bg-surface-hover` | None |
| Menu, popover, sheet, dialog, toast, floating bar | `liquid-glass` | None: the glass draws its own rim |
| Button or label floating over photos or video | `Button variant="glass"`, `liquid-glass liquid-glass-clear` | None |
| Media in a collection | None | None: the rounded image is the shape |

The only edges allowed: the focus ring, unchecked checkboxes and radios, the invalid-field line, rows of a dense data table, a 2px selection or unread ring, and the outlines that forced or increased contrast add back.

Never outline cards, panels, rows or fields. Never divide a list with lines. Never put a surface inside a surface of the same tone.

Glass is for the layer that floats over content, as on iOS: bars, menus, popovers, sheets, toasts and floating controls. Content stays solid: cards, fields and lists never turn to glass, because glass over a flat canvas reads as gray. Never put glass on glass, and never wrap glass in a filter, opacity or mask, which cuts its blur off from the page. It turns near solid on its own when the reader asks for reduced transparency or more contrast.

## Color

- Use semantic classes only: `bg-canvas`, `text-fg`, `text-fg-secondary`, `text-fg-muted`, `bg-brand-solid`. No hex, no `rgb()`, no Tailwind palette classes.
- Each platform sets `data-platform="<name>"` once on its page root: `forex`, `crypto`, `vsion`, `worldhealth`, `worldwork`, `worldmeet`, `studio`, `arcade`, `prediction`, `worldspace`, `xtream`, `shop`, `academy`, `tap`, `movie` or `embassy`. Brand and focus colors follow. Without it the brand is house gold.
- The brand color (`Button` default) is the one primary action per view. An action that must not be branded uses `variant="inverse"`. Where this document says gold, a platform shows its own brand color.
- Write `bg-brand-solid` and `text-brand-on-solid`, never a ramp class such as `bg-sky-500`.
- `bg-platform-<name>` with `text-platform-<name>-on` only identifies another platform, as in a switcher.
- Status, money, neutrals and charts are the same on every platform. On `xtream`, `vsion` and `worldwork`, whose brand is close to red, don't place a solid destructive button beside the solid primary.
- Money up or down uses `text-gain-text` and `text-loss-text`, always with an arrow and a sign.
- The brand tint is for state (selected, current, checked), never hover.
- Hover is gray: `surface-hover` on the page, `surface-strong` on surfaces and floating layers. Hover text goes to `text-fg`.
- Never fade text with opacity or color alpha.

## Type, space and size

- Type uses the `type-*` styles. In product UI, Manrope sets the headings and Geist sets everything else: body, labels and buttons. `data-surface="marketing"` is Manrope throughout. Nothing above semibold.
- The Manrope headings are `type-display`, `type-hero` (one per page), `type-section` (a heading that opens a band of the page, such as "Deals near you"), `type-heading-1` and `type-heading-2`. Panel, card, dialog and list titles use `type-heading-3` and `4`, which stay Geist: at 20px and below the two fonts look too alike to mix. Dense screens, such as trading or settings, usually need neither.
- Search is a pill: use `SearchInput`, not `Input type="search"`. No other field is a pill.
- Use `ScrollArea` for a region that scrolls inside the page.
- Spacing sits on the 8px grid with 4px half steps. Use the roles: `px-gutter`, `py-section`, `gap-stack-xs / sm / grid / md / lg / xl`, `p-card`, `p-card-sm`, `px-control-x`, `gap-icon-gap`.
- Each level of grouping has at least 1.5 times the gap of the level inside it.
- Controls use `h-control-*` and `size-control-*`. Targets are at least 24px, 44px on touch.
- Radius uses the roles: `rounded-pill` for labelled buttons and chips, `rounded-control` for fields and icon buttons, `rounded-panel`, `rounded-card`, `rounded-dialog`.

## Icons

- `@worldstreet/icons` only. Import by name: `import { WalletIcon } from "@worldstreet/icons"`. Browse the set at https://worldstreet-design-system.vercel.app/icons/preview.html.
- Duotone by default: a line over a soft shape. `data-filled` for selected or on, except an icon with a mark inside its shape (`BadgeCheckIcon`), which it would hide.
- Size every icon (`size-icon-*` beside text, `size-glyph-*` inside controls). An icon draws at 24px otherwise.
- An icon takes the color of its text. `icon-gold` paints the brand gradient on a feature icon, never on a gold surface. Never set `tone`, `weight` or `strokeWidth`.
- An icon is hidden from assistive technology unless it has `label="Verified"`. `aria-label` on an icon does nothing.
- Never a sparkle, twinkle or magic wand icon, drawn or imported. AI and assistant features are named in words, or use `MessageDotsIcon`.

## Motion and micro-interactions

- Durations `duration-fast / standard / slow / considered`; curves `ease-standard / exit / in-out`. Leave faster than you arrive.
- Animate transform, opacity and color.
- Pressable things take `press`, with `scale` in their transition.
- A selection fills its icon and may `animate-pop`. A number that changes rolls in. An invalid field `animate-shake`s. A button confirms in place.
- No animation on load, on keyboard actions or on things used many times a minute.
- Reduced motion keeps the result and drops the travel.

## States and recovery

Build every state that can happen: default, hover, focus, pressed, selected, disabled, loading, pending, success, empty, error, offline.

For anything that changes data or money:

1. Show what will happen before it happens: source, destination, fee, total.
2. While it runs, say so and stop a second submit.
3. On success, show the outcome and update what it changed.
4. On failure, say what happened, what was kept or not moved, and offer a way forward.
5. If the person leaves, tell them the result when it arrives.
6. An optimistic update rolls back visibly when it fails.

## Layers, shadows and breakpoints

- Page layers: `z-header / floating / overlay / popover / toast / tooltip / skip`. Inside a component only `-z-1` to `z-3`.
- Only floating layers cast a shadow: `shadow-raised`, `shadow-overlay`, `shadow-modal`.
- `sm / md / lg / xl / 2xl`, mobile first, for page layout. Components use container queries. Layouts work from 320px.
- `opacity-disabled` and `opacity-dim` only; overlays use `bg-scrim`.

## Accessibility

- Don't add or remove focus styles; the base ring is drawn for you.
- Every field has a label or accessible name. Every icon-only button has `aria-label`.
- Meaning never rests on color alone.
- WCAG 2.2 AA contrast in both themes.
- Light is the default theme; the `dark` class switches. Check both.

## Before approving a component, pattern or screen

1. Which flow requires it? (Not asked of foundations and basic controls.)
2. What user problem does it solve?
3. Is it a component, a pattern or a product-specific composition?
4. Does something already solve the same problem?
5. What are its important states?
6. What can fail, and how does the user recover?
7. Does it carry financial or trust-sensitive information? Then principle 5 applies.
8. How does it behave on phone, tablet and desktop, in app and website experiences?
9. Does it work with reduced motion and without color?
10. Can another product reuse it without losing meaning? (Shared pieces only.)
11. Is every surface or edge justified?
12. Does it work in light and dark?

## Redesigning an existing platform

1. Decide the experience: app unless the product should not behave like a mobile app.
2. List the flows and what each screen is for. Redesign flows, not boxes.
3. Replace the old shell first, then screens, then details.
4. Remove cards, borders and dividers that only grouped content; use order, type and space.
5. Replace raw colors, sizes and icons with tokens and `@worldstreet/icons`.
6. Add the missing states, especially pending and failed.
7. Run the checklist above on each screen.
