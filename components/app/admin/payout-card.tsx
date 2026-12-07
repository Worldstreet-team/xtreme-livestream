"use client";

import { useState } from "react";
import { formatUsd } from "@/components/xtream/money";
import { CheckboxField } from "@/components/ui/selection-controls";
import { UserAvatar } from "@/components/ui/user-avatar";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/**
 * One payout in Admin → Payouts: who, how much, why it's waiting, where
 * their points came from, and Pay / Refuse when it's held.
 */

const EYEBROW = "caps font-mono text-[10.5px] text-muted-foreground";
const TILE = "rounded-panel bg-surface";

export type PayoutStatus = "held" | "pending" | "paid" | "failed";

export type AdminPayout = {
  id: string;
  kind: "points_redemption" | "battle_bonus" | "request" | "sponsor";
  points: number;
  usdMinor: number;
  status: PayoutStatus;
  heldReason: string;
  lastError: string;
  pointsReturned: boolean;
  createdAt: string;
  reviewedAt: string | null;
  user: {
    id: string;
    username: string;
    displayName?: string;
    avatar?: string;
    joinedAt: string;
    pointsBalance: number;
    underReview: boolean;
    paidOutUsdMinor: number;
  } | null;
  sources?: Array<{ reason: string; points: number; times: number; usdMinor: number }>;
  leads?: Array<{ reason: string; points: number; times: number; from: string }>;
};

const SOURCE: Record<string, string> = {
  welcome: "Welcome gift",
  watch: "Watching",
  streak: "Daily streak",
  drop: "Drops",
  game_win: "Predictions won",
  game_refund: "Stakes returned",
  raffle_win: "Raffle wins",
  quiz_win: "Quiz wins",
  quest: "Quests",
  adjust: "Adjustments",
};

/** Drops and prizes are where farming shows; watching and quests are capped. */
const WATCH = new Set(["drop", "quiz_win", "raffle_win"]);

const KIND: Record<AdminPayout["kind"], string> = {
  points_redemption: "Points cash-out",
  battle_bonus: "Battle bonus",
  request: "Paid request",
  sponsor: "Sponsorship",
};

function day(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function PayoutCard({ payout: p, onDone, onError }: { payout: AdminPayout; onDone: () => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState<"pay" | "refuse" | null>(null);
  const [trust, setTrust] = useState(false);
  const [giveBack, setGiveBack] = useState(false);
  const held = p.status === "held";
  const earned = (p.sources ?? []).reduce((n, s) => n + s.usdMinor, 0);

  const act = async (kind: "pay" | "refuse") => {
    setBusy(kind);
    try {
      await apiFetch(`/api/admin/payouts/${p.id}/${kind === "pay" ? "approve" : "reject"}`, {
        method: "POST",
        body: JSON.stringify(kind === "pay" ? { trust } : { returnPoints: giveBack }),
      });
      onDone();
    } catch (e) {
      onError(e instanceof Error ? e.message : "That didn't go through");
      setBusy(null);
    }
  };

  return (
    <li className={cn(TILE, "p-5 md:p-6")}>
      <div className="flex flex-wrap items-start gap-4">
        <UserAvatar src={p.user?.avatar ?? null} name={p.user?.displayName || p.user?.username || "?"} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold">
            {p.user?.displayName || p.user?.username || "Deleted account"}
            {p.user && <span className="ml-2 text-[13px] font-normal text-muted-foreground">@{p.user.username}</span>}
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {KIND[p.kind]} · asked {day(p.createdAt)}
            {p.user && <> · joined {day(p.user.joinedAt)}</>}
          </p>
        </div>
        <div className="text-right">
          <p className="font-money text-[22px] leading-none font-bold text-value">{formatUsd(p.usdMinor)}</p>
          {p.points > 0 && <p className="mt-1 font-mono text-[12px] text-muted-foreground tabular-nums">{p.points.toLocaleString()} pts</p>}
        </div>
      </div>

      {(p.heldReason || (!held && p.lastError)) && (
        <p className="mt-4 rounded-[10px] bg-tint/[0.05] px-3.5 py-2.5 text-[13px] text-muted-foreground">{held ? p.heldReason : p.lastError}</p>
      )}

      {p.sources && (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <p className={EYEBROW}>Where their points came from</p>
            <ul className="mt-2.5 grid gap-1.5">
              {p.sources.map((s) => (
                <li key={s.reason} className="flex items-baseline gap-3 text-[13.5px]">
                  <span className={cn("min-w-0 flex-1 truncate", WATCH.has(s.reason) && s.usdMinor > earned / 3 && "font-semibold text-ember-hi")}>
                    {SOURCE[s.reason] ?? s.reason}
                    <span className="ml-1.5 font-mono text-[11.5px] text-muted-foreground">×{s.times}</span>
                  </span>
                  <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{s.points.toLocaleString()}</span>
                  <span className="w-16 text-right font-money tabular-nums">{formatUsd(s.usdMinor)}</span>
                </li>
              ))}
            </ul>
            {p.user && (
              <p className="mt-3 text-[12.5px] text-muted-foreground">
                Already paid out <span className="font-money text-value">{formatUsd(p.user.paidOutUsdMinor)}</span> · {p.user.pointsBalance.toLocaleString()} pts
                left
              </p>
            )}
          </div>
          {p.leads && p.leads.length > 0 && (
            <div>
              <p className={EYEBROW}>Biggest single sources</p>
              <ul className="mt-2.5 grid gap-2">
                {p.leads.map((l, i) => (
                  <li key={i} className="text-[13px] leading-snug">
                    <span className="font-mono tabular-nums">{l.points.toLocaleString()} pts</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {SOURCE[l.reason] ?? l.reason} ×{l.times}
                      {l.from && <> · {l.from}</>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {held && (
        <div className="mt-5 flex flex-col gap-3 border-t border-hairline pt-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col text-muted-foreground sm:flex-row sm:gap-5">
            <CheckboxField label="Pay and stop checking this account" checked={trust} onChange={(e) => setTrust(e.target.checked)} className="py-0 text-[13px]" />
            <CheckboxField label="If refused, give the points back" checked={giveBack} onChange={(e) => setGiveBack(e.target.checked)} className="py-0 text-[13px]" />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void act("refuse")}
              className="press h-10 rounded-full bg-tint/[0.07] px-5 text-[14px] font-semibold disabled:opacity-50"
            >
              {busy === "refuse" ? "Refusing…" : "Refuse"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void act("pay")}
              className="press h-10 rounded-full bg-inverse px-5 text-[14px] font-semibold text-on-inverse disabled:opacity-50"
            >
              {busy === "pay" ? "Paying…" : `Pay ${formatUsd(p.usdMinor)}`}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

