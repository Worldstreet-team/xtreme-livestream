"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HouseLine, Compass, HeartStraight } from "@/components/icons";
import { WsDock } from "@/ws/nav/dock";

/**
 * The phone's primary navigation is the shared WorldStreet dock (ws/nav), with the three tabs Figma's touch
 * screens draw: Home, Browse and Following, and the dock's own round WorldStreet button (the platform
 * switcher) between them. The live feed and Messages moved into the menu your picture opens, which carries the
 * unread dot. Go live is the floating button (GoLiveFab).
 */

const TABS = [
  { label: "Home", href: "/explore", icon: HouseLine },
  { label: "Browse", href: "/browse", icon: Compass },
  { label: "Following", href: "/following", icon: HeartStraight },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();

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
        return { href: t.href, label: t.label, active, icon: <t.icon size={20} weight={active ? "fill" : "regular"} aria-hidden /> };
      })}
    />
  );
}
