/**
 * Gift films: TikTok's way for the big gifts, a short animated clip with its own world (a lion running through a
 * forest and rolling down a hill, a whale in the sea), played over the lower part of the picture.
 *
 * The clips are art, not code: they ship as files beside a manifest, `/gifts/clips/manifest.json` (public/gifts/
 * clips/ in this app). With no manifest, or no clip for a gift, nothing
 * changes: the gift plays its drawn scene (lib/gift-scenes.ts). Nothing here talks to the API; the gift still
 * arrives as the same tip line it always has.
 *
 * manifest.json:
 *   {
 *     "version": 1,
 *     "clips": {
 *       "lion": { "src": "/gifts/clips/lion.mp4", "placement": "lower", "maxMs": 6000 },
 *       "whale": { "src": "/gifts/clips/whale.webm", "poster": "/gifts/clips/whale.jpg" }
 *     }
 *   }
 *
 * Keys are gift ids from lib/gifts.ts. `placement`: "lower" (the default) fills the lower part of the picture and
 * fades softly into it at the top, as TikTok's big gifts do; "full" covers the whole picture. `maxMs` is how long
 * the clip may hold the picture at most (the default 8s), in case it never reports its end.
 */

import { MOTION_GIFTS, giftMotionSrc, giftSoundUrl } from "@/lib/gifts";

export const GIFT_CLIPS_MANIFEST = "/gifts/clips/manifest.json";

export type ClipPlacement = "lower" | "full";

export interface GiftClip {
  src: string;
  poster?: string;
  placement: ClipPlacement;
  maxMs: number;
}

export type GiftClips = Record<string, GiftClip>;

const DEFAULT_MAX_MS = 8000;
const LONGEST_MS = 15000;

/** Reads a manifest, keeping only well-formed entries; anything else is dropped rather than trusted. */
export function readClipManifest(raw: unknown): GiftClips {
  const out: GiftClips = {};
  if (!raw || typeof raw !== "object") return out;
  const clips = (raw as { clips?: unknown }).clips;
  if (!clips || typeof clips !== "object") return out;
  for (const [id, value] of Object.entries(clips as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    if (typeof v.src !== "string" || !v.src) continue;
    const maxMs = typeof v.maxMs === "number" && v.maxMs > 0 ? Math.min(v.maxMs, LONGEST_MS) : DEFAULT_MAX_MS;
    out[id] = {
      src: v.src,
      ...(typeof v.poster === "string" && v.poster ? { poster: v.poster } : {}),
      placement: v.placement === "full" ? "full" : "lower",
      maxMs,
    };
  }
  return out;
}

let loading: Promise<GiftClips> | null = null;

/**
 * The manifest, fetched once a session; an empty set when there is none (a 404) or it can't be read. It is checked
 * with the server each session ("no-cache": an unchanged one comes back as a tiny 304), never taken from a stale
 * copy, so a film added later reaches viewers who have been here before.
 */
export function loadGiftClips(url = GIFT_CLIPS_MANIFEST): Promise<GiftClips> {
  if (!loading) {
    loading = fetch(url, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then(readClipManifest)
      .catch(() => ({}));
  }
  return loading;
}

/** For tests: forget the fetched manifest. */
export function resetGiftClips() {
  loading = null;
}

/** The viewer has asked to save data (the browser's setting): clips aren't fetched ahead, or played. */
export function savesData(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}

const warmed = new Set<string>();

/**
 * How much may come down ahead, from what the browser says about the connection. The art is light enough for phone
 * data now (a film about 400KB, a small gift's loop under 110KB), so 4G and Wi-Fi take all of it; 3G only the small
 * gifts; 2G nothing ahead (each still comes down when its gift is sent). Browsers that don't say (Safari) count as
 * fast.
 */
export function warmth(): "all" | "small" | "none" {
  if (typeof navigator === "undefined") return "none";
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData) return "none";
  const t = c?.effectiveType;
  if (t === "slow-2g" || t === "2g") return "none";
  return t === "3g" ? "small" : "all";
}

/**
 * Warms the cache while the page is idle, so a gift starts the moment it's sent: the posters, the small gifts'
 * 3D loops and sounds, and the films, as much as warmth() allows. Low priority, once per file per session; a film
 * that isn't warm still starts quickly (fast-start MP4), and the drawn scene covers it if it can't.
 */
export function warmGiftClips(clips: GiftClips) {
  const level = warmth();
  if (level === "none") return;
  const get = (src: string | null | undefined) => {
    if (!src || warmed.has(src)) return;
    warmed.add(src);
    void fetch(src, { priority: "low" } as RequestInit).catch(() => warmed.delete(src));
  };
  const run = () => {
    for (const id of MOTION_GIFTS) {
      get(giftMotionSrc(id));
      get(giftSoundUrl(id));
    }
    for (const clip of Object.values(clips)) {
      get(clip.poster);
      if (level === "all") get(clip.src);
    }
  };
  const idle = (globalThis as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}
