import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import mongoose from "mongoose";
import { z } from "zod";
import { objectIdSchema } from "@xtreme/contracts";
import { audit } from "../audit.js";
import { config } from "../config.js";
import { ApiError } from "../errors.js";
import { Game, Payout, PointsLedger, Stream, User } from "../models.js";
import { OLD_POINTS_PER_USD, POINTS_PER_USD, RATE_CONVERSION_ID, approvePayout, rejectPayout } from "../rewards.js";
import { requireAdmin } from "./admin.js";

/**
 * Admin → Payouts (2026-12-07). Cash-outs are platform credits now, paid
 * without anyone looking, so the ones that need a look wait here as "held":
 * old cash-outs from before the caps, and accounts under review. Each comes
 * with where that person's points came from, so an admin can tell watching
 * and playing apart from farming, and approve or refuse in one press.
 */

const Id = mongoose.Types.ObjectId;
/** Ledger rows that move points around without earning them. */
const NOT_EARNED = ["rate_conversion", "redeem_refund", "prize_refund", "redeem", "prize_escrow"];
const TRACED = ["drop", "quiz_win", "raffle_win", "game_win"];

type Source = { reason: string; points: number; times: number; usdMinor: number };
type Lead = { reason: string; points: number; times: number; from: string };

/** Where one person's points came from, in points and in what they're worth. */
async function earnings(userId: mongoose.Types.ObjectId, rateChangedAt: Date | null) {
  const before = rateChangedAt ?? new Date(8.64e15);
  const rows = await PointsLedger.aggregate<{ _id: string; old: number; now: number; times: number }>([
    { $match: { userId, delta: { $gt: 0 }, reason: { $nin: NOT_EARNED } } },
    {
      $group: {
        _id: "$reason",
        old: { $sum: { $cond: [{ $lt: ["$createdAt", before] }, "$delta", 0] } },
        now: { $sum: { $cond: [{ $lt: ["$createdAt", before] }, 0, "$delta"] } },
        times: { $sum: 1 },
      },
    },
  ]);
  const sources: Source[] = rows
    .map((r) => ({
      reason: r._id,
      points: r.old + r.now,
      times: r.times,
      // Points earned before 5,000 = $1 were worth five times as much.
      usdMinor: Math.floor((r.old / OLD_POINTS_PER_USD) * 100 + (r.now / POINTS_PER_USD) * 100),
    }))
    .sort((a, b) => b.usdMinor - a.usdMinor);

  // The biggest single rooms and games behind drops and prizes.
  const top = await PointsLedger.aggregate<{ _id: { r: string; ref: mongoose.Types.ObjectId | null }; points: number; times: number }>([
    { $match: { userId, delta: { $gt: 0 }, reason: { $in: TRACED } } },
    { $group: { _id: { r: "$reason", ref: "$refId" }, points: { $sum: "$delta" }, times: { $sum: 1 } } },
    { $sort: { points: -1 } },
    { $limit: 4 },
  ]);
  const leads: Lead[] = [];
  for (const t of top) {
    let from = "";
    if (t._id.ref && t._id.r === "drop") {
      const s = await Stream.findById(t._id.ref).select("streamerId title").lean();
      const host = s ? await User.findById(s.streamerId).select("username").lean() : null;
      from = s ? `@${host?.username ?? "?"}'s room "${s.title}"` : "";
    } else if (t._id.ref) {
      const g = await Game.findById(t._id.ref).select("hostId type prizePoints entries").lean();
      const host = g ? await User.findById(g.hostId).select("username").lean() : null;
      from = g ? `${g.type} by @${host?.username ?? "?"}, ${g.entries} in it` : "";
    }
    leads.push({ reason: t._id.r, points: t.points, times: t.times, from });
  }
  return { sources, leads };
}

export const adminPayoutRoutes: FastifyPluginAsync = async (fastify) => {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  app.get(
    "/admin/payouts",
    {
      schema: {
        tags: ["Admin"],
        summary: "Payouts by status (held first): who, how much, and where their points came from",
        security: [{ bearerAuth: [] }],
        querystring: z.object({ status: z.enum(["held", "pending", "paid", "failed"]).default("held") }),
      },
    },
    async (request) => {
      await requireAdmin(request);
      const { status } = request.query;
      const payouts = await Payout.find({ status })
        .sort(status === "held" || status === "pending" ? { createdAt: 1 } : { updatedAt: -1 })
        .limit(100)
        .lean();
      const userIds = [...new Set(payouts.map((p) => String(p.userId)))].map((id) => new Id(id));
      const users = await User.find({ _id: { $in: userIds } })
        .select("username displayName avatar createdAt pointsBalance payoutReview")
        .lean();
      const byId = new Map(users.map((u) => [String(u._id), u]));

      const mark = await mongoose.connection.db?.collection<{ _id: string; startedAt: Date }>("migrations").findOne({ _id: RATE_CONVERSION_ID });
      const paidOut = await Payout.aggregate<{ _id: mongoose.Types.ObjectId; usdMinor: number }>([
        { $match: { userId: { $in: userIds }, status: "paid" } },
        { $group: { _id: "$userId", usdMinor: { $sum: "$usdMinor" } } },
      ]);
      const paidBy = new Map(paidOut.map((p) => [String(p._id), p.usdMinor]));
      // Only held rows get the full trace; it's what the decision needs.
      const traced = new Map<string, Awaited<ReturnType<typeof earnings>>>();
      if (status === "held") {
        for (const id of userIds) traced.set(String(id), await earnings(id, mark?.startedAt ?? null));
      }

      const today = new Date().toISOString().slice(0, 10);
      const budget = await mongoose.connection.db?.collection<{ _id: string; usdMinor: number }>("payout_budget").findOne({ _id: today });

      return {
        success: true,
        data: {
          today: { paidUsdMinor: budget?.usdMinor ?? 0, limitUsdMinor: Math.round(config.PAYOUT_DAILY_LIMIT_USD * 100) },
          payouts: payouts.map((p) => {
            const u = byId.get(String(p.userId));
            const t = traced.get(String(p.userId));
            return {
              id: String(p._id),
              kind: p.kind,
              points: p.points,
              usdMinor: p.usdMinor,
              status: p.status,
              heldReason: p.heldReason ?? "",
              lastError: p.lastError,
              pointsReturned: Boolean(p.pointsReturnedAt),
              createdAt: p.createdAt,
              reviewedAt: p.reviewedAt ?? null,
              user: u
                ? {
                    id: String(u._id),
                    username: u.username,
                    displayName: u.displayName,
                    avatar: u.avatar,
                    joinedAt: u.createdAt,
                    pointsBalance: u.pointsBalance,
                    underReview: Boolean(u.payoutReview),
                    paidOutUsdMinor: paidBy.get(String(u._id)) ?? 0,
                  }
                : null,
              ...(t ? { sources: t.sources, leads: t.leads } : {}),
            };
          }),
        },
      };
    },
  );

  app.post(
    "/admin/payouts/:id/approve",
    {
      schema: {
        tags: ["Admin"],
        summary: "Pay a held payout now; `trust` also lifts the account's review",
        security: [{ bearerAuth: [] }],
        params: z.object({ id: objectIdSchema }),
        body: z.object({ trust: z.boolean().default(false) }).default({ trust: false }),
      },
    },
    async (request) => {
      const admin = await requireAdmin(request);
      const payout = await approvePayout(new Id(request.params.id), admin._id, { trust: request.body.trust });
      if (!payout) throw new ApiError(409, "That payout isn't waiting for review any more", "NOT_HELD");
      return { success: true, data: { id: String(payout._id), status: payout.status, lastError: payout.lastError } };
    },
  );

  app.post(
    "/admin/payouts/:id/reject",
    {
      schema: {
        tags: ["Admin"],
        summary: "Refuse a held payout; its points come back only if `returnPoints`",
        security: [{ bearerAuth: [] }],
        params: z.object({ id: objectIdSchema }),
        body: z.object({ returnPoints: z.boolean().default(false), note: z.string().trim().max(200).optional() }).default({ returnPoints: false }),
      },
    },
    async (request) => {
      const admin = await requireAdmin(request);
      const payout = await rejectPayout(new Id(request.params.id), admin._id, request.body);
      if (!payout) throw new ApiError(409, "That payout isn't waiting for review any more", "NOT_HELD");
      return { success: true, data: { id: String(payout._id), status: payout.status } };
    },
  );

  app.post(
    "/admin/users/:id/payout-review",
    {
      schema: {
        tags: ["Admin"],
        summary: "Put an account's cash-outs under review, or lift it",
        security: [{ bearerAuth: [] }],
        params: z.object({ id: objectIdSchema }),
        body: z.object({ review: z.boolean() }),
      },
    },
    async (request) => {
      const admin = await requireAdmin(request);
      const res = await User.updateOne({ _id: request.params.id }, { $set: { payoutReview: request.body.review } });
      if (res.matchedCount === 0) throw new ApiError(404, "User not found", "USER_NOT_FOUND");
      await audit(admin._id, request.body.review ? "payout.review_on" : "payout.review_off", "user", new Id(request.params.id), {});
      return { success: true, data: { underReview: request.body.review } };
    },
  );
};
