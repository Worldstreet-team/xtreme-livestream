"use client"

import * as React from "react"
import { PlatformSwitcherPanel } from "@/ws/nav/platform-switcher"

/** The nine-dot button for landing headers: it opens the WorldStreet platform switcher under itself. */
export function PlatformDots({ current, name, homeHref, className }: { current: string; name?: string; homeHref?: string; className?: string }) {
  const [open, setOpen] = React.useState(false)
  const dots = React.useRef<HTMLButtonElement>(null)
  const wasOpen = React.useRef(false)

  return (
    <>
      <button
        ref={dots}
        type="button"
        // The panel closes itself on a press outside it, so toggle from what it was when the press began.
        onPointerDown={() => {
          wasOpen.current = open
        }}
        onClick={(e) => setOpen(e.detail ? !wasOpen.current : !open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="All WorldStreet platforms"
        title="All platforms"
        // currentColor, so the button takes the header's own text colour on light and dark bars.
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full opacity-80 transition hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)] hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current aria-expanded:bg-[color-mix(in_srgb,currentColor_12%,transparent)] aria-expanded:opacity-100 ${className ?? ""}`}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-5 w-5">
          {[5, 12, 19].flatMap((y) => [5, 12, 19].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />))}
        </svg>
      </button>
      <PlatformSwitcherPanel open={open} onOpenChange={setOpen} anchor={dots} current={current} name={name} homeHref={homeHref} />
    </>
  )
}
