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

import { MOTION_GIFTS, giftMotionSrc } from "@/lib/gifts";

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

/** On Wi-Fi or a cable (the browser says so): the films themselves may come down ahead. Not on phone data, or unknown. */
export function unmetered(): boolean {
  if (typeof navigator === "undefined") return false;
  const c = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
  return Boolean(c && !c.saveData && (c.type === "wifi" || c.type === "ethernet"));
}

/**
 * Warms the cache while the page is idle: the posters always (a few KB each), the films only on an unmetered
 * connection, so a gift's film starts the moment it's sent there. On phone data a film comes down only when its
 * gift is sent (they're fast-start MP4s), and the drawn scene covers it if it can't start in time. Low priority,
 * once per file per session; nothing when the viewer saves data.
 */
export function warmGiftClips(clips: GiftClips) {
  if (savesData()) return;
  const films = unmetered();
  const run = () => {
    for (const clip of Object.values(clips)) {
      for (const src of [clip.poster, films ? clip.src : undefined]) {
        if (!src || warmed.has(src)) continue;
        warmed.add(src);
        void fetch(src, { priority: "low" } as RequestInit).catch(() => warmed.delete(src));
      }
    }
    // The small gifts' 3D loops too (a few hundred KB in all), so the first one sent doesn't start blank.
    if (films) {
      for (const id of MOTION_GIFTS) {
        const src = giftMotionSrc(id);
        if (!src || warmed.has(src)) continue;
        warmed.add(src);
        void fetch(src, { priority: "low" } as RequestInit).catch(() => warmed.delete(src));
      }
    }
  };
  const idle = (globalThis as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}
