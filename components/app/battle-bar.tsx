"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Gift, Lightning, Trophy, ArrowSquareOut, ShareNetwork } from "@/components/icons";
import { filterGifts, formatClock, giftFilterLine, hostShare, inMultiplierWindow, isBattleActive, secondsLeft, sideOf, teamName, type BattleView } from "@/lib/battles";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/user-avatar";
import { GiftArt } from "@/components/app/gift-art";
import { Pill, PillLink } from "@/components/ui/pill";
import { BattleResultSheet } from "@/components/app/battle-result-card";
import { GiftFilm } from "@/components/app/gift-scenes";
import { loadGiftClips, savesData, type GiftClip } from "@/lib/gift-clips";
import "./battle-bar.css";

function usd(minor: number) {
  // A million reads as one ("$9.9M"), not "$9876.5K".
  if (minor >= 100_000_000) return `$${(minor / 100_000_000).toFixed(1)}M`;
  if (minor >= 100_000) return `$${(minor / 100_000).toFixed(1)}K`;
  // Under a dollar keeps its cents: a 30¢ bonus isn't "+$0".
  if (minor > 0 && minor < 100) return `$${(minor / 100).toFixed(2)}`;
  return `$${Math.round(minor / 100)}`;
}

/**
 * The scoreboard over a battle, TikTok's way: one thick bar, this room's red against the other side's blue, each
 * total inside its own end and meeting at a white-hot seam; "+$12" rising off a side when its score jumps; each
 * side's top three backers at its end, with the clock hanging between them (Ember with ×2 in the closing window).
 * Below it, the one way to take part (back your side with a gift) and the door to the other side's room. The result
 * stays up for a while after the clock, with the card to post it (Share result). BattleStage stamps the pictures.
 */
export function BattleBar({
  battle,
  streamId,
  actionsEnd,
  className,
  onShare,
}: {
  battle: BattleView;
  /** The stream this bar is rendered in — decides which side "you" are on. */
  streamId: string;
  /** More controls at the end of the actions row (a phone's like and share, in a battle). */
  actionsEnd?: ReactNode;
  className?: string;
  /**
   * Open the result card somewhere that outlives the scoreboard — the watch
   * page drops an ended battle after a while, and a sheet mid-post mustn't
   * go with it. Unset, the scoreboard opens its own.
   */
  onShare?: (battle: BattleView) => void;
}) {
  const now = useNow(isBattleActive(battle));
  const left = secondsLeft(battle, now);
  const hot = inMultiplierWindow(battle, now);
  // This room's side on the left, as its picture is; the other on the right, in blue.
  const mine = sideOf(battle, streamId) ?? "host";
  const me = mine === "host" ? battle.host : battle.challenger;
  const them = mine === "host" ? battle.challenger : battle.host;
  const share = mine === "host" ? hostShare(battle) : 1 - hostShare(battle);
  const ended = battle.status === "ended";
  const iWon = ended && battle.winnerId === me.userId;
  const tie = ended && !battle.winnerId;
  const loser = ended && battle.winnerId ? (battle.winnerId === battle.host.userId ? battle.challenger : battle.host) : null;
  // A battle that counts only some gifts says which, while it runs.
  const filterLine = ended ? null : giftFilterLine(battle.giftFilter);

  // A late gift just reset the clock: say so beside it for a moment.
  const [resetSeen, setResetSeen] = useState(Boolean(battle.lateResetUsed));
  const [flashUntil, setFlashUntil] = useState(0);
  if (Boolean(battle.lateResetUsed) !== resetSeen) {
    setResetSeen(Boolean(battle.lateResetUsed));
    if (battle.lateResetUsed) setFlashUntil(now + 3000);
  }
  const resetFlash = !ended && now < flashUntil;

  // A side's score jumping: "+$12" rises off its end of the bar, as on TikTok.
  const [seen, setSeen] = useState({ id: battle.id, me: me.usdMinor, them: them.usdMinor });
  const [bumps, setBumps] = useState<Bump[]>([]);
  if (seen.id !== battle.id || seen.me !== me.usdMinor || seen.them !== them.usdMinor) {
    const fresh: Bump[] = [];
    if (seen.id === battle.id && !ended) {
      if (me.usdMinor > seen.me) fresh.push({ key: `me-${me.usdMinor}`, side: "me", amount: me.usdMinor - seen.me });
      if (them.usdMinor > seen.them) fresh.push({ key: `them-${them.usdMinor}`, side: "them", amount: them.usdMinor - seen.them });
    }
    setSeen({ id: battle.id, me: me.usdMinor, them: them.usdMinor });
    if (fresh.length) setBumps((b) => [...b.slice(-4), ...fresh]);
  }
  const dropBump = (key: string) => setBumps((b) => b.filter((x) => x.key !== key));

  // The result card, as it was when it was opened: the scoreboard carries on
  // underneath (and may move to the next battle) while someone posts it.
  const [sharing, setSharing] = useState<BattleView | null>(null);

  const caption = ended
    ? `${tie ? "A draw" : iWon ? `${teamName(me)} win${me.partner ? "" : "s"}` : `${teamName(them)} win${them.partner ? "" : "s"}`}${
        battle.bonusUsdMinor > 0 && !tie ? ` · +${usd(battle.bonusUsdMinor)} bonus` : ""
      }`
    : hot
      ? "Gifts count double"
      : battle.forfeit
        ? `Loser ${battle.forfeit}`
        : "Gifts decide it";

  return (
    <div className={cn("pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-1.5 md:inset-x-4", className)}>
      {/* The bar: our red against their blue, each total inside its own end, meeting at a white-hot seam. */}
      <div className="relative">
        <div
          role="img"
          aria-label={`${teamName(me)} ${usd(me.usdMinor)}, ${teamName(them)} ${usd(them.usdMinor)}`}
          className={cn(
            "relative h-6 overflow-hidden rounded-full bg-rival shadow-[0_2px_12px_rgba(0,0,0,0.35)] md:h-7",
            hot && "shadow-[0_0_0_2px_var(--ember),0_2px_12px_rgba(0,0,0,0.35)]"
          )}
        >
          <div
            className="absolute inset-y-0 left-0 bg-chili transition-[width] duration-700 [transition-timing-function:var(--ease-spring)]"
            style={{ width: `${share * 100}%` }}
          />
          <span
            aria-hidden
            className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#fff_0_22%,rgba(255,236,200,0.85)_40%,rgba(255,255,255,0)_70%)] transition-[left] duration-700 [transition-timing-function:var(--ease-spring)]"
            style={{ left: `${share * 100}%` }}
          />
          <span className="absolute inset-y-0 left-3 flex items-center font-money text-[13px] font-bold text-white tabular-nums drop-shadow md:text-sm">
            {usd(me.usdMinor)}
          </span>
          <span className="absolute inset-y-0 right-3 flex items-center font-money text-[13px] font-bold text-white tabular-nums drop-shadow md:text-sm">
            {usd(them.usdMinor)}
          </span>
        </div>
        {bumps.map((b) => (
          <span
            key={b.key}
            onAnimationEnd={() => dropBump(b.key)}
            className={cn(
              "bb-bump absolute -top-5 rounded-full px-1.5 font-money text-[12px] font-bold text-white drop-shadow",
              b.side === "me" ? "left-3 bg-chili" : "right-3 bg-rival"
            )}
          >
            +{usd(b.amount)}
          </span>
        ))}
      </div>

      {/* Each side's top backers at its own end, the clock hanging between them. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        <Backers backers={me.top} ring="ring-chili" />
        <div className="flex min-w-0 flex-col items-center gap-1">
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-full px-3 py-0.5 font-mono text-[12px] font-bold tabular-nums",
              ended ? "bg-black/65 text-white" : hot ? "bg-ember text-on-ember" : "bg-black/65 text-white"
            )}
          >
            {ended ? (
              <>
                <Trophy size={12} weight="fill" className="text-ember-hi" />
                {tie ? "Draw" : "Final"}
              </>
            ) : resetFlash ? (
              "+15s"
            ) : (
              <>
                {hot && <Lightning size={12} weight="fill" />}
                {battle.status === "overtime" ? "OT " : ""}
                {formatClock(left)}
                {hot && " ×2"}
              </>
            )}
          </span>
          <span className="max-w-[46vw] truncate text-[11.5px] font-semibold whitespace-nowrap text-white drop-shadow sm:max-w-[260px]">
            {caption}
          </span>
        </div>
        <Backers backers={them.top} ring="ring-rival" end />
      </div>

      {/* Only some gifts count: their faces, and the line. */}
      {filterLine && (
        <div className="flex justify-center">
          <span className="flex max-w-full items-center gap-1.5 rounded-full bg-black/55 py-0.5 pr-2.5 pl-1.5 text-[11.5px] font-semibold text-white">
            <span className="flex shrink-0 -space-x-1">
              {filterGifts(battle.giftFilter)
                .slice(0, 4)
                .map((g) => (
                  <GiftArt key={g.id} art={g.art} emoji={g.emoji} size={16} />
                ))}
            </span>
            <span className="truncate">{filterLine}</span>
          </span>
        </div>
      )}

      {/* The victory lap: what the loser owes, for the minute the result stays up. */}
      {loser && battle.forfeit && (
        <div className="flex justify-center">
          <span className="max-w-full truncate rounded-full bg-ember px-3 py-1 text-[12px] font-bold text-on-ember">
            Victory lap · {teamName(loser)} {battle.forfeit}
          </span>
        </div>
      )}

      {!ended && (
        // On a phone the names give way: "Back Ada" keeps its length in check
        // and the other room is just "Their side".
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
          <Pill
            size="sm"
            variant="heat"
            icon={<Gift size={14} weight="fill" />}
            onClick={() => window.dispatchEvent(new CustomEvent("xtreme:open-gifts"))}
            className="min-w-0"
          >
            <span className="block max-w-[34vw] truncate sm:max-w-none">Back {teamName(me)}</span>
          </Pill>
          <PillLink href={`/stream/${them.streamId}`} size="sm" variant="glass" trailing={<ArrowSquareOut size={13} />}>
            <span className="sm:hidden">Their side</span>
            <span className="hidden sm:inline">Watch from {teamName(them)}&apos;s side</span>
          </PillLink>
          {actionsEnd && <div className="ml-auto flex shrink-0 items-center gap-1.5">{actionsEnd}</div>}
        </div>
      )}

      {/* After the clock, the one thing to do here is post it. */}
      {ended && (
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
          <Pill size="sm" variant="primary" icon={<ShareNetwork size={14} weight="fill" />} onClick={() => (onShare ? onShare(battle) : setSharing(battle))}>
            Share result
          </Pill>
          {actionsEnd && <div className="ml-auto flex shrink-0 items-center gap-1.5">{actionsEnd}</div>}
        </div>
      )}
      {sharing && <BattleResultSheet battle={sharing} streamId={streamId} onClose={() => setSharing(null)} />}
    </div>
  );
}

interface Bump {
  key: string;
  side: "me" | "them";
  amount: number;
}

/** The battle's own films in the gift films' manifest ("battle-vs", "battle-win"), when they're there. */
function useBattleFilms() {
  const [films, setFilms] = useState<{ vs?: GiftClip; win?: GiftClip }>({});
  useEffect(() => {
    if (savesData()) return;
    let alive = true;
    void loadGiftClips().then((clips) => {
      if (alive) setFilms({ vs: clips["battle-vs"], win: clips["battle-win"] });
    });
    return () => {
      alive = false;
    };
  }, []);
  return films;
}

/**
 * The moments over the two pictures themselves: a VS slamming in as the battle starts, then WIN and LOSE stamped
 * on each side's half when it ends (DRAW on both for a tie). Our side is the left half, as the scene lays it out.
 * With the battle films in place, the clash plays behind the VS and the celebration behind the winner's WIN, at the
 * room's volume (`sound`, 0 when muted); without them, or if one can't start, the marks play alone.
 * Put it over the battle's stage; it never takes a tap.
 */
export function BattleStage({
  battle,
  streamId,
  className,
  style,
  sound = 0,
}: {
  battle: BattleView;
  streamId: string;
  className?: string;
  style?: CSSProperties;
  sound?: number;
}) {
  const now = useNow(battle.status === "live" || battle.status === "ended");
  const films = useBattleFilms();
  // Each film plays once, from the moment its mark first shows here (not for a viewer arriving mid-result).
  const [vsOn, setVsOn] = useState(false);
  const [winOn, setWinOn] = useState(false);
  const played = useRef<{ vs?: string; win?: string }>({});
  const mine = sideOf(battle, streamId) ?? "host";
  const me = mine === "host" ? battle.host : battle.challenger;
  const them = mine === "host" ? battle.challenger : battle.host;
  const sinceStart = battle.startsAt ? now - Date.parse(battle.startsAt) : Infinity;
  const starting = battle.status === "live" && sinceStart >= 0 && sinceStart < 3200;
  const ended = battle.status === "ended";
  const stamp = (side: typeof me) => (!battle.winnerId ? "draw" : battle.winnerId === side.userId ? "win" : "lose");
  const endedAt = battle.endsAt ? Date.parse(battle.endsAt) : NaN;
  const justEnded = ended && !(now - endedAt > 4000);
  useEffect(() => {
    if (starting && films.vs && played.current.vs !== battle.id) {
      played.current.vs = battle.id;
      setVsOn(true);
    }
  }, [starting, films.vs, battle.id]);
  useEffect(() => {
    if (justEnded && battle.winnerId && films.win && played.current.win !== battle.id) {
      played.current.win = battle.id;
      setWinOn(true);
    }
  }, [justEnded, battle.winnerId, films.win, battle.id]);
  if (!starting && !ended && !vsOn) return null;
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-x-0 z-[15] flex", !style && "inset-y-0", (vsOn || winOn) && "bb-screen", className)}
      style={style}
    >
      {vsOn && films.vs && (
        <div className="absolute inset-0">
          <GiftFilm clip={{ ...films.vs, placement: "full" }} sound={sound} onEnd={() => setVsOn(false)} />
        </div>
      )}
      {starting && (
        <div key={`vs-${battle.id}`} className="absolute inset-0 flex items-center justify-center">
          <span className="bb-flash absolute inset-0 bg-white" />
          <span className="bb-vs flex items-center gap-1 font-wide text-[clamp(44px,9vw,96px)] font-black tracking-[-0.04em] italic drop-shadow-[0_6px_24px_rgba(0,0,0,0.55)]">
            <span className="text-chili-hi">V</span>
            <span className="text-rival">S</span>
          </span>
        </div>
      )}
      {ended &&
        [me, them].map((side) => {
          const kind = stamp(side);
          return (
            <div key={side.userId} className="relative flex flex-1 items-center justify-center overflow-hidden">
              {kind === "win" && winOn && films.win && (
                <div className="absolute inset-0">
                  <GiftFilm clip={{ ...films.win, placement: "full" }} sound={sound} onEnd={() => setWinOn(false)} />
                </div>
              )}
              <span
                key={`${battle.id}-${kind}`}
                className={cn(
                  "bb-stamp font-wide text-[clamp(34px,7vw,72px)] font-black tracking-[-0.03em] italic drop-shadow-[0_6px_20px_rgba(0,0,0,0.6)]",
                  kind === "win" ? "text-foil" : kind === "lose" ? "text-white/60" : "text-white"
                )}
              >
                {kind === "win" ? "WIN" : kind === "lose" ? "LOSE" : "DRAW"}
              </span>
            </div>
          );
        })}
    </div>
  );
}

/**
 * A side's top three backers, ranked, in the side's colour at its own end of the bar, as TikTok shows them.
 */
function Backers({ backers, ring, end = false }: { backers?: BattleView["host"]["top"]; ring: string; end?: boolean }) {
  if (!backers || backers.length === 0) return <span />;
  return (
    <span
      className={cn("flex gap-1", end && "flex-row-reverse justify-self-end")}
      aria-label={`Top backers: ${backers.map((b) => b.displayName).join(", ")}`}
    >
      {backers.slice(0, 3).map((b, i) => (
        <span key={b.userId} className="relative flex">
          <UserAvatar src={b.avatar} name={b.displayName} size={22} className={cn("size-[22px] ring-[1.5px]", ring)} />
          <span className="absolute -bottom-1 left-1/2 flex h-3 min-w-3 -translate-x-1/2 items-center justify-center rounded-full bg-black/80 px-0.5 text-[8px] leading-none font-bold text-white">
            {i + 1}
          </span>
        </span>
      ))}
    </span>
  );
}
