/**
 * The gift catalog — one list, shared by the picker, the chat row, the
 * on-video spectacle and the studio's tip alerts, so a gift looks the same
 * everywhere it appears.
 *
 * Amounts are USD cents, charged to the central dollar wallet; the API
 * accepts anything from 50¢ to $10,000 and these are the named steps on the
 * way up. Each gift wears Xtream's own icon (public/gifts/icons, see
 * giftArtUrl); `art` is the Noto codepoint it was first drawn from, kept as
 * the key. The plain emoji is the fallback for chat text and for anywhere
 * the image can't load.
 */

export interface GiftDef {
  id: string;
  name: string;
  emoji: string;
  /** Noto animated emoji codepoint path segment, e.g. "1f525". */
  art: string;
  usdMinor: number;
  /** A word for what sending it means, for the chat row. */
  verb: string;
}

export const GIFT_CATALOG: readonly GiftDef[] = [
  { id: "clap", name: "Clap", emoji: "👏", art: "1f44f", usdMinor: 50, verb: "clapped" },
  { id: "heart", name: "Heart", emoji: "❤️", art: "2764_fe0f", usdMinor: 100, verb: "sent love" },
  { id: "fire", name: "Fire", emoji: "🔥", art: "1f525", usdMinor: 200, verb: "lit it up" },
  { id: "rocket", name: "Rocket", emoji: "🚀", art: "1f680", usdMinor: 500, verb: "sent a rocket" },
  { id: "party", name: "Party", emoji: "🎉", art: "1f389", usdMinor: 1000, verb: "started a party" },
  { id: "diamond", name: "Diamond", emoji: "💎", art: "1f48e", usdMinor: 2000, verb: "dropped a diamond" },
  { id: "trophy", name: "Trophy", emoji: "🏆", art: "1f3c6", usdMinor: 5000, verb: "handed over a trophy" },
  { id: "crown", name: "Crown", emoji: "👑", art: "1f451", usdMinor: 10_000, verb: "crowned the stream" },
  { id: "lion", name: "Lion", emoji: "🦁", art: "1f981", usdMinor: 20_000, verb: "sent a lion" },
  { id: "unicorn", name: "Unicorn", emoji: "🦄", art: "1f984", usdMinor: 25_000, verb: "sent a unicorn" },
  { id: "wolf", name: "Wolf", emoji: "🐺", art: "1f43a", usdMinor: 50_000, verb: "unleashed the wolf" },
  { id: "whale", name: "Whale", emoji: "🐳", art: "1f433", usdMinor: 100_000, verb: "went whale" },
  // The top of the ladder, asked for by name (Greg, 2026-09-22: "Bank,
  // Island, Tsion Car, Jets, Phoenix"). Noto animates a phoenix, a race
  // car and a plane; it has no bank or island, so those wear the closest
  // animated faces — cash on wings and a sunrise over the sea — rather
  // than a static square among moving ones.
  { id: "phoenix", name: "Phoenix", emoji: "🐦‍🔥", art: "1f426_200d_1f525", usdMinor: 150_000, verb: "rose like a phoenix" },
  { id: "tsion-car", name: "Tsion Car", emoji: "🏎️", art: "1f3ce_fe0f", usdMinor: 250_000, verb: "sent the Tsion Car" },
  { id: "jets", name: "Jets", emoji: "✈️", art: "2708_fe0f", usdMinor: 500_000, verb: "sent the jets" },
  { id: "island", name: "Island", emoji: "🌅", art: "1f305", usdMinor: 750_000, verb: "bought an island" },
  { id: "bank", name: "Bank", emoji: "💸", art: "1f4b8", usdMinor: 1_000_000, verb: "sent the bank" },
] as const;

/**
 * Two gifts with screens of their own rather than a sticker in the grid: a
 * Shout (words, pinned over the chat for longer the more it costs) and a
 * request off the host's menu. They're here so their chat lines and
 * on-screen cards wear the same animated faces.
 */
export const SHOUT_GIFT: GiftDef = { id: "shout", name: "Shout", emoji: "📣", art: "1f4e3", usdMinor: 200, verb: "shouted" };
export const REQUEST_GIFT: GiftDef = { id: "request", name: "Request", emoji: "🎟️", art: "1f39f_fe0f", usdMinor: 100, verb: "requested" };

/** The API's bounds, in cents. */
export const GIFT_MIN_MINOR = 50;
export const GIFT_MAX_MINOR = 1_000_000;

/**
 * A gift's face. Every gift has Xtream's own icon (public/gifts/icons, made for the platform in one scarlet and
 * gold set, so the gifts aren't the emoji everyone knows); an art path no gift owns still draws from Google's
 * Noto set, so nothing breaks.
 */
export function giftArtUrl(art: string) {
  const own = [...GIFT_CATALOG, SHOUT_GIFT, REQUEST_GIFT].find((g) => g.art === art);
  return own ? `/gifts/icons/${own.id}.webp` : `https://fonts.gstatic.com/s/e/notoemoji/latest/${art}/512.webp`;
}

/**
 * The gifts without a film animate themselves on the picture: a short see-through 3D loop of the gift
 * (public/gifts/motion: VP9 WebM, and HEVC with alpha for Apple's browsers, which can't draw a WebM's
 * transparency) and its own sound (public/gifts/sfx). Their still icon stays for the gift sheet and the chat.
 */
export const MOTION_GIFTS: readonly string[] = ["clap", "heart", "fire", "rocket", "party", "diamond", "trophy", "crown"];

/** Apple's browsers draw HEVC's transparency but not a WebM's; everyone else the other way round. */
function prefersHevc() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua));
}

/** A gift's 3D loop, in the copy this browser can draw see-through, when it has one. */
export function giftMotionSrc(id: string | undefined | null) {
  if (!id || !MOTION_GIFTS.includes(id)) return null;
  return prefersHevc() ? `/gifts/motion/${id}.mov` : `/gifts/motion/${id}.webm`;
}

/** A gift's own sound on the picture, when it has one. */
export function giftSoundUrl(id: string | undefined) {
  return id && MOTION_GIFTS.includes(id) ? `/gifts/sfx/${id}.m4a` : null;
}

/** The catalog entry behind an emoji seen in a chat payload, if any. */
export function giftByEmoji(emoji: string | null | undefined) {
  if (!emoji) return null;
  return GIFT_CATALOG.find((g) => g.emoji === emoji) ?? [SHOUT_GIFT, REQUEST_GIFT].find((g) => g.emoji === emoji) ?? null;
}

export function centsToDollars(minor: number) {
  const dollars = minor / 100;
  return minor % 100 === 0 ? `$${dollars.toLocaleString()}` : `$${dollars.toFixed(2)}`;
}
