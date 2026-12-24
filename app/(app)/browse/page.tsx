"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Tag,
  Broadcast,
  MagnifyingGlass,
  CaretDown,
  FunnelSimple,
  VideoCameraSlash,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StreamCard } from "@/components/app/stream-card";
import { CategoryCard } from "@/components/app/category-card";
import { Shelf } from "@/components/app/shelf";
import { EventCard } from "@/components/app/event-card";
import { StreamArt } from "@/components/app/stream-art";
import { Empty } from "@/components/app/empty";
import { Pill } from "@/components/ui/pill";
import { PillTabs } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api-client";
import {
  CATEGORY_GROUPS,
  formatNumber,
  type Category,
} from "@/lib/categories";
import { toCard, type CategorySummary, type RowItem } from "@/lib/discovery";
import { resetImpressions } from "@/lib/impressions";
import { cn } from "@/lib/utils";

/**
 * Browse — the directory.
 *
 * Categories first, grouped by vertical and ranked by audience (not by how
 * many streams). Then live channels with the sort controls Twitch's public
 * browse never shipped: ascending viewers, so the small rooms are findable,
 * and "recently started". A lanes view puts Hot, Rising and New side by
 * side — three rankers, three answers, no single leaderboard.
 */

type Tab = "categories" | "live" | "upcoming";
type Sort = "trending" | "viewers" | "viewers_asc" | "recent";
type View = "grid" | "lanes";


const REFRESH_MS = 20_000;


function useSummaries() {
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await apiFetch<{ success: boolean; data: { categories: CategorySummary[] } }>(
          `/api/streams/categories`
        );
        if (!cancelled) setCategories(res.data.categories);
      } catch {
        // Empty directory rather than an error wall.
      }
    }
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);
  return categories;
}

function useStreams(params: Record<string, string | undefined>, enabled = true) {
  const [items, setItems] = useState<RowItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);

  const load = useCallback(
    async (silent = false) => {
      if (!enabled) return;
      if (!silent) setLoading(true);
      try {
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => v && qs.set(k, v));
        const res = await apiFetch<{
          success: boolean;
          data: { streams: RowItem[]; pagination: { total: number } };
        }>(`/api/streams?${qs.toString()}`);
        setItems(res.data.streams);
        setTotal(res.data.pagination.total);
      } catch {
        if (!silent) {
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, enabled]
  );

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(true), REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  return { items, total, loading };
}

export default function BrowsePage() {
  return (
    <Suspense fallback={<div className="min-h-screen p-4 md:p-6" />}>
      <Browse />
    </Suspense>
  );
}

function Browse() {
  const router = useRouter();
  const sp = useSearchParams();

  const category = (sp.get("category") ?? "") as Category | "";
  const tab: Tab = category
    ? "live"
    : sp.get("tab") === "live" || sp.get("tab") === "upcoming"
      ? (sp.get("tab") as Tab)
      : "categories";
  const sort = (sp.get("sort") as Sort) || "trending";
  const view = (sp.get("view") as View) || "grid";
  const tag = sp.get("tag") ?? "";

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(sp.toString());
      Object.entries(patch).forEach(([k, v]) => (v === null || v === "" ? next.delete(k) : next.set(k, v)));
      router.replace(`/browse${next.toString() ? `?${next}` : ""}`, { scroll: false });
    },
    [router, sp]
  );

  useEffect(() => {
    resetImpressions();
  }, [tab, category, sort, tag, view]);

  const categories = useSummaries();
  const summary = category ? categories.find((c) => c.category === category) : undefined;

  return (
    <div className="min-h-screen p-4 md:px-8 md:pt-6 md:pb-12">
      <div className="w-full">
        {category ? (
          <CategoryHeader category={category} summary={summary} onClear={() => setParams({ category: null, tag: null })} />
        ) : (
          <>
            <h1 className="mb-4 text-2xl leading-tight font-semibold text-foreground md:mb-6 md:text-[32px]">Browse</h1>
            {/* Phones: search lives here — Vivid has its seat in the top bar.
                The pill opens the bar's own search row, typeahead and all. */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("xtreme:open-search"))}
              className="hidden"
            >
              <MagnifyingGlass size={17} aria-hidden />
              Search streams, people, categories
            </button>
          </>
        )}

        {!category && (
          <PillTabs
            className="mb-6 w-full md:mb-8"
            label="Browse"
            items={[
              { id: "categories" as const, label: "Categories" },
              { id: "live" as const, label: "Live channels", tour: "browse-live" },
              { id: "upcoming" as const, label: "Events", tour: "browse-events" },
            ]}
            value={tab}
            onChange={(id) => setParams({ tab: id === "categories" ? null : id })}
          />
        )}

        {tab === "categories" && (
          <CategoriesTab
            key={sp.get("vertical") ?? "all"}
            categories={categories}
            vertical={sp.get("vertical") ?? ""}
            setParams={setParams}
          />
        )}
        {tab === "live" && (
          <LiveTab
            category={category}
            sort={sort}
            view={view}
            tag={tag}
            setParams={setParams}
          />
        )}
        {tab === "upcoming" && <UpcomingTab />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CategoryHeader({
  category,
  summary,
  onClear,
}: {
  category: string;
  summary?: CategorySummary;
  onClear: () => void;
}) {
  // A category is a place, not a filter (the Figma handoff's category page):
  // the way back above it, its own art, its name, and how many are live.
  const live = summary?.live ?? 0;
  return (
    <div className="mb-8">
      <Link
        href="/browse"
        onClick={(e) => {
          e.preventDefault();
          onClear();
        }}
        className="mb-4 flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={20} />
        Browse categories
      </Link>
      <div className="flex items-center gap-5 md:gap-6">
        <div className="relative aspect-[3/4] w-[72px] shrink-0 overflow-hidden rounded-[8px] md:w-[120px] md:rounded-[12px]">
          <StreamArt src={summary?.cover ?? null} category={category} alt={category} seed={category} size={{ w: 480, h: 640 }} />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold text-foreground md:text-[32px]">{category}</h1>
          <p className={cn("mt-2 flex items-center gap-2 text-sm font-medium md:text-base", live > 0 ? "text-foreground/90" : "text-muted-foreground")}>
            <Broadcast size={20} className={live > 0 ? "text-chili-hi" : "text-subtle"} aria-hidden />
            {live > 0 ? `${formatNumber(live)} live channel${live === 1 ? "" : "s"}` : "No live channels"}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** How many columns an auto-fill grid of `min`-wide cells lays out — for "two rows, then Show more". */
function useGridColumns(min: number, gap: number) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [columns, setColumns] = useState(6);
  useEffect(() => {
    if (!el) return;
    const measure = () => setColumns(Math.max(1, Math.floor((el.clientWidth + gap) / (min + gap))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, min, gap]);
  return { ref: setEl, columns };
}

const ALL_PAGE = 36;

/**
 * Categories, TikTok LIVE's way (owner, 2026-09-24): verticals as chips
 * along the top, then an even grid of box art — the name and how many are
 * watching under each, the busiest first and the quiet ones after, so it
 * reads as a directory rather than a leaderboard. Pick a vertical and the
 * grid shows two rows with "Show more", and that vertical's live streams
 * follow underneath.
 */
function CategoriesTab({
  categories,
  vertical,
  setParams,
}: {
  categories: CategorySummary[];
  vertical: string;
  setParams: (patch: Record<string, string | null>) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pages, setPages] = useState(1);
  const { ref, columns } = useGridColumns(240, 16);

  const group = CATEGORY_GROUPS.find((g) => g.label === vertical) ?? null;

  // Verticals with something live, busiest first — the chips.
  const verticals = useMemo(() => {
    const byName = new Map(categories.map((c) => [c.category, c.viewers]));
    return CATEGORY_GROUPS.map((g) => ({
      label: g.label,
      viewers: g.topics.reduce((n, t) => n + (byName.get(t) ?? 0), 0),
      live: g.topics.some((t) => byName.has(t)),
    }))
      .filter((v) => v.live)
      .sort((a, b) => b.viewers - a.viewers);
  }, [categories]);

  // The cards: live categories by audience, then everything else in the taxonomy.
  const cards = useMemo(() => {
    const live = categories
      .filter((c) => !group || group.topics.includes(c.category))
      .sort((a, b) => b.viewers - a.viewers);
    const liveNames = new Set(live.map((c) => c.category));
    const topics = group ? group.topics : CATEGORY_GROUPS.flatMap((g) => g.topics);
    const quiet = topics
      .filter((t) => !liveNames.has(t) && !categories.some((c) => c.category === t))
      .map((t): CategorySummary => ({ category: t, live: 0, viewers: 0, cover: null }));
    return [...live, ...quiet];
  }, [categories, group]);

  const limit = group ? (expanded ? cards.length : columns * 2) : pages * ALL_PAGE;
  const visible = cards.slice(0, limit);
  const more = cards.length > visible.length;

  const { items: streams, loading } = useStreams({ live: "true", sort: "viewers", limit: "50" }, Boolean(group));
  const groupStreams = group ? streams.filter((s) => group.topics.includes(s.category)) : [];

  const chip = (active: boolean) =>
    cn(
      "press flex h-9 shrink-0 items-center rounded-[10px] px-4 text-[13.5px] font-semibold transition-colors",
      active ? "bg-inverse text-on-inverse" : "bg-control text-foreground/86 hover:bg-control-hover",
    );

  return (
    <div>
      {/* Figma 03/06 have no vertical chips; a vertical still opens from a link (?vertical=). */}
      <div className="hidden">
        <button type="button" aria-pressed={!group} onClick={() => setParams({ vertical: null })} className={chip(!group)}>
          All categories
        </button>
        {verticals.map((v) => (
          <button key={v.label} type="button" aria-pressed={group?.label === v.label} onClick={() => setParams({ vertical: v.label })} className={chip(group?.label === v.label)}>
            {v.label}
          </button>
        ))}
      </div>

      <div ref={ref} data-tour="browse-categories" className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:gap-x-4 md:gap-y-6 lg:grid-cols-4">
        {visible.map((c) => (
          <CategoryCard key={c.category} category={c} size="grid" />
        ))}
      </div>

      {(more || (group && expanded && cards.length > columns * 2)) && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => (group ? setExpanded((e) => !e) : setPages((n) => n + 1))}
            className="press flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold text-foreground/80 transition-colors hover:bg-tint/[0.05] hover:text-foreground"
          >
            {group && expanded ? "Show less" : "Show more"}
            <CaretDown size={14} weight="bold" className={cn("transition-transform", group && expanded && "rotate-180")} />
          </button>
        </div>
      )}

      {group && (
        <div className="mt-12">
          {loading ? (
            <RowSkeleton />
          ) : groupStreams.length > 0 ? (
            <Shelf id="vertical-live" title="Live now">
              {groupStreams.map((item, slot) => (
                <StreamCard key={item._id} stream={toCard(item)} impression={{ streamId: item._id, surface: "browse", row: `vertical-${group.label}`, slot }} />
              ))}
            </Shelf>
          ) : (
            <p className="text-[14px] text-muted-foreground">Nobody in {group.label} is live right now.</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LiveTab({
  category,
  sort,
  view,
  tag,
  setParams,
}: {
  category: string;
  sort: Sort;
  view: View;
  tag: string;
  setParams: (patch: Record<string, string | null>) => void;
}) {
  const { items, loading } = useStreams(
    { live: "true", category: category || undefined, sort, tag: tag || undefined, limit: "48" },
    view === "grid"
  );


  const grid = (list: typeof items) => (
    // Figma 03 Live channels / 04 Football: an even grid, four across on a computer, two on a phone.
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 md:gap-x-4 md:gap-y-6 lg:grid-cols-4">
      {list.map((item, slot) => (
        <StreamCard key={item._id} stream={toCard(item)} impression={{ streamId: item._id, surface: "browse", row: category ? `category:${category}` : `${sort}:all`, slot }} />
      ))}
    </div>
  );

  return (
    <div className="min-w-0">
      {/* A category page (Figma 04): "Live now" with the sort pill on its right (computers only). */}
      {category && (loading || items.length > 0) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-wide text-xl leading-7 font-semibold text-foreground md:text-[22px]">Live now</h2>
          <SortPill value={sort === "viewers" ? "viewers" : "trending"} onChange={(v) => setParams({ sort: v === "trending" ? null : v })} />
        </div>
      )}
      {tag && (
        <div className="mb-4">
          <Pill size="sm" variant="soft" tone="red" aria-pressed onClick={() => setParams({ tag: null })} icon={<Tag size={13} weight="fill" />}>
            {tag}
          </Pill>
        </div>
      )}
      {view === "lanes" ? (
        <Lanes category={category} tag={tag} />
      ) : loading ? (
        <RowSkeleton />
      ) : items.length > 0 ? (
        grid(items)
      ) : (
        <EmptyCategory category={category} tag={tag} onClearTag={() => setParams({ tag: null })} onBack={() => setParams({ category: null, tag: null })} />
      )}
    </div>
  );
}

const SORTS: { id: "trending" | "viewers"; label: string }[] = [
  { id: "trending", label: "Recommended" },
  { id: "viewers", label: "Most viewers" },
];

/** Figma's sort pill: 40px, round, the sort icon, the choice, a chevron — a native select under it does the choosing. */
function SortPill({ value, onChange }: { value: "trending" | "viewers"; onChange: (v: "trending" | "viewers") => void }) {
  return (
    <label className="relative hidden h-10 shrink-0 items-center gap-2 rounded-full bg-surface-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover md:flex">
      <FunnelSimple size={18} className="text-subtle" />
      {SORTS.find((s) => s.id === value)?.label}
      <CaretDown size={16} className="text-subtle" />
      <select
        aria-label="Sort live channels"
        value={value}
        onChange={(e) => onChange(e.target.value as "trending" | "viewers")}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Lanes({ category, tag }: { category: string; tag: string }) {
  const base = { live: "true", category: category || undefined, tag: tag || undefined, limit: "8" };
  const hot = useStreams({ ...base, sort: "viewers" });
  const rising = useStreams({ ...base, sort: "trending" });
  const fresh = useStreams({ ...base, sort: "recent" });

  const lanes = [
    { id: "hot", title: "Hot", reason: "Most watched right now", data: hot },
    { id: "rising", title: "Rising", reason: "Growing fastest, whatever the size", data: rising },
    { id: "new", title: "New", reason: "Just went live", data: fresh },
  ];

  return (
    <div className="space-y-9">
      {lanes.map((lane) =>
        lane.data.loading ? (
          <RowSkeleton key={lane.id} />
        ) : lane.data.items.length > 0 ? (
          <Shelf key={lane.id} id={`lane-${lane.id}`} title={lane.title} reason={lane.reason}>
            {lane.data.items.map((item, slot) => (
              <StreamCard key={item._id} stream={toCard(item)} impression={{ streamId: item._id, surface: "browse", row: `lane:${lane.id}`, slot }} />
            ))}
          </Shelf>
        ) : null,
      )}
    </div>
  );
}

/** A row's worth of placeholders while streams load. */
function RowSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="aspect-video w-[300px] shrink-0 animate-pulse rounded-sm bg-tint/[0.04]" />
      ))}
    </div>
  );
}


function EmptyCategory({
  category,
  tag,
  onClearTag,
  onBack,
}: {
  category: string;
  tag: string;
  onClearTag: () => void;
  onBack: () => void;
}) {
  // Figma "Football · No live channels": a quiet centred note and the way back.
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <VideoCameraSlash size={32} className="text-subtle" />
      <p className="mt-4 text-base font-semibold text-foreground">
        {tag ? `No channels live with #${tag}${category ? ` in ${category}` : ""}` : category ? `No channels live in ${category} right now` : "No channels live right now"}
      </p>
      <Button variant="secondary" className="mt-6" onClick={tag ? onClearTag : onBack}>
        {tag ? "Clear tag" : "Back to Browse"}
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function UpcomingTab() {
  const { items, loading } = useStreams({ status: "upcoming", limit: "48" });

  if (loading) {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-4 gap-y-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="aspect-video animate-pulse rounded-sm bg-tint/[0.04]" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Empty
        className="rounded-sm border border-dashed border-tint/[0.1] py-14"
        scene="scheduled"
        title="Nothing scheduled yet"
        body="When a channel schedules a broadcast it shows up here — or skip the calendar and start now."
      />
    );
  }

  // Group by day so a week of schedule reads as a calendar, not a list.
  const days = new Map<string, RowItem[]>();
  items.forEach((i) => {
    const d = i.scheduledStartAt ? new Date(i.scheduledStartAt) : new Date();
    const key = d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    (days.get(key) ?? days.set(key, []).get(key)!).push(i);
  });

  return (
    <div className="space-y-10">
      {[...days.entries()].map(([day, list]) => (
        <section key={day} aria-labelledby={`day-${day}`}>
          <h2 id={`day-${day}`} className="mb-4 text-sm font-semibold tracking-tight text-foreground">
            {day}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
            {list.map((item, slot) => (
              <EventCard key={item._id} item={item} impression={{ streamId: item._id, surface: "browse", row: "upcoming", slot }} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

