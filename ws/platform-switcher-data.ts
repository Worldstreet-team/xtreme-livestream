// VENDORED from worldstreet/design-system by scripts/vendor.mjs. Don't edit: change the design system and re-run it.
/**
 * The WorldStreet platform list and the "recently been on" helpers. No imports and no JSX,
 * so the self-check can load it and any app can use it. Hrefs are literal on purpose:
 * the staging tool rewrites those strings, so never build them from a template or env.
 */

export type WsPlatformGroup = 'hub' | 'money' | 'learn' | 'media' | 'social' | 'services';

export type WsPlatformIcon =
  | 'book'
  | 'bitcoin'
  | 'candlestick-chart'
  | 'trending-up'
  | 'play'
  | 'chat'
  | 'gamepad'
  | 'bolt'
  | 'clapperboard'
  | 'video'
  | 'toolbox'
  | 'live'
  | 'heart-pulse'
  | 'globe'
  | 'shopping-bag';

export type WsPlatform = {
  id: string;
  name: string;
  href: string;
  group: WsPlatformGroup;
  /** A duotone glyph name. No icon: the tile shows the first letter of the name. */
  icon?: WsPlatformIcon;
  /** The platform's own colour for its tile. */
  color?: string;
};

export const WS_PLATFORMS: readonly WsPlatform[] = [
  { id: 'worldstreet', name: 'WorldStreet Hub', href: 'https://worldstreetgold.com/welcome', group: 'hub' },
  { id: 'academy', name: 'Academy', href: 'https://academy.worldstreetgold.com', group: 'learn', icon: 'book', color: '#16A34A' },
  { id: 'crypto', name: 'Crypto', href: 'https://dashboard.worldstreetgold.com', group: 'money', icon: 'bitcoin', color: '#D97706' },
  { id: 'forex', name: 'Forex', href: 'https://portal.worldstreetgold.com', group: 'money', icon: 'candlestick-chart', color: '#0284C7' },
  { id: 'pamm', name: 'PAMM', href: 'https://pamm.worldstreetgold.com', group: 'money', color: '#33BFFF' },
  { id: 'prediction', name: 'Prediction', href: 'https://prediction.worldstreetgold.com', group: 'money', icon: 'trending-up', color: '#7C3AED' },
  { id: 'vision', name: 'Vsion', href: 'https://vision.worldstreetgold.com', group: 'media', icon: 'play', color: '#E11D48' },
  { id: 'social', name: 'WorldSpace', href: 'https://social.worldstreetgold.com', group: 'social', icon: 'chat', color: '#2563EB' },
  { id: 'xtream', name: 'Xstream', href: 'https://xtream.worldstreetgold.com', group: 'media', icon: 'live', color: '#C026D3' },
  { id: 'arcade', name: 'Arcade', href: 'https://arcade.worldstreetgold.com', group: 'media', icon: 'gamepad', color: '#EA580C' },
  { id: 'sports', name: 'WorldSports', href: 'https://sports.worldstreetgold.com', group: 'media', color: '#EAB308' },
  { id: 'tap', name: 'Fastest Tapper', href: 'https://tap.worldstreetgold.com', group: 'media', icon: 'bolt', color: '#65A30D' },
  { id: 'shop', name: 'WorldStore', href: 'https://shop.worldstreetgold.com', group: 'services', icon: 'shopping-bag', color: '#FFD332' },
  { id: 'movie', name: 'AI Movie', href: 'https://movie.worldstreetgold.com', group: 'media', icon: 'clapperboard', color: '#DB2777' },
  { id: 'meet', name: 'WorldMeet', href: 'https://meet.worldstreetgold.com', group: 'social', icon: 'video', color: '#FACC15' },
  { id: 'work', name: 'WorldWork', href: 'https://work.worldstreetgold.com', group: 'services', icon: 'toolbox', color: '#DC2626' },
  { id: 'health', name: 'WorldHealth', href: 'https://health.worldstreetgold.com', group: 'services', icon: 'heart-pulse', color: '#0D9488' },
  { id: 'embassy', name: 'E-Embassy', href: 'https://embassy.worldstreetgold.com', group: 'services', icon: 'globe', color: '#4F46E5' },
];

/** Vivid AI, the hub's chat. Shown as the panel's "Ask Vivid" link, not as a tile. */
export const WS_VIVID_URL = 'https://worldstreetgold.com/vivid';

export const WS_RECENT_KEY = 'ws:platforms:recent';
export const WS_RECENT_MAX = 4;

/** The ids with `id` put first (newest), no repeats, at most WS_RECENT_MAX. */
export function addRecent(ids: readonly string[], id: string): string[] {
  return [id, ...ids.filter((x) => x !== id)].slice(0, WS_RECENT_MAX);
}

/** The recents to show on `current`'s panel: known platforms only, never the current one, no repeats, at most four. */
export function recentPlatforms(ids: readonly string[], current?: string): WsPlatform[] {
  return ids
    .filter((id) => id !== current)
    .map((id) => WS_PLATFORMS.find((p) => p.id === id))
    .filter((p): p is WsPlatform => !!p)
    .filter((p, i, all) => all.indexOf(p) === i)
    .slice(0, WS_RECENT_MAX);
}

/** The stored ids, or [] when storage is missing, blocked or holds junk (and always [] on the server). */
export function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(globalThis.localStorage?.getItem(WS_RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeRecent(id: string): void {
  try {
    globalThis.localStorage?.setItem(WS_RECENT_KEY, JSON.stringify(addRecent(readRecent(), id)));
  } catch {
    /* storage blocked: the "recently" row just won't remember it */
  }
}
