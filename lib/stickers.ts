/**
 * Chat stickers (Figma, 06 / "Following and stickers" and 07 / "Sticker responses"): free, a tap sends one into
 * chat, and a run of them from one person reads as a single line.
 *
 * On the wire a sticker is an ordinary chat reaction, POST /api/streams/:id/chat with
 * `{ type: "reaction", emoji: "sticker:<id>", content: <fallback emoji> }`, the same request and schema the emoji
 * reactions always used (emoji ≤ 20 characters). Clients that know stickers draw the art; anything that doesn't
 * (WorldSpace, older builds) shows the fallback emoji in `content`, so nobody ever sees a code.
 *
 * The art is the design file's own (public/stickers/*.svg).
 */

export interface StickerDef {
  id: string;
  /** Under it in the picker. */
  label: string;
  /** What a client without stickers shows instead. */
  fallback: string;
}

/** The pack, in the picker's order (two rows of four). */
export const STICKERS: readonly StickerDef[] = [
  { id: "cat", label: "Cat", fallback: "😸" },
  { id: "gg", label: "GG", fallback: "🎮" },
  { id: "redline", label: "Redline", fallback: "🏎️" },
  { id: "boost", label: "Boost", fallback: "🔥" },
  { id: "flag", label: "Flag", fallback: "🏁" },
  { id: "crown", label: "Crown", fallback: "👑" },
  { id: "love", label: "Love", fallback: "❤️" },
  { id: "bolt", label: "Bolt", fallback: "⚡" },
];

/** The quick row over the composer, in Figma's order. */
export const QUICK_STICKERS: readonly string[] = ["cat", "gg", "boost", "redline", "flag", "love"];

const PREFIX = "sticker:";

export function stickerById(id: string | undefined | null): StickerDef | null {
  return (id && STICKERS.find((s) => s.id === id)) || null;
}

export function stickerUrl(id: string) {
  return `/stickers/${id}.svg`;
}

/** The chat body that sends a sticker: the reaction the API already takes. */
export function stickerBody(s: StickerDef) {
  return { content: s.fallback, type: "reaction" as const, emoji: `${PREFIX}${s.id}`, platform: "xstream" as const };
}

/** The sticker a message carries, when it's one we know. */
export function stickerOf(msg: { type: string; emoji?: string }): string | null {
  if (msg.type !== "reaction" || !msg.emoji?.startsWith(PREFIX)) return null;
  const id = msg.emoji.slice(PREFIX.length);
  return stickerById(id) ? id : null;
}
