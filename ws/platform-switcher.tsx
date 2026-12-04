'use client';
// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import { WS_PLATFORMS, WS_VIVID_URL, readRecent, recentPlatforms, writeRecent, type WsPlatform } from './platform-switcher-data';
import { WS_PLATFORM_LOGOS } from './platform-switcher-logos';

export { WS_PLATFORMS, WS_VIVID_URL, type WsPlatform, type WsPlatformGroup, type WsPlatformIcon } from './platform-switcher-data';

type Paths = { b?: string; s?: string; f?: string };

/** Duotone glyphs copied from the kit's icon map (icon.tsx), so this file needs no icon library. */
const ICON_PATHS: Record<string, Paths> = {
  sparkle: { s: 'M12 2c.7 5.3 4.7 9.3 10 10-5.3.7-9.3 4.7-10 10-.7-5.3-4.7-9.3-10-10 5.3-.7 9.3-4.7 10-10z', b: 'M19.5 1.5c.2 1.3 1.2 2.3 2.5 2.5-1.3.2-2.3 1.2-2.5 2.5-.2-1.3-1.2-2.3-2.5-2.5 1.3-.2 2.3-1.2 2.5-2.5z' },
  plus: { f: 'M12 5v14M5 12h14' },
  'chevron-down': { f: 'M6 9l6 6 6-6' },
  'chevrons-up-down': { f: 'M7 15l5 5 5-5M7 9l5-5 5 5' },
  book: { f: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20' },
  bitcoin: { f: 'M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727' },
  'candlestick-chart': { b: 'M16 5h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1z', f: 'M9 5v4M8 9h2a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1zM9 15v2M17 3v2M16 5h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1zM17 13v3M3 3v16a2 2 0 0 0 2 2h16' },
  'trending-up': { f: 'M16 7h6v6M22 7l-8.5 8.5-5-5L2 17' },
  play: { b: 'M7 4.5v15a1 1 0 001.5.9l12-7.5a1 1 0 000-1.8l-12-7.5A1 1 0 007 4.5z', f: 'M7 4.5v15a1 1 0 001.5.9l12-7.5a1 1 0 000-1.8l-12-7.5A1 1 0 007 4.5z' },
  chat: { b: 'M4 6a3 3 0 013-3h10a3 3 0 013 3v8a3 3 0 01-3 3H9.5L5 20.5V17a1 1 0 01-1-1z', f: 'M4 6a3 3 0 013-3h10a3 3 0 013 3v8a3 3 0 01-3 3H9.5L5 20.5V17a1 1 0 01-1-1zM8.5 8.5h7M8.5 12h4.5' },
  gamepad: { b: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2z', f: 'M6 12L10 12M8 10L8 14M15 13L15.01 13M18 11L18.01 11M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2z' },
  'shopping-bag': { b: 'M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z', f: 'M16 10a4 4 0 0 1-8 0M3.103 6.034h17.794M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z' },
  clapperboard: { b: 'M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', f: 'M12.296 3.464l3.02 3.956M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3zM3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM6.18 5.276l3.1 3.899' },
  video: { b: 'M5 6h7a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-7a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3z', f: 'M5 6h7a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-7a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3zM15 10.5l5.5-3.5v10L15 13.5' },
  toolbox: { f: 'M16 12v4M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2M17 6a2 2 0 011.414.586l3 3A2 2 0 0122 11v8a2 2 0 01-2 2H4a2 2 0 01-2-2v-8a2 2 0 01.586-1.414l3-3A2 2 0 017 6zM2 14h20M8 12v4' },
  live: { f: 'M4.9 16.1C1 12.2 1 5.8 4.9 1.9M7.8 4.7a6.14 6.14 0 0 0-.8 7.5M10 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M16.2 4.8c2 2 2.26 5.11.8 7.47M19.1 1.9a9.96 9.96 0 0 1 0 14.1M9.5 18h5M8 22l4-11 4 11' },
  'heart-pulse': { b: 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5', f: 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27' },
  globe: { b: 'M12 3a9 9 0 110 18 9 9 0 010-18z', f: 'M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z' },
  bolt: { b: 'M13 2L4 14h7l-1 8 9-12h-7z', f: 'M13 2L4 14h7l-1 8 9-12h-7z' },
};

function Glyph({ name }: { name: string }) {
  const p = ICON_PATHS[name];
  if (!p) return null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="ws-switch-glyph">
      {p.b && <path d={p.b} fill="currentColor" fillOpacity={0.35} />}
      {p.s && <path d={p.s} fill="currentColor" />}
      {p.f && <path d={p.f} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** The WorldStreet mark, drawn inline so a vendored copy needs no image file. */
function Mark() {
  return (
    <svg viewBox="0 0 206 118" aria-hidden="true" focusable="false" className="ws-switch-mark">
      <path fill="#FFCC29" d="M0 0h76l27 47-35 71zM130 0h76l-68 118-35-71z" />
    </svg>
  );
}

const tint = (p?: WsPlatform): CSSProperties | undefined => (p?.color ? ({ '--ws-switch-tile': p.color } as CSSProperties) : undefined);

/** A platform's chip: its glyph, or its first letter when it has no icon (the hub). */
function Chip({ p }: { p?: WsPlatform }) {
  const logo = p && WS_PLATFORM_LOGOS[p.id];
  // The platform's real logo, in its own colours on a quiet chip. No logo yet: the coloured glyph tile below.
  if (logo)
    return (
      <span className="ws-switch-chip" data-logo="">
        <img src={logo} alt="" />
      </span>
    );
  if (!p?.icon) return <span className="ws-switch-chip" style={tint(p)} data-letter="">{p?.name.charAt(0) ?? 'W'}</span>;
  return (
    <span className="ws-switch-chip" style={tint(p)}>
      <Glyph name={p.icon} />
    </span>
  );
}

/** `i` is the tile's place in the panel: the tiles pop in one after another. */
function Tile({ p, onPick, i }: { p: WsPlatform; onPick: (id: string) => void; i: number }) {
  return (
    <li style={{ '--i': i } as CSSProperties}>
      <a className="ws-switch-tile" href={p.href} onClick={() => onPick(p.id)}>
        <Chip p={p} />
        <span className="ws-switch-tile-name">{p.name}</span>
      </a>
    </li>
  );
}

/**
 * The panel on its own: where you are, recently opened platforms, every other platform, and Ask Vivid. Use it from your own button: pass `open`,
 * `onClose`, and `anchorRef` (your button, so clicking it isn't "outside").
 * Esc closes and returns focus to the anchor; Tab cycles inside while open.
 * With an anchor it opens in the browser's top layer (Popover API), so a sidebar's overflow or a
 * blurred or transformed parent can't clip it; `side` and `align` say where it hangs from the anchor.
 */
export function PlatformPanel({
  current,
  open,
  onClose,
  anchorRef,
  side = 'bottom',
  align = 'start',
  id,
  className,
}: {
  current?: string;
  open: boolean;
  onClose: () => void;
  anchorRef?: RefObject<HTMLElement | null>;
  side?: 'bottom' | 'right';
  align?: 'start' | 'end';
  id?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [recent, setRecent] = useState<WsPlatform[]>([]);
  const cur = WS_PLATFORMS.find((p) => p.id === current);
  const others = WS_PLATFORMS.filter((p) => p.id !== current && !recent.some((r) => r.id === p.id));

  // Read recents and focus the panel each time it opens (not on the server, so no hydration mismatch).
  useEffect(() => {
    if (!open) return;
    setRecent(recentPlatforms(readRecent(), current));
    ref.current?.focus();
  }, [open, current]);

  // Top layer: placed from the anchor's box (CSS reads --_x / --_y on desktop; phones get the bottom sheet).
  // No Popover API or no anchor: it stays the absolute popover under the trigger.
  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    const anchor = anchorRef?.current;
    if (!open || !el || !anchor || !el.showPopover) return;
    const place = () => {
      const a = anchor.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let x = side === 'right' ? a.right + 10 : align === 'end' ? a.right - w : a.left;
      const y = side === 'right' ? a.top : a.bottom + 10;
      // Too tall to hang below: sit beside the trigger and slide up, so the whole panel shows without scrolling.
      if (side !== 'right' && y + h > vh - 12) {
        if (a.right + 10 + w <= vw - 12) x = a.right + 10;
        else if (a.left - 10 - w >= 12) x = a.left - 10 - w;
      }
      el.style.setProperty('--_x', `${Math.max(12, Math.min(x, vw - w - 12))}px`);
      el.style.setProperty('--_y', `${Math.max(12, Math.min(y, vh - h - 12))}px`);
    };
    el.showPopover();
    place();
    const ro = new ResizeObserver(place); // the recents row arrives a render later
    ro.observe(el);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      if (el.matches(':popover-open')) el.hidePopover?.();
    };
  }, [open, anchorRef, side, align]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      onClose();
      anchorRef?.current?.focus();
    };
    const onDown = (e: globalThis.PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchorRef?.current?.contains(t)) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, onClose, anchorRef]);

  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const pick = (pid: string) => writeRecent(pid);

  return (
    <>
      {open && <div className="ws-switch-backdrop" aria-hidden="true" />}
      <div
        id={id}
        ref={ref}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        hidden={!open}
        {...(anchorRef ? ({ popover: 'manual' } as object) : null)}
        onKeyDown={trap}
        className={['ws-switch-panel', className].filter(Boolean).join(' ')}
      >
        <div className="ws-switch-head" aria-current="page">
          <Chip p={cur} />
          <span>
            <span className="ws-switch-muted">You&apos;re on</span>
            <span id={titleId} className="ws-switch-title">{cur?.name ?? current}</span>
          </span>
        </div>

        {recent.length > 0 && (
          <section>
            <h3 className="ws-switch-label">Jump back in</h3>
            <ul className="ws-switch-grid">
              {recent.map((p, i) => (
                <Tile key={p.id} p={p} onPick={pick} i={i} />
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="ws-switch-label">More from WorldStreet</h3>
          <ul className="ws-switch-grid">
            {others.map((p, i) => (
              <Tile key={p.id} p={p} onPick={pick} i={recent.length + i} />
            ))}
          </ul>
        </section>

        <a className="ws-switch-vivid" href={WS_VIVID_URL}>
          <Glyph name="sparkle" />
          Ask Vivid
        </a>
      </div>
    </>
  );
}

/**
 * Trigger pill plus panel. `current` is a platform id from WS_PLATFORMS. `collapsed` shows only the
 * icon (for an icon rail); `side="right"` opens the panel to the right of the trigger.
 * `variant="bar"` is the top-bar trigger: the WorldStreet mark and a caret, placed before the app's
 * own logo. `align="end"` hangs the panel from the trigger's right edge (for a trigger on the right).
 * On phones (under 768px) the panel becomes a bottom sheet, via CSS only.
 */
export function PlatformSwitcher({
  current,
  collapsed = false,
  side = 'bottom',
  variant = 'pill',
  align = 'start',
  brand = 'current',
  className,
}: {
  current?: string;
  collapsed?: boolean;
  side?: 'bottom' | 'right';
  variant?: 'pill' | 'bar';
  align?: 'start' | 'end';
  /** 'worldstreet': the pill shows WorldStreet, not the app, for a pill under the app's own logo. */
  brand?: 'current' | 'worldstreet';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const cur = WS_PLATFORMS.find((p) => p.id === current);
  const shown = brand === 'worldstreet' ? WS_PLATFORMS.find((p) => p.id === 'worldstreet') : cur;
  const name = brand === 'worldstreet' ? 'WorldStreet' : shown?.name ?? current ?? 'WorldStreet';
  const bar = variant === 'bar';
  const cls = ['ws-switch', collapsed && 'ws-switch--collapsed', side === 'right' && 'ws-switch--right', bar && 'ws-switch--bar', align === 'end' && 'ws-switch--end', className].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <button
        ref={trigger}
        type="button"
        className="ws-switch-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        aria-label={collapsed || bar ? `${name}, switch platforms` : undefined}
        title={bar ? 'Switch platforms' : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {bar ? (
          <>
            <Mark />
            <span className="ws-switch-caret">
              <Glyph name="chevron-down" />
            </span>
          </>
        ) : (
          <Chip p={shown} />
        )}
        {!collapsed && !bar && (
          <>
            <span className="ws-switch-trigger-text">
              <span className="ws-switch-trigger-name">{name}</span>
              <span className="ws-switch-trigger-hint">Switch platform</span>
            </span>
            <span className="ws-switch-caret">
              <Glyph name="chevrons-up-down" />
            </span>
          </>
        )}
      </button>
      <PlatformPanel id={id} current={current} open={open} onClose={() => setOpen(false)} anchorRef={trigger} side={side} align={align} />
    </div>
  );
}
