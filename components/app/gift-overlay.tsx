"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GiftAlert } from "@/components/xtream/gift-alert";
import { GiftFilm, GiftFloat, GiftScene, type FloatPiece, type PlayingScene } from "@/components/app/gift-scenes";
import { loadGiftClips, savesData, warmGiftClips, type GiftClip, type GiftClips } from "@/lib/gift-clips";
import { MAX_FLOATS, MAX_QUEUED_SCENES, sceneForEmoji } from "@/lib/gift-scenes";
import { giftSoundUrl } from "@/lib/gifts";

/**
 * On-video gift spectacle, TikTok's way: soft, alive, never snapping.
 *
 * The gifts route fans every wallet-charged tip into the room as a chat payload (type: "tip"); the chat writes the
 * line, and this layer turns the same event into a moment on the player:
 *
 * - A banner on the left for every gift: it springs in, the gift pops, and the same gift from the same sender while
 *   its banner is up counts up (×2, ×3…), the pill thumping each time, instead of stacking another. Three deep at
 *   most; when one leaves, the others glide down into its place.
 * - The small gifts dance up the right side, a few copies swaying as they rise.
 * - Everything from the Rocket up plays its scene (lib/gift-scenes.ts): a launch, confetti, a spinning diamond, a
 *   crown landing on the head, a lion running over a hill… one at a time, in the order sent.
 *
 * - A big gift with a film of its own (lib/gift-clips.ts: an optional manifest of clips) plays that instead of its
 *   drawn scene; a film that can't start hands over to the scene, so a gift is never a blank moment.
 *
 * Under reduced motion only the banners show, and they fade instead of sliding. Purely presentational: parents feed
 * it through the handle from `onReady`, because tip events arrive inside a LiveKit callback, not React state.
 */

export interface GiftEvent {
  id: string;
  username: string;
  emoji: string;
  /** Preformatted, e.g. "$5" or "5.00 USD". */
  amountLabel: string;
  /** Gross USD cents: picks the scene for a gift outside the catalogue. */
  amountUsdMinor: number;
  /** The creator's Set already drew this gift on the picture (gift-effects.tsx): the banner shows, the scene doesn't. */
  played?: string | null;
}

export interface GiftOverlayHandle {
  push: (gift: GiftEvent) => void;
}

const BANNER_MS = 3200;
/** The banner's slide-out, played before it's removed. */
const EXIT_MS = 280;
/** Banners on screen at once. */
const LANES = 3;
/** One banner lane's height, px: the step a banner glides when one below it leaves. */
const LANE_PX = 62;

interface Banner extends GiftEvent {
  count: number;
  leaving: boolean;
}

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(onChange: () => void) {
  const m = window.matchMedia?.(REDUCED);
  m?.addEventListener("change", onChange);
  return () => m?.removeEventListener("change", onChange);
}
const reducedNow = () => Boolean(window.matchMedia?.(REDUCED).matches);

export function GiftOverlay({
  onReady,
  laneBottom = "64px",
  films = true,
  sound = 0,
  filmArea,
}: {
  onReady: (handle: GiftOverlayHandle) => void;
  /** Where the banner lane starts, from the bottom — phones lift it above the chat. */
  laneBottom?: string;
  /** Big gifts may play their films (off on the data saver and radio pictures); the drawn scenes play either way. */
  films?: boolean;
  /** The room's own volume, 0 when it's muted: a film's sound plays at it, so a muted room stays silent. */
  sound?: number;
  /**
   * Where a big gift's film plays, when the picture doesn't fill the room (a wide feed in a band on a phone): it
   * straddles the picture's foot, melting into the host above and fading into the room below.
   */
  filmArea?: { top: string; height: string };
}) {
  const reduced = useSyncExternalStore(subscribeReduced, reducedNow, () => false);
  const reducedRef = useRef(reduced);
  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const [banners, setBanners] = useState<Banner[]>([]);
  const bannersRef = useRef<Banner[]>([]);
  const [floats, setFloats] = useState<FloatPiece[]>([]);
  const [scene, setScene] = useState<PlayingScene | null>(null);
  /** The film playing for the current scene, when it has one and it's allowed. */
  const [film, setFilm] = useState<GiftClip | null>(null);
  const clipsRef = useRef<GiftClips>({});
  const filmsRef = useRef(films);
  useEffect(() => {
    filmsRef.current = films;
  }, [films]);
  // The films' manifest, once, and the clips warmed into the cache while the page is idle.
  useEffect(() => {
    if (!films || savesData()) return;
    let alive = true;
    void loadGiftClips().then((clips) => {
      if (!alive) return;
      clipsRef.current = clips;
      warmGiftClips(clips);
    });
    return () => {
      alive = false;
    };
  }, [films]);
  const sceneRef = useRef<PlayingScene | null>(null);
  const queue = useRef<PlayingScene[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>[]>>(new Map());
  const floatSeq = useRef(0);

  const later = useCallback((key: string, ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      const list = timers.current.get(key)?.filter((x) => x !== t);
      if (list?.length) timers.current.set(key, list);
      else timers.current.delete(key);
      fn();
    }, ms);
    timers.current.set(key, [...(timers.current.get(key) ?? []), t]);
  }, []);
  const cancel = useCallback((key: string) => {
    timers.current.get(key)?.forEach(clearTimeout);
    timers.current.delete(key);
  }, []);

  const commitBanners = useCallback((next: Banner[]) => {
    bannersRef.current = next;
    setBanners(next);
  }, []);

  // A banner leaves after BANNER_MS: slides out, then goes. A combo restarts its clock.
  const scheduleBanner = useCallback(
    (id: string) => {
      cancel(`b:${id}`);
      later(`b:${id}`, BANNER_MS - EXIT_MS, () => commitBanners(bannersRef.current.map((b) => (b.id === id ? { ...b, leaving: true } : b))));
      later(`b:${id}`, BANNER_MS, () => commitBanners(bannersRef.current.filter((b) => b.id !== id)));
    },
    [cancel, later, commitBanners],
  );

  // A small gift's own sound (the films carry theirs), at the room's volume: silent when the room is muted.
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  // A quick run of the same gift plays its sound once, not stacked on top of itself.
  const lastSound = useRef(new Map<string, number>());
  const playSound = useCallback((id: string | undefined) => {
    const url = giftSoundUrl(id);
    if (!url || !id || !soundRef.current) return;
    const now = performance.now();
    if (now - (lastSound.current.get(id) ?? -Infinity) < 1500) return;
    lastSound.current.set(id, now);
    const a = new Audio(url);
    a.volume = Math.min(1, soundRef.current * 0.8);
    void a.play().catch(() => {
      // The browser wants a tap first; the picture still plays.
    });
  }, []);

  // The next scene in line, when the one playing ends (through a ref: it schedules itself).
  const playNextRef = useRef<() => void>(() => {});
  const playNext = useCallback(() => {
    const next = queue.current.shift() ?? null;
    sceneRef.current = next;
    setScene(next);
    const clip = next && filmsRef.current && !savesData() && next.gift ? (clipsRef.current[next.gift.id] ?? null) : null;
    setFilm(clip);
    if (next && !clip) playSound(next.gift?.id);
    // A film ends itself (or hands over to the scene); this is only the longest it may hold the picture.
    if (next) later("scene", clip ? clip.maxMs : next.spec.ms, () => playNextRef.current());
  }, [later, playSound]);

  /** The film finished, or couldn't start: next in line, or the gift's drawn scene in its place. */
  const filmEnded = useCallback(
    (ok: boolean) => {
      cancel("scene");
      setFilm(null);
      const current = sceneRef.current;
      if (ok || !current) {
        playNextRef.current();
        return;
      }
      later("scene", current.spec.ms, () => playNextRef.current());
    },
    [cancel, later],
  );
  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  const addFloats = useCallback(
    (gift: PlayingScene["gift"], emoji: string, n: number) => {
      const fresh: FloatPiece[] = Array.from({ length: n }, (_, i) => {
        const k = floatSeq.current++;
        const r = (x: number) => ((Math.sin(k * 12.9898 + x * 78.233) * 43758.5453) % 1 + 1) % 1;
        return {
          id: `f${k}`,
          gift,
          emoji,
          x: 4 + r(1) * 16,
          delay: i * 240 + r(2) * 120,
          dur: 2600 + r(3) * 900,
          amp: 1.6 + r(4) * 2.4,
          sway: 900 + r(5) * 500,
          rise: 48 + r(6) * 18,
          size: 9 + r(7) * 3,
        };
      });
      setFloats((prev) => [...prev, ...fresh].slice(-MAX_FLOATS));
      fresh.forEach((p) => later(`f:${p.id}`, p.delay + p.dur + 50, () => setFloats((prev) => prev.filter((x) => x.id !== p.id))));
    },
    [later],
  );

  const push = useCallback(
    (gift: GiftEvent) => {
      const { gift: def, spec } = sceneForEmoji(gift.emoji, gift.amountUsdMinor);

      // The banner: a combo when the same sender's same gift is still up.
      const combo = bannersRef.current.find((b) => !b.leaving && b.username === gift.username && b.emoji === gift.emoji);
      if (combo) {
        commitBanners(bannersRef.current.map((b) => (b.id === combo.id ? { ...b, count: b.count + 1 } : b)));
        scheduleBanner(combo.id);
      } else {
        // Full: the oldest slides out (not snapped away) to make room.
        const live = bannersRef.current.filter((b) => !b.leaving);
        const bumped = live.length >= LANES ? live[0].id : null;
        if (bumped) {
          cancel(`b:${bumped}`);
          later(`b:${bumped}`, EXIT_MS, () => commitBanners(bannersRef.current.filter((b) => b.id !== bumped)));
        }
        commitBanners([...bannersRef.current.map((b) => (b.id === bumped ? { ...b, leaving: true } : b)), { ...gift, count: 1, leaving: false }]);
        scheduleBanner(gift.id);
      }

      if (reducedRef.current) return;
      if (spec.kind === "float") {
        addFloats(def, gift.emoji, combo ? 2 : 3);
        playSound(def?.id);
        return;
      }
      // The creator's Set drew it on the picture already: no scene on top.
      if (gift.played) return;
      const entry: PlayingScene = { id: gift.id, gift: def, emoji: gift.emoji, spec };
      if (!sceneRef.current) {
        queue.current = [entry];
        playNext();
      } else {
        queue.current = [...queue.current, entry].slice(-MAX_QUEUED_SCENES);
      }
    },
    [addFloats, cancel, commitBanners, later, playNext, playSound, scheduleBanner],
  );

  useEffect(() => {
    onReady({ push });
  }, [onReady, push]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((list) => list.forEach(clearTimeout));
      pending.clear();
    };
  }, []);

  // Lanes from the bottom: the newest lowest, the way chat reads. A leaving banner keeps its lane while it slides
  // out; once it's gone, the ones above glide down into the space.
  const laneOf = (i: number) => banners.length - 1 - i;

  return (
    <div className="gs-layer pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {scene && (film ? <GiftFilm key={`film-${scene.id}`} clip={film} sound={sound} area={filmArea} onEnd={filmEnded} /> : <GiftScene key={scene.id} scene={scene} />)}
      {floats.map((p) => (
        <GiftFloat key={p.id} piece={p} />
      ))}
      {banners.map((b, i) => (
        <div key={b.id} className="gs-slot" style={{ bottom: laneBottom, transform: `translateY(${-laneOf(i) * LANE_PX}px)` }}>
          <div className={b.leaving ? "gs-banner-out" : "gs-banner-in"}>
            {/* Keyed on the count: each combo thumps the pill and pops the gift again. */}
            <div key={b.count} className={b.count > 1 ? "gs-thump" : undefined}>
              <GiftAlert emoji={b.emoji} from={b.username} amountLabel={b.amountLabel} count={b.count} artClassName="gs-banner-art" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
