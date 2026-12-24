import { stickerById, stickerUrl } from "@/lib/stickers";
import { cn } from "@/lib/utils";

/** One sticker's art (the design file's own vector), at a square size; its fallback emoji if the file won't load. */
export function StickerArt({ id, size, className }: { id: string; size: number; className?: string }) {
  const def = stickerById(id);
  if (!def) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a few-hundred-byte SVG; next/image adds nothing here
    <img
      src={stickerUrl(id)}
      alt={def.label}
      width={size}
      height={size}
      draggable={false}
      className={cn("inline-block shrink-0 object-contain align-middle select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}

/** A run of stickers on one chat line (Figma's "Chat line / Stickers"). */
export function StickerRun({ ids, size }: { ids: string[]; size: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 align-middle" aria-label={`Sticker${ids.length > 1 ? "s" : ""}: ${ids.map((i) => stickerById(i)?.label).join(", ")}`}>
      {ids.map((id, i) => (
        <StickerArt key={i} id={id} size={size} />
      ))}
    </span>
  );
}
