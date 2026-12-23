"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Broadcast, CaretLeft, CaretRight, Clock, Play, SealCheck } from "@/components/icons";
import { formatNumber } from "@/lib/categories";
import { formatStartsIn, LEAD_LABEL, type HomeLead, type HomeRow, type LeadReason, type RowItem } from "@/lib/discovery";
import { HERO_PROMOS, type HeroPromo } from "@/lib/ecosystem";
import { logImpression } from "@/lib/impressions";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { Badge, LiveBadge } from "@/components/ui/badge";
import { PillLink } from "@/components/ui/pill";
import { BrandMark } from "@/components/ui/brand-mark";
import { WolfIcon } from "@/components/ui/wolf-icon";
import { WorldSpaceMark } from "@/components/ui/worldspace-mark";
import { StreamArt } from "@/components/app/stream-art";
import { LivePreview } from "@/components/app/live-preview";
import { PromoArt, PROMO_THEME } from "@/components/app/promo-art/promo-art";
import { RemindButton } from "@/components/app/upcoming-card";
import { UserAvatar } from "@/components/ui/user-avatar";

/**
 * The home's stage, as the Figma handoff draws it (phones get its compact
 * "Home · touch" form: the picture, then one line of who and Watch live) ("01 / Viewer · Home"): one card,
 * split. On the left the room itself, playing muted, with LIVE and who's
 * watching on it and a scarlet edge where it meets the words; on the right
 * "On now", the title, who's streaming, one way in (Watch live), and the
 * next rooms as small pictures to switch to. It still moves on by itself
 * every few seconds until you touch it, and ← → still step through.
 *
 * What's live goes first, then — when the night is quiet — what's booked,
 * with a reminder, then the rest of WorldStreet, so the stage is never an
 * empty frame.
 */

const AUTO_MS = 8000;
const MAX_LIVE = 6;

type Slide =
  | { kind: "live"; key: string; item: RowItem }
  | { kind: "booked"; key: string; item: RowItem }
  | { kind: "promo"; key: string; promo: HeroPromo };

export function HomeStage({ leads, rows }: { leads: HomeLead[]; rows: HomeRow[] }) {
  const { slides, reason } = useMemo(() => {
    const seen = new Set<string>();
    const live: RowItem[] = [];
    const why = new Map<string, LeadReason>();
    const push = (it: RowItem) => {
      if (!it.isLive || seen.has(it._id)) return;
      seen.add(it._id);
      live.push(it);
    };
    leads.forEach((l) => {
      why.set(l.item._id, l.reason);
      push(l.item);
    });
    rows.filter((r) => r.kind === "streams").forEach((r) => r.items.forEach(push));
    const booked = rows
      .filter((r) => r.kind === "upcoming")
      .flatMap((r) => r.items)
      .filter((it) => it.scheduledStartAt)
      .sort((a, b) => Date.parse(a.scheduledStartAt!) - Date.parse(b.scheduledStartAt!))
      .slice(0, live.length >= 3 ? 0 : 3);
    const out: Slide[] = [
      ...live.slice(0, MAX_LIVE).map((item) => ({ kind: "live" as const, key: item._id, item })),
      ...booked.map((item) => ({ kind: "booked" as const, key: item._id, item })),
      ...HERO_PROMOS.map((promo) => ({ kind: "promo" as const, key: `promo-${promo.id}`, promo })),
    ];
    return { slides: out, reason: why };
  }, [leads, rows]);

  const n = slides.length;
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [hover, setHover] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  const go = useCallback((dir: 1 | -1) => setActive((a) => (a + dir + n) % n), [n]);
  const pick = (i: number) => {
    setTouched(true);
    setActive(i);
  };

  // Advance until the viewer takes the wheel; never while hovered or hidden.
  useEffect(() => {
    if (touched || hover || n < 2) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") go(1);
    }, AUTO_MS);
    return () => clearInterval(t);
  }, [touched, hover, n, go]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") { setTouched(true); go(1); }
      if (e.key === "ArrowLeft") { setTouched(true); go(-1); }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [go]);

  const idx = n ? Math.min(active, n - 1) : 0;
  const current = slides[idx];
  useEffect(() => {
    if (current?.kind !== "live") return;
    const { item } = current;
    logImpression({ streamId: item._id, surface: "home", row: "hero", slot: idx, explore: reason.get(item._id) === "rising" });
  }, [current, idx, reason]);

  if (n === 0 || !current) return null;
  const why = current.kind === "live" ? reason.get(current.item._id) : undefined;
  // The next rooms as small pictures: a window of up to four around the one on the stage.
  const shown = Math.min(n, 4);
  const from = Math.max(0, Math.min(idx - 1, n - shown));
  const thumbs = slides.slice(from, from + shown).map((s, j) => ({ slide: s, i: from + j }));

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-label="On the stage"
      tabIndex={0}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="group/hero relative flex flex-col overflow-hidden rounded-2xl bg-surface outline-none lg:flex-row"
    >
      {/* The room: 16:9 at the card's height on a computer, full width above the words on a tablet. */}
      <div
        className={cn(
          "relative isolate aspect-video w-full shrink-0 overflow-hidden bg-ground lg:w-[54%]",
          current.kind === "promo" && [PROMO_THEME[current.promo.art].scope, PROMO_THEME[current.promo.art].card]
        )}
      >
        <div key={current.key} className="animate-fade-in absolute inset-0">
          <Media slide={current} centre />
        </div>
        <Corner slide={current} />
        {/* Phones: "On now" and the arrows sit on the picture, as Figma's touch Home draws them. */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between md:hidden">
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-white backdrop-blur-sm [&>span]:text-[12px]">
            <Eyebrow slide={current} />
          </span>
          {n > 1 && (
            <span className="pointer-events-auto flex gap-1.5">
              {([-1, 1] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  aria-label={dir < 0 ? "Previous" : "Next"}
                  onClick={() => {
                    setTouched(true);
                    go(dir);
                  }}
                  className="press grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm"
                >
                  {dir < 0 ? <CaretLeft size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />}
                </button>
              ))}
            </span>
          )}
        </div>
        {/* Where the picture meets the words: the brand's edge (under it on phones and tablets, beside it on computers). */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-chili lg:inset-x-auto lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[3px]" />
      </div>

      {/* Phones: who, the title, and the one way in. */}
      <div key={`m-${current.key}`} className="animate-fade-in flex items-center gap-3 p-3.5 md:hidden">
        <div className="min-w-0 flex-1">
          {current.kind === "promo" ? (
            <Eyebrow slide={current} />
          ) : (
            <Link href={`/c/${current.item.streamerId.username}`} className="flex min-w-0 items-center gap-2 text-[13px]">
              <UserAvatar
                src={current.item.streamerId.avatar}
                name={current.item.streamerId.displayName || current.item.streamerId.username}
                size={22}
              />
              <span className="truncate font-semibold text-foreground">{current.item.streamerId.displayName || current.item.streamerId.username}</span>
              <span className="shrink-0 truncate text-muted-foreground">· {current.item.category}</span>
            </Link>
          )}
          <h2 className="mt-1.5 line-clamp-1 text-[17px] leading-tight font-bold tracking-[-0.01em] text-foreground">
            {current.kind === "promo" ? current.promo.title : current.item.title}
          </h2>
        </div>
        <div className="shrink-0">
          <Action slide={current} />
        </div>
      </div>

      <div className="hidden min-w-0 flex-1 flex-col justify-between gap-5 p-5 md:flex lg:p-7">
        <div key={current.key} className="animate-fade-in min-w-0">
          <Eyebrow slide={current} />
          <h2 className="mt-3 line-clamp-2 text-[clamp(1.5rem,2.2vw,2rem)] leading-[1.12] font-bold tracking-[-0.02em] text-balance text-foreground">
            {current.kind === "promo" ? current.promo.title : current.item.title}
          </h2>
          <p className="mt-2 line-clamp-2 text-[14px] text-muted-foreground">
            {current.kind === "promo"
              ? current.promo.tagline
              : why
                ? `${LEAD_LABEL[why]} in ${current.item.category}`
                : current.kind === "live"
                  ? `Live now in ${current.item.category}`
                  : `Booked in ${current.item.category}`}
          </p>
          {current.kind !== "promo" && <Who item={current.item} live={current.kind === "live"} />}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <Action slide={current} />
          {n > 1 && (
            <div className="flex gap-2" role="tablist" aria-label="On the stage next">
              {thumbs.map(({ slide, i }) => (
                <button
                  key={slide.key}
                  type="button"
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={slide.kind === "promo" ? slide.promo.eyebrow : slide.item.title}
                  onClick={() => pick(i)}
                  className={cn(
                    "press relative isolate h-[46px] w-[80px] overflow-hidden rounded-md bg-ground transition-[box-shadow,opacity] lg:h-[50px] lg:w-[86px]",
                    i === idx ? "shadow-[0_0_0_2px_var(--chili)]" : "opacity-70 hover:opacity-100",
                    slide.kind === "promo" && [PROMO_THEME[slide.promo.art].scope, PROMO_THEME[slide.promo.art].card]
                  )}
                >
                  <Thumb slide={slide} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

/** The picture: a live room plays only in the centre; everything else is a still. */
function Media({ slide, centre }: { slide: Slide; centre: boolean }) {
  if (slide.kind === "promo") {
    // Drawn, not filmed: the art keeps to the right half, clear of the words
    // (bottom left), on the ground of the app it sells.
    const { promo } = slide;
    return (
      <>
        <div className="absolute inset-0 -z-20 bg-[color:var(--pa-bg)]" />
        <div className="pointer-events-none absolute inset-[6%] -z-10">
          <PromoArt piece={promo.art} active={centre} style={{ width: "100%", height: "100%" }} />
        </div>
      </>
    );
  }
  const { item } = slide;
  const poster = <StreamArt src={item.thumbnailUrl} category={item.category} alt="" seed={item._id + item.title} size={{ w: 1280, h: 720 }} />;
  return (
    <>
      {slide.kind === "live" && centre ? (
        <LivePreview streamId={item._id} poster={poster} fallbackSrc={item.previewUrl ?? null} className="absolute inset-0 -z-20" />
      ) : (
        <div className={cn("absolute inset-0 -z-20", slide.kind === "booked" && "saturate-[.7]")}>{poster}</div>
      )}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.35),rgba(0,0,0,0)_28%)]" />
      {slide.kind === "live" && centre && (
        <Link
          href={`/stream/${item._id}`}
          className="absolute inset-0 -z-[5]"
          aria-label={`Watch ${item.streamerId.displayName || item.streamerId.username}: ${item.title}`}
          tabIndex={-1}
        />
      )}
    </>
  );
}

/** LIVE and who's watching on the picture, or when a booked room starts. */
function Corner({ slide }: { slide: Slide }) {
  const now = useNow(slide.kind === "booked");
  if (slide.kind === "promo") return null;
  return (
    <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-1.5 md:top-4 md:left-4">
      {slide.kind === "live" ? (
        <>
          <LiveBadge size="md" />
          <Badge variant="glass" size="md">
            {formatNumber(slide.item.viewers)} watching
          </Badge>
        </>
      ) : (
        <Badge variant="glass" size="md" icon={<Clock size={13} weight="bold" />}>
          <span suppressHydrationWarning>Starts {formatStartsIn(slide.item.scheduledStartAt!, now)}</span>
        </Badge>
      )}
    </div>
  );
}

/** The line over the title: "On now" in the brand's colour, "Booked", or the app a promo sells. */
function Eyebrow({ slide }: { slide: Slide }) {
  if (slide.kind === "promo") {
    return (
      <span className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
        <PromoMark art={slide.promo.art} />
        {slide.promo.eyebrow}
      </span>
    );
  }
  return slide.kind === "live" ? (
    <span className="flex items-center gap-1.5 text-[14px] font-semibold text-chili-hi">
      <Broadcast size={16} weight="bold" aria-hidden />
      On now
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-[14px] font-semibold text-muted-foreground">
      <Clock size={15} weight="bold" aria-hidden />
      Booked
    </span>
  );
}

/** Who's streaming: the face in its ring, the name (and the seal), the category under it. */
function Who({ item, live }: { item: RowItem; live: boolean }) {
  const name = item.streamerId.displayName || item.streamerId.username;
  return (
    <Link href={`/c/${item.streamerId.username}`} className="group/who mt-5 flex w-fit max-w-full items-center gap-3">
      <UserAvatar src={item.streamerId.avatar} name={name} size={40} ring={live ? "live" : "seen"} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground group-hover/who:underline">
          <span className="truncate">{name}</span>
          {item.streamerId.verified && <SealCheck size={15} weight="fill" className="shrink-0 text-chili-hi" aria-label="Verified streamer" />}
        </span>
        <span className="block truncate text-[13px] text-muted-foreground">{item.category}</span>
      </span>
    </Link>
  );
}

/** The one way in: Watch live, a reminder for a booked room, or the promo's own button. */
function Action({ slide }: { slide: Slide }) {
  if (slide.kind === "live") {
    return (
      <PillLink href={`/stream/${slide.item._id}`} variant="live" size="md" icon={<Play size={14} weight="fill" />}>
        Watch live
      </PillLink>
    );
  }
  if (slide.kind === "booked") return <RemindButton streamId={slide.item._id} initial={slide.item.reminded ?? false} size="default" />;
  const { promo } = slide;
  if (promo.art === "golive") {
    return (
      <PillLink href={promo.href} variant="primary" size="md" trailing={<ArrowRight size={14} weight="bold" />}>
        {promo.cta}
      </PillLink>
    );
  }
  const external = promo.href.startsWith("http");
  return (
    <PillLink
      href={promo.href}
      variant="glass"
      size="md"
      trailing={<ArrowRight size={14} weight="bold" />}
      external={external}
    >
      {promo.cta}
    </PillLink>
  );
}

/** A next room's small picture: the still, or the promo's art on its own ground. */
function Thumb({ slide }: { slide: Slide }) {
  if (slide.kind === "promo") {
    return (
      <>
        <span className="absolute inset-0 -z-10 bg-[color:var(--pa-bg)]" />
        <PromoArt piece={slide.promo.art} active={false} style={{ width: "100%", height: "100%" }} />
      </>
    );
  }
  return <StreamArt src={slide.item.thumbnailUrl} category={slide.item.category} alt="" seed={slide.item._id + slide.item.title} size={{ w: 172, h: 100 }} />;
}

/** The mark on a promo's meta line: the app's own (Prediction's is the WorldStreet W it wears in its header). */
function PromoMark({ art }: { art: HeroPromo["art"] }) {
  if (art === "wolf") return <WolfIcon size={20} />;
  if (art === "worldspace") return <WorldSpaceMark size={20} follow />;
  if (art === "prediction")
    // eslint-disable-next-line @next/next/no-img-element -- 2KB mark, from prediction.worldstreetgold.com
    return <img src="/images/promo/worldstreet-logo.png" alt="" aria-hidden width={20} height={18} className="h-[18px] w-auto" />;
  return <BrandMark size={20} />;
}
