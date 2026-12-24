"use client";

import Link from "next/link";
import { ArrowRight, Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { centsToDollars } from "@/lib/gifts";
import { REPLAY_WORDS } from "@/lib/replays";
import { openStreamReport } from "@/lib/stream-report";
import type { CreatorBroadcast } from "@/lib/creator-data";

/** An opened session row: how many watched, what it earned, its replay, and the full report (the same one End opens). */
export function BroadcastFacts({ stream: s }: { stream: CreatorBroadcast }) {
  const facts = [
    { label: "Peak viewers", value: s.peakViewers.toLocaleString() },
    { label: "Average viewers", value: s.avgViewers != null ? Math.round(s.avgViewers).toLocaleString() : "—" },
    { label: "Gifts", value: s.earningsUsdMinor != null ? centsToDollars(s.earningsUsdMinor) : "—" },
  ];
  return (
    <div className="rounded-[10px] bg-surface px-5 py-4">
      <dl className="grid grid-cols-3 gap-4">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
            <dd className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" className="font-medium" onClick={() => openStreamReport({ streamId: s.id, from: "channel" })}>
          Open report
          <ArrowRight size={16} />
        </Button>
        {s.replay?.status === "ready" ? (
          <Button asChild variant="ghost" size="sm" className="font-medium">
            <Link href={`/stream/${s.id}`}>
              <Play size={14} weight="fill" />
              {REPLAY_WORDS.ready}
            </Link>
          </Button>
        ) : s.replay ? (
          <span className="px-2 text-xs font-medium text-muted-foreground">{REPLAY_WORDS[s.replay.status]}</span>
        ) : null}
      </div>
    </div>
  );
}
