import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { safeErrorCode } from "../lib/requestLogging.js";

/**
 * remoteChannelTick.js — sleep-friendly on-demand polling.
 *
 * POST /api/internal/remote-channel/tick runs one poll+queue cycle
 * (Telegram + Ouj Melk Chat sources, then a queue drain) and disconnects the
 * MTProto client so a serverless host (e.g. Render free) can sleep again.
 *
 * Auth: shared secret via `x-ouj-chat-cron-secret` header, matching
 * REMOTE_CHANNEL_CRON_SECRET. That secret is auto-generated on first boot
 * (see ensureSystemSecrets in lib/secrets.js) and persisted to app_settings,
 * so deploys never require the user to invent one: env var wins when set
 * (and must match the stored value), otherwise the stored value is used.
 * Owners copy it from the admin panel Settings → Secrets section into their
 * external cron job.
 */

function resolveExpectedSecret(getSetting) {
  const envSecret = String(process.env.REMOTE_CHANNEL_CRON_SECRET || "").trim();
  if (envSecret) return envSecret;
  const live =
    typeof getSetting === "function"
      ? String(getSetting("REMOTE_CHANNEL_CRON_SECRET") || "").trim()
      : "";
  return live;
}

function registerRemoteChannelTickRoutes(app, deps) {
  const { remoteChannelManager, getSetting } = deps;

  const tickLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    handler: (_req, res) =>
      res.status(429).json({ error: "Too many requests." }),
  });

  const safeTickStatus = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized.startsWith("error")) return "error";
    return ["polled", "not-configured", "disabled", "skipped"].includes(
      normalized,
    )
      ? normalized
      : null;
  };

  const safeCount = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.round(number)) : null;
  };

  const publicTickSummary = (summary = {}) => ({
    queued: safeCount(summary.queued),
    processed: safeCount(summary.processed),
    pollRounds: safeCount(summary.pollRounds),
    queueBatches: safeCount(summary.queueBatches),
    telegram: safeTickStatus(summary.telegram),
    oujChat: safeTickStatus(summary.oujChat),
    disconnected: Boolean(summary.disconnected),
  });

  app.post(
    "/api/internal/remote-channel/tick",
    tickLimiter,
    async (req, res) => {
      const expected = resolveExpectedSecret(getSetting);
      if (!expected) {
        return res.status(403).json({
          error:
            "Tick endpoint is not configured yet. Restart the server once so it can auto-generate REMOTE_CHANNEL_CRON_SECRET.",
        });
      }
      const provided = String(
        req.headers["x-ouj-chat-cron-secret"] ||
          req.headers["x-cron-secret"] ||
          "",
      );
      if (!provided || provided !== expected) {
        return res.status(401).json({ error: "Unauthorized." });
      }
      if (!remoteChannelManager?.tickOnce) {
        return res
          .status(500)
          .json({ error: "Remote Channel manager unavailable." });
      }
      try {
        const body = req.body || {};
        const options = {};
        // Legacy param — still honored as max poll rounds (see tickOnce).
        if (body.drainBatches !== undefined) options.drainBatches = Number(body.drainBatches);
        if (body.maxPollRounds !== undefined) options.maxPollRounds = Number(body.maxPollRounds);
        if (body.maxQueueBatches !== undefined) options.maxQueueBatches = Number(body.maxQueueBatches);
        const summary = await remoteChannelManager.tickOnce(options);

        const publicSummary = publicTickSummary(summary);
        console.log(JSON.stringify({
          service: "ouj-chat",
          event: "remote_channel.tick_completed",
          ...publicSummary,
        }));
        return res.json({ ok: true, ...publicSummary });
      } catch (error) {
        if (error?.code === "TICK_BUSY") {
          console.warn(JSON.stringify({
            service: "ouj-chat",
            event: "remote_channel.tick_rejected",
            errorCode: "tick_busy",
          }));
          return res
            .status(409)
            .json({ error: "Tick already in progress." });
        }
        console.error(JSON.stringify({
          service: "ouj-chat",
          event: "remote_channel.tick_failed",
          errorCode: safeErrorCode(error, "remote_channel_tick_failed"),
        }));
        return res
          .status(500)
          .json({ error: "Tick failed." });
      }
    },
  );

  // Liveness probe for the cron setup — same secret gate, no polling.
  app.get(
    "/api/internal/remote-channel/tick",
    tickLimiter,
    async (req, res) => {
      const expected = resolveExpectedSecret(getSetting);
      if (!expected) {
        return res.status(403).json({
          error:
            "Tick endpoint is not configured yet. Restart the server once so it can auto-generate REMOTE_CHANNEL_CRON_SECRET.",
        });
      }
      const provided = String(
        req.headers["x-ouj-chat-cron-secret"] ||
          req.headers["x-cron-secret"] ||
          "",
      );
      if (!provided || provided !== expected) {
        return res.status(401).json({ error: "Unauthorized." });
      }
      const health = (await remoteChannelManager?.getHealth?.()) || null;
      return res.json({
        ok: true,
        tickMode: Boolean(health?.tickMode),
        health,
      });
    },
  );
}

export { registerRemoteChannelTickRoutes };
