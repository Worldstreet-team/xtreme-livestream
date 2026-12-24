"use client";

import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PageTitle, SectionHeading, SessionRow } from "@/components/app/creator/creator-ui";
import { BroadcastFacts } from "@/components/app/creator/broadcast-facts";
import { clockDuration, clockSeconds, durationSeconds, sessionDate, useCreatorData } from "@/lib/creator-data";

/**
 * Analytics (Figma 10, 17): how many streams, how long in all and on average, then each stream's summary, the newest
 * open. Worked out from the same broadcasts Content lists (GET /api/dashboard/stats).
 */
export default function CreatorAnalyticsPage() {
  const { data, failed, retry } = useCreatorData();
  const streams = data?.recentStreams ?? [];
  const total = streams.reduce((acc, s) => acc + durationSeconds(s.duration), 0);
  const figures = [
    { label: "Streams", value: data ? String(data.stats.totalStreams ?? streams.length) : "—" },
    { label: "Total duration", value: data ? clockSeconds(total) : "—" },
    { label: "Average duration", value: data ? clockSeconds(streams.length ? total / streams.length : 0) : "—" },
  ];

  return (
    <div>
      <PageTitle
        title="Analytics"
        action={
          <Button asChild variant="live" className="font-medium">
            <Link href="/studio">
              Open Studio
              <ArrowRight size={20} />
            </Link>
          </Button>
        }
      />
      <dl className="mt-7 grid grid-cols-3 border-y border-line-subtle">
        {figures.map((f, i) => (
          <div key={f.label} className={i > 0 ? "border-l border-line-subtle py-4 pl-4 sm:pl-6" : "py-4"}>
            <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
            <dd className="mt-2 font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">{f.value}</dd>
          </div>
        ))}
      </dl>
      <SectionHeading className="mt-9 border-b border-line-subtle pb-4">Stream summaries</SectionHeading>
      {!data ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {failed ? (
            <>
              Couldn&apos;t load your analytics.{" "}
              <button type="button" onClick={() => void retry()} className="font-medium text-chili-hi hover:underline">
                Try again
              </button>
            </>
          ) : (
            "Loading…"
          )}
        </p>
      ) : streams.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Your streams&apos; summaries show here once you&apos;ve gone live.</p>
      ) : (
        streams.map((s, i) => (
          <SessionRow key={s.id} defaultOpen={i === 0} title={s.title || "Untitled stream"} meta={[sessionDate(s.date), s.category].filter(Boolean).join(" · ")} duration={clockDuration(s.duration)}>
            <BroadcastFacts stream={s} />
          </SessionRow>
        ))
      )}
      {data && streams.length > 0 && <p className="mt-8 text-xs font-medium text-muted-foreground">Based on your {streams.length} most recent streams.</p>}
    </div>
  );
}
