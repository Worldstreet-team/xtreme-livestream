'use client';
// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.

import type { ElementType, ReactNode } from 'react';
import { PlatformSwitcher } from './platform-switcher';
import { WS_PLATFORMS } from './platform-switcher-data';
import { WS_PLATFORM_LOGOS } from './platform-switcher-logos';

export type PlatformSidebarItem = {
  href: string;
  label: string;
  icon?: ReactNode;
  active?: boolean;
  badge?: ReactNode;
  onClick?: () => void;
};
export type PlatformSidebarSection = { label?: string; items: PlatformSidebarItem[] };

/**
 * The one WorldStreet sidebar, WorldSpace's arrangement (Owen, 4 Dec: "the same sidebar for all
 * platforms"): the app's logo and name, the platform switcher pill under it, then the app's own
 * nav, then an optional foot (account card, sign out). Each app keeps its links, icons, badges and
 * active-page logic and passes them in; the look lives here. `linkAs` takes the app's link
 * component (next/link). Tint with --ws-switch-accent / --ws-switch-ink like the switcher.
 */
export function PlatformSidebar({
  current,
  sections,
  footer,
  action,
  children,
  homeHref = '/',
  linkAs: L = 'a',
  className,
}: {
  current: string;
  sections: PlatformSidebarSection[];
  footer?: ReactNode;
  /** The app's one primary action (New meeting, Go live), between the switcher and the nav. */
  action?: ReactNode;
  /** Extra nav content after the sections (a CTA button, a promo card). */
  children?: ReactNode;
  homeHref?: string;
  linkAs?: ElementType;
  className?: string;
}) {
  const p = WS_PLATFORMS.find((x) => x.id === current);
  const logo = WS_PLATFORM_LOGOS[current as keyof typeof WS_PLATFORM_LOGOS];
  return (
    <aside className={['ws-side', className].filter(Boolean).join(' ')}>
      <L href={homeHref} className="ws-side-brand">
        {logo && <img src={logo} alt="" className="ws-side-logo" />}
        <span className="ws-side-name">{p?.name ?? current}</span>
      </L>
      <PlatformSwitcher current={current} brand="worldstreet" className="ws-side-switch" />
      {action && <div className="ws-side-action">{action}</div>}
      <nav className="ws-side-nav">
        {sections.map((s, i) => (
          <div key={s.label ?? i} className="ws-side-section">
            {s.label && <p className="ws-side-label">{s.label}</p>}
            {s.items.map((it) => (
              <L
                key={it.href + it.label}
                href={it.href}
                onClick={it.onClick}
                aria-current={it.active ? 'page' : undefined}
                data-active={it.active ? '' : undefined}
                className="ws-side-item"
              >
                {it.icon && <span className="ws-side-icon">{it.icon}</span>}
                <span className="ws-side-text">{it.label}</span>
                {it.badge != null && it.badge !== false && <span className="ws-side-badge">{it.badge}</span>}
              </L>
            ))}
          </div>
        ))}
        {children}
      </nav>
      {footer && <div className="ws-side-foot">{footer}</div>}
    </aside>
  );
}
