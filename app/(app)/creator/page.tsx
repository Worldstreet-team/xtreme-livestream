"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, SignalStream, CaretRight, Lock, VideoCamera } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { readLastDetails, type LastDetails } from "@/lib/go-live-prefs";
import { clockDuration, sessionDate, useCreatorData } from "@/lib/creator-data";
import { useLiveSession } from "@/lib/live-session";

/**
 * Creator Home (Figma 10, 01 · "Return to setup"): the setup you saved, the two ways to start a stream, and how the
 * last one went. While you're on air the first card is the way back to the Control Room instead.
 */
export default function CreatorHomePage() {
  const live = useLiveSession();
  const { data, failed } = useCreatorData();
  const [saved, setSaved] = useState<LastDetails | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setSaved(readLastDetails()), 0);
    return () => clearTimeout(t);
  }, []);
  const last = data?.recentStreams[0] ?? null;
  const onAir = Boolean(live) || Boolean(data?.stats.currentlyLive);

  return (
    <div>
      <h1 className="text-[32px] leading-[42px] font-semibold text-foreground">Creator Home</h1>

      {onAir ? (
        <SetupCard
          eyebrow={<><SignalStream size={20} /> On air</>}
          title={live?.title || "You're live"}
          meta="Your broadcast is running."
          action={{ label: "Open Control Room", href: "/studio?view=control" }}
        />
      ) : saved?.title || saved?.category ? (
        <SetupCard
          eyebrow={<><Lock size={20} /> Saved setup</>}
          title={saved.title || "Untitled stream"}
          meta={[saved.category, "Public"].filter(Boolean).join(" · ")}
          action={{ label: "Continue setup", href: "/studio" }}
        />
      ) : null}

      <h2 className="mt-[31px] text-xl font-semibold text-foreground">Start a stream</h2>
      <SourceChoice />

      <div aria-hidden className="mt-8 h-px bg-line-subtle" />
      <div className="mt-[22px] flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-foreground">Last session</h2>
        <Button asChild variant="secondary" className="font-medium">
          <Link href="/creator/analytics">
            View analytics
            <ArrowRight size={20} />
          </Link>
        </Button>
      </div>
      {last ? (
        <SessionRow title={last.title} meta={[sessionDate(last.date), last.category].filter(Boolean).join(" · ")} duration={clockDuration(last.duration)} />
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">{failed ? "Couldn't load your last session." : data ? "No sessions yet. Your first stream shows here." : "Loading…"}</p>
      )}
    </div>
  );
}

function SetupCard({ eyebrow, title, meta, action }: { eyebrow: React.ReactNode; title: string; meta: string; action: { label: string; href: string } }) {
  return (
    <section className="relative mt-[22px] flex flex-col gap-4 bg-surface px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
      <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-line-subtle" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-line-subtle" />
      {/* Figma's tally: the one mark of colour on the card. */}
      <span aria-hidden className="absolute top-0 left-0 h-0.5 w-36 bg-chili" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-chili-hi">{eyebrow}</p>
        <p className="mt-[11px] truncate text-2xl leading-[31px] font-semibold text-foreground">{title}</p>
        <p className="mt-[9px] text-sm font-medium text-muted-foreground">{meta}</p>
      </div>
      <Button asChild variant="live" className="shrink-0 self-start font-medium sm:self-auto">
        <Link href={action.href}>
          {action.label}
          <ArrowRight size={20} />
        </Link>
      </Button>
    </section>
  );
}

function SourceChoice() {
  const ways = [
    { icon: VideoCamera, title: "Use my camera", body: "Set up a camera, share a screen or use both in your browser.", cta: "Set up camera", href: "/studio" },
    { icon: SignalStream, title: "Use streaming software", body: "Check your finished feed from OBS or another encoder.", cta: "Connect software", href: "/studio?source=obs" },
  ];
  return (
    <div className="mt-[19px] grid overflow-hidden rounded-[10px] bg-surface sm:grid-cols-2">
      {ways.map((w, i) => {
        const Icon = w.icon;
        return (
          <Link
            key={w.title}
            href={w.href}
            className="group press relative flex flex-col px-6 pt-[22px] pb-[22px] transition-colors hover:bg-surface-hover/40"
          >
            {i > 0 && <span aria-hidden className="absolute top-0 left-0 h-px w-full bg-line-subtle sm:h-full sm:w-px" />}
            <Icon size={32} className="text-foreground" />
            <span className="mt-[13px] text-xl font-semibold text-foreground">{w.title}</span>
            <span className="mt-[17px] text-sm leading-[19px] font-medium text-muted-foreground">{w.body}</span>
            <span className="mt-[15px] flex h-10 items-center gap-1.5 text-sm font-medium text-chili-hi">
              {w.cta}
              <CaretRight size={20} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function SessionRow({ title, meta, duration, icon }: { title: string; meta: string; duration: string; icon?: React.ReactNode }) {
  return (
    <div className="mt-[29px] flex items-center gap-4">
      <span className="shrink-0 text-subtle">{icon ?? <VideoCamera size={20} />}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-foreground">{title}</p>
        <p className="mt-[5px] truncate text-xs font-medium text-muted-foreground">{meta}</p>
      </div>
      <span className="shrink-0 font-mono text-sm font-medium text-subtle tabular-nums">{duration}</span>
    </div>
  );
}
