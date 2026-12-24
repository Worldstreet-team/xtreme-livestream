"use client";

import { useEffect, useRef } from "react";
import { CaretRight, Sticker, X } from "@/components/icons";
import { StickerArt } from "@/components/app/chat/sticker-art";
import { QUICK_STICKERS, STICKERS, stickerById, type StickerDef } from "@/lib/stickers";
import { cn } from "@/lib/utils";

/**
 * The sticker pack over the composer (Figma, "Sticker picker"): its name and a close, two rows of four stickers
 * with their names, and a hint underneath. A tap sends that sticker and closes the pack. Escape or a tap outside
 * closes it too.
 */
export function StickerPicker({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (s: StickerDef) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      // The buttons that open the pack toggle it themselves.
      if (!ref.current?.contains(t) && !t.closest("[data-sticker-toggle]")) onClose();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
    };
  }, [open, onClose]);
  if (!open) return null;
  const rows = [STICKERS.slice(0, 4), STICKERS.slice(4, 8)];
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Stickers"
      className="animate-rise pointer-events-auto absolute right-0 bottom-full left-0 z-30 mb-2 overflow-hidden rounded-[20px] border border-line bg-canvas-subtle shadow-[0_8px_14px_rgb(0_0_0/0.42)]"
    >
      <div className="flex h-[46px] items-center gap-2 pr-[3px] pl-[14px]">
        <p className="text-base leading-[22px] font-semibold text-foreground">Stickers</p>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stickers"
          className="press flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-tint/[0.06]"
        >
          <X size={20} />
        </button>
      </div>
      <div aria-hidden className="h-px bg-line-subtle" />
      <div className="flex flex-col gap-[3px] px-[7px] py-[7px]">
        {rows.map((row, r) => (
          <div key={r} className="flex h-[91px] items-center gap-[3px]">
            {row.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSend(s)}
                aria-label={`Send ${s.label} sticker`}
                className="press flex h-[86px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl transition-colors hover:bg-tint/[0.05]"
              >
                <StickerArt id={s.id} size={50} />
                <span className="text-xs leading-4 font-medium text-subtle">{s.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden className="h-px bg-line-subtle" />
      <p className="flex h-[46px] items-center gap-2 px-4 text-[13px] leading-[18px] text-subtle">
        <Sticker size={18} className="shrink-0 text-muted-foreground" />
        Tap a sticker to send it in chat
      </p>
    </div>
  );
}

/** The quick row over the composer (Figma, "Quick reactions"): six stickers a tap away, and More for the pack. */
export function QuickStickers({ onSend, onMore, moreOpen, disabled }: { onSend: (s: StickerDef) => void; onMore: () => void; moreOpen: boolean; disabled?: boolean }) {
  return (
    <div className="flex h-[38px] items-center gap-1.5">
      {QUICK_STICKERS.map((id) => {
        const s = stickerById(id)!;
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => onSend(s)}
            aria-label={`Send ${s.label} sticker`}
            className="press flex h-9 w-[34px] shrink-0 items-center justify-center rounded-lg transition-transform hover:scale-110 disabled:opacity-50"
          >
            <StickerArt id={id} size={27} />
          </button>
        );
      })}
      <span className="flex-1" />
      <button
        type="button"
        data-sticker-toggle
        onClick={onMore}
        aria-expanded={moreOpen}
        className={cn(
          "press flex h-9 w-[66px] shrink-0 items-center justify-center gap-1 rounded-lg text-[13px] leading-[18px] font-medium text-subtle transition-colors hover:text-foreground",
          moreOpen && "text-foreground"
        )}
      >
        More
        <CaretRight size={15} />
      </button>
    </div>
  );
}
