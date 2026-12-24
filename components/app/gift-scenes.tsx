"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { giftArtUrl, giftMotionSrc, type GiftDef } from "@/lib/gifts";
import { seeds, type SceneSpec } from "@/lib/gift-scenes";
import type { GiftClip } from "@/lib/gift-clips";
import { cn } from "@/lib/utils";
import "./gift-scenes.css";

/**
 * The gift scenes, drawn (lib/gift-scenes.ts says which gift plays which). Each is a few absolutely placed pieces
 * moving on CSS keyframes (gift-scenes.css), sized to the picture with container units, so the same scene fits a
 * phone held upright and the wide desktop player. Purely presentational: GiftOverlay decides when, and for how long.
 */

export interface PlayingScene {
  id: string;
  gift?: GiftDef;
  emoji: string;
  spec: SceneSpec;
}

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * The gift's face at a size in container units: its see-through 3D loop when it has one (the gift animating
 * itself, not a picture being moved), its icon otherwise; the emoji stands in if neither will load.
 */
function Art({ gift, emoji, size, style, className }: { gift?: GiftDef; emoji: string; size: string; style?: CSSProperties; className?: string }) {
  const [failed, setFailed] = useState(false);
  const [stillOnly, setStillOnly] = useState(false);
  const motion = stillOnly ? null : giftMotionSrc(gift?.id);
  if (motion && !failed) {
    return (
      <video
        src={motion}
        autoPlay
        muted
        playsInline
        loop
        preload="auto"
        aria-hidden
        disablePictureInPicture
        onError={() => setStillOnly(true)}
        className={className}
        style={{ display: "block", width: size, height: size, objectFit: "contain", pointerEvents: "none", ...style }}
      />
    );
  }
  if (!gift?.art || failed) {
    return (
      <span aria-hidden className={className} style={{ display: "block", width: size, height: size, fontSize: `calc(${size} * 0.8)`, lineHeight: size, textAlign: "center", ...style }}>
        {emoji}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- animated WebP; next/image would freeze it
    <img src={giftArtUrl(gift.art)} alt="" aria-hidden draggable={false} onError={() => setFailed(true)} className={className} style={{ display: "block", width: size, height: size, objectFit: "contain", ...style }} />
  );
}

const CONFETTI = ["var(--chili)", "var(--value)", "#ffffff", "#4cc9f0", "#7bd88f", "#ff9f1c"];

export function GiftScene({ scene }: { scene: PlayingScene }) {
  const { spec, gift, emoji, id } = scene;
  const root: Vars = { "--ms": `${spec.ms}ms` };
  const art = (size: string, extra?: { style?: CSSProperties; className?: string }) => <Art gift={gift} emoji={emoji} size={size} {...extra} />;

  switch (spec.kind) {
    case "launch": {
      const s = seeds(id, 20);
      return (
        <div className="gs-scene" style={root}>
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className="gs-puff"
              style={{ left: `${48 + (s[i] - 0.5) * 14}cqw`, bottom: "2cqh", width: "13cqh", height: "13cqh", "--delay": `${spec.ms * (0.08 + i * 0.045)}ms`, "--dx": `${(s[i + 10] - 0.5) * 18}cqw`, "--dy": `${-3 - s[i] * 5}cqh`, "--s": 1.8 + s[i] * 1.4 } as Vars}
            />
          ))}
          <div className="gs-abs gs-launch">
            <div className="relative">
              <span className="gs-flame" style={{ animationDelay: `${spec.ms * 0.36}ms` }} />
              <div className="gs-shiver gs-glow">{art("24cqh")}</div>
            </div>
          </div>
        </div>
      );
    }

    case "confetti": {
      const s = seeds(id, 200);
      return (
        <div className="gs-scene" style={root}>
          {Array.from({ length: 48 }, (_, i) => {
            const left = i % 2 === 0;
            const k = i * 4;
            return (
              <span
                key={i}
                className="gs-conf"
                style={{
                  [left ? "left" : "right"]: "-1cqw",
                  "--dx": `${(left ? 1 : -1) * (18 + s[k] * 46)}cqw`,
                  "--up": `${-(55 + s[k + 1] * 40)}cqh`,
                  "--d": `${2200 + s[k + 2] * 900}ms`,
                  "--delay": `${s[k + 3] * 420}ms`,
                } as Vars}
              >
                <i style={{ "--c": CONFETTI[i % CONFETTI.length], "--r": `${s[k] * 360}deg`, "--f": `${360 + s[k + 1] * 500}ms` } as Vars} />
              </span>
            );
          })}
          <div className="gs-abs gs-popper gs-glow">{art("22cqh")}</div>
        </div>
      );
    }

    case "spin": {
      const s = seeds(id, 30);
      return (
        <div className="gs-scene" style={root}>
          <div className="gs-abs gs-center">
            <div className="relative">
              {spec.rays && <span className="gs-rays" />}
              <span className="gs-halo" />
              <div className="gs-coin relative gs-glow">{art("26cqh")}</div>
              {Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2 + s[i];
                const r = 15 + s[i + 10] * 6;
                return (
                  <span
                    key={i}
                    className="gs-star"
                    style={{ left: `calc(50% + ${Math.cos(a) * r}cqh)`, top: `calc(50% + ${Math.sin(a) * r}cqh)`, fontSize: `${2 + s[i + 20] * 2.4}cqh`, "--d": `${900 + s[i] * 700}ms`, "--delay": `${spec.ms * 0.2 + s[i + 10] * 900}ms` } as Vars}
                  >
                    ✦
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    case "wear": {
      const land = `${spec.ms * 0.26}ms`;
      const s = seeds(id, 16);
      return (
        <div className="gs-scene" style={root}>
          <div className="gs-abs gs-wear">
            <div className="relative" style={{ "--land": land } as Vars}>
              <span className="gs-ring" />
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2;
                return (
                  <span key={i} className="gs-burst" style={{ fontSize: `${2 + s[i] * 1.6}cqh`, "--dx": `${Math.cos(a) * (12 + s[i + 8] * 6)}cqh`, "--dy": `${Math.sin(a) * (8 + s[i] * 5)}cqh` } as Vars}>
                    ✦
                  </span>
                );
              })}
              <div className="gs-bob gs-glow">{art("20cqh")}</div>
            </div>
          </div>
        </div>
      );
    }

    case "run": {
      const style = spec.run ?? "roll";
      const hill = style === "moon" ? ["#2b3557", "#151b33"] : ["#4fae5f", "#2c6e3a"];
      const skip = style === "leap" ? [0.26, 0.68] : [0.28, 0.64];
      return (
        <div className="gs-scene" style={root}>
          {style === "moon" && (
            <>
              <span className="gs-tint" style={{ background: "linear-gradient(to bottom, rgba(8, 12, 36, 0.15), rgba(8, 12, 36, 0.6))" }} />
              <span className="gs-moon" />
            </>
          )}
          {style === "leap" && <span className="gs-rainbow" />}
          <div className="gs-ground" style={{ height: "34cqh" }}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full" aria-hidden>
              <defs>
                <linearGradient id={`hill-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={hill[0]} />
                  <stop offset="1" stopColor={hill[1]} />
                </linearGradient>
              </defs>
              <path d="M0 100 L0 80 Q 22 80 34 72 Q 50 38 66 72 Q 78 80 100 80 L100 100 Z" fill={`url(#hill-${id})`} opacity="0.92" />
            </svg>
          </div>
          {/* Dust kicked up where the runner was, left on the ground as it goes. */}
          {Array.from({ length: 14 }, (_, i) => {
            const t = 0.04 + i * 0.07;
            if (t > skip[0] && t < skip[1]) return null;
            return (
              <span
                key={i}
                className="gs-puff"
                style={{ left: `calc(${105 - 135 * t}cqw + 15cqh)`, bottom: "5cqh", width: "9cqh", height: "9cqh", "--delay": `${spec.ms * t}ms`, "--d": "700ms", "--dx": "3cqw", "--dy": "-1.5cqh", "--s": 1.6 } as Vars}
              />
            );
          })}
          <div className="gs-abs gs-run-x">
            <div className={style === "leap" ? "gs-run-y leap" : "gs-run-y"}>
              <div className={style === "roll" ? "gs-roll" : undefined} style={{ transformOrigin: "50% 55%" }}>
                <div className="gs-gallop gs-glow">{art("20cqh")}</div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    case "swim": {
      const s = seeds(id, 20);
      const wave = (fill: string, d: string, y: string) => (
        <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="gs-waves" style={{ "--wd": d, top: y } as Vars} aria-hidden>
          <path d="M0 20 Q 12.5 8 25 20 T 50 20 T 75 20 T 100 20 T 125 20 T 150 20 T 175 20 T 200 20 V40 H0 Z" fill={fill} />
        </svg>
      );
      return (
        <div className="gs-scene" style={root}>
          <div className="gs-abs gs-run-x" style={{ bottom: "9cqh" }}>
            <div className="gs-swim-y gs-glow">{art("22cqh")}</div>
          </div>
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className="gs-drop"
              style={{ left: `calc(${105 - 135 * 0.5}cqw + 8cqh)`, bottom: "28cqh", "--delay": `${spec.ms * 0.5 + i * 40}ms`, "--dx": `${(s[i] - 0.5) * 14}cqh`, "--up": `${-(8 + s[i + 8] * 9)}cqh` } as Vars}
            />
          ))}
          <div className="gs-ground overflow-hidden" style={{ height: "18cqh" }}>
            {wave("rgba(40, 130, 220, 0.55)", "4s", "0")}
            {wave("rgba(20, 90, 190, 0.75)", "2.6s", "30%")}
          </div>
        </div>
      );
    }

    case "fly": {
      const s = seeds(id, 40);
      const ys = [34, 20, 30, 16, 24];
      const yAt = (t: number) => {
        const p = Math.min(3.999, t * 4);
        const i = Math.floor(p);
        return ys[i] + (ys[i + 1] - ys[i]) * (p - i);
      };
      return (
        <div className="gs-scene" style={root}>
          <span className="gs-tint" style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(255, 120, 30, 0.22), transparent 70%)" }} />
          {Array.from({ length: 18 }, (_, i) => {
            const t = 0.06 + i * 0.05;
            return (
              <span
                key={i}
                className="gs-ember"
                style={{ left: `calc(${-30 + 140 * t}cqw + 4cqh)`, top: `calc(${yAt(t)}cqh + 9cqh)`, width: `${3.5 + s[i] * 4}cqh`, height: `${3.5 + s[i] * 4}cqh`, "--delay": `${spec.ms * t}ms`, "--dx": `${(s[i + 20] - 0.5) * 6}cqw` } as Vars}
              />
            );
          })}
          <div className="gs-abs gs-fly-x">
            <div className="gs-fly-y">
              <div className="gs-flap gs-glow">{art("18cqh")}</div>
            </div>
          </div>
        </div>
      );
    }

    case "drive": {
      return (
        <div className="gs-scene" style={root}>
          <div className="gs-ground" style={{ height: "16cqh", background: "linear-gradient(to bottom, rgba(30, 32, 38, 0.9), rgba(12, 13, 16, 0.95))" }}>
            <span className="gs-road-lane" />
          </div>
          <div className="gs-abs gs-drive-x">
            <div className="relative">
              {[0, 1, 2].map((i) => (
                <span key={i} className="gs-speed" style={{ left: "100%", top: `${35 + i * 18}%`, width: `${14 - i * 3}cqw` }} />
              ))}
              <div className="gs-brake">
                <div className="gs-idle gs-glow">{art("22cqh")}</div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    case "jets": {
      const planes = [
        { ox: "0cqw", oy: "0cqh", delay: 0 },
        { ox: "-9cqw", oy: "9cqh", delay: 120 },
        { ox: "6cqw", oy: "14cqh", delay: 220 },
      ];
      const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
      return (
        <div className="gs-scene" style={root}>
          {planes.flatMap((p, j) =>
            Array.from({ length: 12 }, (_, i) => {
              const t = 0.08 + i * 0.07;
              const e = ease(t);
              return (
                <span
                  key={`${j}-${i}`}
                  className="gs-puff"
                  style={{ left: `calc(${-20 + 135 * e}cqw + ${p.ox} + 3cqh)`, top: `calc(${105 - 130 * e}cqh + ${p.oy} + 9cqh)`, width: "6cqh", height: "6cqh", "--delay": `${spec.ms * t + p.delay}ms`, "--d": "2000ms", "--dx": "0px", "--dy": "0px", "--s": 2.4 } as Vars}
                />
              );
            }),
          )}
          {planes.map((p, j) => (
            <div key={j} className="gs-abs gs-jet" style={{ "--ox": p.ox, "--oy": p.oy, "--delay": `${p.delay}ms` } as Vars}>
              <div className="gs-glow">{art(j === 0 ? "16cqh" : "12cqh")}</div>
            </div>
          ))}
        </div>
      );
    }

    case "sunrise": {
      return (
        <div className="gs-scene" style={root}>
          <span className="gs-tint" style={{ background: "linear-gradient(to top, rgba(255, 140, 60, 0.42), rgba(255, 90, 120, 0.12) 55%, transparent)" }} />
          <div className="gs-abs gs-sun">
            <div className="relative">
              <span className="gs-rays" style={{ width: "200%" }} />
              <div className="relative gs-glow">{art("30cqh")}</div>
            </div>
          </div>
          <div className="gs-ground overflow-hidden" style={{ height: "16cqh" }}>
            {(["rgba(40, 110, 200, 0.6)", "rgba(20, 70, 160, 0.82)"] as const).map((fill, i) => (
              <svg key={i} viewBox="0 0 200 40" preserveAspectRatio="none" className="gs-waves" style={{ "--wd": i ? "3s" : "4.5s", top: i ? "35%" : "0" } as Vars} aria-hidden>
                <path d="M0 20 Q 12.5 10 25 20 T 50 20 T 75 20 T 100 20 T 125 20 T 150 20 T 175 20 T 200 20 V40 H0 Z" fill={fill} />
              </svg>
            ))}
          </div>
        </div>
      );
    }

    case "rain": {
      const s = seeds(id, 120);
      return (
        <div className="gs-scene" style={root}>
          {Array.from({ length: 26 }, (_, i) => (
            <div
              key={i}
              className="gs-abs gs-fall"
              style={{ left: `${s[i] * 92}cqw`, "--d": `${2300 + s[i + 30] * 1200}ms`, "--delay": `${s[i + 60] * spec.ms * 0.5}ms` } as Vars}
            >
              <div className="gs-tumble" style={{ "--sw": `${700 + s[i + 90] * 600}ms`, "--phase": `${-s[i] * 900}ms` } as Vars}>
                {art(`${7 + s[i + 30] * 6}cqh`)}
              </div>
            </div>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
}

/** One small gift dancing up the right side (the overlay starts a few per gift, a little apart). */
export interface FloatPiece {
  id: string;
  gift?: GiftDef;
  emoji: string;
  /** From the right edge, in cqw. */
  x: number;
  delay: number;
  dur: number;
  amp: number;
  sway: number;
  rise: number;
  size: number;
}

export function GiftFloat({ piece }: { piece: FloatPiece }) {
  const style: Vars = {
    "--x": `${piece.x}cqw`,
    "--delay": `${piece.delay}ms`,
    "--dur": `${piece.dur}ms`,
    "--amp": `${piece.amp}cqw`,
    "--sw": `${piece.sway}ms`,
    "--phase": `${-piece.delay}ms`,
    "--h": `${-piece.rise}cqh`,
  };
  return (
    <div className="gs-float" style={style}>
      <div className="gs-sway">
        <div className="gs-wiggle gs-glow">
          <Art gift={piece.gift} emoji={piece.emoji} size={`${piece.size}cqh`} />
        </div>
      </div>
    </div>
  );
}

/**
 * A big gift's film (lib/gift-clips.ts): the clip rising into the lower picture and melting into it at the top,
 * then melting away over its last moments while it still moves (not a frozen last frame), muted
 * (the room's sound is the host's). Reports back once: `ok` when it played to its end, not `ok` when it couldn't
 * start (the file is missing, the network is slow), so the overlay can draw the gift's scene instead.
 */
/** As long as gs-film-out in gift-scenes.css. */
const FILM_OUT_MS = 700;

export function GiftFilm({
  clip,
  sound = 0,
  area,
  onEnd,
}: {
  clip: GiftClip;
  sound?: number;
  /** A band's film box (GiftOverlay's filmArea), in place of the lower picture. */
  area?: { top: string; height: string };
  onEnd: (ok: boolean) => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const soundRef = useRef(sound);
  const started = useRef(false);
  const done = useRef(false);
  const finish = useCallback(
    (ok: boolean) => {
      if (done.current) return;
      done.current = true;
      if (!ok) return onEnd(false);
      setLeaving(true);
      setTimeout(() => onEnd(true), FILM_OUT_MS);
    },
    [onEnd],
  );
  // Not playing within a beat: the scene goes on instead, so a gift is never a blank moment. On phone data the
  // film comes down only now (lib/gift-clips.ts), so it gets a little longer to start than a warmed one would need.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!started.current) finish(false);
    }, 2500);
    return () => clearTimeout(t);
  }, [finish]);
  // It starts muted, which every browser lets play by itself, then takes the room's sound once it's running.
  // A browser that won't allow sound here pauses it: then it plays on silently rather than stopping.
  const applySound = useCallback(() => {
    const el = video.current;
    if (!el || !started.current) return;
    const v = Math.max(0, Math.min(1, soundRef.current));
    el.volume = v || 1;
    el.muted = !v;
  }, []);
  useEffect(() => {
    soundRef.current = sound;
    applySound();
  }, [sound, applySound]);
  return (
    <div
      className={cn("gs-film", clip.placement === "full" && "full", area && clip.placement !== "full" && "in-band", leaving && "leaving")}
      style={area && clip.placement !== "full" ? { top: area.top, height: area.height, bottom: "auto" } : undefined}
    >
      <video
        ref={video}
        src={clip.src}
        poster={clip.poster}
        muted
        autoPlay
        playsInline
        preload="auto"
        aria-hidden
        tabIndex={-1}
        onPlaying={() => {
          if (started.current) return;
          started.current = true;
          applySound();
        }}
        onPause={(e) => {
          // Paused by the browser for its sound, not by its end: on it goes, silent.
          const el = e.currentTarget;
          if (el.ended || el.muted) return;
          el.muted = true;
          void el.play().catch(() => finish(true));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration && el.duration - el.currentTime < FILM_OUT_MS / 1000) finish(true);
        }}
        onEnded={() => finish(true)}
        onError={() => finish(started.current)}
      />
    </div>
  );
}
