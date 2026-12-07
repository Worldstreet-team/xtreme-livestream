import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

/**
 * Before payouts became automatic platform credits (2026-12-07), cash-outs
 * already waiting, and accounts that earned big while drops and quiz prizes
 * were uncapped, are put in front of an admin. Once, at boot.
 */

const state = vi.hoisted(() => ({
  payoutQuery: null as Record<string, unknown> | null,
  ledgerPipeline: null as unknown[] | null,
  heavy: [] as Array<{ _id: unknown }>,
  flaggedIds: [] as unknown[],
  marks: new Map<string, Record<string, unknown>>(),
  runs: 0,
}));

vi.mock("../src/models.js", () => ({
  Payout: {
    updateMany: async (q: Record<string, unknown>) => {
      state.runs += 1;
      state.payoutQuery = q;
      return { modifiedCount: 2 };
    },
  },
  PointsLedger: {
    aggregate: async (p: unknown[]) => {
      state.ledgerPipeline = p;
      return state.heavy;
    },
  },
  User: {
    updateMany: async (q: { _id: { $in: unknown[] } }) => {
      state.flaggedIds = q._id.$in;
      return { modifiedCount: q._id.$in.length };
    },
  },
}));
vi.mock("../src/points.js", () => ({ awardPoints: async () => {}, InsufficientPointsError: class extends Error {} }));
vi.mock("../src/wallet.js", () => ({}));
vi.mock("../src/config.js", () => ({ config: { PAYOUT_DAILY_LIMIT_USD: 200 } }));
vi.mock("../src/audit.js", () => ({ audit: async () => {} }));

Object.defineProperty(mongoose.connection, "db", {
  configurable: true,
  get: () => ({
    collection: () => ({
      findOne: async (q: { _id: string }) => state.marks.get(q._id) ?? null,
      insertOne: async (doc: { _id: string }) => void state.marks.set(doc._id, { ...doc }),
      updateOne: async (q: { _id: string }, u: { $set: Record<string, unknown> }) => void Object.assign(state.marks.get(q._id)!, u.$set),
    }),
  }),
});

import { LEGACY_REVIEW_POINTS, holdLegacyPayouts } from "../src/rewards.js";

beforeEach(() => {
  state.marks.clear();
  state.heavy = [];
  state.flaggedIds = [];
  state.runs = 0;
});

describe("holdLegacyPayouts", () => {
  it("holds the waiting cash-outs and puts heavy earners under review, once", async () => {
    const perry = new mongoose.Types.ObjectId();
    state.heavy = [{ _id: perry }];
    await expect(holdLegacyPayouts()).resolves.toEqual({ held: 2, flagged: 1 });
    expect(state.payoutQuery).toMatchObject({ kind: "points_redemption", status: "pending" });
    expect(state.flaggedIds).toEqual([perry]);
    // Earned means earned: carried-over and refunded points don't count.
    expect(JSON.stringify(state.ledgerPipeline)).toContain("rate_conversion");
    expect(JSON.stringify(state.ledgerPipeline)).toContain(String(LEGACY_REVIEW_POINTS));

    await expect(holdLegacyPayouts()).resolves.toEqual({ held: 0, flagged: 0 });
    expect(state.runs).toBe(1);
  });
});
