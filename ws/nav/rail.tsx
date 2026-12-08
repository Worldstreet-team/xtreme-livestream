"use client"
// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.
/**
 * The WorldStreet rail: THE sidebar for every dashboard (Owen, 7 Dec 2026), the Academy's arrangement. The platform
 * switcher is the title, the app's own rows under it, fading out at the bottom. No profile card and no promo in the
 * rail: the account lives in the top bar's picture, whose menu has "Switch platform" (<PlatformSwitcherPanel>).
 * Liquid glass floating over the page; `bare` drops the glass and the float for a rail drawn inside a sheet or a
 * drawer that is already glass. Each app keeps its own links, icons, badges and active-page logic and passes them in.
 * Standalone like the switcher: React only, styled by ws/nav/nav.css.
 */
import * as React from "react"

import { PlatformSwitcher } from "./platform-switcher"

export type RailItem = {
  href: string
  label: string
  icon?: React.ReactNode
  active?: boolean
  badge?: React.ReactNode
  onClick?: (e: React.MouseEvent) => void
  /** No page yet: listed, not linked. */
  soon?: boolean
}
export type RailSection = { label?: string; items: RailItem[] }
/** What the rail hands its link component: a plain <a> and next/link both take it (a router Link that wants `to` needs a one-line adapter). */
export type RailLinkProps = {
  href: string
  className?: string
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void
  "aria-current"?: "page"
  children?: React.ReactNode
}

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")

export function WsRail({
  current,
  name,
  homeHref = "/",
  sections,
  children,
  linkAs: L = "a",
  bare = false,
  className,
}: {
  current: string
  name?: string
  homeHref?: string
  sections: RailSection[]
  /** Extra content after the rows. */
  children?: React.ReactNode
  /** The app's link component (next/link). */
  linkAs?: React.ElementType<RailLinkProps>
  bare?: boolean
  className?: string
}) {
  return (
    <aside className={cx("wsn wsn-rail", bare ? "wsn-rail--bare" : "wsn-glass", className)}>
      <div className="wsn-rail-head">
        <PlatformSwitcher current={current} name={name} homeHref={homeHref} variant="rail" />
      </div>
      <nav aria-label={`${name ?? current} navigation`} className="wsn-rail-nav ws-rail-fade">
        {sections.map((s, i) => (
          <div key={s.label ?? i} className="wsn-rail-group">
            {s.label && <p className="wsn-label wsn-rail-label">{s.label}</p>}
            {s.items.map((it) =>
              it.soon ? (
                <span key={it.label} aria-disabled className="wsn-row wsn-row--soon">
                  {it.icon}
                  <span className="wsn-row-text">{it.label}</span>
                  <span className="wsn-soon">Soon</span>
                </span>
              ) : (
                <L
                  key={it.href + it.label}
                  href={it.href}
                  onClick={it.onClick}
                  aria-current={it.active ? "page" : undefined}
                  className="wsn-row"
                >
                  {it.icon}
                  <span className="wsn-row-text">{it.label}</span>
                  {it.badge != null && it.badge !== false && <span className="wsn-badge">{it.badge}</span>}
                </L>
              ),
            )}
          </div>
        ))}
        {children}
        {/* The design system's licence asks for a visible credit (Joshua Miller). */}
        <p className="wsn-credit">
          Built with the{" "}
          <a href="https://worldstreet-ds.vercel.app" target="_blank" rel="noopener noreferrer">
            WorldStreet design system
          </a>{" "}
          by Joshua Miller
        </p>
      </nav>
    </aside>
  )
}
