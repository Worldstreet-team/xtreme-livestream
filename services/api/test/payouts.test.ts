import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

/**
 * Cash-outs (2026-12-02): 5,000 points = $1 with a $5 minimum; a short
 * treasury waits instead of failing; a cash-out the wallet refuses for good
 * gives its points back.
 */

const state = vi.hoisted(() => ({
  wallet: { ok: true } as { ok: true } | { ok: false; code: string; message: string },
  awards: [] as Array<{ userId: string; delta: number; reason: string }>,
  returned: 0,
}));

vi.mock("../src/models.js", () => ({
  User: { findById: () => ({ select: () => ({ lean: async () => ({ authUserId: "user_1", username: "ada" }) }) }) },
  Payout: {
    aggregate: async () => [],
    updateOne: async () => ({ modifiedCount: state.returned++ === 0 ? 1 : 0 }),
    create: async (doc: Record<string, unknown>) => ({ _id: new (await import("mongoose")).default.Types.ObjectId(), attempts: 0, save: async () => {}, ...doc }),
  },
}));

vi.mock("../src/points.js", () => {
  class InsufficientPointsError extends Error {}
  return {
    InsufficientPointsError,
    awardPoints: async (userId: unknown, delta: number, reason: string) => {
      state.awards.push({ userId: String(userId), delta, reason });
    },
  };
});

vi.mock("../src/wallet.js", () => ({
  isTreasuryConfigured: () => true,
  creditWallet: async () => (state.wallet.ok ? { ok: true, data: { charge: { id: "ch_1" } } } : state.wallet),
}));

vi.mock("../src/audit.js", () => ({ audit: async () => {} }));

import { MIN_REDEEM_POINTS, POINTS_PER_USD, RedeemError, redeemPoints } from "../src/rewards.js";

const old = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(Date.now() - 30 * 86_400_000) };

beforeEach(() => {
  state.wallet = { ok: true };
  state.awards.length = 0;
  state.returned = 0;
});

describe("redeemPoints", () => {
  it("is 5,000 points to the dollar, from $5", async () => {
    expect(POINTS_PER_USD).toBe(5000);
    expect(MIN_REDEEM_POINTS).toBe(25_000);
    const p = await redeemPoints(old, 25_000);
    expect(p.usdMinor).toBe(500);
    expect(p.status).toBe("paid");
  });

  it("refuses less than the minimum, and odd amounts", async () => {
    await expect(redeemPoints(old, 20_000)).rejects.toBeInstanceOf(RedeemError);
    await expect(redeemPoints(old, 26_000)).rejects.toThrow("multiples of 5000");
  });

  it("waits when the treasury is short, and keeps the points out", async () => {
    state.wallet = { ok: false, code: "INSUFFICIENT_BALANCE", message: "Insufficient balance" };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("pending");
    expect(state.awards).toEqual([{ userId: String(old._id), delta: -25_000, reason: "redeem" }]);
  });

  it("gives the points back when the wallet refuses for good", async () => {
    state.wallet = { ok: false, code: "RECIPIENT_NOT_FOUND", message: "No wallet" };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("failed");
    expect(state.awards.at(-1)).toEqual({ userId: String(old._id), delta: 25_000, reason: "redeem_refund" });
  });

  it("retries an answer it couldn't read instead of refunding (the charge may have gone through)", async () => {
    state.wallet = { ok: false, code: "UNKNOWN", message: "Wallet service request failed" };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("pending");
    expect(state.awards.some((a) => a.reason === "redeem_refund")).toBe(false);
  });
});
