import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

/**
 * The move to 5,000 pts = $1 keeps what people had (owner, 2026-12-02):
 * each balance from before the change is multiplied by 5, once, and the
 * ledger says why. Accounts made after the change aren't touched.
 */

type U = { _id: mongoose.Types.ObjectId; pointsBalance: number; pointsRateConverted?: boolean; createdAt: Date };

const state = vi.hoisted(() => ({
  users: [] as Array<{ _id: unknown; pointsBalance: number; pointsRateConverted?: boolean; createdAt: Date }>,
  ledger: [] as Array<Record<string, unknown>>,
  marks: new Map<string, Record<string, unknown>>(),
}));

const chain = <T>(value: T) => ({ select: () => ({ lean: () => ({ cursor: () => toCursor(value) }) }) });
function toCursor<T>(value: T) {
  return (async function* () {
    for (const v of value as unknown as unknown[]) yield v;
  })();
}

vi.mock("../src/models.js", () => ({
  Payout: {},
  PointsLedger: { create: async (row: Record<string, unknown>) => state.ledger.push(row) },
  User: {
    find: (q: { createdAt: { $lt: Date } }) =>
      chain(state.users.filter((u) => u.pointsBalance > 0 && !u.pointsRateConverted && u.createdAt < q.createdAt.$lt).map((u) => ({ _id: u._id }))),
    // The pipeline update: flag it and multiply, atomically; returns the doc before.
    findOneAndUpdate: (q: { _id: unknown }, pipeline: Array<{ $set: { pointsBalance: { $multiply: [string, number] } } }>) => {
      const u = state.users.find((x) => String(x._id) === String(q._id) && !x.pointsRateConverted);
      const before = u ? { pointsBalance: u.pointsBalance } : null;
      if (u) {
        u.pointsRateConverted = true;
        u.pointsBalance *= pipeline[0]!.$set.pointsBalance.$multiply[1];
      }
      return { select: () => ({ lean: async () => before }) };
    },
  },
}));
vi.mock("../src/points.js", () => ({ awardPoints: async () => {}, InsufficientPointsError: class extends Error {} }));
vi.mock("../src/wallet.js", () => ({ creditWallet: async () => ({ ok: true }), isTreasuryConfigured: () => false }));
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

import { convertBalancesToNewRate } from "../src/rewards.js";

const oid = () => new mongoose.Types.ObjectId();
const lastWeek = new Date(Date.now() - 7 * 86_400_000);

beforeEach(() => {
  state.users.length = 0;
  state.ledger.length = 0;
  state.marks.clear();
});

describe("convertBalancesToNewRate", () => {
  it("keeps every old balance's dollar value, once", async () => {
    const ada: U = { _id: oid(), pointsBalance: 20_000, createdAt: lastWeek };
    const bola: U = { _id: oid(), pointsBalance: 0, createdAt: lastWeek };
    state.users.push(ada, bola);

    await expect(convertBalancesToNewRate()).resolves.toBe(1);
    // $20 at 1,000 = $1 is still $20 at 5,000 = $1.
    expect(ada.pointsBalance).toBe(100_000);
    expect(bola.pointsBalance).toBe(0);
    expect(state.ledger).toEqual([{ userId: ada._id, delta: 80_000, balanceAfter: 100_000, reason: "rate_conversion", refId: null }]);

    // A second boot does nothing.
    await expect(convertBalancesToNewRate()).resolves.toBe(0);
    expect(ada.pointsBalance).toBe(100_000);
  });

  it("never converts the same person twice, even if the run is repeated", async () => {
    const ada: U = { _id: oid(), pointsBalance: 3_000, createdAt: lastWeek };
    state.users.push(ada);
    await Promise.all([convertBalancesToNewRate(), convertBalancesToNewRate()]);
    expect(ada.pointsBalance).toBe(15_000);
    expect(state.ledger).toHaveLength(1);
  });

  it("leaves accounts made after the change began", async () => {
    state.marks.set("points-rate-1000-to-5000", { _id: "points-rate-1000-to-5000", startedAt: lastWeek, doneAt: null });
    const fresh: U = { _id: oid(), pointsBalance: 200, createdAt: new Date() };
    state.users.push(fresh);
    await convertBalancesToNewRate();
    expect(fresh.pointsBalance).toBe(200);
  });
});
