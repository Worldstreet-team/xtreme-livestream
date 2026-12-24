"use client";

import { SIGN_IN_URL } from "@/lib/auth-urls";
import { PlatformSwitcher } from "@/ws/nav/platform-switcher";
import { PlatformDots } from "@/components/platform-dots";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MagnifyingGlass, SignIn, X, SidebarSimple } from "@/components/icons";
import { VividLauncher } from "@/components/vivid/vivid-voice-control";
import { PointsChip } from "@/components/app/points-chip";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useUnreadThreads } from "@/lib/messaging";
import { CATEGORY_GROUPS, formatNumber } from "@/lib/categories";
import { StreamArt } from "@/components/app/stream-art";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/user-avatar";
import { NotificationsBell } from "@/components/app/notifications-bell";
import { Tip } from "@/components/ui/tip";

/**
 * The bar across the top of every page.
 *
 * Desktop: only controls (owner, 2026-09-24: "no isolated text, no live
 * now — just professional"): search dead centre with its ⌘K hint, then your
 * points, Ask Vivid, the bell and you. Go live lives in the rail, not here
 * (owner, 2026-09-24); on phones it floats above the tab bar. It is always
 * in view (sticky glass) and it is the one place search lives.
 *
 * Phones: your face (or the menu, signed out) and the brand on the left,
 * then Vivid's orb and the bell on the right — Vivid took search's
 * seat (owner's pick 3B, 2026-09-23), and search opens from Browse as a
 * full-width row over this bar. Your face opens the account drawer; the
 * four places to go are on the tab bar below.
 *
 * Tablets (768–1024px) are the phone bar's cousins: the desktop grid needs
 * the page title, a 600px search and three actions, which is more than the
 * width beside the rail can hold, so the title and the button labels wait
 * for `lg`.
 *
 * Search resolves as you type against channels (server) and categories
 * (local taxonomy); Enter hands the term to the Explore page.
 */


/** A channel from /api/users/search (the server's `channels`), with its live stream when it's on air. */
interface ChannelHit {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  isLive: boolean;
  stream: { id: string; title: string; category: string; viewers: number } | null;
}

/** A live stream from /api/streams?live=true&search=, by title. */
interface StreamHit {
  _id: string;
  title: string;
  category: string;
  viewers: number;
  thumbnailUrl: string | null;
  streamerId: { username: string; displayName: string };
}

/** Figma's search results: a group's small heading. */
function GroupHeading({ children }: { children: React.ReactNode }) {
  return <p className="flex h-7 items-center px-2 text-xs leading-4 font-semibold text-muted-foreground">{children}</p>;
}

/** A round icon button, the phone bar's unit. */
const ICON_BTN =
  "press flex size-9 shrink-0 items-center justify-center rounded-full bg-control text-foreground transition-colors hover:bg-control-hover md:size-10";

export function TopBar({
  onMenu,
  rail,
}: {
  onMenu: () => void;
  /** Desktop: the rail's collapse control. Absent where the rail's width is forced (tablets). */
  rail?: { collapsed: boolean; onToggle: () => void };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const unreadThreads = useUnreadThreads(Boolean(user));
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  // Phones: the search row over the bar.
  const [searchOpen, setSearchOpen] = useState(false);
  const [channels, setChannels] = useState<ChannelHit[]>([]);
  const [streamHits, setStreamHits] = useState<StreamHit[]>([]);
  // Live count and cover (its busiest stream's picture) per category, fetched once the first time search opens.
  const [liveByCategory, setLiveByCategory] = useState<Map<string, { live: number; cover: string | null }> | null>(null);
  const boxRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  // Browse's search pill opens the row here on phones; ⌘K / Ctrl+K jumps
  // to the box anywhere.
  useEffect(() => {
    const openRow = () => setSearchOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("xtreme:open-search", openRow);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("xtreme:open-search", openRow);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // A route change closes the phone search row — adjusted during render
  // against the last path seen, so there's no effect-driven second pass.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setSearchOpen(false);
    setOpen(false);
  }

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      apiFetch<{ success: boolean; data: { channels: ChannelHit[] } }>(`/api/users/search?q=${encodeURIComponent(term)}&limit=3`)
        .then((r) => !cancelled && setChannels(r.data.channels ?? []))
        .catch(() => !cancelled && setChannels([]));
      // Live streams whose title matches, as Explore's search finds them.
      apiFetch<{ success: boolean; data: { streams: StreamHit[] } }>(
        `/api/streams?live=true&search=${encodeURIComponent(term)}&sort=viewers&limit=3`
      )
        .then((r) => !cancelled && setStreamHits(r.data.streams ?? []))
        .catch(() => !cancelled && setStreamHits([]));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  useEffect(() => {
    if (!open || liveByCategory) return;
    apiFetch<{ success: boolean; data: { categories: { category: string; live: number; cover: string | null }[] } }>(`/api/streams/categories`)
      .then((r) => setLiveByCategory(new Map(r.data.categories.map((c) => [c.category, { live: c.live, cover: c.cover }]))))
      .catch(() => setLiveByCategory(new Map()));
  }, [open, liveByCategory]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const categories = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    return CATEGORY_GROUPS.flatMap((g) => g.topics).filter((t) => t.toLowerCase().includes(term)).slice(0, 3);
  }, [q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    setOpen(false);
    setSearchOpen(false);
    router.push(`/explore?search=${encodeURIComponent(term)}`);
    // Already on Explore: the page won't remount, so hand it the term directly.
    window.dispatchEvent(new CustomEvent("xtreme:search", { detail: term }));
  };

  // Stale hits from a longer term are dropped rather than cleared in an effect.
  const hits = q.trim().length >= 2 ? channels : [];
  const liveHits = q.trim().length >= 2 ? streamHits : [];
  const showList = open && q.trim().length >= 2 && (hits.length > 0 || categories.length > 0 || liveHits.length > 0);
  const close = () => {
    setOpen(false);
    setSearchOpen(false);
  };

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-2 px-3.5 max-md:liquid-glass md:grid md:bg-sidebar md:h-16 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(200px,520px)_minmax(max-content,1fr)] lg:gap-5">
      {/* Left: you (or the menu) and the brand on phones; the page text from lg. */}
      <div className="flex min-w-0 shrink-0 items-center gap-2.5 md:justify-self-start">
        {/* Phones only: from md the rail carries the switcher (Owen, 4 Dec: one switcher, in the sidebar). */}
        <span className="contents md:hidden">
          <PlatformSwitcher current="xtream" variant="bar" />
        </span>
        {rail && (
          <Tip label={rail.collapsed ? "Expand the sidebar" : "Collapse the sidebar"} side="bottom">
            <button
              type="button"
              onClick={rail.onToggle}
              aria-label={rail.collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={rail.collapsed}
              className="press -ml-2 hidden size-9 items-center justify-center rounded-full text-subtle transition-colors hover:bg-control hover:text-foreground md:flex"
            >
              {/* Rail on the left, like ours — Solar draws it on the right. */}
              <SidebarSimple size={20} mirrored />
            </button>
          </Tip>
        )}
      </div>

      {/* Search: dead centre on desktop; a row over the whole bar on phones. */}
      <form
        ref={boxRef}
        onSubmit={submit}
        role="search"
        className={cn(
          "min-w-0 md:relative md:col-start-2 md:flex md:w-full md:items-center",
          searchOpen
            ? "animate-fade-in absolute inset-x-0 top-0 z-10 flex h-14 items-center gap-2 bg-background px-3 md:static md:h-auto md:bg-transparent md:px-0"
            : "hidden"
        )}
      >
        <div className="relative min-w-0 flex-1">
          <MagnifyingGlass size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground/70 md:hidden" />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search creators, streams, and categories"
            aria-label="Search streams, channels and categories"
            role="combobox"
            aria-expanded={showList}
            aria-controls="topbar-typeahead"
            className="peer h-10 w-full rounded-full bg-tint/[0.06] pr-14 pl-11 text-[14.5px] text-foreground transition-[background-color] outline-none placeholder:text-muted-foreground/60 hover:bg-tint/[0.08] focus:bg-tint/[0.1] focus:ring-2 focus:ring-ring md:h-9 md:rounded-[10px] md:border md:border-line-control md:bg-transparent md:pr-[52px] md:pl-4 md:text-sm md:hover:bg-tint/[0.04] md:focus:bg-transparent [&::-webkit-search-cancel-button]:hidden"
          />
          {/* Figma: the search button on the field's right end (⌘K still focuses it). */}
          <button
            type="submit"
            aria-label="Search"
            className="absolute inset-y-0 right-0 hidden w-[42px] items-center justify-center rounded-r-[10px] border-l border-line-control text-muted-foreground transition-colors hover:bg-tint/[0.06] hover:text-foreground md:flex"
          >
            <MagnifyingGlass size={18} />
          </button>
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setOpen(false);
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground/70 hover:text-foreground md:right-[50px]"
            >
              <X size={14} />
            </button>
          )}
          {/* Figma dims the page behind the results; a tap on it closes them. */}
          {showList && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Dismiss search"
              onClick={() => setOpen(false)}
              className="animate-fade-in fixed inset-x-0 top-14 bottom-0 z-30 cursor-default bg-black/50 md:top-16"
            />
          )}
          {showList && (
            // Figma's search results (01 / Viewer, "Search · Football"): Creators, Categories and Live streams,
            // each under its small heading, a hairline between groups.
            <div
              id="topbar-typeahead"
              role="listbox"
              className="animate-rise absolute top-full right-0 left-0 z-40 mt-2 flex max-md:-right-[52px] max-h-[min(70dvh,560px)] flex-col gap-1 overflow-y-auto rounded-2xl border border-line bg-canvas-subtle p-3 shadow-popover"
            >
              {hits.length > 0 && (
                <>
                  <GroupHeading>Creators</GroupHeading>
                  {hits.map((c) => (
                    <Link
                      key={c.id}
                      role="option"
                      aria-selected={false}
                      href={c.stream ? `/stream/${c.stream.id}` : `/c/${c.username}`}
                      onClick={close}
                      className="flex h-14 shrink-0 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-tint/[0.05]"
                    >
                      <UserAvatar src={c.avatar} name={c.displayName || c.username} size={32} className="size-8 shrink-0" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm leading-5 font-semibold text-foreground">{c.displayName || c.username}</span>
                        <span className="truncate text-xs leading-4 text-muted-foreground">{c.stream ? c.stream.category : `@${c.username}`}</span>
                      </span>
                      {c.stream && (
                        <span className="flex shrink-0 items-center gap-[5px] text-xs leading-4 font-medium text-subtle">
                          <span aria-hidden className="size-[7px] rounded-full bg-red-600" />
                          <span className="sr-only">Live, </span>
                          {formatNumber(c.stream.viewers)}
                          <span className="sr-only"> watching</span>
                        </span>
                      )}
                    </Link>
                  ))}
                </>
              )}
              {categories.length > 0 && (
                <>
                  {hits.length > 0 && <div aria-hidden className="h-px shrink-0 bg-line-subtle" />}
                  <GroupHeading>Categories</GroupHeading>
                  {categories.map((cat) => {
                    const { live, cover } = liveByCategory?.get(cat) ?? { live: 0, cover: null };
                    return (
                      <Link
                        key={cat}
                        role="option"
                        aria-selected={false}
                        href={`/browse?category=${encodeURIComponent(cat)}`}
                        onClick={close}
                        className="flex h-14 shrink-0 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-tint/[0.05]"
                      >
                        {/* Its busiest live stream's picture; our generated cover when nobody's live in it. */}
                        <StreamArt
                          src={cover}
                          category={cat}
                          alt=""
                          size={{ w: 60, h: 80 }}
                          className="relative h-10 w-[30px] shrink-0 overflow-hidden rounded-[4px] bg-control"
                        />
                        <span className="truncate text-sm leading-5 font-semibold text-foreground">{cat}</span>
                        {live > 0 && <span className="shrink-0 text-xs leading-4 font-medium text-muted-foreground">{live} live</span>}
                      </Link>
                    );
                  })}
                </>
              )}
              {liveHits.length > 0 && (
                <>
                  {(hits.length > 0 || categories.length > 0) && <div aria-hidden className="h-px shrink-0 bg-line-subtle" />}
                  <GroupHeading>Live streams</GroupHeading>
                  {liveHits.map((st) => (
                    <Link
                      key={st._id}
                      role="option"
                      aria-selected={false}
                      href={`/stream/${st._id}`}
                      onClick={close}
                      className="flex h-[60px] shrink-0 items-center gap-3 rounded-xl px-2 transition-colors hover:bg-tint/[0.05]"
                    >
                      <StreamArt
                        src={st.thumbnailUrl}
                        category={st.category}
                        alt=""
                        seed={st._id}
                        size={{ w: 160, h: 90 }}
                        className="relative h-[45px] w-20 shrink-0 overflow-hidden rounded-lg bg-control"
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm leading-5 font-semibold text-foreground">{st.title}</span>
                        <span className="truncate text-xs leading-4 text-subtle">
                          {st.streamerId.displayName || st.streamerId.username} · {formatNumber(st.viewers)} watching
                        </span>
                      </span>
                    </Link>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
        {/* Phones, as Figma's touch search draws it: the field, then a close on the right. */}
        <button
          type="button"
          onClick={() => {
            setSearchOpen(false);
            setOpen(false);
          }}
          aria-label="Close search"
          className="press relative flex size-11 shrink-0 items-center justify-center rounded-full text-foreground md:hidden"
        >
          <X size={20} />
        </button>
      </form>

      {/* Right: Vivid, the bell, the dots, you. Signed out on a phone the 44px Sign in button is the one thing a visitor needs; the rest of the account is in the menu mark on the left. */}
      <div className="flex shrink-0 items-center gap-2 md:col-start-3 md:justify-self-end md:gap-2.5">
        {/* Your points (earned by watching, games and drops) — opens Rewards. */}
        {user && (
          <div className="hidden lg:block">
            <PointsChip />
          </div>
        )}
        {/* The orb alone until there's room for its word (xl). */}
        <VividLauncher variant="orb" className="max-md:hidden xl:hidden" />
        <VividLauncher variant="pill" className="hidden xl:flex" />
        {user && (
          <div className={cn(ICON_BTN, "max-md:hidden [&>button]:size-9 [&>button]:justify-center [&>button]:rounded-full [&>button]:px-0 [&>button]:py-0")}>
            <NotificationsBell collapsed />
          </div>
        )}
        {/* 36px on phones like the other round buttons, with a 44px tap area (the pseudo-element). */}
        <PlatformDots current="xtream" className="text-foreground max-md:hidden" />
        {/* Phones, as Figma's touch screens draw the bar: the brand on the left; search and you on the right.
            The bell, Vivid and the platform dots wait in the menu your picture opens (the dock's round
            button already switches platforms). */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          className="press relative flex size-9 shrink-0 items-center justify-center rounded-full text-foreground after:absolute after:-inset-1 after:content-[''] md:hidden"
        >
          <MagnifyingGlass size={21} />
        </button>
        {user && (
          <button
            type="button"
            onClick={onMenu}
            data-tour="account-menu"
            aria-label={unreadThreads ? `Open your menu, ${unreadThreads} unread conversations` : "Open your menu"}
            className="press relative shrink-0 rounded-full after:absolute after:-inset-1 after:content-[''] md:hidden"
          >
            <UserAvatar src={user.avatar} name={user.displayName || user.username} size={36} className="size-9 ring-1 ring-tint/[0.1]" />
            {user.isLive && <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-chili ring-2 ring-background" />}
            {unreadThreads > 0 && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-chili ring-2 ring-background" />}
          </button>
        )}
        {user ? (
          <Tip label="Your channel" side="bottom">
            <Link href={`/c/${user.username}`} data-vivid-own-channel aria-label={`Your channel, ${user.displayName || user.username}`} className="hidden shrink-0 md:block">
              <UserAvatar src={user.avatar} name={user.displayName || user.username} size={36} className="size-9 ring-1 ring-tint/[0.1]" />
            </Link>
          </Tip>
        ) : isLoading ? (
          <div className="size-11 animate-pulse rounded-full bg-tint/10 md:size-[34px]" />
        ) : (
          <>
          <Tip label="Sign in" side="bottom">
            <a
              href={SIGN_IN_URL}
              aria-label="Sign in"
              className="press flex size-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-chili text-sm font-semibold text-white transition-colors hover:bg-chili-hi md:h-10 md:w-auto md:px-5 md:text-base md:font-medium"
            >
              <SignIn size={15} className="md:hidden" />
              <span className="hidden md:inline">Sign in</span>
            </a>
          </Tip>
          <button
            type="button"
            onClick={onMenu}
            aria-label="Open menu"
            className="press group relative -mr-1 flex size-10 shrink-0 items-center justify-center rounded-full text-foreground md:hidden"
          >
            <MenuBars />
          </button>
          </>
        )}
      </div>
    </header>
  );
}

/** Two lines, the lower one shorter and to the right: the landing's menu mark. */
function MenuBars() {
  return (
    <span aria-hidden className="relative block h-3.5 w-5">
      <i className="absolute top-1/2 left-0 block h-[1.75px] w-full -translate-y-[4.9px] rounded-full bg-current" />
      <i className="absolute top-1/2 left-0 block h-[1.75px] w-full origin-right translate-y-[3.1px] scale-x-[0.7] rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100" />
    </span>
  );
}
