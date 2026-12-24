/**
 * The chat's data model: what arrives on the wire, and how it's folded into
 * lines to draw. Kept apart from the component so the rules are plain
 * functions — the room's noise (drops, gift combos) is decided here, not in
 * JSX.
 */

import { stickerOf } from "@/lib/stickers";

/** A sticker run holds at most this many, and breaks after this long a pause. */
const STICKER_RUN_MAX = 8;
const STICKER_RUN_GAP_MS = 20_000;

export type ChatPlatform = "xstream" | "socials" | "worldspace";

/** A message as it arrives — from history, the room, or our own send. */
export interface ChatMsg {
  id: string;
  /** Sender's user id — what the host's ban/timeout buttons act on. */
  userId?: string;
  username: string;
  avatar: string;
  isMod?: boolean;
  /** Surface the sender was on; WorldSpace gets a badge. */
  platform?: ChatPlatform;
  /** For "stage" rows, the verb ("joined the stage"). */
  content: string;
  type: "text" | "tip" | "reaction" | "stage";
  tipAmount?: string;
  tipCurrency?: string;
  emoji?: string;
  /** Epoch ms, for the hover time. */
  at: number;
  /** My own line, held by the filter: only I see it, waiting on a moderator. */
  pending?: boolean;
  /** The sender's fan level and watch-time badge with this channel. */
  fan?: FanStanding;
  /** A Shout: its words are the content, pinned over the chat until then (ISO). */
  shoutUntil?: string;
}

/** A Shout — a gift with words. Only the server sets `shoutUntil`, so only a real one wears it. */
export function isShout(msg: ChatMsg) {
  return msg.type === "tip" && Boolean(msg.shoutUntil);
}

/**
 * Where a chatter stands with the channel (fans.ts on the API): a fan
 * level that fades unless they keep coming back, hours watched all time,
 * and the watch-time badge those hours earned (0, 10, 50 or 100).
 */
export interface FanStanding {
  level: number;
  hours: number;
  badge: number;
}

/** A standing off the wire, or undefined when there's nothing to show. */
export function readFan(raw: unknown): FanStanding | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const f = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const fan = { level: Math.max(0, Math.min(10, Math.round(num(f.level)))), hours: Math.max(0, num(f.hours)), badge: num(f.badge) };
  return fan.level > 0 || fan.badge > 0 ? fan : undefined;
}

/** One thing in the chat, ready to draw. */
export type ChatLine =
  | {
      kind: "chat";
      id: string;
      msg: ChatMsg;
      /** A run of stickers from one person (lib/stickers.ts), drawn as one line of art. */
      stickers?: string[];
      /** When the run's newest sticker came, so a pause starts a new line. */
      lastAt?: number;
    }
  | { kind: "gift"; id: string; msg: ChatMsg; count: number; total: number; ids: string[] }
  | { kind: "drops"; id: string; catches: ChatMsg[] }
  | { kind: "stage"; id: string; msg: ChatMsg };

/** A drop: the room sweep paying one viewer points, written into chat. */
export function isDrop(msg: ChatMsg) {
  return msg.type === "tip" && msg.tipCurrency === "PTS" && msg.content === "caught a drop";
}

/** Dollars (USD tips) or points (PTS) — the two amounts a gift line can carry. */
export function giftUnit(msg: ChatMsg): "usd" | "pts" | "other" {
  if (msg.tipCurrency === "PTS") return "pts";
  if (!msg.tipCurrency || msg.tipCurrency === "USD") return "usd";
  return "other";
}

/** A gift's amount in the unit it folds in: cents for dollars, whole points for points. */
export function giftAmount(msg: ChatMsg) {
  const n = parseFloat(msg.tipAmount ?? "0") || 0;
  return giftUnit(msg) === "usd" ? Math.round(n * 100) : Math.round(n);
}

/**
 * Raw messages → lines.
 *
 * Back-to-back drops fold into one line: a quiet room only hears the sweep,
 * and its history used to be a wall of "+50 pts". A gift sent again and
 * again — same sender, same gift, same amount, nothing in between — folds
 * into a combo (×N), the way a tap-happy gifter reads in a real room. Each
 * run keeps its first message's id as its key, so it grows in place. Stickers sent back to back by one person,
 * nothing in between and no long pause, read as one line ("Jay 🐱🐱🐱"), as Figma draws them.
 */
export function foldLines(list: ChatMsg[]): ChatLine[] {
  const lines: ChatLine[] = [];
  for (const msg of list) {
    const last = lines[lines.length - 1];
    if (isDrop(msg)) {
      if (last?.kind === "drops") {
        last.catches.push(msg);
      } else {
        lines.push({ kind: "drops", id: msg.id, catches: [msg] });
      }
      continue;
    }
    if (msg.type === "tip") {
      // A Shout never folds: each one has its own words.
      const combo =
        last?.kind === "gift" &&
        !isShout(msg) &&
        !isShout(last.msg) &&
        giftUnit(msg) !== "other" &&
        last.msg.username === msg.username &&
        last.msg.emoji === msg.emoji &&
        last.msg.tipAmount === msg.tipAmount &&
        last.msg.tipCurrency === msg.tipCurrency;
      if (combo) {
        last.count += 1;
        last.total += giftAmount(msg);
        // Any gift in the run can be the one on screen (the tier puts up the newest).
        last.ids.push(msg.id);
      } else {
        lines.push({ kind: "gift", id: msg.id, msg, count: 1, total: giftAmount(msg), ids: [msg.id] });
      }
      continue;
    }
    if (msg.type === "stage") {
      lines.push({ kind: "stage", id: msg.id, msg });
      continue;
    }
    const sticker = stickerOf(msg);
    if (sticker) {
      const run =
        last?.kind === "chat" &&
        last.stickers &&
        last.msg.username === msg.username &&
        last.stickers.length < STICKER_RUN_MAX &&
        msg.at - (last.lastAt ?? last.msg.at) < STICKER_RUN_GAP_MS;
      if (run) {
        last.stickers!.push(sticker);
        last.lastAt = msg.at;
      } else {
        lines.push({ kind: "chat", id: msg.id, msg, stickers: [sticker], lastAt: msg.at });
      }
      continue;
    }
    lines.push({ kind: "chat", id: msg.id, msg });
  }
  return lines;
}

/**
 * A stable colour per name — Twitch's oldest trick for telling people apart
 * in a fast chat. Light enough for the dark panel; Chili, Ember and gold
 * are kept out, since they mean live, energy and money here.
 */
const NAME_COLORS = [
  "#7DD3FC", // sky
  "#86EFAC", // mint
  "#C4B5FD", // lilac
  "#F9A8D4", // pink
  "#5EEAD4", // teal
  "#A5B4FC", // periwinkle
  "#BEF264", // lime
  "#93C5FD", // blue
] as const;

export function nameColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return NAME_COLORS[Math.abs(hash) % NAME_COLORS.length];
}

/** Whether a message calls this user out by @name. */
export function mentions(text: string, username: string | undefined) {
  if (!username) return false;
  return text.toLowerCase().includes(`@${username.toLowerCase()}`);
}
