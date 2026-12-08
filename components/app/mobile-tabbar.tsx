"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HouseLine, Compass, PlayCircle, ChatCircleDots } from "@/components/icons";
import { useAuth } from "@/lib/auth-context";
import { UnreadNumber, useUnreadBadge } from "@/components/app/messages/unread-badge";
import { WsDock } from "@/ws/nav/dock";

/**
 * The phone's primary navigation is the shared WorldStreet dock (ws/nav): Home and Browse, the round
 * WorldStreet button (the platform switcher), Live feed and Messages. Following lives in the drawer
 * (owner, 2026-09-24). Go live left the bar when the dock arrived: it is the floating button again
 * (GoLiveFab). Messages carries the unread count: it pops in, then rolls, and the icon shakes once when
 * another conversation becomes unread (owner's pick, 2026-09-26).
 */

const TABS = [
  { label: "Home", href: "/explore", icon: HouseLine },
  { label: "Browse", href: "/browse", icon: Compass },
  { label: "Feed", href: "/feed", icon: PlayCircle },
  { label: "Messages", href: "/messages", icon: ChatCircleDots },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const unread = useUnreadBadge(Boolean(user));

  // No dock on the watch page or the feed: the picture owns the screen.
  if (pathname.startsWith("/stream/") || pathname === "/feed") return null;

  const is = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <WsDock
      current="xtream"
      homeHref="/explore"
      linkAs={Link}
      upTo="md"
      items={TABS.map((t) => {
        const active = is(t.href);
        const glyph = <t.icon size={20} weight={active ? "fill" : "regular"} aria-hidden />;
        return {
          href: t.href,
          label: t.label,
          active,
          icon:
            t.href === "/messages" ? (
              <span className="relative">
                <span ref={unread.iconRef} className="block">
                  {glyph}
                </span>
                {unread.shown > 0 && (
                  <span
                    ref={unread.badgeRef}
                    className="absolute -top-1.5 left-[11px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-chili px-1 text-[10px] leading-none font-bold text-white tabular-nums ring-2 ring-background"
                  >
                    <UnreadNumber count={unread.shown} />
                  </span>
                )}
              </span>
            ) : (
              glyph
            ),
        };
      })}
    />
  );
}
