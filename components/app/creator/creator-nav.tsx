"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  SignalStream,
  CaretDown,
  CaretRight,
  ChartBar,
  ClapperboardText,
  GearIcon,
  House,
  Shield,
  VideoCamera,
  X,
} from "@/components/icons";
import { BrandMark } from "@/components/ui/brand-mark";
import { useLiveSession } from "@/lib/live-session";
import { cn } from "@/lib/utils";

/**
 * The creator area's own bar (Figma 09, "Creator / Navigation"): the mark, Creator Home, Studio, Control Room and
 * More (the creator tools), and on the right where the broadcast stands. It stands in for the app's rail and top
 * bar on /studio and /creator, and stays up while you're live, so the Control Room is always one tap away.
 *
 * Control Room is the studio's live view: the same mounted studio, on ?view=control, so the broadcast never
 * restarts on the way between them.
 */

export const CREATOR_TOOLS = [
  { label: "Overview", href: "/creator", icon: House },
  { label: "Content", href: "/creator/content", icon: ClapperboardText },
  { label: "Analytics", href: "/creator/analytics", icon: ChartBar },
  { label: "Community", href: "/creator/community", icon: Shield },
  { label: "Alerts", href: "/creator/alerts", icon: Bell },
  { label: "Settings", href: "/creator/settings", icon: GearIcon },
] as const;

export type CreatorPlace = "home" | "studio" | "control" | "tools";

/** Which of the bar's places a URL is. */
export function creatorPlace(pathname: string, view: string | null, live = false): CreatorPlace {
  // On air, the Studio is the Control Room (Figma 05).
  if (pathname === "/studio") return view === "control" || live ? "control" : "studio";
  if (pathname === "/creator") return "home";
  return "tools";
}

const PLACES = [
  { id: "home", label: "Creator Home", href: "/creator", icon: House },
  { id: "studio", label: "Studio", href: "/studio", icon: VideoCamera },
  { id: "control", label: "Control Room", href: "/studio?view=control", icon: SignalStream },
] as const;

export function CreatorNav() {
  return (
    <Suspense fallback={<Bar place="studio" />}>
      <WithPlace />
    </Suspense>
  );
}

function WithPlace() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const live = useLiveSession();
  return <Bar place={creatorPlace(pathname, view, Boolean(live))} />;
}

function Bar({ place }: { place: CreatorPlace }) {
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <header className="relative bg-canvas-subtle">
      {/* Desktop and tablet: one row, 64px and a hairline (Figma). */}
      <div className="hidden h-16 items-center gap-6 px-6 md:flex">
        <Mark />
        <nav aria-label="Creator" className="flex items-center gap-2">
          {PLACES.map((p) => (
            <PlaceLink key={p.id} place={p} active={place === p.id} />
          ))}
          <MoreButton open={moreOpen} onToggle={() => setMoreOpen((v) => !v)} active={place === "tools"} />
        </nav>
        <span className="flex-1" />
        <Status />
      </div>
      {/* Phones: the mark, More and the status, then the three places as a segmented row (Figma, Mobile · Chat). */}
      <div className="md:hidden">
        <div className="flex h-[60px] items-center gap-3 px-4">
          <Mark compact />
          <span className="flex-1" />
          <button
            type="button"
            data-creator-more
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className="press h-9 rounded-full px-3 text-sm font-medium text-subtle transition-colors hover:text-foreground"
          >
            More
          </button>
          <Status />
        </div>
        <nav aria-label="Creator" className="grid grid-cols-3 gap-1 px-2 pb-2">
          {PLACES.map((p) => (
            <Link
              key={p.id}
              href={p.href}
              aria-current={place === p.id ? "page" : undefined}
              className={cn(
                "press flex h-11 items-center justify-center rounded-full text-[13px] font-medium transition-colors",
                place === p.id ? "bg-surface-hover text-foreground" : "text-subtle hover:text-foreground"
              )}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </div>
      <div aria-hidden className="h-px bg-line-subtle" />
      <MoreMenu open={moreOpen} onClose={() => setMoreOpen(false)} />
    </header>
  );
}

function Mark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/explore" aria-label="Xstream home" className="press flex shrink-0 items-center gap-3">
      <BrandMark size={compact ? 22 : 24} />
      <span className={cn("font-semibold tracking-tight text-foreground", compact ? "text-[17px]" : "text-xl")}>Xstream</span>
    </Link>
  );
}

function PlaceLink({ place, active }: { place: (typeof PLACES)[number]; active: boolean }) {
  const Icon = place.icon;
  return (
    <Link
      href={place.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "press flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors",
        active ? "bg-surface-hover text-foreground" : "text-subtle hover:bg-surface-hover/60 hover:text-foreground"
      )}
    >
      <Icon size={20} weight={active ? "fill" : "regular"} />
      {place.label}
    </Link>
  );
}

function MoreButton({ open, onToggle, active }: { open: boolean; onToggle: () => void; active: boolean }) {
  return (
    <button
      type="button"
      data-creator-more
      onClick={onToggle}
      aria-expanded={open}
      aria-haspopup="menu"
      className={cn(
        "press flex h-10 items-center gap-1.5 rounded-full px-5 text-sm font-medium transition-colors",
        open || active ? "bg-surface-hover text-foreground" : "text-subtle hover:bg-surface-hover/60 hover:text-foreground"
      )}
    >
      More
      <CaretDown size={14} className={cn("transition-transform", open && "rotate-180")} />
    </button>
  );
}

/** Figma 24, "Creator menu": the creator tools, and the way back to watching. */
function MoreMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest("[data-creator-more]")) onClose();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
    };
  }, [open, onClose]);
  // A link inside closes it.
  useEffect(() => onClose(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Creator menu"
      className="animate-rise absolute top-full right-4 z-50 mt-2 w-[min(340px,calc(100vw-2rem))] rounded-[20px] bg-surface-elevated p-2 shadow-popover md:right-auto md:left-[520px]"
    >
      <div className="flex h-12 items-center justify-between pr-1 pl-3">
        <p className="text-base font-semibold text-foreground">Creator menu</p>
        <button type="button" onClick={onClose} aria-label="Close menu" className="press flex size-9 items-center justify-center rounded-full text-foreground hover:bg-surface-hover">
          <X size={18} />
        </button>
      </div>
      {CREATOR_TOOLS.filter((t) => t.href !== "/creator").map((t) => {
        const Icon = t.icon;
        return (
          <Link key={t.href} role="menuitem" href={t.href} className="press flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-subtle transition-colors hover:bg-surface-hover hover:text-foreground">
            <Icon size={18} />
            <span className="flex-1">{t.label}</span>
            <CaretRight size={16} />
          </Link>
        );
      })}
      <div aria-hidden className="mx-3 my-2 h-px bg-line-subtle" />
      <Link role="menuitem" href="/explore" className="press flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-subtle transition-colors hover:bg-surface-hover hover:text-foreground">
        <ArrowLeft size={18} />
        Back to watching
      </Link>
    </div>
  );
}

/** Where the broadcast stands, in Figma's status pill: live with its clock, getting back on, or not live. */
function Status() {
  const live = useLiveSession();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);
  if (!live)
    return <span className="flex h-6 shrink-0 items-center rounded-full bg-surface-elevated px-3 text-xs font-medium text-muted-foreground">Not live</span>;
  const back = live.state !== "live";
  return (
    <span className={cn("flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-surface-elevated px-3 text-xs font-medium", back ? "text-ember-hi" : "text-chili-hi")}>
      <span aria-hidden className={cn("size-1.5 rounded-full", back ? "bg-ember" : "animate-pulse bg-chili")} />
      {back ? "Reconnecting" : <>Live · <span className="font-mono tabular-nums">{clock(now - live.startedAt)}</span></>}
    </span>
  );
}

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
