import mongoose from "mongoose";
import { Payout, PointsLedger, User, type IBattle, type IPayout, type PayoutKind } from "./models.js";
import { awardPoints, InsufficientPointsError } from "./points.js";
import { config } from "./config.js";
import { creditFromPlatform, creditWallet, isTreasuryConfigured, isWalletConfigured } from "./wallet.js";

/**
 * Rewards that become money: points redeemed to the wallet, battle bonuses
 * and sponsor pay. Every payout is a row first and a wallet call second, so
 * nothing can be paid twice and nothing can be lost between the two.
 *
 * Since 2026-12-07 (Wisdom: "just update their WorldStreet balance") these
 * are platform credits straight into the user's WorldStreet Dollar balance,
 * with no treasury. Only paid requests still go through the treasury,
 * because the viewer's money is already sitting there. A platform credit is
 * new money, so three guards stand in front of it:
 *  - accounts under review (User.payoutReview) and cash-outs from before the
 *    new rules wait as "held" for an admin (Admin → Payouts);
 *  - one daily ceiling across everyone (PAYOUT_DAILY_LIMIT_USD); past it,
 *    payouts wait for the next day;
 *  - the per-person rules in redeemPoints (minimum, daily cap, account age).
 */

/**
 * 5,000 points = $1, so the first $5 takes an active viewer weeks, not days
 * (owner, 2026-12-02: was 1,000 = $1 and viewers reached $5 in about two
 * weeks). Payouts already made keep the dollars they were made for.
 */
export const POINTS_PER_USD = 5000;
/** The rate before 2026-12-02. */
export const OLD_POINTS_PER_USD = 1000;
/** $5. */
export const MIN_REDEEM_POINTS = 25_000;
/** Per user, per rolling day: $20. */
export const DAILY_REDEEM_CAP_POINTS = 100_000;
export const MIN_ACCOUNT_AGE_MS = 7 * 86_400_000;

export class RedeemError extends Error {
  constructor(
    public code: "TOO_FEW" | "NOT_MULTIPLE" | "DAILY_CAP" | "ACCOUNT_TOO_NEW" | "INSUFFICIENT",
    message: string,
  ) {
    super(message);
    this.name = "RedeemError";
  }
}

// Moved to audit.ts so moderation can write the trail without the wallet;
// re-exported here for the modules that already import it from rewards.
export { audit } from "./audit.js";
import { audit } from "./audit.js";

/**
 * The wallet answers that are worth waiting out: not set up yet, not
 * reachable, or the treasury short of money. Those stay pending for the
 * sweep; anything else is a hard failure.
 */
// UNKNOWN is an answer we couldn't read (a proxy's error page, say): the
// charge may have gone through, so it's retried under the same idempotency
// key rather than refunded.
// FORBIDDEN: the wallet hasn't put our branch in PLATFORM_CREDIT_BRANCHES
// yet. Like NOT_CONFIGURED it's setup, not this payout, so it doesn't use
// up an attempt.
const RETRYABLE = new Set(["NOT_CONFIGURED", "UNREACHABLE", "INSUFFICIENT_BALANCE", "UNKNOWN", "FORBIDDEN"]);
const SETUP = new Set(["NOT_CONFIGURED", "FORBIDDEN"]);
/** Answers that might hide a credit that went through: their budget stays spent. */
const MAYBE_PAID = new Set(["UNREACHABLE", "UNKNOWN"]);

/** Cash-outs over this many points under the old rules put an account under review. */
export const LEGACY_REVIEW_POINTS = 50_000;

/**
 * The day's payout budget, across everyone: reserve before the wallet call,
 * give it back if the wallet clearly refused. Atomic, so two payouts racing
 * can't both squeeze under the line. A limit of 0 pauses payouts.
 */
function budgetDay() {
  return new Date().toISOString().slice(0, 10);
}

async function reserveBudget(usdMinor: number): Promise<string | null> {
  const db = mongoose.connection.db;
  const limit = Math.round(config.PAYOUT_DAILY_LIMIT_USD * 100);
  if (!db || usdMinor > limit) return null;
  const budget = db.collection<{ _id: string; usdMinor: number }>("payout_budget");
  const day = budgetDay();
  await budget.updateOne({ _id: day }, { $setOnInsert: { usdMinor: 0 } }, { upsert: true }).catch(() => {});
  const taken = await budget.updateOne({ _id: day, usdMinor: { $lte: limit - usdMinor } }, { $inc: { usdMinor } });
  return taken.modifiedCount === 1 ? day : null;
}

async function releaseBudget(day: string, usdMinor: number) {
  await mongoose.connection.db?.collection<{ _id: string; usdMinor: number }>("payout_budget").updateOne({ _id: day }, { $inc: { usdMinor: -usdMinor } });
}

/**
 * A cash-out that failed for good gives its points back, so a refusal
 * never costs the viewer anything. Only ever called on the move to failed.
 */
async function returnPoints(payout: IPayout) {
  if (payout.kind !== "points_redemption" || payout.points <= 0) return;
  // Claim the return first: two attempts racing to "failed" return once.
  const claimed = await Payout.updateOne({ _id: payout._id, pointsReturnedAt: null }, { $set: { pointsReturnedAt: new Date() } });
  if (claimed.modifiedCount !== 1) return;
  try {
    await awardPoints(payout.userId, payout.points, "redeem_refund", payout._id as mongoose.Types.ObjectId);
    await audit(payout.userId, "points.redeem_refund", "payout", payout._id as mongoose.Types.ObjectId, { points: payout.points, error: payout.lastError });
  } catch (error) {
    console.error("could not return points for payout", String(payout._id), error);
  }
}

const DESCRIPTION: Record<PayoutKind, string> = {
  points_redemption: "Xtream points cash-out",
  request: "Xtream paid request",
  sponsor: "Xtream sponsorship",
  battle_bonus: "Xtream battle bonus",
};

/**
 * Try the wallet for one payout row; records the outcome either way. Only
 * a pending row is ever tried: held, paid and failed rows are left alone.
 */
export async function attemptPayout(payout: IPayout) {
  if (payout.status !== "pending") return payout;
  const user = await User.findById(payout.userId).select("authUserId username").lean();
  if (!user?.authUserId) {
    payout.status = "failed";
    payout.lastError = "user has no auth id";
    await payout.save();
    await returnPoints(payout);
    return payout;
  }

  // Paid requests: the viewer's money is in the treasury, so it's paid from there.
  const viaTreasury = payout.kind === "request";
  let day: string | null = null;
  if (!viaTreasury) {
    if (!isWalletConfigured()) {
      payout.lastError = "NOT_CONFIGURED: the wallet service isn't set up";
      await payout.save();
      return payout;
    }
    day = await reserveBudget(payout.usdMinor);
    if (!day) {
      // Not a failure and not an attempt: it goes out when there's room.
      payout.lastError = "DAILY_LIMIT: today's payout limit is reached; this goes out next";
      await payout.save();
      return payout;
    }
  }

  payout.attempts += 1;
  const description = payout.kind === "points_redemption" ? `${DESCRIPTION.points_redemption} (${payout.points} pts)` : DESCRIPTION[payout.kind];
  const metadata = { payoutId: String(payout._id), kind: payout.kind, username: user.username };
  const result = viaTreasury
    ? await creditWallet({
        recipientClerkUserId: user.authUserId,
        amountUsdMinor: payout.usdMinor,
        description,
        idempotencyKey: `livestream:payout:${String(payout._id)}`,
        metadata,
      })
    : await creditFromPlatform({
        recipientClerkUserId: user.authUserId,
        amountUsdMinor: payout.usdMinor,
        reference: `livestream-payout-${String(payout._id)}`,
        description,
        metadata,
      });

  if (result.ok) {
    payout.status = "paid";
    payout.walletChargeId = "charge" in result.data ? (result.data.charge?.id ?? "") : result.data.reference;
    payout.paidAt = new Date();
    payout.lastError = "";
  } else {
    if (day && !MAYBE_PAID.has(result.code)) await releaseBudget(day, payout.usdMinor);
    if (SETUP.has(result.code)) payout.attempts -= 1;
    // Worth waiting out: stays pending for the sweep. Anything else the
    // wallet refuses outright is a hard failure, and the points go back.
    payout.status = RETRYABLE.has(result.code) ? "pending" : "failed";
    payout.lastError = `${result.code}: ${result.message}`;
  }
  await payout.save();
  if (payout.status === "failed") await returnPoints(payout);
  return payout;
}

export async function createPayout(
  userId: mongoose.Types.ObjectId,
  kind: PayoutKind,
  usdMinor: number,
  points: number,
  refId: mongoose.Types.ObjectId | null,
  hold?: string,
) {
  const payout = await Payout.create({ userId, kind, usdMinor, points, refId, status: hold ? "held" : "pending", heldReason: hold ?? "" });
  return attemptPayout(payout);
}

/**
 * Turn points into wallet money. Rules: whole thousands, at least the
 * minimum, within the daily cap, account at least a week old. The points
 * leave the balance first (atomically), then the payout row is created and
 * the wallet tried.
 */
export async function redeemPoints(user: { _id: mongoose.Types.ObjectId; createdAt?: Date }, points: number) {
  if (points < MIN_REDEEM_POINTS) throw new RedeemError("TOO_FEW", `Redeem at least ${MIN_REDEEM_POINTS} points`);
  if (points % POINTS_PER_USD !== 0) throw new RedeemError("NOT_MULTIPLE", `Redeem in multiples of ${POINTS_PER_USD} points`);
  if (user.createdAt && Date.now() - user.createdAt.getTime() < MIN_ACCOUNT_AGE_MS) {
    throw new RedeemError("ACCOUNT_TOO_NEW", "Accounts can redeem after their first week");
  }
  const since = new Date(Date.now() - 86_400_000);
  const today = await Payout.aggregate<{ _id: null; points: number }>([
    { $match: { userId: user._id, kind: "points_redemption", status: { $ne: "failed" }, createdAt: { $gte: since } } },
    { $group: { _id: null, points: { $sum: "$points" } } },
  ]);
  if ((today[0]?.points ?? 0) + points > DAILY_REDEEM_CAP_POINTS) {
    throw new RedeemError("DAILY_CAP", `Up to ${DAILY_REDEEM_CAP_POINTS} points a day`);
  }

  try {
    await awardPoints(user._id, -points, "redeem");
  } catch (error) {
    if (error instanceof InsufficientPointsError) throw new RedeemError("INSUFFICIENT", "Not enough points");
    throw error;
  }
  const usdMinor = Math.floor((points / POINTS_PER_USD) * 100);
  // Read fresh: an admin may have put the account under review a moment ago.
  const fresh = await User.findById(user._id).select("payoutReview").lean();
  const hold = fresh?.payoutReview ? "This account's cash-outs are checked by an admin first" : undefined;
  const payout = await createPayout(user._id, "points_redemption", usdMinor, points, null, hold);
  await audit(user._id, "points.redeem", "payout", payout._id as mongoose.Types.ObjectId, { points, usdMinor, status: payout.status });
  return payout;
}

/** The winner's bonus, as a payout row plus the wallet attempt. */
export async function payBattleBonus(
  battle: IBattle,
  /** Who gets what — a 2v2's winning pair splits it (battles.ts, bonusShares). The winner alone by default. */
  shares?: Array<{ userId: mongoose.Types.ObjectId; usdMinor: number }>,
) {
  if (!battle.winnerId || battle.bonusUsdMinor <= 0) return [];
  const split = shares ?? [{ userId: battle.winnerId, usdMinor: battle.bonusUsdMinor }];
  const out: IPayout[] = [];
  for (const share of split) {
    if (share.usdMinor <= 0) continue;
    // One payout per person per battle, however often settlement runs.
    const existing = await Payout.findOne({ kind: "battle_bonus", refId: battle._id, userId: share.userId });
    if (existing) {
      out.push(existing);
      continue;
    }
    const payout = await createPayout(share.userId, "battle_bonus", share.usdMinor, 0, battle._id as mongoose.Types.ObjectId);
    await audit(null, "battle.bonus", "battle", battle._id as mongoose.Types.ObjectId, {
      winnerId: String(battle.winnerId),
      userId: String(share.userId),
      usdMinor: share.usdMinor,
      status: payout.status,
    });
    out.push(payout);
  }
  return out;
}

/**
 * The rate change keeps what people already had (owner, 2026-12-02: "leave
 * their balance they've won"): every balance from before the change is
 * multiplied by 5,000 / 1,000, so it's worth the same dollars, and only
 * points earned afterwards go at the new rate. Runs once at boot. Each
 * user is converted in one atomic update guarded by a flag, so a re-run, a
 * second instance or points landing mid-way never converts anyone twice.
 * Accounts made after the change started are never touched. The ledger row
 * doesn't count toward levels (quests.ts).
 */
export const RATE_CONVERSION_ID = "points-rate-1000-to-5000";

export async function convertBalancesToNewRate() {
  const db = mongoose.connection.db;
  if (!db) return 0;
  const marks = db.collection<{ _id: string; startedAt: Date; doneAt: Date | null; users?: number }>("migrations");
  let mark = await marks.findOne({ _id: RATE_CONVERSION_ID });
  if (mark?.doneAt) return 0;
  if (!mark) {
    await marks.insertOne({ _id: RATE_CONVERSION_ID, startedAt: new Date(), doneAt: null }).catch(() => {});
    mark = await marks.findOne({ _id: RATE_CONVERSION_ID });
  }
  const factor = POINTS_PER_USD / OLD_POINTS_PER_USD;
  const startedAt = mark?.startedAt ?? new Date();
  let converted = 0;
  const users = User.find({ pointsBalance: { $gt: 0 }, pointsRateConverted: { $ne: true }, createdAt: { $lt: startedAt } })
    .select("_id")
    .lean()
    .cursor();
  for await (const u of users) {
    const before = await User.findOneAndUpdate(
      { _id: u._id, pointsRateConverted: { $ne: true } },
      [{ $set: { pointsRateConverted: true, pointsBalance: { $multiply: ["$pointsBalance", factor] } } }],
      { new: false, updatePipeline: true },
    )
      .select("pointsBalance")
      .lean();
    if (!before || before.pointsBalance <= 0) continue;
    await PointsLedger.create({
      userId: u._id,
      delta: before.pointsBalance * (factor - 1),
      balanceAfter: before.pointsBalance * factor,
      reason: "rate_conversion",
      refId: null,
    });
    converted += 1;
  }
  await marks.updateOne({ _id: RATE_CONVERSION_ID }, { $set: { doneAt: new Date(), users: converted } });
  console.log(`points rate conversion: ${converted} balances carried over at x${factor}`);
  return converted;
}

/**
 * Admin → Payouts: let a held payout go. It becomes pending and is tried at
 * once (still under the day's limit). `trust` also lifts the account's
 * review, so its next cash-outs go straight through. Only a held row moves,
 * and only once, however often the button is pressed.
 */
export async function approvePayout(payoutId: mongoose.Types.ObjectId, adminId: mongoose.Types.ObjectId, opts: { trust?: boolean } = {}) {
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: "held" },
    { $set: { status: "pending", reviewedBy: adminId, reviewedAt: new Date() } },
    { new: true },
  );
  if (!payout) return null;
  if (opts.trust) await User.updateOne({ _id: payout.userId }, { $set: { payoutReview: false } });
  await audit(adminId, "payout.approve", "payout", payout._id as mongoose.Types.ObjectId, {
    userId: String(payout.userId),
    usdMinor: payout.usdMinor,
    trust: Boolean(opts.trust),
  });
  return attemptPayout(payout);
}

/**
 * Admin → Payouts: refuse a held payout. The points stay gone unless the
 * admin gives them back (earned honestly but not paid, say).
 */
export async function rejectPayout(payoutId: mongoose.Types.ObjectId, adminId: mongoose.Types.ObjectId, opts: { returnPoints?: boolean; note?: string | undefined } = {}) {
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: "held" },
    { $set: { status: "failed", lastError: `REJECTED: ${opts.note?.trim() || "refused by an admin"}`, reviewedBy: adminId, reviewedAt: new Date() } },
    { new: true },
  );
  if (!payout) return null;
  if (opts.returnPoints) await returnPoints(payout);
  await audit(adminId, "payout.reject", "payout", payout._id as mongoose.Types.ObjectId, {
    userId: String(payout.userId),
    usdMinor: payout.usdMinor,
    points: payout.points,
    returnedPoints: Boolean(opts.returnPoints),
  });
  return payout;
}

/**
 * Once, at boot, before any payout goes out by platform credit: cash-outs
 * asked for before the new rules wait for an admin, and so does every
 * account that earned more than LEGACY_REVIEW_POINTS (old points) while
 * drops and quiz prizes were uncapped. Re-runs do nothing.
 */
export const LEGACY_HOLD_ID = "payout-review-legacy";

export async function holdLegacyPayouts() {
  const db = mongoose.connection.db;
  if (!db) return { held: 0, flagged: 0 };
  const marks = db.collection<{ _id: string; startedAt: Date; doneAt: Date | null; held?: number; flagged?: number }>("migrations");
  let mark = await marks.findOne({ _id: LEGACY_HOLD_ID });
  if (mark?.doneAt) return { held: 0, flagged: 0 };
  if (!mark) {
    await marks.insertOne({ _id: LEGACY_HOLD_ID, startedAt: new Date(), doneAt: null }).catch(() => {});
    mark = await marks.findOne({ _id: LEGACY_HOLD_ID });
  }
  const before = mark?.startedAt ?? new Date();

  const held = await Payout.updateMany(
    { kind: "points_redemption", status: "pending", createdAt: { $lt: before } },
    { $set: { status: "held", heldReason: "Asked for before the new rules: check how the points were earned" } },
  );

  const heavy = await PointsLedger.aggregate<{ _id: mongoose.Types.ObjectId }>([
    { $match: { delta: { $gt: 0 }, reason: { $nin: ["rate_conversion", "redeem_refund", "prize_refund"] }, createdAt: { $lt: before } } },
    { $group: { _id: "$userId", earned: { $sum: "$delta" } } },
    { $match: { earned: { $gte: LEGACY_REVIEW_POINTS } } },
  ]);
  const flagged = heavy.length ? await User.updateMany({ _id: { $in: heavy.map((h) => h._id) } }, { $set: { payoutReview: true } }) : { modifiedCount: 0 };

  await marks.updateOne({ _id: LEGACY_HOLD_ID }, { $set: { doneAt: new Date(), held: held.modifiedCount, flagged: flagged.modifiedCount } });
  console.log(`payout review: ${held.modifiedCount} old cash-outs held, ${flagged.modifiedCount} accounts under review`);
  return { held: held.modifiedCount, flagged: flagged.modifiedCount };
}

/** Every five minutes: pay whatever is still pending. Held rows wait for an admin. */
export function startPayoutSweep() {
  const tick = async () => {
    if (!isWalletConfigured()) return;
    // Paid requests need the treasury; the rest go by platform credit.
    const kind = isTreasuryConfigured() ? {} : { kind: { $ne: "request" } };
    const pending = await Payout.find({ status: "pending", attempts: { $lt: 20 }, ...kind }).sort({ createdAt: 1 }).limit(50);
    for (const p of pending) {
      await attemptPayout(p).catch((e) => console.error("payout retry failed:", e));
    }
  };
  setInterval(() => void tick().catch((e) => console.error("payout sweep failed:", e)), 5 * 60_000);
}
