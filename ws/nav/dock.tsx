"use client"
// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.
/**
 * The WorldStreet phone dock: THE bottom taskbar for every dashboard (Owen, 8 Dec 2026), Crypto's arrangement. A
 * floating glass capsule: the app's own destinations either side (two and two reads best), and in the middle the
 * round WorldStreet button, which opens the platform switcher as a sheet rising out of the dock.
 * Phones only: hidden from 768px up (`upTo="lg"` = from 1024px up). Put `wsn-dock-space` (`wsn-dock-space--lg` with `upTo="lg"`; or your own bottom
 * padding) on the page's scroller so the last row clears the dock. Standalone like the rest of the kit.
 */
import * as React from "react"

import { PlatformSwitcher } from "./platform-switcher"
import type { RailLinkProps } from "./rail"

export type DockItem = {
  href: string
  label: string
  icon?: React.ReactNode
  active?: boolean
  onClick?: (e: React.MouseEvent) => void
}

export function WsDock({
  current,
  name,
  homeHref = "/",
  items,
  linkAs: L = "a",
  upTo = "md",
  className,
}: {
  current: string
  name?: string
  homeHref?: string
  /** The app's own destinations, split either side of the switcher. Four at most. */
  items: DockItem[]
  /** The app's link component (next/link). */
  linkAs?: React.ElementType<RailLinkProps>
  /** The breakpoint the app's desktop navigation takes over at. */
  upTo?: "md" | "lg"
  className?: string
}) {
  const half = Math.ceil(items.length / 2)
  const link = (it: DockItem) => (
    <L key={it.href + it.label} href={it.href} onClick={it.onClick} aria-current={it.active ? "page" : undefined} className="wsn-dock-item">
      {it.icon}
      <span>{it.label}</span>
    </L>
  )
  return (
    <nav aria-label={`${name ?? current} quick navigation`} className={["wsn wsn-dock", upTo === "lg" && "wsn-dock--lg", className].filter(Boolean).join(" ")}>
      <div className="wsn-glass wsn-dock-bar">
        {items.slice(0, half).map(link)}
        <PlatformSwitcher current={current} name={name} homeHref={homeHref} variant="dock" />
        {items.slice(half).map(link)}
      </div>
    </nav>
  )
}
