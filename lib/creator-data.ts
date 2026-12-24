"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { ReplayView } from "@/lib/replays";

/**
 * What the creator pages read: the channel's numbers and its broadcasts, from the same GET /api/dashboard/stats
 * the Your channel page uses (app/(app)/dashboard). Nothing here writes.
 */

export interface CreatorStats {
  totalPeakViewers?: number;
  totalViews: number;
  followers: number;
  totalHours: number;
  totalStreams: number;
  currentlyLive: boolean;
  avgViewers?: number;
  earningsUsdMinor?: number;
  tipsGrossUsdMinor?: number;
  tipsCount?: number;
}

export interface CreatorBroadcast {
  id: string;
  title: string;
  category: string;
  thumbnailUrl: string | null;
  thumbnailCandidates?: number;
  viewers: number;
  peakViewers: number;
  avgViewers?: number;
  /** "m:ss" or "h:mm:ss", as the API stores it. */
  duration: string;
  date: string;
  earningsUsdMinor?: number;
  replay?: ReplayView | null;
}

export interface CreatorData {
  stats: CreatorStats;
  recentStreams: CreatorBroadcast[];
  dailyViews: { date: string; views: number }[];
}

export function useCreatorData() {
  const [data, setData] = useState<CreatorData | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ success: boolean; data: CreatorData }>("/api/dashboard/stats");
      setData(res.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);
  return { data, failed, retry: load };
}

/** A stored duration as Figma writes it: "00:18:24". */
export function clockDuration(duration: string | null | undefined) {
  if (!duration) return "00:00:00";
  const parts = duration.split(":").map((p) => Number(p) || 0);
  while (parts.length < 3) parts.unshift(0);
  return parts
    .slice(-3)
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

/** Seconds in a stored duration. */
export function durationSeconds(duration: string | null | undefined) {
  if (!duration) return 0;
  return duration
    .split(":")
    .map((p) => Number(p) || 0)
    .reduce((acc, n) => acc * 60 + n, 0);
}

export function clockSeconds(total: number) {
  const s = Math.max(0, Math.round(total));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/** "Dec 15, 2026, 8:50 PM", as Figma's session lines read. */
export function sessionDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}
