// Env MUST load before @clerk/fastify evaluates — see env.ts.
import "./env.js";
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./database.js";
import { startSocialsRelaySweep } from "./socials-relay.js";
import { startVelocitySweep } from "./velocity.js";
import { startBattleSweep } from "./battles.js";
import { startCallSweep } from "./calls.js";
import { startGuestReconcile } from "./routes/webhooks.js";
import { startDropSweep, startGameSweep } from "./games.js";
import { startMarketAlertSweep } from "./market-alerts.js";
import { startWatchDrip } from "./points.js";
import { convertBalancesToNewRate, startPayoutSweep } from "./rewards.js";
import { startRequestSweep } from "./requests.js";
import { startSponsorSweep } from "./sponsors.js";

const app = await buildApp();
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;

  app.log.info({ signal }, "Shutting down");

  const forceExit = setTimeout(() => {
    app.log.error("Graceful shutdown timed out");
    process.exit(1);
  }, 15_000);
  forceExit.unref();

  try {
    await app.close();
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, "Shutdown failed");
    process.exit(1);
  }
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));

try {
  await connectDatabase();
  await app.listen({ host: config.HOST, port: config.PORT });
  startSocialsRelaySweep();
  startVelocitySweep();
  startBattleSweep();
  startRequestSweep();
  startSponsorSweep();
  startGameSweep();
  startMarketAlertSweep();
  startCallSweep();
  startGuestReconcile();
  startDropSweep();
  startPayoutSweep();
  startWatchDrip();
  // Once: balances from before 5,000 pts = $1 keep their dollar value.
  void convertBalancesToNewRate().catch((e) => app.log.error({ err: e }, "points rate conversion failed"));
} catch (error) {
  app.log.fatal({ err: error }, "API failed to start");
  await disconnectDatabase();
  process.exit(1);
}
