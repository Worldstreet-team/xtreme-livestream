import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

/**
 * Cash-outs (2026-12-02): 5,000 points = $1 with a $5 minimum; a cash-out
 * the wallet refuses for good gives its points back.
 *
 * Since 2026-12-07 they're platform credits straight into the WorldStreet
 * balance, behind three guards: accounts under review wait for an admin,
 * one daily ceiling across everyone, and the per-person rules. Paid
 * requests still go through the treasury.
 */

type Answer = { ok: true } | { ok: false; code: string; message: string };

const state = vi.hoisted(() => ({
  wallet: { ok: true } as Answer,
  credits: [] as Array<{ reference: string; amountUsdMinor: number }>,
  charges: [] as Array<{ idempotencyKey: string }>,
  awards: [] as Array<{ userId: string; delta: number; reason: string }>,
  returned: 0,
  review: false,
  budget: new Map<string, number>(),
  limitUsd: 200,
  held: new Map<string, Record<string, unknown>>(),
  userUpdates: [] as Array<Record<string, unknown>>,
}));

vi.mock("../src/config.js", () => ({
  config: {
    get PAYOUT_DAILY_LIMIT_USD() {
      return state.limitUsd;
    },
  },
}));

function payoutDoc(doc: Record<string, unknown>) {
  return { _id: new mongoose.Types.ObjectId(), attempts: 0, lastError: "", save: async () => {}, ...doc };
}

vi.mock("../src/models.js", () => ({
  User: {
    findById: () => ({ select: () => ({ lean: async () => ({ authUserId: "user_1", username: "ada", payoutReview: state.review }) }) }),
    updateOne: async (_q: unknown, u: Record<string, unknown>) => {
      state.userUpdates.push(u);
      return { modifiedCount: 1 };
    },
  },
  PointsLedger: {},
  Payout: {
    aggregate: async () => [],
    updateOne: async () => ({ modifiedCount: state.returned++ === 0 ? 1 : 0 }),
    create: async (doc: Record<string, unknown>) => payoutDoc(doc),
    // Approve/reject: only a held row moves, once.
    findOneAndUpdate: async (q: { _id: unknown }, u: { $set: Record<string, unknown> }) => {
      const row = state.held.get(String(q._id));
      if (!row) return null;
      state.held.delete(String(q._id));
      Object.assign(row, u.$set);
      return row;
    },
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
  isWalletConfigured: () => true,
  isTreasuryConfigured: () => true,
  creditFromPlatform: async (p: { reference: string; amountUsdMinor: number }) => {
    state.credits.push({ reference: p.reference, amountUsdMinor: p.amountUsdMinor });
    return state.wallet.ok ? { ok: true, data: { credited: true, reference: `ws-usd-crd-xtreme-${p.reference}` } } : state.wallet;
  },
  creditWallet: async (p: { idempotencyKey: string }) => {
    state.charges.push({ idempotencyKey: p.idempotencyKey });
    return { ok: true, data: { charge: { id: "ch_1" } } };
  },
}));

vi.mock("../src/audit.js", () => ({ audit: async () => {} }));

// The day's budget lives in its own collection; a tiny in-memory stand-in.
Object.defineProperty(mongoose.connection, "db", {
  configurable: true,
  get: () => ({
    collection: () => ({
      updateOne: async (q: { _id: string; usdMinor?: { $lte: number } }, u: { $setOnInsert?: { usdMinor: number }; $inc?: { usdMinor: number } }) => {
        if (u.$setOnInsert) {
          if (!state.budget.has(q._id)) state.budget.set(q._id, 0);
          return { modifiedCount: 0 };
        }
        const have = state.budget.get(q._id) ?? 0;
        if (q.usdMinor && have > q.usdMinor.$lte) return { modifiedCount: 0 };
        state.budget.set(q._id, have + (u.$inc?.usdMinor ?? 0));
        return { modifiedCount: 1 };
      },
    }),
  }),
});

import { MIN_REDEEM_POINTS, POINTS_PER_USD, RedeemError, approvePayout, attemptPayout, redeemPoints, rejectPayout } from "../src/rewards.js";
import type { IPayout } from "../src/models.js";

const old = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(Date.now() - 30 * 86_400_000) };
const admin = new mongoose.Types.ObjectId();
const spent = () => [...state.budget.values()].reduce((a, b) => a + b, 0);

beforeEach(() => {
  state.wallet = { ok: true };
  state.credits.length = 0;
  state.charges.length = 0;
  state.awards.length = 0;
  state.returned = 0;
  state.review = false;
  state.budget.clear();
  state.limitUsd = 200;
  state.held.clear();
  state.userUpdates.length = 0;
});

describe("redeemPoints", () => {
  it("is 5,000 points to the dollar, from $5, paid into the WorldStreet balance", async () => {
    expect(POINTS_PER_USD).toBe(5000);
    expect(MIN_REDEEM_POINTS).toBe(25_000);
    const p = await redeemPoints(old, 25_000);
    expect(p.usdMinor).toBe(500);
    expect(p.status).toBe("paid");
    expect(state.credits).toEqual([{ reference: `livestream-payout-${String(p._id)}`, amountUsdMinor: 500 }]);
    expect(state.charges).toEqual([]);
    expect(spent()).toBe(500);
  });

  it("refuses less than the minimum, and odd amounts", async () => {
    await expect(redeemPoints(old, 20_000)).rejects.toBeInstanceOf(RedeemError);
    await expect(redeemPoints(old, 26_000)).rejects.toThrow("multiples of 5000");
  });

  it("waits while the wallet hasn't allowed our credits yet, without using up attempts", async () => {
    state.wallet = { ok: false, code: "FORBIDDEN", message: "Branch xtreme is not allowed to issue platform credits." };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("pending");
    expect(p.attempts).toBe(0);
    expect(state.awards).toEqual([{ userId: String(old._id), delta: -25_000, reason: "redeem" }]);
    // The budget it reserved goes back.
    expect(spent()).toBe(0);
  });

  it("gives the points back when the wallet refuses for good", async () => {
    state.wallet = { ok: false, code: "RECIPIENT_NOT_FOUND", message: "No wallet" };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("failed");
    expect(state.awards.at(-1)).toEqual({ userId: String(old._id), delta: 25_000, reason: "redeem_refund" });
  });

  it("retries an answer it couldn't read instead of refunding (the credit may have gone through)", async () => {
    state.wallet = { ok: false, code: "UNKNOWN", message: "Wallet service request failed" };
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("pending");
    expect(state.awards.some((a) => a.reason === "redeem_refund")).toBe(false);
    // And its budget stays spent, in case it was paid.
    expect(spent()).toBe(500);
  });

  it("holds the cash-out of an account under review, and pays nothing", async () => {
    state.review = true;
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("held");
    expect(p.heldReason).toMatch(/admin/);
    expect(state.credits).toEqual([]);
  });
});

describe("the daily ceiling", () => {
  it("lets payouts wait for tomorrow once the day's limit is reached", async () => {
    state.limitUsd = 10;
    const a = await redeemPoints(old, 25_000);
    const b = await redeemPoints(old, 25_000);
    const c = await redeemPoints(old, 25_000);
    expect([a.status, b.status, c.status]).toEqual(["paid", "paid", "pending"]);
    expect(c.lastError).toMatch(/^DAILY_LIMIT/);
    expect(c.attempts).toBe(0);
    expect(state.credits).toHaveLength(2);
  });

  it("pauses every platform payout at a limit of 0", async () => {
    state.limitUsd = 0;
    const p = await redeemPoints(old, 25_000);
    expect(p.status).toBe("pending");
    expect(state.credits).toEqual([]);
  });
});

describe("paid requests", () => {
  it("still pay the streamer from the treasury, where the viewer's money is", async () => {
    const p = payoutDoc({ userId: old._id, kind: "request", usdMinor: 900, points: 0, status: "pending" }) as unknown as IPayout;
    await attemptPayout(p);
    expect(p.status).toBe("paid");
    expect(state.charges).toHaveLength(1);
    expect(state.credits).toEqual([]);
  });
});

describe("admin review", () => {
  function held() {
    const row = payoutDoc({ userId: old._id, kind: "points_redemption", usdMinor: 2000, points: 100_000, status: "held", heldReason: "old" });
    state.held.set(String(row._id), row);
    return row as unknown as IPayout;
  }

  it("approving pays it, once", async () => {
    const row = held();
    const paid = await approvePayout(row._id as mongoose.Types.ObjectId, admin, { trust: true });
    expect(paid?.status).toBe("paid");
    expect(state.userUpdates).toEqual([{ $set: { payoutReview: false } }]);
    expect(await approvePayout(row._id as mongoose.Types.ObjectId, admin)).toBeNull();
    expect(state.credits).toHaveLength(1);
  });

  it("refusing keeps the points gone unless the admin gives them back", async () => {
    const kept = held();
    await rejectPayout(kept._id as mongoose.Types.ObjectId, admin, {});
    expect(kept.status).toBe("failed");
    expect(state.awards).toEqual([]);

    const given = held();
    await rejectPayout(given._id as mongoose.Types.ObjectId, admin, { returnPoints: true, note: "earned fairly" });
    expect(given.lastError).toBe("REJECTED: earned fairly");
    expect(state.awards).toEqual([{ userId: String(old._id), delta: 100_000, reason: "redeem_refund" }]);
    expect(state.credits).toEqual([]);
  });

  it("never pays a held row through the sweep's path", async () => {
    const row = held();
    await attemptPayout(row);
    expect(row.status).toBe("held");
    expect(state.credits).toEqual([]);
  });
});
