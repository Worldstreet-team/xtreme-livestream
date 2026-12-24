"use client";

import Link from "next/link";
import { SealCheck, Play, Eye } from "@/components/icons";
import { type Stream, formatNumber } from "@/lib/categories";
import { useImpression, type ImpressionMeta } from "@/lib/impressions";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/user-avatar";
import { StreamArt } from "@/components/app/stream-art";
import { FollowButton } from "@/components/app/follow-button";
import { Badge, LiveBadge } from "@/components/ui/badge";

/**
 * A stream in a grid or shelf, as the Figma handoff draws it: the thumbnail
 * is the card, LIVE in its top corner and who's watching in the bottom one.
 * Under it, the face, then three quiet lines: the title, who's streaming,
 * and the category. No tags, no uptime.
 *
 * Two targets, not one: the thumbnail and title open the broadcast, while
 * the avatar, name and category open the channel and the category. Nesting
 * those inside a single card-wide <a> would be invalid HTML and would
 * strand every channel page behind a stream nobody wanted to watch.
 *
 * Variants:
 *  - standard / badges   thumbnail, avatar, title, streamer
 *  - large               same anatomy, bigger type — for the followed-live shelf
 *  - compact             horizontal: thumbnail left, text right — lists and rails
 */

export type StreamCardVariant = "standard" | "badges" | "large" | "compact";

export function StreamCard({
  stream,
  variant = "standard",
  showFollow = false,
  impression = null,
  justEnded = false,
  className,
}: {
  stream: Stream;
  variant?: StreamCardVariant;
  /** Inline follow button — raises follow rate, adds a third target. */
  showFollow?: boolean;
  /** Where this card is being shown; logs once when half of it is seen for a second. */
  impression?: ImpressionMeta | null;
  /** Figma "Just ended": it went off air since the shelf loaded — kept once, dimmed, pointing on to its category. */
  justEnded?: boolean;
  className?: string;
}) {
  const ref = useImpression<HTMLDivElement>(impression);

  const name = stream.streamer.displayName || stream.streamer.username;
  // A shared stage reads as overlapping faces and "Host with Guest".
  const coHosts = stream.liveGuests ?? [];
  const streamHref = `/stream/${stream.id}`;
  const channelHref = `/c/${stream.streamer.username}`;

  const thumb = (
    <Link
      href={streamHref}
      className="group/thumb relative block aspect-video overflow-hidden rounded-[8px] bg-tint/[0.03] md:rounded-[12px]"
    >
      <StreamArt
        src={stream.thumbnailUrl}
        category={stream.category}
        alt={stream.title}
        seed={stream.id + stream.title}
        imgClassName="transition-transform duration-300 group-hover/thumb:scale-[1.03]"
        lazy
      />

      {/* Preview affordance: the whole thumbnail is one target, and on
          hover it says so. Preview-before-commit is what Twitch's mobile
          feed is built on; on the web a play mark is the honest version
          until we can afford a muted stream per card. */}
      {stream.isLive && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover/thumb:opacity-100">
          <span className="flex size-10 items-center justify-center rounded-full bg-black/55">
            <Play size={16} weight="fill" className="ml-0.5 text-white" />
          </span>
        </span>
      )}

      {/* LIVE in the top corner, who's watching in the bottom one; a finished
          stream shows its length and the peak it reached instead. */}
      <span className="absolute top-2 left-2">
        {stream.isLive ? <LiveBadge /> : <Badge variant="dark">{justEnded ? "Just ended" : stream.duration}</Badge>}
      </span>
      <span className={cn("absolute bottom-2 left-2", justEnded && "hidden")}>
        <Badge variant="glass" icon={<Eye size={12} weight="bold" />}>
          {stream.isLive ? formatNumber(stream.viewers) : `${formatNumber(stream.peakViewers ?? 0)} peak`}
        </Badge>
      </span>
    </Link>
  );

  const nameLine = (
    <Link
      href={channelHref}
      className="mt-1 flex w-fit max-w-full items-center gap-1.5 truncate text-xs font-medium text-muted-foreground transition-colors hover:text-foreground md:mt-0.5 md:text-sm"
    >
      {/* Phones (Figma 02): no avatar column — a small face rides the name line. */}
      {(variant === "standard" || variant === "badges") && <UserAvatar src={stream.streamer.avatar} name={name} size={22} className="size-[22px] shrink-0 md:hidden" />}
      <span className="truncate">
        {name}
        {coHosts.length > 0 && (
          <span className="text-muted-foreground/80">
            {" "}with {coHosts[0]!.username}
            {coHosts.length > 1 && ` +${coHosts.length - 1}`}
          </span>
        )}
      </span>
      {stream.streamer.verified && (
        <SealCheck
          size={12}
          weight="fill"
          className="shrink-0 text-chili-hi"
          aria-label="Verified streamer"
        />
      )}
    </Link>
  );

  if (variant === "compact") {
    return (
      <div ref={ref} className={cn("group flex gap-3", className)}>
        <div className="w-[42%] shrink-0">{thumb}</div>
        <div className="min-w-0 flex-1 py-0.5">
          <Link href={streamHref}>
            <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
              {stream.title}
            </h3>
          </Link>
          {nameLine}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className={cn("group", className)}>
      {thumb}
      <div className="mt-2 flex items-start gap-3 md:mt-3">
        <Link
          href={channelHref}
          className={cn("flex shrink-0", variant !== "large" && "max-md:hidden", coHosts.length > 0 && "-space-x-3", justEnded && "opacity-50")}
          aria-label={`${name}'s channel`}
        >
          <UserAvatar
            src={stream.streamer.avatar}
            name={name}
            size={variant === "large" ? 34 : 32}
            className={cn(
              "shrink-0 transition-opacity hover:opacity-80",
              coHosts.length > 0 && "relative z-10 ring-2 ring-background",
              variant === "large" ? "size-[34px]" : "size-8"
            )}
          />
          {coHosts.slice(0, 2).map((g) => (
            <UserAvatar
              key={g.username}
              src={g.avatar}
              name={g.username}
              size={variant === "large" ? 34 : 32}
              className={cn(
                "shrink-0 ring-2 ring-background",
                variant === "large" ? "size-[34px]" : "size-8"
              )}
            />
          ))}
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={streamHref}>
            <h3
              className={cn(
                "font-semibold transition-colors",
                justEnded ? "text-muted-foreground" : "text-foreground group-hover:text-foreground/80",
                // Figma: 16/22 on a computer; phones wrap to two lines at 14.
                variant === "large" ? "truncate text-base" : "line-clamp-2 text-sm leading-snug md:truncate md:text-base md:leading-[22px]"
              )}
            >
              {stream.title}
            </h3>
          </Link>
          {nameLine}
          <Link
            href={`/browse?category=${encodeURIComponent(stream.category)}`}
            className={cn(
              "mt-0.5 block w-fit max-w-full truncate text-xs font-medium transition-colors md:text-sm",
              justEnded ? "text-chili-hi hover:underline" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {justEnded ? `Browse ${stream.category}` : stream.category}
          </Link>
        </div>
        {showFollow && (
          <FollowButton
            username={stream.streamer.username}
            initialFollowing={false}
            size="sm"
            className="mt-0.5"
          />
        )}
      </div>
    </div>
  );
}
