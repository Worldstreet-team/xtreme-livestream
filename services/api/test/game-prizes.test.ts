import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

/**
 * Raffle and quiz prizes come out of the host's own points (2026-12-02).
 * Before, a host could open a quiz with a 10,000-point prize as often as
 * they liked and the points came from nowhere, then got cashed out as
 * dollars. Now the prize is held when the game opens, a quiz splits it
 * among the right answers, and whatever isn't won goes back to the host.
 */

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  games: [] as Row[],
  entries: [] as Row[],
  awards: [] as Array<{ userId: string; delta: number; reason: string }>,
  balances: new Map<string, number>(),
  deleted: [] as string[],
}));

vi.mock("../src/models.js", () => ({
  Game: {
    create: async (doc: Row) => {
      const g = { _id: new (await import("mongoose")).default.Types.ObjectId(), entries: 0, poolPoints: 0, prizeHeld: false, winners: [], ...doc };
      state.games.push(g);
      return g;
    },
    deleteOne: async (q: { _id: unknown }) => {
      state.deleted.push(String(q._id));
      return {};
    },
    // The settle/cancel claim: first caller wins.
    updateOne: async (q: { _id: unknown }) => {
      const g = state.games.find((x) => String(x._id) === String(q._id));
      if (!g || g.claimed) return { modifiedCount: 0 };
      g.claimed = true;
      return { modifiedCount: 1 };
    },
    findOneAndUpdate: async () => null,
  },
  GameEntry: {
    exists: async () => null,
    find: async (q: { gameId: unknown; outcome?: string }) =>
      state.entries.filter((e) => String(e.gameId) === String(q.gameId) && (q.outcome === undefined || e.outcome === q.outcome)),
    updateOne: async () => ({}),
  },
  Stream: { findById: () => ({ select: () => ({ lean: async () => null }) }) },
  User: { find: () => ({ select: () => ({ lean: async () => [] }) }) },
  ChatMessage: {},
  WatchSession: {},
}));

vi.mock("../src/points.js", () => {
  class InsufficientPointsError extends Error {}
  return {
    InsufficientPointsError,
    cappedToday: async () => new Set(),
    awardPoints: async (userId: unknown, delta: number, reason: string) => {
      const have = state.balances.get(String(userId)) ?? 0;
      if (have + delta < 0) throw new InsufficientPointsError("Not enough points");
      state.balances.set(String(userId), have + delta);
      state.awards.push({ userId: String(userId), delta, reason });
    },
  };
});

vi.mock("../src/rewards.js", () => ({ audit: async () => {} }));
vi.mock("../src/livekit.js", () => ({ sendRoomData: async () => {} }));

import { cancelGame, createGame, settleGame } from "../src/games.js";
import type { IGame, IStream } from "../src/models.js";

const oid = () => new mongoose.Types.ObjectId();
const stream = { _id: oid(), livekitRoomName: "room" } as unknown as IStream;

function open(over: Partial<Parameters<typeof createGame>[2]>, host = oid()) {
  return createGame(stream, host, {
    type: "quiz",
    question: "Which year?",
    outcomes: ["2019", "2020"],
    durationSec: 60,
    ticketPoints: 0,
    winnersCount: 1,
    prizePoints: 300,
    correctIndex: 0,
    ...over,
  });
}

function withSave(g: IGame) {
  (g as unknown as Row).save = vi.fn(async () => {});
  return g;
}

beforeEach(() => {
  state.games.length = 0;
  state.entries.length = 0;
  state.awards.length = 0;
  state.balances.clear();
  state.deleted.length = 0;
});

describe("prizes come from the host", () => {
  it("takes the prize from the host when the game opens", async () => {
    const host = oid();
    state.balances.set(String(host), 1000);
    const g = await open({}, host);
    expect(g.prizeHeld).toBe(true);
    expect(state.awards).toEqual([{ userId: String(host), delta: -300, reason: "prize_escrow" }]);
    expect(state.balances.get(String(host))).toBe(700);
  });

  it("doesn't open the game when the host can't cover the prize", async () => {
    const host = oid();
    state.balances.set(String(host), 100);
    await expect(open({}, host)).rejects.toThrow("Not enough points");
    expect(state.games).toHaveLength(0);
    expect(state.balances.get(String(host))).toBe(100);
  });

  it("never holds a prize for a prediction", async () => {
    const host = oid();
    const g = await open({ type: "prediction", correctIndex: null }, host);
    expect(g.prizePoints).toBe(0);
    expect(state.awards).toEqual([]);
  });

  it("splits a quiz prize among the right answers and returns the rounding", async () => {
    const host = oid();
    state.balances.set(String(host), 1000);
    const g = withSave(await open({ prizePoints: 100 }, host));
    const [a, b, c] = [oid(), oid(), oid()];
    state.entries.push({ gameId: g._id, userId: a, outcome: "a" }, { gameId: g._id, userId: b, outcome: "a" }, { gameId: g._id, userId: c, outcome: "a" });
    state.entries.push({ gameId: g._id, userId: oid(), outcome: "b" });

    await settleGame(g, null);

    const paid = state.awards.filter((x) => x.reason === "quiz_win");
    expect(paid.map((x) => x.delta)).toEqual([33, 33, 33]);
    expect(state.awards.at(-1)).toEqual({ userId: String(host), delta: 1, reason: "prize_refund" });
    // Nothing made out of nothing: the host is down exactly what was won.
    expect(state.balances.get(String(host))).toBe(1000 - 99);
  });

  it("gives the whole prize back when nobody gets the quiz right", async () => {
    const host = oid();
    state.balances.set(String(host), 500);
    const g = withSave(await open({}, host));
    state.entries.push({ gameId: g._id, userId: oid(), outcome: "b" });
    await settleGame(g, null);
    expect(state.balances.get(String(host))).toBe(500);
  });

  it("gives a raffle prize back when nobody entered", async () => {
    const host = oid();
    state.balances.set(String(host), 500);
    const g = withSave(await open({ type: "raffle", outcomes: [], correctIndex: null, prizePoints: 200 }, host));
    await settleGame(g, null);
    expect(state.balances.get(String(host))).toBe(500);
  });

  it("gives the prize back when the game is called off", async () => {
    const host = oid();
    state.balances.set(String(host), 500);
    const g = withSave(await open({}, host));
    await cancelGame(g);
    expect(state.balances.get(String(host))).toBe(500);
  });

  it("pays a prize once when the host's Cancel races the quiz's own close", async () => {
    const host = oid();
    state.balances.set(String(host), 500);
    const g = withSave(await open({}, host));
    const winner = oid();
    state.entries.push({ gameId: g._id, userId: winner, outcome: "a" });
    const results = await Promise.allSettled([settleGame(g, null), cancelGame(g)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    // Either the winner has the prize or the host has it back — never both.
    const total = (state.balances.get(String(host)) ?? 0) + (state.balances.get(String(winner)) ?? 0);
    expect(total).toBe(500);
  });

  it("returns nothing for a game opened before prizes were held", async () => {
    const host = oid();
    const g = withSave(await open({ prizePoints: 0 }, host));
    Object.assign(g, { prizePoints: 300, prizeHeld: false });
    await cancelGame(g);
    expect(state.awards).toEqual([]);
  });
});
