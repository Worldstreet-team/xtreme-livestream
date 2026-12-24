import { giftByEmoji, type GiftDef } from "@/lib/gifts";

/**
 * How each gift moves on the picture, TikTok's way (the Boss, 18 Dec: "everything is soft and interactive").
 *
 * - `float`: the small gifts. A few copies dance up the right side, swaying and tilting as they rise, and fade.
 * - A scene: everything from the Rocket up gets a moment of its own, sized to the gift, in the lower half or over
 *   the host: a rocket launches, confetti bursts, a diamond spins, a crown lands on the head, a lion runs and rolls
 *   over a hill, a car drives through. Scenes play one at a time, in the order they were sent; floats overlap.
 *
 * Every gift also gets its banner on the left (components/app/gift-overlay.tsx). This file is the plain data, so
 * it can be tested in Node; the drawing is components/app/gift-scenes.tsx.
 */

export type SceneKind =
  | "float"
  | "launch"
  | "confetti"
  | "spin"
  | "wear"
  | "run"
  | "swim"
  | "fly"
  | "drive"
  | "jets"
  | "sunrise"
  | "rain";

/** The extras a running animal brings: the lion rolls over the hill, the unicorn leaps it under a rainbow, the wolf runs under a rising moon. */
export type RunStyle = "roll" | "leap" | "moon";

export interface SceneSpec {
  kind: SceneKind;
  /** How long it holds the picture, ms (a float's whole flight). */
  ms: number;
  run?: RunStyle;
  /** Light rays behind a spinning gift. */
  rays?: boolean;
}

const SCENES: Record<string, SceneSpec> = {
  clap: { kind: "float", ms: 3200 },
  heart: { kind: "float", ms: 3200 },
  fire: { kind: "float", ms: 3200 },
  rocket: { kind: "launch", ms: 3000 },
  party: { kind: "confetti", ms: 3400 },
  diamond: { kind: "spin", ms: 3400 },
  trophy: { kind: "spin", ms: 3600, rays: true },
  crown: { kind: "wear", ms: 4400 },
  lion: { kind: "run", ms: 5200, run: "roll" },
  unicorn: { kind: "run", ms: 5200, run: "leap" },
  wolf: { kind: "run", ms: 5400, run: "moon" },
  whale: { kind: "swim", ms: 5600 },
  phoenix: { kind: "fly", ms: 5200 },
  "tsion-car": { kind: "drive", ms: 5000 },
  jets: { kind: "jets", ms: 5000 },
  island: { kind: "sunrise", ms: 5600 },
  bank: { kind: "rain", ms: 5600 },
};

/** A gift outside the catalogue (an old client, a drop): the float for small amounts, a spin for anything bigger. */
function byAmount(usdMinor: number): SceneSpec {
  return usdMinor >= 500 ? { kind: "spin", ms: 3400 } : { kind: "float", ms: 3200 };
}

/** The scene for a gift, by its catalogue entry when there is one. */
export function sceneFor(gift: Pick<GiftDef, "id"> | null | undefined, usdMinor: number): SceneSpec {
  return (gift && SCENES[gift.id]) || byAmount(usdMinor);
}

/** The scene for a tip line, read from its emoji. */
export function sceneForEmoji(emoji: string | undefined, usdMinor: number): { gift: GiftDef | undefined; spec: SceneSpec } {
  const gift = giftByEmoji(emoji) ?? undefined;
  return { gift, spec: sceneFor(gift, usdMinor) };
}

/** Floats from one combo overlap; past this many on screen the oldest make room, so a flurry stays soft. */
export const MAX_FLOATS = 14;
/** Scenes wait their turn; past this many waiting, the oldest is dropped (its banner still showed). */
export const MAX_QUEUED_SCENES = 6;

/**
 * A small, repeatable spread for a gift's pieces: the same gift id draws the same scatter, so a scene never jumps
 * between renders. Returns `n` numbers in [0, 1).
 */
export function seeds(key: string, n: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    out.push(((h ^= h >>> 16) >>> 0) / 4294967296);
  }
  return out;
}
