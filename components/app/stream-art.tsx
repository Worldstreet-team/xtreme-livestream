"use client";

import { useState } from "react";
import { apiUrl } from "@/lib/api-client";
import { categoryArt } from "@/lib/category-art";
import { ImageSquare } from "@/components/icons";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { StreamPreviewThumb } from "@/components/app/stream-preview-thumb";

/**
 * The picture for a stream, category or channel surface.
 *
 * Order of preference: the stream's own thumbnail, then its category's
 * cover (our generated poster, lib/cover-art), then — only if both fail to
 * load — the generated chart.
 */
export function StreamArt({
  src,
  category,
  alt,
  seed,
  className,
  imgClassName,
  size,
  lazy = false,
}: {
  /** API-relative or absolute thumbnail URL; null/empty when the stream has none. */
  src?: string | null;
  category: string;
  alt: string;
  /** Deterministic seed for the last-resort chart. */
  seed?: string;
  className?: string;
  imgClassName?: string;
  /** Requested art size for the category fallback. */
  size?: { w: number; h: number };
  /**
   * Defer loading until near the viewport. Only for long grids and shelves:
   * anything above the fold loads eagerly, because a lazy image in a tab the
   * browser considers hidden can sit unloaded — a black tile — until the
   * page is scrolled.
   */
  lazy?: boolean;
}) {
  const primary = src ? apiUrl(src) : "";
  // Covers come on paper in the light theme, so a card matches its page.
  const fallback = categoryArt(category, size, useTheme());
  // Which source we're on: 0 = own thumbnail, 1 = category cover (no thumbnail at all), 2 = the last resort —
  // "Thumbnail unavailable" when its own picture failed (Figma), the chart when even the cover did.
  // Reset when the thumbnail arrives late (a tile that mounted before its
  // category loaded should switch to the live cover, not stay on the poster).
  const [stage, setStage] = useState(primary ? 0 : 1);
  const [seen, setSeen] = useState(primary);
  if (seen !== primary) {
    setSeen(primary);
    setStage(primary ? 0 : 1);
  }
  const current = stage === 0 ? primary : stage === 1 ? fallback : "";

  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      {current ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={current}
          src={current}
          alt={alt}
          loading={lazy ? "lazy" : "eager"}
          onError={() => setStage((s) => (s === 0 ? 2 : s + 1))}
          className={cn("absolute inset-0 size-full object-cover", imgClassName)}
        />
      ) : primary ? (
        // Figma "Isolated feed failures": this stream's own picture didn't load — say so, plainly.
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface text-muted-foreground">
          <ImageSquare size={20} aria-hidden />
          <span className="text-[12px] font-medium">Thumbnail unavailable</span>
        </div>
      ) : (
        <StreamPreviewThumb seed={seed ?? alt} />
      )}
    </div>
  );
}
