import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The project's ingress cap (December 2026: every new streamer refused with
 * "total ingress object limit exceeded"). A full project frees its idlest
 * keys and mints again; keys that may be in use are never touched; a
 * passing LiveKit failure no longer swaps a streamer's key.
 */

const id = (c: string) => c.repeat(24);
const DAY = 24 * 60 * 60 * 1000;

const lk = vi.hoisted(() => ({
  full: 0, // how many createIngress calls still fail with the cap
  updateError: null as null | { status: number; code: string },
  list: [] as Array<Record<string, any>>,
  created: [] as string[],
  deleted: [] as string[],
}));

const db = vi.hoisted(() => ({
  users: new Map<string, Record<string, any>>(),
  liveRooms: new Set<string>(),
  unset: [] as Array<{ id: string; field: string }>,
}));

vi.mock("livekit-server-sdk", () => {
  class TwirpError extends Error {
    constructor(message: string, public status: number, public code: string) {
      super(message);
    }
  }
  const IngressInput = { RTMP_INPUT: 0, WHIP_INPUT: 1, URL_INPUT: 2 };
  class IngressClient {
    async createIngress(_input: number, opts: { name: string }) {
      if (lk.full > 0) {
        lk.full -= 1;
        throw new TwirpError("total ingress object limit exceeded, delete an existing ingress first", 429, "resource_exhausted");
      }
      lk.created.push(opts.name);
      return { ingressId: `IN_new${lk.created.length}`, url: "rtmps://x", streamKey: "k" };
    }
    async updateIngress() {
      if (lk.updateError) throw Object.assign(new Error("update failed"), lk.updateError);
    }
    async deleteIngress(ingressId: string) {
      lk.deleted.push(ingressId);
    }
    async listIngress() {
      return lk.list;
    }
  }
  class RoomServiceClient {}
  class WebhookReceiver {}
  class AccessToken {}
  return { IngressClient, IngressInput, RoomServiceClient, WebhookReceiver, AccessToken };
});

vi.mock("../src/models.js", () => ({
  User: {
    findById: (uid: string) => ({ lean: async () => db.users.get(uid) ?? null }),
    updateOne: async (filter: Record<string, any>, update: { $unset: Record<string, 1> }) => {
      const field = Object.keys(update.$unset)[0];
      const u = db.users.get(filter._id);
      if (u?.[field]?.ingressId === filter[`${field}.ingressId`]) db.unset.push({ id: filter._id, field });
    },
  },
  Stream: {
    exists: async (q: { livekitRoomName: string }) => (db.liveRooms.has(q.livekitRoomName) ? { _id: 1 } : null),
  },
}));

const livekit = await import("../src/livekit.js");

function caller() {
  const u: Record<string, any> = { _id: { toString: () => id("c") }, displayName: "New", obsIngress: undefined };
  u.save = async () => u;
  return u as never;
}

/** An Xstream key on LiveKit, and its owner's record. */
function key(owner: string, ingressId: string, opts: { fedAt?: number; room?: string; status?: number; ageMs?: number } = {}) {
  lk.list.push({
    ingressId,
    name: `obs-${owner}`,
    roomName: opts.room ?? `standby-${owner}`,
    state: { status: opts.status ?? 0, startedAt: BigInt(opts.fedAt ?? 0), endedAt: BigInt(opts.fedAt ?? 0) },
  });
  db.users.set(owner, { obsIngress: { ingressId, createdAt: new Date(Date.now() - (opts.ageMs ?? 30 * DAY)) } });
}

beforeEach(() => {
  lk.full = 0;
  lk.updateError = null;
  lk.list = [];
  lk.created = [];
  lk.deleted = [];
  db.users.clear();
  db.liveRooms.clear();
  db.unset = [];
});

describe("ingress cap", () => {
  it("frees never-fed keys first, clears their owners, and mints the new key", async () => {
    key(id("a"), "IN_used", { fedAt: Date.now() - 2 * DAY });
    key(id("b"), "IN_never");
    lk.full = 1;
    const got = await livekit.ensureUserIngress(caller());
    expect(lk.deleted[0]).toBe("IN_never");
    expect(db.unset).toContainEqual({ id: id("b"), field: "obsIngress" });
    expect(lk.created).toEqual([`obs-${id("c")}`]);
    expect(got.ingressId).toBe("IN_new1");
  });

  it("never frees a key that is receiving, pointed at a live stream, made today, or the caller's", async () => {
    key(id("a"), "IN_publishing", { status: 2 });
    key(id("b"), "IN_live_room", { room: "stream-room-1" });
    db.liveRooms.add("stream-room-1");
    key(id("d"), "IN_fresh", { ageMs: 60_000 });
    lk.list.push({ ingressId: "IN_mine", name: `obs-${id("c")}`, roomName: "x", state: { status: 0 } });
    lk.list.push({ ingressId: "IN_other_app", name: "egress-thing", roomName: "x", state: { status: 0 } });
    lk.full = 5;
    await expect(livekit.ensureUserIngress(caller())).rejects.toMatchObject({ statusCode: 503, code: "INGRESS_LIMIT" });
    expect(lk.deleted).toEqual([]);
  });

  it("frees at most a batch of five per sweep", async () => {
    for (const c of "abdefgh") key(id(c), `IN_${c}`);
    lk.full = 1;
    await livekit.ensureUserIngress(caller());
    expect(lk.deleted).toHaveLength(5);
  });

  it("keeps the streamer's key when LiveKit fails for any reason other than the key being gone", async () => {
    const u = caller() as Record<string, any>;
    u.obsIngress = { ingressId: "IN_theirs", url: "rtmps://x", streamKey: "k0", createdAt: new Date() };
    lk.updateError = { status: 503, code: "unavailable" };
    await expect(livekit.ensureUserIngress(u as never)).rejects.toThrow("update failed");
    expect(lk.created).toEqual([]);
    expect(u.obsIngress.ingressId).toBe("IN_theirs");
  });

  it("replaces the streamer's key when LiveKit no longer has it", async () => {
    const u = caller() as Record<string, any>;
    u.obsIngress = { ingressId: "IN_gone", url: "rtmps://x", streamKey: "k0", createdAt: new Date() };
    lk.updateError = { status: 404, code: "not_found" };
    const got = await livekit.ensureUserIngress(u as never);
    expect(got.ingressId).toBe("IN_new1");
  });
});
