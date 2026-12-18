"use client";

import Link from "next/link";
import { GiftArt } from "@/components/app/gift-art";
import { CaretRight } from "@/components/icons";
import { GIFT_CATALOG, centsToDollars } from "@/lib/gifts";
import { cn } from "@/lib/utils";

/** How many gifts ride in the bar; the rest are a tap away in the picker. */
const IN_BAR = 9;

/** Opens the chat's gift picker, with this gift already picked when there is one. */
export function openGifts(gift?: string) {
  window.dispatchEvent(new CustomEvent("xtreme:open-gifts", { detail: gift ? { gift } : undefined }));
}

/**
 * The gift bar under the desktop player, TikTok's way: the gifts in a row, each wearing its price, a tap from the
 * picker. A tap picks the gift there rather than charging at once, so the Send row still says what will be spent.
 * Signed-out visitors are sent to sign in and brought back.
 */
export function GiftBar({ signInHref, className }: { signInHref?: string | null; className?: string }) {
  const gifts = GIFT_CATALOG.slice(0, IN_BAR);
  const item = "press group flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-control py-2 transition-colors hover:bg-control";
  const body = (g: (typeof gifts)[number]) => (
    <>
      <span className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110">
        <GiftArt art={g.art} emoji={g.emoji} size={36} />
      </span>
      <span className="max-w-full truncate text-[12px] font-medium text-foreground">{g.name}</span>
      <span className="font-money text-[11px] font-semibold text-value tabular-nums">{centsToDollars(g.usdMinor)}</span>
    </>
  );
  return (
    <div className={cn("flex items-center gap-1 rounded-[20px] bg-surface p-1.5", className)} data-tour="watch-gift-bar">
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scrollbar-none">
        {gifts.map((g) =>
          signInHref ? (
            <Link key={g.id} href={signInHref} className={item} aria-label={`Sign in to send ${g.name}, ${centsToDollars(g.usdMinor)}`}>
              {body(g)}
            </Link>
          ) : (
            <button key={g.id} type="button" onClick={() => openGifts(g.id)} className={item} aria-label={`Pick ${g.name}, ${centsToDollars(g.usdMinor)}`}>
              {body(g)}
            </button>
          ),
        )}
      </div>
      {signInHref ? (
        <Link href={signInHref} className="press flex h-11 shrink-0 items-center gap-1 rounded-full bg-chili px-4 text-[14px] font-semibold text-white hover:brightness-110">
          Gifts
          <CaretRight size={14} weight="bold" />
        </Link>
      ) : (
        <button type="button" onClick={() => openGifts()} className="press flex h-11 shrink-0 items-center gap-1 rounded-full bg-chili px-4 text-[14px] font-semibold text-white hover:brightness-110">
          Gifts
          <CaretRight size={14} weight="bold" />
        </button>
      )}
    </div>
  );
}
