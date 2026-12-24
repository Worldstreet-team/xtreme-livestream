"use client";

import Link from "next/link";
import { formatNumber } from "@/lib/categories";
import type { CategorySummary } from "@/lib/discovery";
import { cn } from "@/lib/utils";
import { StreamArt } from "@/components/app/stream-art";

/**
 * A category as portrait box art, and two quiet lines under it: the name,
 * and how many rooms are live in it (the Figma handoff's "4 live"). Nothing on the art — the art is the sign.
 * (TikTok LIVE's category row was the owner's reference, 2026-09-23.) The
 * cover is the category's own poster (lib/cover-art) — the same art in every
 * grid, whether or not anyone is live — never a stretched live thumbnail.
 */
export function CategoryCard({
  category,
  className,
  size = "shelf",
}: {
  category: CategorySummary;
  className?: string;
  /** "grid": Browse's larger cards (Figma 03/06); "shelf": Home's row. */
  size?: "shelf" | "grid";
}) {
  const href = `/browse?category=${encodeURIComponent(category.category)}`;
  return (
    <Link href={href} className={cn("group block", className)}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] bg-white/[0.03] md:rounded-[12px]">
        <StreamArt
          src={null}
          category={category.category}
          alt={category.category}
          size={{ w: 480, h: 640 }}
          imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <h3 className={cn("mt-2 truncate text-sm leading-snug font-semibold text-foreground", size === "grid" ? "md:text-lg" : "md:text-base")}>{category.category}</h3>
      <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums md:text-sm">
        {category.live > 0 ? `${formatNumber(category.live)} live` : "No channels live"}
      </p>
    </Link>
  );
}
