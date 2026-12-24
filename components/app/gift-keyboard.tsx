"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SHOUT_MAX_LENGTH, SHOUT_MIN_MINOR, SHOUT_TIERS } from "@xtreme/contracts";
import { Check, CheckCircle, Clock, SealCheck, WarningCircle, X, PaperPlaneRight, Sword, Wallet } from "@/components/icons";
import { GIFT_CATALOG, GIFT_MAX_MINOR, GIFT_MIN_MINOR, REQUEST_GIFT, SHOUT_GIFT, centsToDollars, type GiftDef } from "@/lib/gifts";
import type { RequestOrder, RequestsMenu } from "@/lib/requests";
import { useBattleGifts } from "@/lib/battle-gifts";
import { giftFilterLine } from "@/lib/battles";
import { cn } from "@/lib/utils";
import { GiftArt } from "@/components/app/gift-art";
import { GiftToken } from "@/components/xtream/gift-token";
import { UserAvatar } from "@/components/ui/user-avatar";
import { LiveBadge } from "@/components/ui/badge";
import { usePhone } from "@/components/app/shelf";
import { tourAction } from "@/lib/tour/state";

export type GiftTab = "gifts" | "shout" | "requests";

/** How long a Shout stays pinned, as people say it. */
export function pinLength(seconds: number) {
  return seconds >= 3600 ? `${seconds / 3600} hr` : `${Math.round(seconds / 60)} min`;
}

const SEND =
  "press flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-chili text-[17px] font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * The gift picker, built like a sticker keyboard: a grid of animated faces,
 * each wearing its price tag, that slides up from the bottom of the chat
 * the way a keyboard does. On phones it is a bottom sheet over the page;
 * on desktop it docks inside the chat column above the composer. One tap
 * picks a sticker, the Send row says exactly what is about to be charged.
 *
 * Two more ways to spend sit beside the stickers: a Shout — words pinned
 * over the chat for longer the more it costs — and, while the host is
 * taking them, Requests off their menu, refunded in full if they skip it.
 */
/**
 * Where a gift you sent stands, shown in the sheet as Figma's gift sheet draws it: pending (don't send it
 * again), sent, or failed (try again). `sent` counts how many of a ×5 or ×10 went before one failed.
 */
export type GiftResult = {
  status: "pending" | "sent" | "failed";
  gift: GiftDef | null;
  usdMinor: number;
  count: number;
  sent: number;
  message?: string;
};

/** Who the gift goes to (Figma 05's recipient row). */
export type GiftRecipient = { name: string; avatar?: string | null; title?: string; verified?: boolean; live?: boolean };

export function GiftKeyboard({
  open,
  onClose,
  balanceMinor,
  balanceLoading,
  busy,
  error,
  onSend,
  onShout,
  requests,
  openTab = "gifts",
  openGift = null,
  result = null,
  hostName,
  recipient,
  onResult,
}: {
  open: boolean;
  onClose: () => void;
  /** Spendable wallet balance in cents; null when unknown. */
  balanceMinor: number | null;
  balanceLoading: boolean;
  /** A gift or Shout is on its way. */
  busy: boolean;
  error: string | null;
  /**
   * Fires with the chosen gift, or a custom amount in cents. `count` (a gift picked ×5 or ×10, as Figma's sheet
   * offers) is how many of it to send, each as its own ordinary gift; 1 when left out.
   */
  onSend: (choice: { gift: GiftDef | null; usdMinor: number; count?: number }) => void;
  /** A Shout: the amount (which sets how long it's pinned) and the words. */
  onShout?: (usdMinor: number, message: string) => void;
  /** The host's menu while they're taking requests, and mine. */
  requests?: {
    hostName: string;
    menu: RequestsMenu;
    mine: RequestOrder[];
    onOrder: (itemId: string, note: string) => Promise<unknown>;
  } | null;
  /** Which tab it opens on. */
  openTab?: GiftTab;
  /** A gift to have picked, from the gift bar; `n` changes on each tap, so tapping the same gift again still picks it. */
  openGift?: { id: string; n: number } | null;
  /** A gift on its way, delivered or failed: the sheet shows that in place of the grid. */
  result?: GiftResult | null;
  /** Who the gift is for, for the result's "5 Hearts for …" line. */
  hostName?: string;
  recipient?: GiftRecipient;
  /** The result's button: back to the chat while it's pending, done once sent, or try again. */
  onResult?: (action: "return" | "done" | "retry") => void;
}) {
  const phone = usePhone();
  const [tab, setTab] = useState<GiftTab>(openTab);
  const [picked, setPicked] = useState<string | null>(null);
  const [count, setCount] = useState<1 | 5 | 10>(1);
  const [custom, setCustom] = useState("");
  const [shoutText, setShoutText] = useState("");
  const [shoutMinor, setShoutMinor] = useState<number>(500);
  const [item, setItem] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [ordered, setOrdered] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  // A battle running here with a gift filter: the gifts that move its score.
  const counting = useBattleGifts();
  // The first time it opens, the walkthrough explains gifts (it plays once).
  useEffect(() => {
    if (open) tourAction("gift-keyboard");
  }, [open]);

  // Reopening starts clean — adjusted during render against the last `open`
  // seen, so there's no effect-driven second pass. The slide-down before
  // unmount is driven by the closing flag so the sheet never just vanishes.
  const [seenOpen, setSeenOpen] = useState(open);
  const [seenGift, setSeenGift] = useState(openGift?.n);
  if (open !== seenOpen) {
    setSeenOpen(open);
    setSeenGift(openGift?.n);
    if (open) {
      setClosing(false);
      setTab(openTab);
      setPicked(openGift?.id ?? null);
      setCount(1);
      setCustom("");
      setShoutText("");
      setItem(null);
      setNote("");
      setOrderError(null);
      setOrdered(null);
    }
  }
  // Tapped in the gift bar while already up: that gift, on the stickers.
  if (open && openGift && openGift.n !== seenGift) {
    setSeenGift(openGift.n);
    setTab("gifts");
    setPicked(openGift.id);
  }
  // Requests closed while the sheet was up: back to the stickers.
  const requestsOpen = Boolean(requests?.menu.open);
  if (tab === "requests" && !requestsOpen && !ordered) setTab("gifts");

  if (!open && !closing) return null;

  const close = () => {
    setClosing(true);
  };
  const finish = () => {
    if (closing) {
      setClosing(false);
      onClose();
    }
  };
  const over = (minor: number | null) => minor !== null && balanceMinor !== null && minor > balanceMinor;

  const tabs: { id: GiftTab; label: string }[] = [
    { id: "gifts", label: "Gifts" },
    ...(onShout ? [{ id: "shout" as const, label: "Shout" }] : []),
    ...(requestsOpen || ordered ? [{ id: "requests" as const, label: "Requests" }] : []),
  ];

  const header = (
    <div className="flex min-h-[54px] items-center gap-2 px-3 pt-3 pb-2">
      {phone && <span className="absolute top-1.5 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-white/20" />}
      {tabs.length > 1 ? (
        <div role="tablist" aria-label="Ways to send" className="flex min-w-0 items-center gap-0.5 rounded-full bg-white/[0.06] p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "press relative h-8 min-w-0 rounded-full px-3 text-[12.5px] font-semibold whitespace-nowrap transition-colors",
                tab === t.id ? "bg-white text-[#0b0708]" : "text-white/60 hover:text-white"
              )}
            >
              {t.label}
              {t.id === "requests" && tab !== "requests" && (
                <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-ember" />
              )}
            </button>
          ))}
        </div>
      ) : (
        // Figma 05: "Send a gift" at 20/600 on a computer; phones name who it's for.
        <span className="flex min-w-0 items-center gap-2 px-1 text-xl font-semibold">
          {phone && recipient && <UserAvatar src={recipient.avatar ?? null} name={recipient.name} size={28} className="size-7 shrink-0" />}
          <span className="truncate">{phone && recipient ? `Gift ${recipient.name}` : "Send a gift"}</span>
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11.5px] text-value tabular-nums">
        <Wallet size={12} weight="fill" />
        {balanceLoading && balanceMinor === null
          ? "…"
          : balanceMinor !== null
            ? phone
              ? centsToDollars(balanceMinor)
              : `${centsToDollars(balanceMinor)} available`
            : "Wallet"}
      </span>
      <button type="button" onClick={close} aria-label="Close" className="press flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground">
        <X size={20} />
      </button>
    </div>
  );

  let body: ReactNode;
  let footer: ReactNode;
  let hint: ReactNode = null;

  if (tab === "shout") {
    const text = shoutText.trim();
    const exceeds = over(shoutMinor);
    const seconds = SHOUT_TIERS.find((t) => t.fromMinor === shoutMinor)?.seconds ?? 60;
    body = (
      <div className="px-3 pt-1 pb-3">
        <div className="relative">
          <textarea
            value={shoutText}
            onChange={(e) => setShoutText(e.target.value.slice(0, SHOUT_MAX_LENGTH))}
            rows={2}
            placeholder="Say it to the whole room"
            aria-label="Your Shout"
            className="block w-full resize-none rounded-[16px] bg-white/[0.06] px-3.5 pt-2.5 pb-6 text-[14px] leading-snug text-foreground shadow-[inset_0_0_0_1px_rgba(255,236,230,0.1)] outline-none placeholder:text-muted-foreground/60 focus:bg-white/[0.09] focus:shadow-[inset_0_0_0_1.5px_var(--ember)]"
          />
          <span className="pointer-events-none absolute right-3.5 bottom-2 font-mono text-[10.5px] text-muted-foreground tabular-nums">
            {shoutText.length}/{SHOUT_MAX_LENGTH}
          </span>
        </div>
        <p className="caps mt-3 mb-2 px-1 font-mono text-[10.5px] text-muted-foreground">Pinned over the chat for</p>
        <div role="radiogroup" aria-label="How much, and how long it's pinned" className="grid grid-cols-3 gap-1.5">
          {SHOUT_TIERS.map((t) => {
            const on = shoutMinor === t.fromMinor;
            return (
              <button
                key={t.fromMinor}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setShoutMinor(t.fromMinor)}
                className={cn(
                  "press flex h-14 flex-col items-center justify-center rounded-[14px] transition-colors",
                  on ? "bg-white text-[#0b0708]" : "bg-white/[0.05] text-foreground hover:bg-white/[0.09]",
                  !on && over(t.fromMinor) && "opacity-45"
                )}
              >
                <span className="font-money text-[17px] leading-none tabular-nums">{centsToDollars(t.fromMinor)}</span>
                <span className={cn("mt-1 flex items-center gap-1 text-[11px] font-medium", on ? "text-[#0b0708]/60" : "text-muted-foreground")}>
                  <Clock size={10} />
                  {pinLength(t.seconds)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
    footer = (
      <button type="button" onClick={() => text && !exceeds && onShout?.(shoutMinor, text)} disabled={busy || !text || exceeds} className={SEND}>
        {busy ? (
          <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <>
            <GiftArt art={SHOUT_GIFT.art} emoji={SHOUT_GIFT.emoji} size={20} />
            <span className="truncate">{text ? `Shout · ${centsToDollars(shoutMinor)} · ${pinLength(seconds)} pinned` : "Write your Shout"}</span>
          </>
        )}
      </button>
    );
    hint =
      exceeds || error ? (
        <p className={cn("px-4 pb-3 text-[11.5px]", error ? "text-chili-hi" : "text-value")}>
          {error ?? `That's more than your ${centsToDollars(balanceMinor!)} balance — top up your dollar wallet to send it.`}
        </p>
      ) : (
        <p className="px-4 pb-3 text-[11.5px] text-muted-foreground">
          Shouts start at {centsToDollars(SHOUT_MIN_MINOR)} and keep to the room&apos;s chat rules. After the pin, it stays in chat.
        </p>
      );
  } else if (tab === "requests" && requests) {
    const chosen = requests.menu.items.find((i) => i.id === item) ?? null;
    const exceeds = chosen ? over(chosen.priceUsdMinor) : false;
    const mine = requests.mine;
    body = (
      <div className={cn("overflow-y-auto px-3 pt-1 pb-3 scrollbar-none", phone ? "max-h-[50dvh]" : "max-h-[46vh]")}>
        {ordered ? (
          <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.05] px-3.5 py-3">
            <GiftArt art={REQUEST_GIFT.art} emoji={REQUEST_GIFT.emoji} size={36} />
            <p className="min-w-0 text-[13px] leading-snug">
              <span className="block font-semibold">Sent to {requests.hostName}</span>
              <span className="text-muted-foreground">You&apos;ll hear when it&apos;s done. If they skip it, the money comes straight back.</span>
            </p>
          </div>
        ) : (
          <>
            <p className="px-1 pb-2 text-[12px] leading-snug text-muted-foreground">
              Pay to ask {requests.hostName}. If they skip yours, you&apos;re refunded in full.
            </p>
            <ul role="radiogroup" aria-label="The menu" className="flex flex-col gap-1.5">
              {requests.menu.items.map((i) => {
                const on = item === i.id;
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setItem(on ? null : i.id);
                        setOrderError(null);
                      }}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-left transition-colors",
                        on ? "bg-white/[0.1] shadow-[inset_0_0_0_1.5px_var(--ember)]" : "bg-white/[0.05] hover:bg-white/[0.08]",
                        !on && over(i.priceUsdMinor) && "opacity-45"
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{i.title}</span>
                        {i.prompt && <span className="block truncate text-[12px] text-muted-foreground">{i.prompt}</span>}
                      </span>
                      <span className="shrink-0 font-money text-[16px] text-value tabular-nums">{centsToDollars(i.priceUsdMinor)}</span>
                    </button>
                    {on && (
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value.slice(0, 120))}
                        placeholder={i.prompt || "Add a note (optional)"}
                        aria-label={i.prompt || "A note for the host"}
                        autoFocus={!phone}
                        className="mt-1.5 h-11 w-full rounded-full bg-white/[0.06] px-4 text-[13.5px] text-foreground shadow-[inset_0_0_0_1px_rgba(255,236,230,0.1)] outline-none placeholder:text-muted-foreground/60 focus:bg-white/[0.09] focus:shadow-[inset_0_0_0_1.5px_var(--ember)]"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {mine.length > 0 && (
          <div className="mt-3.5">
            <p className="caps mb-1.5 px-1 font-mono text-[10.5px] text-muted-foreground">Yours on this stream</p>
            <ul className="flex flex-col gap-1">
              {mine.slice(0, 6).map((o) => (
                <MyRequest key={o.id} order={o} />
              ))}
            </ul>
          </div>
        )}
      </div>
    );
    footer = ordered ? (
      <button type="button" onClick={() => setOrdered(null)} className="press flex h-11 flex-1 items-center justify-center rounded-full bg-white/[0.08] text-sm font-semibold text-foreground hover:bg-white/[0.12]">
        Ask for something else
      </button>
    ) : (
      <button
        type="button"
        disabled={!chosen || exceeds || ordering}
        onClick={async () => {
          if (!chosen) return;
          setOrdering(true);
          setOrderError(null);
          try {
            await requests.onOrder(chosen.id, note.trim());
            setOrdered(chosen.id);
            setItem(null);
            setNote("");
          } catch (err) {
            setOrderError(err instanceof Error ? err.message : "The request didn't go through.");
          } finally {
            setOrdering(false);
          }
        }}
        className={SEND}
      >
        {ordering ? (
          <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <>
            <GiftArt art={REQUEST_GIFT.art} emoji={REQUEST_GIFT.emoji} size={20} />
            <span className="truncate">{chosen ? `Pay ${centsToDollars(chosen.priceUsdMinor)} · ${chosen.title}` : "Pick something"}</span>
          </>
        )}
      </button>
    );
    if (orderError || exceeds) {
      hint = (
        <p className={cn("px-4 pb-3 text-[11.5px]", orderError ? "text-chili-hi" : "text-value")}>
          {orderError ?? `That's more than your ${centsToDollars(balanceMinor!)} balance — top up your dollar wallet to ask.`}
        </p>
      );
    }
  } else {
    const gift = GIFT_CATALOG.find((g) => g.id === picked) ?? null;
    const customMinor = custom.trim() ? Math.round(Number(custom) * 100) : null;
    const amount = gift ? gift.usdMinor : customMinor;
    const valid = amount !== null && Number.isFinite(amount) && amount >= GIFT_MIN_MINOR && amount <= GIFT_MAX_MINOR;
    // How many of a picked gift (a custom amount is always one); the balance check is on the whole lot.
    const many = gift ? count : 1;
    const total = valid ? amount! * many : 0;
    const exceeds = valid && over(total);
    // In a battle that counts only some gifts, those wear a small mark and
    // the line above says which; every gift still reaches the host.
    const battleLine = giftFilterLine(counting);
    // Seventeen faces now — the grid scrolls under a cap so the Send row
    // stays on screen on a short phone.
    body = (
      <>
        {battleLine && (
          <p className="flex items-center gap-1.5 px-4 pt-1 text-[12px] font-semibold text-ember-hi">
            <Sword size={12} weight="fill" />
            In the battle: {battleLine.charAt(0).toLowerCase() + battleLine.slice(1)}
          </p>
        )}
        {/* Figma 05: who it's for, on a computer (phones say it in the heading). */}
        {!phone && recipient && (
          <div className="mx-3 mb-2 flex items-center gap-3 border-b border-line-subtle pb-3">
            <UserAvatar src={recipient.avatar ?? null} name={recipient.name} size={44} className="size-11 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[17px] font-semibold text-foreground">
                <span className="truncate">{recipient.name}</span>
                {recipient.verified && <SealCheck size={16} weight="fill" className="shrink-0 text-chili-hi" aria-label="Verified" />}
              </span>
              {recipient.title && <span className="block truncate text-[13px] text-muted-foreground">{recipient.title}</span>}
            </span>
            {recipient.live && <LiveBadge />}
          </div>
        )}
        <div className={cn("grid grid-cols-3 gap-2 overflow-y-auto px-3 pt-2 pb-3 scrollbar-none", phone ? "max-h-[46dvh]" : "min-h-0 flex-1")}>
          {GIFT_CATALOG.map((g) => {
            const active = picked === g.id;
            const scores = counting.includes(g.id);
            const token = (
              <GiftToken
                key={g.id}
                gift={g}
                size="lg"
                state={active ? (busy ? "sending" : "picked") : "rest"}
                dimmed={balanceMinor !== null && g.usdMinor > balanceMinor}
                title={`${g.name} · ${centsToDollars(g.usdMinor)}${scores ? " · counts in the battle" : ""}`}
                onClick={() => {
                  setPicked(active ? null : g.id);
                  setCustom("");
                }}
              />
            );
            if (!scores) return token;
            return (
              <div key={g.id} className="relative">
                {token}
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1.5 right-1.5 flex size-[18px] items-center justify-center rounded-full bg-ember text-on-ember"
                >
                  <Sword size={10} weight="fill" />
                </span>
              </div>
            );
          })}
        </div>
      </>
    );
    footer = gift ? (
      // Figma 05: Quantity on its own row, then the Total, then one full-width Send.
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px] font-semibold text-foreground">Quantity</span>
          <div role="radiogroup" aria-label="How many" className="flex gap-2">
            {([1, 5, 10] as const).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={count === n}
                onClick={() => setCount(n)}
                className={cn(
                  "press h-11 w-[61px] rounded-full text-[15px] font-semibold tabular-nums transition-colors",
                  count === n ? "bg-inverse text-on-inverse" : "bg-control text-foreground hover:bg-control-hover"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <span>
            <span className="block text-base font-semibold text-foreground">Total</span>
            <span className="block text-[13px] text-muted-foreground tabular-nums">
              {many} × {centsToDollars(gift.usdMinor)}
            </span>
          </span>
          <span className="font-money text-2xl font-semibold text-foreground tabular-nums">{centsToDollars(total)}</span>
        </div>
        <button
          type="button"
          onClick={() => valid && !exceeds && onSend({ gift, usdMinor: amount!, count: many })}
          disabled={busy || !valid || exceeds}
          className={cn(SEND, "w-full flex-none")}
        >
          {busy ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <span className="truncate">{`Send ${many} ${many > 1 ? `${gift.name}s` : gift.name}`}</span>
          )}
        </button>
      </div>
    ) : (
      <>
        <label className="relative w-[7.5rem] shrink-0">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">$</span>
          <input
            type="number"
            inputMode="decimal"
            min={GIFT_MIN_MINOR / 100}
            max={GIFT_MAX_MINOR / 100}
            step="0.5"
            placeholder="Other"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              setPicked(null);
            }}
            aria-label="Custom amount in dollars"
            className="h-12 w-full rounded-full bg-white/[0.06] pr-3 pl-6 text-sm text-foreground shadow-[inset_0_0_0_1px_rgba(255,236,230,0.1)] outline-none placeholder:text-muted-foreground/60 focus:bg-white/[0.09] focus:shadow-[inset_0_0_0_1.5px_var(--ember)]"
          />
        </label>
        <button
          type="button"
          onClick={() => valid && !exceeds && onSend({ gift, usdMinor: amount!, count: many })}
          disabled={busy || !valid || exceeds}
          className={SEND}
        >
          {busy ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <>
              <span className="truncate">{valid ? `Send ${centsToDollars(amount!)}` : "Pick a gift"}</span>
              {valid && <PaperPlaneRight size={16} weight="fill" />}
            </>
          )}
        </button>
      </>
    );
    if (exceeds || error || (custom.trim() && !valid)) {
      hint = (
        <p className={cn("px-4 pb-3 text-[11.5px]", error ? "text-chili-hi" : "text-value")}>
          {error ??
            (exceeds
              ? `That's more than your ${centsToDollars(balanceMinor!)} balance — top up your dollar wallet${many > 1 ? ", or send fewer" : ""} to send it.`
              : `Gifts run from ${centsToDollars(GIFT_MIN_MINOR)} to ${centsToDollars(GIFT_MAX_MINOR)}.`)}
        </p>
      );
    } else if (battleLine && valid && !(gift && counting.includes(gift.id))) {
      hint = <p className="px-4 pb-3 text-[11.5px] text-muted-foreground">This one goes to the host but won&apos;t move the battle score.</p>;
    }
  }

  // A gift on its way or just settled takes the sheet over (Figma's pending, sent and failed screens).
  if (result && tab === "gifts") {
    const what = result.gift
      ? `${result.count > 1 ? `${result.count} ${result.gift.name}s` : `1 ${result.gift.name}`}`
      : centsToDollars(result.usdMinor);
    const total = result.usdMinor * result.count;
    const line =
      result.status === "pending"
        ? "Waiting for confirmation. Please don't send your gift again."
        : result.status === "sent"
          ? "Your gift was delivered."
          : result.message ?? "Your gift didn't go through. Check your connection and try again.";
    body = (
      <div className="my-auto flex flex-col items-center px-6 pt-6 pb-7 text-center" role="status" aria-live="polite">
        <span
          key={result.status}
          className={cn(
            "gift-result-art mb-5 flex size-32 items-center justify-center",
            result.status === "pending" && "is-pending",
            result.status === "sent" && "is-sent",
            result.status === "failed" && "is-failed"
          )}
        >
          {result.gift ? (
            <GiftArt art={result.gift.art} emoji={result.gift.emoji} size={128} />
          ) : (
            <span className="font-money text-4xl font-bold text-value">{centsToDollars(result.usdMinor)}</span>
          )}
        </span>
        <p
          className={cn(
            "flex items-center gap-2 text-[22px] font-semibold text-foreground"
          )}
        >
          {result.status === "pending" ? (
            <Clock size={22} className="text-value" />
          ) : result.status === "sent" ? (
            <CheckCircle size={22} weight="fill" className="text-success" />
          ) : (
            <WarningCircle size={22} weight="fill" className="text-chili-hi" />
          )}
          {result.status === "pending" ? "Gift pending" : result.status === "sent" ? "Gift sent" : "Gift failed"}
        </p>
        <p className="mt-2 text-base font-semibold text-foreground">
          {what}
          {recipient?.name ? ` for ${recipient.name}` : hostName ? ` for ${hostName}` : ""}
        </p>
        <p className="mt-2 max-w-[30ch] text-sm leading-[21px] text-muted-foreground">{line}</p>
      </div>
    );
    footer = (
      <div className="flex w-full flex-col gap-2.5">
        <div className="flex items-end justify-between gap-3 tabular-nums">
          <span>
            <span className="block text-base font-semibold text-foreground">Total</span>
            <span className="block text-[13px] text-muted-foreground">
              {result.count} × {centsToDollars(result.usdMinor)}
            </span>
          </span>
          <span className="font-money text-[22px] font-semibold text-foreground">{centsToDollars(total)}</span>
        </div>
        <button
          type="button"
          onClick={() => onResult?.(result.status === "pending" ? "return" : result.status === "sent" ? "done" : "retry")}
          className={cn(
            SEND,
            "w-full flex-none",
            result.status !== "failed" && "!bg-none !bg-white/[0.08] !text-foreground !shadow-none"
          )}
        >
          {result.status === "pending" ? "Return to chat" : result.status === "sent" ? "Done" : "Try again"}
        </button>
      </div>
    );
    hint = null;
  }

  const panel = (
    <div
      onAnimationEnd={finish}
      className={cn(
        "sheet-obj relative flex flex-col text-foreground",
        // Computers: Figma 05's full-height column in the chat's place; phones: a sheet.
        phone ? "rounded-t-overlay pb-[env(safe-area-inset-bottom)]" : "h-full",
        closing ? "animate-sheet-down" : "animate-sheet-up"
      )}
      role="dialog"
      aria-label="Send a gift"
      data-tour="gift-keyboard"
    >
      {header}
      {phone ? body : <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>}
      <div className="flex items-center gap-2 border-t border-hairline px-3 py-3">{footer}</div>
      {hint}
    </div>
  );

  // `pointer-events-auto` on both roots: the chat's overlay variant sets
  // pointer-events-none on its root, and that inherits — even through
  // `fixed` — so without it the sheet drew fine and took no taps on
  // phones (Greg, 2026-09-22: "Can't click on any gift here").
  // On phones the sheet goes to the body: the chat's lane is its own layer
  // on the watch page, under the like and share buttons, and a sheet
  // inside it could never rise above them.
  if (phone) {
    return createPortal(
      <div className="pointer-events-auto fixed inset-0 z-[70]">
        <button type="button" aria-label="Close" onClick={close} className={cn("absolute inset-0 bg-black/60", closing ? "animate-fade-out" : "animate-fade-in")} />
        <div className="absolute inset-x-0 bottom-0">{panel}</div>
      </div>,
      document.body
    );
  }
  return <div className="pointer-events-auto absolute inset-0 z-20">{panel}</div>;
}

/** One of my requests, and where it stands. */
function MyRequest({ order }: { order: RequestOrder }) {
  const done = order.status === "done";
  const waiting = order.status === "pending";
  return (
    <li className="flex items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-[12.5px]">
      <span className="min-w-0 flex-1 truncate">
        <span className="font-semibold">{order.title}</span>
        {order.note && <span className="text-muted-foreground"> · {order.note}</span>}
      </span>
      <span
        className={cn(
          "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
          waiting ? "bg-ember/[0.14] text-ember-hi" : done ? "bg-success/15 text-success" : "bg-white/[0.06] text-muted-foreground"
        )}
      >
        {waiting ? <span aria-hidden className="size-1.5 rounded-full bg-ember" /> : done ? <Check size={10} weight="bold" /> : null}
        {waiting ? "Waiting" : done ? "Done" : order.refunded ? "Refunded" : "Refunding"}
      </span>
    </li>
  );
}
