"use client";

import { SIGN_IN_URL } from "@/lib/auth-urls";
import { useEffect, useState } from "react";
import { formatMarketTime, marketResultText } from "@xtreme/contracts";
import { Coins, Lock, Trophy, Check, X, Sparkle, Ticket, Question, ChartLineUp } from "@/components/icons";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { GAME_LABEL, STAKES, STALE_REFUND_HOURS, announcePoints, formatPoints, holdsStakes, outcomeShare, payoutMultiplier, pickShare, questionOf, secondsToClose, type GameView } from "@/lib/games";
import { formatClock } from "@/lib/battles";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { Pill } from "@/components/ui/pill";
import { UserAvatar } from "@/components/ui/user-avatar";


const ICON = { prediction: Sparkle, raffle: Ticket, quiz: Question } as const;

/**
 * The viewer's side of a game, stacked above chat. Predictions show the
 * outcomes as bars with live odds and a stake picker; raffles show the
 * pot and one Enter button; quizzes show the answers with no stake. Then
 * the countdown, the locked state, and the result — who won, what came
 * back. One entry per game; the server refuses a second.
 */
export function PlayPanel({ game, onChange }: { game: GameView; onChange: (g: GameView) => void }) {
  const { isAuthenticated } = useAuth();
  const now = useNow(game.status === "open");
  const left = secondsToClose(game, now);
  const [pick, setPick] = useState<string | null>(game.mine?.outcome ?? null);
  const [stake, setStake] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A market question: settled by Coinbase's price at its minute, always a vote.
  const market = game.oracle ?? null;
  const Icon = market ? ChartLineUp : ICON[game.type];

  useEffect(() => {
    if (game.mine) setPick(game.mine.outcome);
  }, [game.mine]);

  const open = game.status === "open" && left > 0;
  const entered = !!game.mine;
  const settled = game.status === "settled";
  const won = settled && !!game.mine && game.mine.wonPoints > 0;
  const isRaffle = game.type === "raffle";
  const isQuiz = game.type === "quiz";
  // A vote: picks, no stakes — split by how many chose each side.
  const isVote = game.type === "prediction" && !!game.voteOnly;
  const byPicks = isQuiz || isVote;

  const enter = async () => {
    if (!isAuthenticated) {
      window.location.href = SIGN_IN_URL;
      return;
    }
    if (!isRaffle && !pick) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ success: boolean; data: { game: GameView; pointsBalance: number } }>(`/api/games/${game.id}/enter`, {
        method: "POST",
        body: JSON.stringify({ outcome: isRaffle ? "ticket" : pick, stakePoints: game.type === "prediction" && !isVote ? stake : 0 }),
      });
      onChange(r.data.game);
      announcePoints(r.data.pointsBalance);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't place that");
    } finally {
      setBusy(false);
    }
  };

  const potLabel = isRaffle
    ? `${formatPoints(game.poolPoints + game.prizePoints)} pts pot · ${game.entries} in`
    : isQuiz
      ? `${formatPoints(game.prizePoints)} pts to split · ${game.entries} in`
      : isVote
        ? `No stakes · ${game.entries} voted`
        : `${formatPoints(game.poolPoints)} pts · ${game.entries} in`;

  return (
    <section className="shrink-0 border-b border-white/[0.06] bg-card px-3.5 py-3" aria-label={GAME_LABEL[game.type]}>
      <div className="mb-2 flex items-center gap-2">
        {/* Gold is for points; a vote has none, so it wears no gold. */}
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] whitespace-nowrap uppercase",
            isVote ? "text-foreground/75" : "text-amber-300"
          )}
        >
          <Icon size={12} weight="fill" />
          {market ? "Market vote" : isVote ? "Vote" : GAME_LABEL[game.type]}
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-[11.5px] text-muted-foreground tabular-nums">
          {!isVote && <Coins size={12} weight="fill" className="text-amber-300" />}
          {potLabel}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums",
            settled ? "bg-white/[0.1] text-foreground" : open ? "bg-white text-neutral-950" : "bg-white/[0.1] text-muted-foreground"
          )}
        >
          {settled ? "Result" : open ? formatClock(left) : game.status === "cancelled" ? (isVote ? "Called off" : "Cancelled") : "Locked"}
        </span>
      </div>

      <p className="text-[14px] font-semibold leading-snug text-foreground">{questionOf(game)}</p>

      {!isRaffle && (
        <div className="mt-2.5 flex flex-col gap-1.5">
          {game.outcomes.map((o) => {
            const share = byPicks ? pickShare(game, o.id) : outcomeShare(game, o.id);
            const mult = byPicks ? null : payoutMultiplier(game, o.id);
            const isPick = pick === o.id;
            const isWinner = settled && game.winningOutcome === o.id;
            return (
              <button
                key={o.id}
                type="button"
                disabled={!open || entered || busy}
                onClick={() => setPick(o.id)}
                aria-pressed={isPick}
                className={cn(
                  "relative overflow-hidden rounded-sm px-3 py-2 text-left transition-colors disabled:cursor-default",
                  isWinner ? "bg-emerald-500/[0.16]" : isPick ? "bg-white/[0.12]" : "bg-white/[0.05] enabled:hover:bg-white/[0.09]"
                )}
              >
                {!isQuiz || settled ? (
                  <span className={cn("absolute inset-y-0 left-0 transition-[width]", isWinner ? "bg-emerald-400/20" : "bg-white/[0.06]")} style={{ width: `${share * 100}%` }} />
                ) : null}
                <span className="relative flex items-center gap-2 text-[13px]">
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold uppercase", isWinner ? "bg-emerald-400 text-neutral-950" : isPick ? "bg-white text-neutral-950" : "bg-white/[0.12] text-foreground")}>
                    {isWinner ? <Trophy size={10} weight="fill" /> : isPick && entered ? <Check size={10} weight="bold" /> : o.id}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">{o.label}</span>
                  {(!isQuiz || settled) && (
                    <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                      {Math.round(share * 100)}%{mult ? ` · ${mult.toFixed(1)}×` : ""}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {isRaffle && (settled || game.winners.length > 0) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {game.winners.map((w) => (
            <span key={w.userId} className="flex items-center gap-1.5 rounded-full bg-emerald-500/[0.16] py-1 pr-2.5 pl-1 text-[12px] font-medium text-emerald-200">
              <UserAvatar src={w.avatar} name={w.displayName} size={20} className="size-5" />
              {w.displayName}
            </span>
          ))}
          {settled && game.winners.length === 0 && <span className="text-[12.5px] text-muted-foreground">Nobody entered.</span>}
        </div>
      )}

      {/* Where a market question's answer comes from — and, once it's in, the price it settled on. */}
      {market && (
        <p className="mt-2.5 text-[12px] text-muted-foreground tabular-nums">
          {settled && market.price !== null ? (
            <span className="font-medium text-foreground/85">{marketResultText({ symbol: market.symbol, at: market.at, price: market.price, above: market.above })}</span>
          ) : game.status === "cancelled" ? (
            `Was to settle at ${formatMarketTime(market.at)} from Coinbase`
          ) : (
            `Settles itself at ${formatMarketTime(market.at)} from Coinbase`
          )}
          <span className="text-muted-foreground/70"> · Not financial advice</span>
        </p>
      )}

      {settled ? (
        <p className={cn("mt-2.5 text-[12.5px] font-medium", won ? "text-emerald-300" : "text-muted-foreground")}>
          {game.mine
            ? isVote
              ? game.mine.outcome === game.winningOutcome
                ? "You called it."
                : "Not this time."
              : won
              ? `${isQuiz ? "Correct" : isRaffle ? "Drawn" : "You called it"} — +${formatPoints(game.mine.wonPoints)} pts`
              : isQuiz
                ? "Not that one."
                : isRaffle
                  ? "Not drawn this time."
                  : `Not this time — ${formatPoints(game.mine.stakePoints)} pts staked`
            : "Settled."}
        </p>
      ) : game.status === "cancelled" ? (
        <p className="mt-2.5 text-[12.5px] text-muted-foreground">
          {market?.failed ? `Called off — ${market.failed}.` : isVote ? "Called off." : "Cancelled — every stake refunded."}
        </p>
      ) : entered ? (
        <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <Lock size={12} />
          {isRaffle
            ? "You're in the draw."
            : isQuiz
              ? `Answer locked: ${game.outcomes.find((o) => o.id === game.mine!.outcome)?.label}.`
              : isVote
                ? `Your vote: ${game.outcomes.find((o) => o.id === game.mine!.outcome)?.label}.`
                : `You're in with ${formatPoints(game.mine!.stakePoints)} pts on ${game.outcomes.find((o) => o.id === game.mine!.outcome)?.label}.`}
        </p>
      ) : open ? (
        <div className="mt-2.5 flex items-center gap-1.5">
          {game.type === "prediction" && !isVote && (
            <div className="flex gap-1">
              {STAKES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStake(s)}
                  aria-pressed={stake === s}
                  className={cn("h-8 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition-colors", stake === s ? "bg-white text-neutral-950" : "bg-control text-foreground/90 hover:bg-control-hover")}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {isRaffle && (
            <span className="text-[12px] text-muted-foreground">{game.ticketPoints > 0 ? `${game.ticketPoints} pts a ticket` : "Free to enter"} · {game.winnersCount} drawn</span>
          )}
          <Pill size="sm" variant="primary" className="ml-auto" icon={isRaffle ? <Ticket size={13} weight="fill" /> : isVote || isQuiz ? <Check size={13} weight="bold" /> : <Coins size={13} weight="fill" />} onClick={enter} disabled={(!isRaffle && !pick) || busy}>
            {isRaffle ? "Enter" : isQuiz ? (pick ? "Lock answer" : "Pick one") : isVote ? (pick ? "Vote" : "Pick one") : pick ? `Stake ${stake}` : "Pick one"}
          </Pill>
        </div>
      ) : (
        <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <Lock size={12} />
          {isRaffle ? "Entries closed — drawing soon." : market ? "Votes closed — the market decides." : "Entries closed — waiting on the result."}
        </p>
      )}
      {/* The promise that makes staking safe: held points never get stuck. */}
      {holdsStakes(game) && (game.status === "open" || game.status === "locked") && (
        <p className="mt-2 text-[11px] text-muted-foreground/70">
          Not settled within {STALE_REFUND_HOURS} hours? Every stake comes back.
        </p>
      )}
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-[12px] text-red-400">
          <X size={11} weight="bold" />
          {error}
        </p>
      )}
    </section>
  );
}
