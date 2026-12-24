"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, MagnifyingGlass } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PageTitle, SectionHeading, SessionRow, creatorFieldClass } from "@/components/app/creator/creator-ui";
import { BroadcastFacts } from "@/components/app/creator/broadcast-facts";
import { clockDuration, sessionDate, useCreatorData } from "@/lib/creator-data";
import { cn } from "@/lib/utils";

/**
 * Content (Figma 10, 16): every past broadcast, searchable by title or category, each opening to its numbers, its
 * replay when it was recorded, and its full report.
 */
export default function CreatorContentPage() {
  const { data, failed, retry } = useCreatorData();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const all = data?.recentStreams ?? [];
    const needle = q.trim().toLowerCase();
    return needle ? all.filter((s) => s.title.toLowerCase().includes(needle) || s.category.toLowerCase().includes(needle)) : all;
  }, [data, q]);

  return (
    <div>
      <PageTitle
        title="Content"
        action={
          <Button asChild variant="live" className="font-medium">
            <Link href="/studio">
              Open Studio
              <ArrowRight size={20} />
            </Link>
          </Button>
        }
      />
      <div className="mt-8 flex flex-col gap-3 border-b border-line-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <SectionHeading>Past broadcasts</SectionHeading>
        <label className="relative block sm:w-80">
          <span className="sr-only">Search title or category</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute top-1/2 left-[14px] -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or category" className={cn(creatorFieldClass, "h-10 rounded-[9px] pl-9")} />
        </label>
      </div>
      {!data ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {failed ? (
            <>
              Couldn&apos;t load your broadcasts.{" "}
              <button type="button" onClick={() => void retry()} className="font-medium text-chili-hi hover:underline">
                Try again
              </button>
            </>
          ) : (
            "Loading…"
          )}
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">{q ? `Nothing matches “${q.trim()}”.` : "No broadcasts yet. They show here once you've streamed."}</p>
      ) : (
        shown.map((s) => (
          <SessionRow key={s.id} title={s.title || "Untitled stream"} meta={[sessionDate(s.date), s.category].filter(Boolean).join(" · ")} duration={clockDuration(s.duration)}>
            <BroadcastFacts stream={s} />
          </SessionRow>
        ))
      )}
      <p className="mt-[47px] text-xs font-medium text-muted-foreground">Replays show here when a stream was recorded.</p>
    </div>
  );
}
