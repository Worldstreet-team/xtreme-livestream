"use client"
// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.
/**
 * The WorldStreet platform switcher, the Academy's pattern for every platform (Owen, 7 Dec 2026), with the liquid
 * glass of Joshua Miller's WorldStreet design system:
 *  - In a rail, the rail's TITLE is the switcher: the platform logo, its name and "Switch platform", up-down
 *    chevrons (`variant="rail"`). Without a rail, the top bar's logo + name + chevron opens it (`variant="bar"`).
 *  - The account (avatar) menu's "Switch platform" opens the same panel under the picture (<PlatformSwitcherPanel>).
 *  - The panel: recently visited first, "You're on <platform>" (its home), the other platforms, Ask Vivid.
 *
 * STANDALONE, so every dashboard can run it whether or not it is on the DS yet: React only (no icon library, no
 * popover library, no Tailwind classes). The panel is a native `popover` (top layer, light dismiss, Escape), styled
 * by ws/nav/nav.css, whose colours read the DS's --ws-* tokens and fall back to its own (with the platform's colour
 * as the brand) where the DS isn't loaded. Reads ws/platform-switcher-data.ts and -logos.ts (vendor.mjs
 * --only platform-data).
 */
import * as React from "react"

import {
  WS_PLATFORMS,
  WS_VIVID_URL,
  readRecent,
  recentPlatforms,
  writeRecent,
  type WsPlatform,
} from "../platform-switcher-data"
import { WS_PLATFORM_LOGOS } from "../platform-switcher-logos"

const TITLE = "Switch platform"
/** Two rows of four before "All platforms". */
const FIRST = 8
const GAP = 10
const EDGE = 8

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
/** `--i` staggers the entrance (nav.css). */
const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties
// Safari 16 has no Popover API (17+): no showPopover, and ":popover-open" is an invalid selector there (it throws).
const POPOVER_API = typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function"
/** The platform's own colour: the brand wherever the DS isn't loaded. */
const tint = (id: string) => {
  const c = WS_PLATFORMS.find((p) => p.id === id)?.color
  return c ? ({ "--wsn-platform": c } as React.CSSProperties) : undefined
}
const nameOf = (id: string, name?: string) => name ?? WS_PLATFORMS.find((p) => p.id === id)?.name ?? id

const ICONS = {
  "chevron-down": "M6 9l6 6 6-6",
  "chevrons-up-down": "M7 15l5 5 5-5M7 9l5-5 5 5",
  plus: "M12 5v14M5 12h14",
}
function Glyph({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx("wsn-icon", className)}>
      <path d={ICONS[name]} />
    </svg>
  )
}
function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="wsn-icon">
      <path d="M12 2c.7 5.3 4.7 9.3 10 10-5.3.7-9.3 4.7-10 10-.7-5.3-4.7-9.3-10-10 5.3-.7 9.3-4.7 10-10z" />
    </svg>
  )
}

/** A platform's logo on a soft tile: the shared logo set every WorldStreet switcher shows. */
export function PlatformLogo({ id, size = 40, className }: { id: string; size?: number; className?: string }) {
  const src = WS_PLATFORM_LOGOS[id]
  return (
    <span className={cx("wsn-logo", className)} style={{ width: size, height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data URI
        <img src={src} alt="" style={{ width: size * 0.6, height: size * 0.6 }} />
      ) : (
        <span className="wsn-logo-letter">{nameOf(id)[0] ?? "W"}</span>
      )}
    </span>
  )
}

function Tile({ platform: p, i }: { platform: WsPlatform; i: number }) {
  return (
    <li data-switch-row style={stagger(i)}>
      <a href={p.href} onClick={() => writeRecent(p.id)} style={p.color ? ({ "--p": p.color } as React.CSSProperties) : undefined} className="wsn-tile">
        <span data-switch-chip className="wsn-chip-wrap">
          <span className="wsn-chip">
            {WS_PLATFORM_LOGOS[p.id] ? (
              // eslint-disable-next-line @next/next/no-img-element -- a data URI
              <img src={WS_PLATFORM_LOGOS[p.id]} alt="" />
            ) : (
              <span className="wsn-logo-letter">{p.name[0]}</span>
            )}
          </span>
        </span>
        <span className="wsn-tile-name">{p.name}</span>
      </a>
    </li>
  )
}

function Section({ label, i, children }: { label: string; i: number; children: React.ReactNode }) {
  return (
    <section className="wsn-section">
      <h3 data-switch-row style={stagger(i)} className="wsn-label">
        {label}
      </h3>
      <ul className="wsn-grid">{children}</ul>
    </section>
  )
}

/** Where you are, where you've been, every other platform, then Vivid. Mounts on open, so it reads the latest recents. */
function SwitchPanel({ current, name, homeHref }: { current: string; name: string; homeHref: string }) {
  const [recent] = React.useState(() => recentPlatforms(readRecent(), current))
  const [all, setAll] = React.useState(false)
  const others = WS_PLATFORMS.filter((p) => p.id !== current && !recent.includes(p))
  const shown = all ? others : others.slice(0, FIRST)
  const base = 1 + recent.length
  const indexOf = (n: number) => (n < FIRST ? base + n : n - FIRST)
  const end = base + Math.min(others.length, FIRST)

  return (
    <>
      {/* Recently visited first, at the very top (Owen's page note, 7 Dec 2026). This device's own list. */}
      {recent.length > 0 && (
        <Section label="Recently visited" i={0}>
          {recent.map((p, n) => (
            <Tile key={p.id} platform={p} i={n} />
          ))}
        </Section>
      )}

      <a href={homeHref} data-switch-row style={stagger(recent.length)} className={cx("wsn-here", recent.length > 0 && "wsn-here--gap")}>
        <span data-switch-chip className="wsn-chip-wrap">
          <PlatformLogo id={current} size={44} />
        </span>
        <span className="wsn-here-text">
          <span className="wsn-muted">You&apos;re on</span>
          <span className="wsn-here-name" translate="no">
            {name}
          </span>
        </span>
        <span className="wsn-here-home">Home</span>
      </a>

      <Section label="More from WorldStreet" i={base}>
        {shown.map((p, n) => (
          <Tile key={p.id} platform={p} i={indexOf(n)} />
        ))}
      </Section>

      {others.length > FIRST && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} data-switch-row style={stagger(end)} className="wsn-more">
          {all ? "Show fewer" : "All platforms"}
          <Glyph name="chevron-down" className={cx("wsn-turn", all && "wsn-turned")} />
        </button>
      )}

      <div data-switch-row style={stagger(end + 1)} className="wsn-vivid">
        <div className="wsn-vivid-head">
          <span className="wsn-vivid-mark">
            <Sparkle />
          </span>
          <span className="wsn-vivid-name">Ask Vivid</span>
        </div>
        <a href={WS_VIVID_URL} className="wsn-vivid-new">
          <Glyph name="plus" />
          New chat
        </a>
      </div>
    </>
  )
}

/**
 * The glass panel: a native popover placed under `anchor` (fixed, so it never scrolls away from it), `align`ed to
 * its start or end and kept on screen. Renders its rows only while open.
 * shortcut: always opens below the anchor (it lives in top bars and rail titles); flip above if one ever sits low.
 */
function SwitcherPopup({
  current,
  name,
  homeHref,
  anchor,
  align,
  popRef,
  onOpenChange,
  sheet = false,
}: {
  current: string
  name: string
  homeHref: string
  anchor: React.RefObject<HTMLElement | null>
  align: "start" | "end"
  /** A sheet rising from the bottom of the screen (the phone dock), placed by CSS instead of under the anchor. */
  sheet?: boolean
  popRef: React.RefObject<HTMLDivElement | null>
  onOpenChange?: (open: boolean) => void
}) {
  const [open, setOpen] = React.useState(false)
  const change = React.useRef(onOpenChange)
  change.current = onOpenChange

  React.useEffect(() => {
    const pop = popRef.current
    if (!pop) return
    let closing: ReturnType<typeof setTimeout> | undefined
    const place = () => {
      if (sheet) return
      const a = anchor.current?.getBoundingClientRect()
      if (!a) return
      const vw = document.documentElement.clientWidth
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const w = Math.min(22 * rem, vw - 2 * EDGE)
      const left = Math.min(Math.max(align === "end" ? a.right - w : a.left, EDGE), vw - w - EDGE)
      const top = a.bottom + GAP
      pop.style.left = `${left}px`
      pop.style.top = `${top}px`
      pop.style.width = `${w}px`
      pop.style.maxHeight = `${Math.max(window.innerHeight - top - EDGE, 200)}px`
      pop.style.transformOrigin = `${align === "end" ? a.right - left : a.left - left + 24}px top`
    }
    const onBefore = (e: Event) => {
      if ((e as Event & { newState?: string }).newState === "open") place()
    }
    const onToggle = (e: Event) => {
      const isOpen = (e as Event & { newState?: string }).newState === "open"
      clearTimeout(closing)
      // The sheet slides out (nav.css), so its rows stay until it has gone.
      if (!isOpen && sheet) closing = setTimeout(() => setOpen(false), 320)
      else setOpen(isOpen)
      change.current?.(isOpen)
      if (isOpen) {
        window.addEventListener("resize", place)
        window.addEventListener("scroll", place, true)
      } else {
        window.removeEventListener("resize", place)
        window.removeEventListener("scroll", place, true)
      }
    }
    pop.addEventListener("beforetoggle", onBefore)
    pop.addEventListener("toggle", onToggle)
    return () => {
      clearTimeout(closing)
      pop.removeEventListener("beforetoggle", onBefore)
      pop.removeEventListener("toggle", onToggle)
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [anchor, align, popRef, sheet])

  return (
    <div
      ref={popRef}
      {...{ popover: "auto" }}
      role="dialog"
      aria-label={TITLE}
      style={tint(current)}
      className={cx("wsn wsn-glass wsn-pop", sheet && "wsn-pop--sheet")}
    >
      {sheet && <span aria-hidden className="wsn-sheet-handle" />}
      {/* Scrolls when "All platforms" overflows, but never shows a bar (Owen's page note, 7 Dec 2026). */}
      <div className="wsn-scroll">{open && <SwitchPanel current={current} name={name} homeHref={homeHref} />}</div>
    </div>
  )
}

/**
 * The switcher's trigger.
 *  - `rail`: the rail's title, a filled 64px button: logo, name, "Switch platform", up-down chevrons.
 *    `collapsed` = the logo only (an icon rail).
 *  - `bar`: the top bar's logo + name + chevron, for platforms without a rail and for phones.
 *  - `dock`: the round WorldStreet button in the middle of the phone dock (<WsDock>); the panel rises as a sheet.
 */
export function PlatformSwitcher({
  current,
  name,
  homeHref = "/",
  variant = "rail",
  collapsed = false,
  className,
}: {
  /** The platform id in WS_PLATFORMS (forex, crypto, prediction …). */
  current: string
  /** The name shown, when it differs from the shared list's. */
  name?: string
  /** Where "You're on <platform>" goes. */
  homeHref?: string
  variant?: "rail" | "bar" | "dock"
  collapsed?: boolean
  className?: string
}) {
  const label = nameOf(current, name)
  const rail = variant === "rail"
  const dock = variant === "dock"
  const icon = rail && collapsed
  const btn = React.useRef<HTMLButtonElement>(null)
  const pop = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  // The native invoker link: the button toggles the popover and is exempt from its light dismiss.
  React.useEffect(() => {
    if (btn.current && pop.current) (btn.current as HTMLButtonElement & { popoverTargetElement: Element | null }).popoverTargetElement = pop.current
  }, [])

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={`${label}, switch platforms`}
        aria-haspopup="dialog"
        title="Switch platforms"
        data-open={open || undefined}
        style={tint(current)}
        className={cx("wsn wsn-trigger", dock ? "wsn-trigger--dock" : rail ? "wsn-trigger--rail" : "wsn-trigger--bar", icon && "wsn-trigger--icon", className)}
      >
        <PlatformLogo id={dock ? "worldstreet" : current} size={dock ? 46 : rail ? 42 : 32} />
        {!icon && !dock && (
          <span className="wsn-trigger-text">
            <span className="wsn-trigger-name" translate="no">
              {label}
            </span>
            {rail && <span className="wsn-trigger-sub">{TITLE}</span>}
          </span>
        )}
        {!icon && !dock && <Glyph name={rail ? "chevrons-up-down" : "chevron-down"} className={cx("wsn-trigger-chev", !rail && "wsn-turn")} />}
      </button>
      <SwitcherPopup current={current} name={label} homeHref={homeHref} anchor={btn} align="start" popRef={pop} onOpenChange={setOpen} sheet={dock} />
    </>
  )
}

/**
 * The same panel, opened from the account menu's "Switch platform" (Owen's page notes, 7 Dec 2026). No trigger of
 * its own: the menu item sets `open`, and it hangs under the account picture (`anchor`), aligned to its end.
 */
export function PlatformSwitcherPanel({
  open,
  onOpenChange,
  anchor,
  current,
  name,
  homeHref = "/",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  anchor: React.RefObject<HTMLElement | null>
  current: string
  name?: string
  homeHref?: string
}) {
  const pop = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const p = pop.current
    if (!p) return
    // No Popover API (Safari 16): the panel is a plain box, and nav.css shows it while data-open is set.
    if (!POPOVER_API) {
      p.toggleAttribute("data-open", open)
      return
    }
    // A menu that closes on select can still be tearing down, so open on the next frame.
    if (open && !p.matches(":popover-open")) {
      const id = requestAnimationFrame(() => p.isConnected && !p.matches(":popover-open") && p.showPopover())
      return () => cancelAnimationFrame(id)
    }
    if (!open && p.matches(":popover-open")) p.hidePopover()
  }, [open])

  return (
    <SwitcherPopup
      current={current}
      name={nameOf(current, name)}
      homeHref={homeHref}
      anchor={anchor}
      align="end"
      popRef={pop}
      onOpenChange={(o) => o !== open && onOpenChange(o)}
    />
  )
}
