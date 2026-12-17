import {
  AccessToken,
  IngressClient,
  IngressInput,
  RoomServiceClient,
  WebhookReceiver,
  type TrackSource,
} from "livekit-server-sdk";
import mongoose from "mongoose";
import { config } from "./config.js";
import { publishFeed } from "./control-feed.js";
import { ApiError } from "./errors.js";
import { Stream, User, type IUser } from "./models.js";

const livekitHost = config.LIVEKIT_URL.replace(/^wss:/, "https:").replace(
  /^ws:/,
  "http:",
);

export const roomService = new RoomServiceClient(
  livekitHost,
  config.LIVEKIT_API_KEY,
  config.LIVEKIT_API_SECRET,
);

export const ingressClient = new IngressClient(
  livekitHost,
  config.LIVEKIT_API_KEY,
  config.LIVEKIT_API_SECRET,
);

/**
 * RTMP ingress for external encoders (OBS, vMix, Streamlabs, ffmpeg):
 * LiveKit hands back a server URL + stream key the broadcaster pastes into
 * their encoder; the ingress then joins the room as a publishing
 * participant, so viewer counting and the rest of the pipeline see it like
 * any publisher.
 *
 * One ingress per ACCOUNT, not per stream. It is minted the first time the
 * streamer needs it and then re-pointed at each new room with
 * updateIngress, so the key set in OBS once keeps working for every
 * broadcast — and an encoder that drops mid-stream reconnects on the same
 * key into the same room. Between broadcasts it points at a standby room
 * nobody watches, so a stray push goes nowhere.
 */

export interface UserIngress {
  ingressId: string;
  url: string;
  streamKey: string;
  createdAt: Date;
}

const standbyRoom = (userId: string) => `standby-${userId}`;
const encoderIdentity = (userId: string) => `obs-${userId}`;

/** RTMP for any encoder; WHIP for OBS 30+ and others that speak WebRTC out. */
export type IngressProtocol = "rtmp" | "whip";
const ingressField = (protocol: IngressProtocol) => (protocol === "whip" ? "whipIngress" : "obsIngress");

/** LiveKit's answer when a key it was asked about no longer exists. */
function isIngressGone(err: unknown): boolean {
  const e = err as { status?: number; code?: string } | null;
  return e?.status === 404 || e?.code === "not_found";
}

/**
 * LiveKit's answer when the project holds as many ingresses as its plan
 * allows ("total ingress object limit exceeded", 429 resource_exhausted).
 */
function isIngressLimit(err: unknown): boolean {
  const e = err as { status?: number; code?: string; message?: string } | null;
  return (
    e?.status === 429 ||
    e?.code === "resource_exhausted" ||
    /ingress object limit/i.test(e?.message ?? "")
  );
}

/** How many idle keys one reclaim frees, so the next few new streamers don't each pay for a sweep. */
const RECLAIM_BATCH = 5;
/** Keys younger than this are never reclaimed. */
const FRESH_KEY_MS = 24 * 60 * 60 * 1000;

/**
 * Frees room under the project's ingress cap (December 2026: 104 keys for 88
 * accounts, only 25 of which had ever received a feed, and every new
 * streamer refused). Keys are per account and permanent, so the cap fills
 * with keys minted for people who looked at the OBS option once and never
 * streamed. This deletes the idlest Xstream keys: never fed first, then the
 * longest since their last feed. Never the caller's own, never one that is
 * receiving, never one pointed at a stream that is live (an encoder that
 * dropped may be about to reconnect). The owner's record is cleared, so
 * their next visit mints a fresh key. Returns how many were freed.
 */
async function reclaimIdleIngresses(exceptUserId: string): Promise<number> {
  const all = await ingressClient.listIngress({});
  const candidates = all
    .filter((i) => i.name?.startsWith("obs-") && i.name !== encoderIdentity(exceptUserId))
    .filter((i) => {
      const status = i.state?.status ?? 0;
      return status === 0 || status === 3 || status === 4; // inactive, error, complete
    })
    .map((i) => ({
      ingress: i,
      userId: i.name.slice("obs-".length),
      lastFed: Number(i.state?.endedAt ?? 0) || Number(i.state?.startedAt ?? 0),
    }))
    .filter((c) => mongoose.isValidObjectId(c.userId))
    .sort((a, b) => a.lastFed - b.lastFed);

  let freed = 0;
  for (const c of candidates) {
    if (freed >= RECLAIM_BATCH) break;
    // A key minted in the last day may be in someone's OBS setup right now.
    const owner = await User.findById(c.userId, { obsIngress: 1, whipIngress: 1 }).lean();
    const record = [owner?.obsIngress, owner?.whipIngress].find((r) => r?.ingressId === c.ingress.ingressId);
    if (record && Date.now() - new Date(record.createdAt).getTime() < FRESH_KEY_MS) continue;
    const room = c.ingress.roomName ?? "";
    if (room && !room.startsWith("standby-") && (await Stream.exists({ livekitRoomName: room, isLive: true }))) {
      continue;
    }
    try {
      await ingressClient.deleteIngress(c.ingress.ingressId);
    } catch (err) {
      if (!isIngressGone(err)) continue;
    }
    // Only the record that still names this key, so a key minted meanwhile survives.
    await User.updateOne({ _id: c.userId, "obsIngress.ingressId": c.ingress.ingressId }, { $unset: { obsIngress: 1 } });
    await User.updateOne({ _id: c.userId, "whipIngress.ingressId": c.ingress.ingressId }, { $unset: { whipIngress: 1 } });
    freed += 1;
  }
  return freed;
}

/**
 * Mints a key; when the project is at its cap, frees the idlest keys and
 * tries once more. Still full: a clear 503 instead of LiveKit's raw error.
 */
async function mintIngress(
  userId: string,
  displayName: string,
  roomName: string,
  protocol: IngressProtocol = "rtmp",
): Promise<UserIngress> {
  try {
    return await createIngressFor(userId, displayName, roomName, protocol);
  } catch (err) {
    if (!isIngressLimit(err)) throw err;
    const freed = await reclaimIdleIngresses(userId);
    console.warn(`[ingress] project at its ingress cap; freed ${freed} idle key(s)`);
    if (freed > 0) {
      try {
        return await createIngressFor(userId, displayName, roomName, protocol);
      } catch (retryErr) {
        if (!isIngressLimit(retryErr)) throw retryErr;
      }
    }
    throw new ApiError(
      503,
      "Encoder keys are all taken right now. Try again in a few minutes, or go live from the browser.",
      "INGRESS_LIMIT",
    );
  }
}

async function createIngressFor(
  userId: string,
  displayName: string,
  roomName: string,
  protocol: IngressProtocol,
): Promise<UserIngress> {
  // WHIP goes straight through, untranscoded — LiveKit's default for WHIP,
  // made explicit: it's free, and the qualities viewers get are the ones the
  // encoder sends (OBS 32.1+ sends several; older OBS sends one).
  const ingress = await ingressClient.createIngress(protocol === "whip" ? IngressInput.WHIP_INPUT : IngressInput.RTMP_INPUT, {
    name: encoderIdentity(userId),
    roomName,
    participantIdentity: encoderIdentity(userId),
    participantName: displayName,
    ...(protocol === "whip" ? { enableTranscoding: false } : {}),
  });
  return {
    ingressId: ingress.ingressId,
    url: ingress.url ?? "",
    streamKey: ingress.streamKey ?? "",
    createdAt: new Date(),
  };
}

/**
 * The account's ingress, pointed at `roomName` (or its standby room). Mints
 * one if the account has none yet, or if LiveKit no longer knows the one on
 * record; persists whatever it ends up with on the user.
 */
export async function ensureUserIngress(
  user: IUser,
  roomName?: string,
  protocol: IngressProtocol = "rtmp",
): Promise<UserIngress> {
  const userId = user._id.toString();
  const target = roomName ?? standbyRoom(userId);
  const field = ingressField(protocol);
  const current = user[field];
  if (current?.ingressId) {
    try {
      await ingressClient.updateIngress(current.ingressId, {
        name: encoderIdentity(userId),
        roomName: target,
        participantIdentity: encoderIdentity(userId),
        participantName: user.displayName,
      });
      return current;
    } catch (err) {
      // Only a key LiveKit no longer has is replaced (server reset, manual
      // delete, or reclaimed as idle). Any other failure is passed on:
      // minting over it changed the streamer's key behind their back and
      // left the old one counting against the project's cap.
      if (!isIngressGone(err)) throw err;
    }
  }
  const fresh = await mintIngress(userId, user.displayName, target, protocol);
  user[field] = fresh;
  await user.save();
  return fresh;
}

/** A new key for the account — the old one stops working immediately. */
export async function rotateUserIngress(user: IUser, protocol: IngressProtocol = "rtmp"): Promise<UserIngress> {
  const field = ingressField(protocol);
  const current = user[field];
  if (current?.ingressId) await deleteIngress(current.ingressId);
  user[field] = undefined;
  return ensureUserIngress(user, undefined, protocol);
}

/** LiveKit's ingress status, in the studio's words (ENDPOINT_COMPLETE reads as not sending). */
const INGRESS_STATUS = ["inactive", "buffering", "publishing", "error", "inactive"] as const;

/**
 * What an encoder is sending right now, as LiveKit's ingress sees it: its
 * status, and the input's bitrate, size and frame rate. Null when LiveKit
 * doesn't know the ingress.
 */
export async function ingressReading(ingressId: string, protocol: IngressProtocol) {
  const [info] = await ingressClient.listIngress({ ingressId });
  if (!info) return null;
  const state = info.state;
  const video = state?.video && state.video.width > 0 ? state.video : null;
  const audio = state?.audio && state.audio.averageBitrate > 0 ? state.audio : null;
  return {
    at: Date.now(),
    protocol,
    status: INGRESS_STATUS[state?.status ?? 0] ?? "inactive",
    error: state?.error ?? "",
    video: video
      ? { codec: video.mimeType, kbps: Math.round(video.averageBitrate / 1000), width: video.width, height: video.height, fps: Math.round(video.framerate) }
      : null,
    audio: audio ? { codec: audio.mimeType, kbps: Math.round(audio.averageBitrate / 1000) } : null,
  };
}

/** Best-effort ingress teardown — only for rotation now; streams never delete theirs. */
export async function deleteIngress(ingressId: string) {
  try {
    await ingressClient.deleteIngress(ingressId);
  } catch {
    // Already gone, or LiveKit unreachable — nothing left to do.
  }
}

export const webhookReceiver = new WebhookReceiver(
  config.LIVEKIT_API_KEY,
  config.LIVEKIT_API_SECRET,
);

export async function createToken(
  roomName: string,
  participantIdentity: string,
  participantName: string,
  options: {
    canPublish?: boolean;
    canSubscribe?: boolean;
    canPublishData?: boolean;
    roomCreate?: boolean;
    /** Invisible to the room's other participants (a producer's console). */
    hidden?: boolean;
    /**
     * Only these kinds of track may be published (a phone cam: the camera,
     * never a mic). LiveKit enforces it on the token, so a client can't
     * publish more by asking.
     */
    canPublishSources?: PublishSource[];
    /** How long the token admits a join (a practice preview's is short). Six hours otherwise. */
    ttl?: string;
  } = {},
) {
  const {
    canPublish = false,
    canSubscribe = true,
    canPublishData = true,
    roomCreate = false,
    hidden = false,
    canPublishSources,
    ttl = "6h",
  } = options;

  const token = new AccessToken(
    config.LIVEKIT_API_KEY,
    config.LIVEKIT_API_SECRET,
    {
      identity: participantIdentity,
      name: participantName,
      ttl,
    },
  );

  token.addGrant({
    room: roomName,
    roomJoin: true,
    roomCreate,
    canPublish,
    canSubscribe,
    canPublishData,
    ...(hidden ? { hidden: true } : {}),
    ...(canPublishSources ? { canPublishSources: canPublishSources.map((s) => TRACK_SOURCES[s]) } : {}),
  });

  return token.toJwt();
}

/** The kinds of track a token can be limited to, in LiveKit's words. */
export type PublishSource = "camera" | "microphone" | "screen_share" | "screen_share_audio";
// The protocol's TrackSource enum by value (CAMERA = 1 … SCREEN_SHARE_AUDIO
// = 4), typed but not imported at runtime: tests that mock the SDK don't
// carry the enum.
const TRACK_SOURCES: Record<PublishSource, TrackSource> = {
  camera: 1 as TrackSource,
  microphone: 2 as TrackSource,
  screen_share: 3 as TrackSource,
  screen_share_audio: 4 as TrackSource,
};

/**
 * Flip a connected participant's publish rights at runtime — the mechanism
 * behind stage guests. Viewers join with canPublish: false tokens; when the
 * host approves a join request the API upgrades the *participant* (not the
 * token), and LiveKit pushes the new grant to their client. Revoking works
 * the same way, and LiveKit unpublishes the participant's tracks itself when
 * publish permission is withdrawn.
 *
 * Permissions are applied atomically server-side, so every grant we want the
 * participant to keep must be restated here — sending only { canPublish }
 * would strip canSubscribe and mute their player.
 */
export async function setParticipantPublishPermission(
  roomName: string,
  identity: string,
  canPublish: boolean,
) {
  await roomService.updateParticipant(roomName, identity, {
    permission: {
      canPublish,
      canSubscribe: true,
      // A guest's camera and mic, never room events — those are the API's.
      canPublishData: false,
    },
  });
}

export async function isBroadcasterConnected(
  roomName: string,
  broadcasterIdentity: string,
) {
  try {
    const participants = await roomService.listParticipants(roomName);
    // A stream is "fed" if either the browser publisher or the RTMP
    // encoder (obs-<id>) is in the room.
    return participants.some(
      (participant) =>
        participant.identity === broadcasterIdentity ||
        participant.identity === `obs-${broadcasterIdentity}`,
    );
  } catch {
    return false;
  }
}

/**
 * Whether this exact identity has a session in the room right now. A host
 * who rejoined — or took the stream over from another device — can be back
 * in before the old session's leave webhook arrives; that leave is not a
 * drop. Errs towards "no", which only means the hold starts a beat early.
 */
export async function isIdentityInRoom(roomName: string, identity: string) {
  try {
    const participants = await roomService.listParticipants(roomName);
    return participants.some((participant) => participant.identity === identity);
  } catch {
    return false;
  }
}

/**
 * The room's metadata carries the live scene, so a viewer joining mid-stream
 * draws the host's layout from their first frame (the data event only
 * reaches whoever is already in). Best-effort, like sendRoomData.
 */
export async function setRoomScene(roomName: string, scene: unknown) {
  try {
    await roomService.updateRoomMetadata(roomName, JSON.stringify({ scene }));
  } catch (error) {
    const msg = String((error as Error)?.message ?? error);
    if (!/not.?found|does not exist/i.test(msg)) {
      console.error(`LiveKit updateRoomMetadata ${roomName} failed:`, msg);
    }
  }
}

/**
 * Server-side fan-out into a live room's data channel.
 *
 * Chat, tips and likes used to reach other viewers only via the *sender's*
 * client republishing over WebRTC — which silently delivered nothing when
 * the sender held a token without canPublishData (guests, cross-platform
 * viewers whose auth didn't resolve), and delivered nowhere at all for
 * server-initiated events like a wallet-charged gift. The API is the one
 * party that always has publish rights and already knows the room, so it is
 * the fan-out. Best-effort: chat must not fail because a data packet did.
 */
/**
 * Fan-out to some of the room only — held chat lines go to the host and
 * moderators, never to the viewers they're held from. Best-effort, like
 * sendRoomData.
 */
export async function sendRoomDataTo(
  roomName: string,
  identities: string[],
  payload: Record<string, unknown>,
) {
  if (!roomName || identities.length === 0) return;
  // The control feed hears every room payload first — and never stops a send.
  try {
    publishFeed(roomName, payload);
  } catch {
    // Its trouble is its own.
  }
  try {
    await roomService.sendData(
      roomName,
      new TextEncoder().encode(JSON.stringify(payload)),
      0, // DataPacket_Kind.RELIABLE
      { destinationIdentities: identities },
    );
  } catch (error) {
    const msg = String((error as Error)?.message ?? error);
    if (!/not.?found|does not exist/i.test(msg)) {
      console.error(`LiveKit sendData (targeted) ${roomName} failed:`, msg);
    }
  }
}

/** Close a room, disconnecting everyone in it — a takedown. Best-effort. */
export async function closeRoom(roomName: string) {
  if (!roomName) return;
  try {
    await roomService.deleteRoom(roomName);
  } catch (error) {
    const msg = String((error as Error)?.message ?? error);
    if (!/not.?found|does not exist/i.test(msg)) {
      console.error(`LiveKit deleteRoom ${roomName} failed:`, msg);
    }
  }
}

export async function sendRoomData(
  roomName: string,
  payload: Record<string, unknown>,
) {
  // The control feed hears every room payload first — and never stops a send.
  try {
    publishFeed(roomName, payload);
  } catch {
    // Its trouble is its own.
  }
  try {
    await roomService.sendData(
      roomName,
      new TextEncoder().encode(JSON.stringify(payload)),
      0, // DataPacket_Kind.RELIABLE
    );
  } catch (error) {
    const msg = String((error as Error)?.message ?? error);
    if (!/not.?found|does not exist/i.test(msg)) {
      console.error(`LiveKit sendData ${roomName} failed:`, msg);
    }
  }
}
