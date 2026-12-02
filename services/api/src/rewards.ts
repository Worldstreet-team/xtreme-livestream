import mongoose from "mongoose";
import { Payout, User, type IBattle, type IPayout, type PayoutKind } from "./models.js";
import { awardPoints, InsufficientPointsError } from "./points.js";
import { creditWallet, isTreasuryConfigured } from "./wallet.js";

/**
 * Rewards that become money: points redeemed to the wallet, and battle
 * bonuses. Every payout is a row first and a wallet call second, so nothing
 * can be paid twice and nothing can be lost between the two. When the
 * treasury isn't configured the rows wait, and the sweep pays them the
 * moment it is.
 */

/**
 * 5,000 points = $1, so the first $5 takes an active viewer weeks, not days
 * (owner, 2026-12-02: was 1,000 = $1 and viewers reached $5 in about two
 * weeks). Payouts already made keep the dollars they were made for.
 */
export const POINTS_PER_USD = 5000;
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
const RETRYABLE = new Set(["NOT_CONFIGURED", "UNREACHABLE", "INSUFFICIENT_BALANCE", "UNKNOWN"]);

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

/** Try the wallet for one payout row; records the outcome either way. */
export async function attemptPayout(payout: IPayout) {
  const user = await User.findById(payout.userId).select("authUserId username").lean();
  if (!user?.authUserId) {
    payout.status = "failed";
    payout.lastError = "user has no auth id";
    await payout.save();
    await returnPoints(payout);
    return payout;
  }
  payout.attempts += 1;
  const result = await creditWallet({
    recipientClerkUserId: user.authUserId,
    amountUsdMinor: payout.usdMinor,
    description:
      payout.kind === "points_redemption"
        ? `Xtreme points redemption (${payout.points} pts)`
        : payout.kind === "request"
          ? "Xtreme paid request"
          : payout.kind === "sponsor"
            ? "Xtreme sponsorship"
            : "Xtreme battle bonus",
    idempotencyKey: `livestream:payout:${String(payout._id)}`,
    metadata: { payoutId: String(payout._id), kind: payout.kind, username: user.username },
  });
  if (result.ok) {
    payout.status = "paid";
    payout.walletChargeId = result.data.charge?.id ?? "";
    payout.paidAt = new Date();
    payout.lastError = "";
  } else {
    // Worth waiting out: stays pending for the sweep. Anything else the
    // wallet refuses outright is a hard failure, and the points go back.
    payout.status = RETRYABLE.has(result.code) ? "pending" : "failed";
    payout.lastError = `${result.code}: ${result.message}`;
  }
  await payout.save();
  if (payout.status === "failed") await returnPoints(payout);
  return payout;
}

export async function createPayout(userId: mongoose.Types.ObjectId, kind: PayoutKind, usdMinor: number, points: number, refId: mongoose.Types.ObjectId | null) {
  const payout = await Payout.create({ userId, kind, usdMinor, points, refId, status: "pending" });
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
  const payout = await createPayout(user._id, "points_redemption", usdMinor, points, null);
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

/** Every five minutes: pay whatever is still pending, once the treasury is there. */
export function startPayoutSweep() {
  const tick = async () => {
    if (!isTreasuryConfigured()) return;
    const pending = await Payout.find({ status: "pending", attempts: { $lt: 20 } }).sort({ createdAt: 1 }).limit(50);
    for (const p of pending) {
      await attemptPayout(p).catch((e) => console.error("payout retry failed:", e));
    }
  };
  setInterval(() => void tick().catch((e) => console.error("payout sweep failed:", e)), 5 * 60_000);
}
