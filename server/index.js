import express from "express";
import path from "node:path";
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import compression from "compression";
import rateLimit from "express-rate-limit";
import multer from "multer";
import webpush from "web-push";
import { registerApiRoutes } from "./api/index.js";
import { ensureValidVapidKeys } from "./lib/vapid.js";
import { createSseHub } from "./lib/sse.js";
import { createWebSocketGateway } from "./lib/websocketGateway.js";
import { createPresenceTracker } from "./lib/presenceTracker.js";
import { createCallManager } from "./lib/callManager.js";
import { CALLS_PAUSED } from "../shared/callAvailability.js";
import { createPushService } from "./lib/push.js";
import { createUploadTools } from "./lib/uploads.js";
import { resolveAppOrigins, ensureBucketCors } from "./lib/bucketCors.js";
import { resolveWebhookCallbackUrl } from "./lib/webhookUrl.js";
import { createVideoTranscodeManager } from "./lib/videoTranscode.js";
import { createMessageFileJobs } from "./lib/messageFileJobs.js";
import { createInspector } from "./lib/inspect.js";
import { cleanupMongoTextMessages, backfillMongoTextExpiry } from "./lib/mongoRetention.js";
import { createSessionHelpers } from "./lib/sessions.js";
import { createRedisClient, createRedisSessionStore } from "./lib/redis.js";
import { storageEncryption } from "./lib/storageEncryption.js";
import { createStorageProvider } from "./lib/storage/index.js";
import { migrateLegacyStorageLayout } from "./lib/storageLayoutMigration.js";
import { createMediaQueueManager } from "./lib/mediaQueue.js";
import { createDurableMediaQueueRunner } from "./lib/durableMediaQueue.js";
import { createSupportRuntime } from "./lib/supportRuntime.js";
import { createNativeWebAuthRuntime } from "./lib/nativeWebAuthRuntime.js";
import { createGuestLinkRuntime } from "./lib/guestLinkRuntime.js";
import { createCrmTaskClient } from "./lib/crmTaskClient.js";
import { createWebServiceRequestVerifier } from "./lib/webServiceAuth.js";
import { createRemoteChannelManager } from "./lib/remoteChannels.js";
import { initAutoAddWorker } from "./lib/workers/autoAddWorker.js";
import { ensureLocalWorkerRunning } from "./lib/localWorkerManager.js";
import { buildTimestampSchedule } from "./lib/timeUtils.js";
import { isLoopbackRequest, parseUploadFileMetadata } from "./lib/requestUtils.js";
import { USERNAME_REGEX } from "./lib/validation.js";
import { USER_COLORS, setUserColor } from "./settings/colors.js";
import { readDbConfig, parseEnv } from "./settings/env.js";
import { createPostgresMaintenance } from "./lib/postgresMaintenance.js";
import { dbKnex } from "./db/query.js";
import { mediaJobRepository, messagingDb, mongoRepository } from "./db.js";
import {
  addAllEligibleChatMembers,
  addChatMember,
  getAutoAddPublicChatIds,
  bulkAddMemberToChats,
  adminGetAll,
  adminGetRow,
  adminRun,
  adminSave,
  adminTransaction,
  ensureSavedChatForUser,
  clearChatMemberLeft,
  clearGroupMemberRemoved,
  createChat,
  createMessageFiles,
  createMessage,
  createOrReuseMessage,
  updateCallMessageBody,
  editMessage,
  createSession,
  deleteSession,
  createUser,
  deleteChatById,
  deleteUserById,
  findChatById,
  findDmChat,
  findChatByGroupUsername,
  findChatByInviteToken,
  findMessageIdByClientRequestId,
  findMessageById,
  hideMessageForEveryone,
  hideMessageForUser,
  findUserById,
  findUserByUsername,
  findPlatformIdentityLinkByWebUserId,
  getMessageReadCounts,
  getMessageAuthors,
  getMessageReadByUser,
  getMessages,
  getFirstUnreadMessage,
  recordMessageReads,
  recordPendingPresignedUpload,
  findPendingPresignedUpload,
  removePendingPresignedUploads,
  listPendingPresignedUploads,
  rewriteStorageKeys,
  listMessageFilesByMessageIds,
  markGroupMemberRemoved,
  markChatMemberLeft,
  regenerateGroupInviteToken,
  removeChatMember,
  setMessageExpiresAt,
  setMessageForwardOrigin,
  getSession,
  isMember,
  isGroupMemberRemoved,
  listChatMembers,
  listChatMembersForChats,
  listChatsForUser,
  listCallHistoryForUser,
  listUsers,
  searchUsers,
  searchPublicGroups,
  searchPublicChannels,
  setChatMuted,
  touchSession,
  updateLastSeen,
  getUserPresence,
  hideChatsForUser,
  markMessagesRead,
  markMessageRead,
  updateUserPassword,
  updateUserProfile,
  updateUserStatus,
  updateGroupChat,
  updateChannelChat,
  unhideChat,
  getChatMemberRole,
  setChatMemberRole,
  upsertPushSubscription,
  deletePushSubscription,
  listPushSubscriptionsByUserIds,
  getTotalUnreadCount,
  listMutedUserIdsForChat,
  claimNextRemoteChannelQueueItem,
  enqueueRemoteChannelQueueItem,
  getRemoteChannelProviderState,
  getRemoteChannelQueueSummary,
  getRemoteChannelSourceByChatId,
  getRemoteChannelSourceById,
  listEnabledRemoteChannelSources,
  markRemoteChannelQueueItemDone,
  markRemoteChannelQueueItemRetry,
  markRemoteChannelQueueItemSkipped,
  releaseStaleRemoteChannelQueueItems,
  setRemoteChannelProviderState,
  skipAllRemoteChannelQueueItems,
  skipCurrentRemoteChannelQueueItem,
  getCurrentRemoteChannelQueueItemId,
  updateRemoteChannelSourceError,
  updateRemoteChannelSourcePaused,
  updateRemoteChannelSourceSeen,
  upsertRemoteChannelSource,
  purgeOldRemoteChannelQueueItems,
  setUserRole,
  isUserAdmin,
  isUserOwner,
  getOwnerUser,
  writeAdminAuditLog,
  readAdminAuditLogs,
  clearAdminAuditLogs,
  getAdminStats,
  adminListUsers,
  adminListChats,
  adminCountUsers,
  adminCountChats,
  adminBanUser,
  adminDeleteUser,
  adminDeleteChat,
  vacuumDatabase,
  reloadDatabase,
  restoreDatabase,
  adminClearAllMessages,
  adminResetDatabase,
  dbGetAllSettings,
  dbSetSetting,
  dbDeleteSetting,
  dbGetSetting,
} from "./db.js";
import { resolveTelegramSecrets } from "./lib/remoteChannelSecrets.js";
import { createMirrorJobRegistry } from "./lib/remoteMirrorJobs.js";
import { dispatchMirrorJob } from "./lib/remoteMirrorDispatch.js";
import {
  buildHttpRequestLog,
  normalizeRequestId,
  safeErrorCode,
  sanitizeStructuredFields,
} from "./lib/requestLogging.js";
import {
  loadSettings,
  getSetting,
  getAllSettings,
  setSetting,
  setSettings,
  resetSetting,
  validateSetting,
  SETTING_DEFS,
} from "./lib/appSettings.js";

process.title = "ouj-chat-server";

const app = express();
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const projectRootDir = path.resolve(serverDir, "..");
dotenv.config({ path: path.join(projectRootDir, ".env"), quiet: true });
dotenv.config({ path: path.join(serverDir, ".env"), quiet: true });

// Load runtime settings from DB (env vars remain as fallback defaults).
// Must run after dotenv and after the DB module (which runs migrations).
await loadSettings(dbGetAllSettings);

// One-time import of the legacy file audit log (logs/admin.log) into the
// DB-backed admin_audit_logs table. Best effort: only runs when the table is
// empty and a legacy file exists, and never crashes boot.
try {
  const existing = await readAdminAuditLogs({ limit: 1, offset: 0 });
  if (Number(existing?.total || 0) === 0) {
    const legacyPath = path.join(projectRootDir, "logs", "admin.log");
    if (fs.existsSync(legacyPath)) {
      const raw = fs.readFileSync(legacyPath, "utf8");
      const lines = raw.split("\n").filter((l) => l.trim());
      // File is oldest-first; insert in order so autoincrement ids stay chronological.
      for (const line of lines) {
        let parsed;
        try { parsed = JSON.parse(line); } catch { continue; }
        if (!parsed?.action) continue;
        try {
          await writeAdminAuditLog({
            ts: parsed.ts ?? null,
            actorUserId: parsed.actorUserId ?? null,
            actorUsername: parsed.actorUsername ?? null,
            action: String(parsed.action || ""),
            targetType: parsed.targetType ?? null,
            targetLabel: parsed.targetLabel ?? null,
            details: parsed.details ?? null,
            status: parsed.status ?? "success",
          });
        } catch { break; }
      }
      if (lines.length > 0) console.log(`[server] Imported ${lines.length} legacy admin audit log entr(ies) from logs/admin.log.`);
    }
  }
} catch {
  // Best effort only — file fallback in admin routes keeps working.
}

const port = process.env.PORT || process.env.SERVER_PORT || 5174;
const appEnv = process.env.APP_ENV || "production";
const isProduction = appEnv === "production";
// For Docker/container deployments, set BIND_ADDRESS=0.0.0.0
// For VPS with firewall, can use localhost (nginx proxies from same machine)
const bindAddress = process.env.BIND_ADDRESS || "localhost";

function writeStructuredLog(entry, severity = "debug") {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    severity,
    ...entry,
  }));
}

function debugLog(event, fields = {}) {
  if (!getSetting("APP_DEBUG")) return;
  writeStructuredLog({
    service: "ouj-chat",
    event: String(event || "app.debug")
      .replace(/[^A-Za-z0-9_.:-]/g, "_")
      .slice(0, 128),
    ...sanitizeStructuredFields(fields),
  });
}

const debugRouteCounts = new Map();

// Always scheduled; the interval body checks the live setting on each tick
// so toggling APP_DEBUG in the admin panel takes effect without a restart.
const debugSummaryTimer = setInterval(() => {
  if (!getSetting("APP_DEBUG")) return;
  const entries = Array.from(debugRouteCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([route, count]) => ({ route, count }));

  debugLog("api:requests-per-minute", { routes: entries });

  debugRouteCounts.clear();
}, 60 * 1000);
if (typeof debugSummaryTimer.unref === "function") debugSummaryTimer.unref();

app.set("trust proxy", 1);

app.use(express.json({ limit: "1mb" }));
app.use(
  compression({
    threshold: 1024,
    filter(req, res) {
      if (req.path === "/api/events") return false;
      const contentType = String(res.getHeader("Content-Type") || "").toLowerCase();
      if (contentType.includes("text/event-stream")) return false;
      return compression.filter(req, res);
    },
  }),
);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  next();
});

// Always registered; each request checks the live setting so toggling
// APP_DEBUG in the admin panel takes effect without a restart.
app.use((req, res, next) => {
  if (!getSetting("APP_DEBUG")) return next();

  const startedAt = Date.now();
  const requestId =
    normalizeRequestId(req.headers["x-request-id"]) || crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  res.on("finish", () => {
    const method = String(req.method || "GET").toUpperCase();
    const endpoint = String(
      req.route?.path || req.path || req.originalUrl || req.url || "/",
    ).split("?")[0];
    const routeKey = `${method} ${endpoint}`;
    const status = Number(res.statusCode || 0);

    debugRouteCounts.set(
      routeKey,
      Number(debugRouteCounts.get(routeKey) || 0) + 1,
    );

    const entry = buildHttpRequestLog({
      requestId,
      method,
      endpoint,
      status,
      durationMs: Date.now() - startedAt,
      errorCode:
        res.locals?.errorCode || (status >= 400 ? `http_${status}` : ""),
    });
    writeStructuredLog(
      entry,
      status >= 500 ? "error" : status >= 400 ? "warn" : "info",
    );
  });
  next();
});

// Prefer originalUrl: when limiters are mounted at "/api", Express rewrites
// req.path/req.url to the remainder (e.g. "/events"), which broke a prior
// skip on "/api/events" and let SSE / admin polling share the chat budget.
function apiRequestPath(req) {
  return String(req.originalUrl || req.url || req.path || "").split("?")[0];
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  // SSE is long-lived (one hit opens a stream). Admin routes have their own
  // bucket so dashboard polling cannot 429 chat health / messages.
  skip: (req) => {
    const p = apiRequestPath(req);
    return p === "/api/events" || p.startsWith("/api/admin");
  },
});

// Separate ceiling for /api/admin/* — few admins, but metrics + list refresh
// are chatty. Keeps that load off the shared chat/health limiter.
const adminApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3000,
});

const staticLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
});

const MB = 1024 * 1024;

const USERNAME_MAX = getSetting("USERNAME_MAX_CHARS");
const NICKNAME_MAX = getSetting("NICKNAME_MAX_CHARS");
const MESSAGE_MAX_CHARS = getSetting("MESSAGE_MAX_CHARS");
const ACCOUNT_CREATION = getSetting("SIGN_UP");
const dataDir = path.resolve(process.env.DATA_DIR || path.resolve(serverDir, "..", "data"));
const vapid = ensureValidVapidKeys({ projectRootDir, dataDir, fs, path, webpush });
const uploadRootDir = path.join(dataDir, "uploads", "messages");
const avatarUploadRootDir = path.join(dataDir, "uploads", "avatars");

const FILE_UPLOAD_MAX_SIZE = getSetting("FILE_UPLOAD_MAX_SIZE_MB") * MB;
const FILE_UPLOAD_MAX_FILES = getSetting("FILE_UPLOAD_MAX_FILES");
const FILE_UPLOAD_MAX_TOTAL_SIZE = getSetting("FILE_UPLOAD_MAX_TOTAL_SIZE_MB") * MB;

const MESSAGE_FILE_RETENTION_DAYS = getSetting("MESSAGE_FILE_RETENTION");
const MESSAGE_TEXT_RETENTION_DAYS = getSetting("MESSAGE_TEXT_RETENTION");

const TRANSCODE_VIDEOS_TO_H264 = getSetting("FILE_UPLOAD_TRANSCODE_VIDEOS");


const FILE_UPLOAD = getSetting("FILE_UPLOAD");
const REMOTE_CHANNEL = getSetting("REMOTE_CHANNEL");
const REMOTE_CHANNEL_UI = getSetting("REMOTE_CHANNEL_UI");
const REMOTE_CHANNEL_MEDIA_STREAM = getSetting("REMOTE_CHANNEL_MEDIA_STREAM");
// Telegram credentials live outside the settings registry (Services setup or
// .env). Env vars win when set, otherwise the DB rows written by the setup flow.
const REMOTE_CHANNEL_SECRETS = await resolveTelegramSecrets({ dbGetSetting });
const REMOTE_CHANNEL_TELEGRAM_API_ID = REMOTE_CHANNEL_SECRETS.apiId;
const REMOTE_CHANNEL_TELEGRAM_API_HASH = REMOTE_CHANNEL_SECRETS.apiHash;
const REMOTE_CHANNEL_TELEGRAM_SESSION_STRING = REMOTE_CHANNEL_SECRETS.sessionString;
const REMOTE_CHANNEL_PROXY_URL = String(
  getSetting("REMOTE_CHANNEL_TELEGRAM_PROXY_URL") || "",
).trim();
const REMOTE_CHANNEL_OUJ_CHAT_PROXY_URL = String(
  getSetting("REMOTE_CHANNEL_OUJ_CHAT_PROXY_URL") || "",
).trim();
const REMOTE_CHANNEL_TELEGRAM_CONFIGURED = Boolean(
  REMOTE_CHANNEL_TELEGRAM_API_ID &&
    REMOTE_CHANNEL_TELEGRAM_API_HASH &&
    REMOTE_CHANNEL_TELEGRAM_SESSION_STRING,
);
const REMOTE_CHANNEL_CONFIG = {
  enabled: REMOTE_CHANNEL,
  uiEnabled: REMOTE_CHANNEL_UI,
  mediaStreamEnabled: REMOTE_CHANNEL_MEDIA_STREAM,
  telegramConfigured: REMOTE_CHANNEL_TELEGRAM_CONFIGURED,
  proxyConfigured: Boolean(REMOTE_CHANNEL_PROXY_URL),
  oujChatProxyUrl: REMOTE_CHANNEL_OUJ_CHAT_PROXY_URL,
  telegramApiId: REMOTE_CHANNEL_TELEGRAM_API_ID,
  telegramApiHash: REMOTE_CHANNEL_TELEGRAM_API_HASH,
  telegramSessionString: REMOTE_CHANNEL_TELEGRAM_SESSION_STRING,
  proxyUrl: REMOTE_CHANNEL_PROXY_URL,
  tickMode: getSetting("REMOTE_CHANNEL_TICK_MODE"),
  pollIntervalMs: getSetting("REMOTE_CHANNEL_POLL_INTERVAL_MS"),
  telegramPollLimit: getSetting("REMOTE_CHANNEL_TELEGRAM_POLL_LIMIT"),
  queueIntervalMs: getSetting("REMOTE_CHANNEL_QUEUE_INTERVAL_MS"),
  queueMaxAttempts: getSetting("REMOTE_CHANNEL_QUEUE_MAX_ATTEMPTS"),
  queueBatchSize: getSetting("REMOTE_CHANNEL_QUEUE_BATCH_SIZE"),
  queueConcurrency: getSetting("REMOTE_CHANNEL_QUEUE_CONCURRENCY"),
  queueStaleLockMs: getSetting("REMOTE_CHANNEL_QUEUE_STALE_LOCK_MS"),
  messageTextRetentionDays: MESSAGE_TEXT_RETENTION_DAYS,
  messageFileRetentionDays: MESSAGE_FILE_RETENTION_DAYS,
  messageMaxChars: MESSAGE_MAX_CHARS,
  fileUploadEnabled: FILE_UPLOAD,
  messageFileLimits: {
    maxFiles: FILE_UPLOAD_MAX_FILES,
    maxFileSizeBytes: FILE_UPLOAD_MAX_SIZE,
    maxTotalBytes: FILE_UPLOAD_MAX_TOTAL_SIZE,
  },
  transcodeVideosToH264: TRANSCODE_VIDEOS_TO_H264,
  uploadRootDir,
  avatarUploadRootDir,
};
const MESSAGE_FILE_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

const storageProvider = createStorageProvider({
  ...process.env,
  // Admin-panel DB values win when the env var is absent (getSetting resolves
  // env → DB → default). Restart required — S3 client is constructed once.
  STORAGE_EXPIRES_IN: getSetting("STORAGE_EXPIRES_IN"),
  STORAGE_PROXY_URL: getSetting("STORAGE_PROXY_URL") || process.env.STORAGE_PROXY_URL,
});

// Self-configure bucket CORS for browser presigned uploads (remote driver
// only). Runs in the background: never blocks or crashes boot. Opt-in via
// STORAGE_AUTO_CORS=true (enabled in .railway/railway.ts); otherwise
// configure the bucket manually (npm --prefix server run storage:cors).
if (
  (storageProvider?.type === "remote" || storageProvider?.type === "s3") &&
  (getSetting("STORAGE_AUTO_CORS") ||
    String(process.env.STORAGE_AUTO_CORS ?? "false").toLowerCase() === "true" ||
    String(process.env.STORAGE_AUTO_CORS ?? "false") === "1")
) {
  const corsOrigins = resolveAppOrigins(process.env);
  if (corsOrigins.length === 0) {
    writeStructuredLog({
      service: "ouj-chat",
      event: "storage_cors.skipped",
      errorCode: "public_origin_missing",
    }, "info");
  } else {
    ensureBucketCors(storageProvider, corsOrigins)
      .then((result) => {
        if (result.status === "applied") {
          writeStructuredLog({
            service: "ouj-chat",
            event: "storage_cors.applied",
            count: corsOrigins.length,
          }, "info");
        } else if (result.status === "ok") {
          writeStructuredLog({
            service: "ouj-chat",
            event: "storage_cors.already_configured",
            count: corsOrigins.length,
          }, "info");
        } else if (result.status === "error") {
          writeStructuredLog({
            service: "ouj-chat",
            event: "storage_cors.failed",
            errorCode: "bucket_cors_failed",
          }, "warn");
        }
      })
      .catch((err) => {
        writeStructuredLog({
          service: "ouj-chat",
          event: "storage_cors.failed",
          errorCode: safeErrorCode(err, "bucket_cors_failed"),
        }, "warn");
      });
  }
}

// Migrate legacy object-storage layout (avatars/* + uploads/* at bucket
// root) to the unified layout (uploads/avatars/* + uploads/messages/*),
// mirroring local disk. Runs in the background like bucket CORS setup:
// never blocks or crashes boot. Read paths already handle both layouts,
// so in-flight requests keep working while the migration copies objects,
// rewrites DB storage_key columns, and deletes verified legacy objects.
// Manual run: npm run storage:migrate (refuses while the server is up).
if (
  storageProvider?.type === "remote" ||
  storageProvider?.type === "s3"
) {
  migrateLegacyStorageLayout({
    storageProvider,
    rewriteStorageKeys,
    adminSave,
  })
    .then((summary) => {
      if (summary?.skipped) return;
      if (!summary?.hasLegacy) {
        console.log(
          "[server] Object-storage layout already unified (uploads/avatars/* + uploads/messages/*).",
        );
        return;
      }
      console.log(
        `[server] Object-storage layout migrated: ${summary.moved.length} object(s) moved, ` +
          `${summary.dbUpdated} DB row(s) updated, ${summary.deletedLegacy.length} legacy object(s) deleted.` +
          (summary.failed.length || summary.deleteFailed.length
            ? ` (${summary.failed.length} copy / ${summary.deleteFailed.length} delete failures — see warnings above)`
            : ""),
      );
    })
    .catch((err) => {
      writeStructuredLog({
        service: "ouj-chat",
        event: "storage_migration.failed",
        errorCode: safeErrorCode(err, "storage_migration_failed"),
      }, "warn");
    });
}

const uploadTools = createUploadTools({
  fs,
  path,
  crypto,
  multer,
  adminGetRow,
  adminRun,
  adminSave,
  uploadRootDir,
  avatarUploadRootDir,
  fileUploadMaxSize: FILE_UPLOAD_MAX_SIZE,
  fileUploadMaxFiles: FILE_UPLOAD_MAX_FILES,
  fileUploadMaxTotalSize: FILE_UPLOAD_MAX_TOTAL_SIZE,
  storageEncryption,
  storageProvider,
});

const {
  MESSAGE_FILE_LIMITS,
  AVATAR_FILE_LIMITS,
  ALLOWED_AVATAR_MIME_TYPES,
  uploadFiles,
  uploadAvatar,
  buildDownloadFilename,
  buildAsciiFallbackFilename,
  decodeOriginalFilename,
  inferMimeFromFilename,
  getUploadKind,
  removeUploadedFiles,
  removeStoredFileNames,
  removeAvatarByUrl,
  resolveAvatarDiskPath,
  normalizeAvatarPublicUrl,
  ensureAvatarExists,
  storeAvatarFile,
  isDangerousUploadFile,
  registerUploadRoutes,
} = uploadTools;

const sseHub = createSseHub({
  listChatMembers,
  recordEvent: messagingDb.recordEvent,
  validateSessionToken: (token, options) => getValidatedSessionFromToken(token, options),
});
const {
  addSseClient,
  removeSseClient,
  disconnectSession: disconnectSseSession,
  disconnectUsername: disconnectSseUsername,
  emitSseEvent,
  emitChatEvent,
  broadcastAll,
  getCachedMembers,
} = sseHub;

let wsPresenceBroadcaster = null;
let wsGlobalBroadcaster = null;
const presenceTracker = createPresenceTracker({
  updateLastSeen,
  getUserPresence,
  listChatsForUser,
  listChatMembers,
  listChatMembersForChats,
  emitToUser: (username, payload) => {
    emitSseEvent(username, payload);
    wsPresenceBroadcaster?.(username, payload);
  },
});

const callManager = createCallManager({
  isMember,
  findChatById,
  listChatMembers,
  findUserById,
  emitToUser: (username, payload) => {
    emitSseEvent(username, payload);
    wsPresenceBroadcaster?.(username, payload);
  },
  emitChatEvent,
  createCallMessage: (chatId, userId, body) =>
    createMessage(chatId, userId, body, null, null, null, {
      allowPlaintextSystemMessage: true,
    }),
  updateCallMessageBody,
  sendPushNotificationToUsers: (...args) =>
    pushService.sendPushNotificationToUsers(...args),
  maxCallDurationMs: (getSetting("CALL_MAX_DURATION") || 0) * 60000,
});

const pushService = createPushService({
  webpush,
  listPushSubscriptionsByUserIds,
  deletePushSubscription,
  getTotalUnreadCount,
  vapid,
  proxyUrl: getSetting("PUSH_PROXY_URL"),
});
const { PUSH_ENABLED, VAPID_PUBLIC_KEY, sendPushNotificationToUsers } = pushService;

const videoTranscoder = createVideoTranscodeManager({
  spawn,
  fs,
  path,
  crypto,
  adminRun,
  adminGetRow,
  adminSave,
  listMessageFilesByMessageIds,
  emitChatEvent,
  debugLog,
  uploadRootDir,
  transcodeVideosToH264: TRANSCODE_VIDEOS_TO_H264,
  getSetting,
  storageEncryption,
  storageProvider,
  storageProcessingMode: process.env.STORAGE_PROCESSING_MODE || "auto",
  mediaWorkerUrl: getSetting("WORKER_URL") || process.env.WORKER_URL || process.env.MEDIA_WORKER_URL || null,
  workerUrl: getSetting("WORKER_URL") || process.env.WORKER_URL || process.env.MEDIA_WORKER_URL || null,
  workerPort: process.env.WORKER_PORT || "8080",
  webhookSecret: process.env.WEBHOOK_SECRET || null,
  callbackUrl: resolveWebhookCallbackUrl(),
});
const {
  enqueueVideoTranscodeJob,
  ensureFfmpegAvailable,
  probeVideoMetadata,
  isVideoFileProcessing,
  hydrateMissingVideoMetadata,
  summarizeMessageFiles,
  sanitizePositiveInt,
  sanitizeDurationSeconds,
} = videoTranscoder;

const messageFileJobs = createMessageFileJobs({
  mongoRepository,
  adminGetAll,
  adminGetRow,
  adminRun,
  adminSave,
  listMessageFilesByMessageIds,
  removeStoredFileNames,
  uploadRootDir,
  fs,
  path,
  getSetting,
  storageProvider,
});
const {
  chunkArray,
  cleanupMissingMessageFiles,
  cleanupExpiredMessageFiles,
  backfillMessageFileExpiry,
  removeAllMessageUploads,
  computeExpiryIso,
  pruneOrphanRemoteObjects,
  pruneOrphanAvatarObjects,
} = messageFileJobs;

const inspector = createInspector({ fs, dataDir, adminGetRow, adminGetAll, mongoRepository });
const { buildInspectSnapshot, hasEnoughFreeDiskSpace } = inspector;

const redisClient = createRedisClient();
const redisSessionStore = createRedisSessionStore({ redisClient, dbGetSession: getSession });

const fallbackMediaQueueManager = createMediaQueueManager({
  redisClient,
  storageProvider,
  s3ProcessingMode: process.env.STORAGE_PROCESSING_MODE || "auto",
  s3ProcessingTimeoutMs: Number(getSetting("STORAGE_PROCESSING_TIMEOUT_MS")) || 120000,
  adminGetRow,
  adminRun,
  emitChatEvent,
  enqueueVideoTranscodeJob,
  transcodeVideosToH264: TRANSCODE_VIDEOS_TO_H264,
  getSetting,
});
const durableMediaQueue = createDurableMediaQueueRunner({
  jobRepository: mediaJobRepository,
  processJob: fallbackMediaQueueManager.processMediaJob,
  concurrency: Number(process.env.MEDIA_QUEUE_CONCURRENCY) || 1,
});
const useMongoMediaQueue = fallbackMediaQueueManager.getStats().backend === "memory";
if (useMongoMediaQueue) durableMediaQueue.start();
const mediaQueueManager = useMongoMediaQueue
  ? {
      enqueueJob: (data, delayMs = 0) => durableMediaQueue.enqueueJob(data, delayMs),
      scheduleFallbackCheck({ fileId, storageKey }) {
        if ((process.env.STORAGE_PROCESSING_MODE || "auto").toLowerCase() === "remote") {
          return { accepted: false, reason: "remote_mode" };
        }
        const liveTimeout = Number(getSetting("STORAGE_PROCESSING_TIMEOUT_MS"));
        const delayMs = Number.isFinite(liveTimeout) && liveTimeout > 0 ? liveTimeout : 120000;
        return durableMediaQueue.enqueueJob({ fileId, storageKey, reason: "fallback_timer" }, delayMs);
      },
      cancelFallbackCheck: (fileId) => durableMediaQueue.cancelByFileId(fileId),
      processMediaJob: fallbackMediaQueueManager.processMediaJob,
      getStats: () => ({
        ...durableMediaQueue.getStats(),
        durable: true,
      }),
      async close() {
        await durableMediaQueue.close();
        await fallbackMediaQueueManager.close();
      },
    }
  : fallbackMediaQueueManager;

async function createSessionCombined(userId, token, options = {}) {
  await createSession(userId, token, options);
  await redisSessionStore.createSession(userId, token);
}

function getSessionCombined(token) {
  const cached = redisSessionStore.getSession(token);
  if (cached && typeof cached.then !== "function") return cached;
  return getSession(token);
}

async function touchSessionCombined(token) {
  await touchSession(token);
  await redisSessionStore.touchSession(token);
}

async function deleteSessionCombined(token, options) {
  await deleteSession(token, options);
  await redisSessionStore.deleteSession(token, options);
}

const nativeWebAuthRuntime = createNativeWebAuthRuntime({
  env: process.env,
  appEnv,
  repository: mongoRepository,
  createSession: createSessionCombined,
  deleteSession: deleteSessionCombined,
  updateNativeWebSession: mongoRepository.updateNativeWebSession,
});

const sessionHelpers = createSessionHelpers({
  getSession: getSessionCombined,
  touchSession: touchSessionCombined,
  deleteSession: deleteSessionCombined,
  validateSession: nativeWebAuthRuntime.validateSession,
  isProduction,
});
const {
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  shouldUseSecureCookie,
  getSessionFromToken: getValidatedSessionFromToken,
  getSessionFromRequest,
  requireSession,
  requireSessionUsernameMatch,
} = sessionHelpers;

const supportRuntime = createSupportRuntime({
  env: process.env,
  appEnv,
  supportDb: mongoRepository.supportDb,
  identityRepository: mongoRepository,
  findChatUserById: findUserById,
  isMember,
  createOrReuseMessage,
  emitChatEvent,
});
const verifyWebServiceRequest = createWebServiceRequestVerifier({
  secret: process.env.OWJ_WEB_TO_CHAT_SERVICE_SECRET,
});
const guestLinkRuntime = createGuestLinkRuntime({
  env: process.env,
  appEnv,
  repository: mongoRepository,
  completeGuestHistoryLink: supportRuntime.apiDeps.completeGuestHistoryLink,
});
const crmTaskEndpoint = process.env.OWJ_CHAT_CRM_WEB_TASK_URL || (() => {
  try {
    return new URL(
      "/api/internal/v1/crm/tasks",
      process.env.OWJ_CHAT_NATIVE_WEB_STATUS_URL,
    ).toString();
  } catch {
    return "";
  }
})();
const crmTaskClient = createCrmTaskClient({
  endpoint: crmTaskEndpoint,
  webAuthorizeUrl: process.env.OWJ_CHAT_NATIVE_WEB_AUTHORIZE_URL,
  serviceToken: process.env.OWJ_CHAT_CRM_TO_WEB_SERVICE_TOKEN,
  allowHttp: appEnv !== "production" && ["1", "true", "yes", "on"].includes(
    String(process.env.OWJ_WEB_ALLOW_INSECURE_HTTP || "").trim().toLowerCase(),
  ),
});

async function backfillStorageEncryption() {
  if (!storageEncryption.isEnabled()) return;

  // Process messages in batches with async yields to avoid blocking the event
  // loop for extended periods on large databases.
  const BATCH_SIZE = 200;

  async function encryptMessageBatch(offset) {
    const rawBatch = adminGetAll(
      dbKnex("chat_messages")
        .select("id", "body", "listing_card_json", "activity_report_json")
        .whereNotNull("body")
        .where("body", "!=", "")
        .limit(BATCH_SIZE)
        .offset(offset),
    );
    const batch = Array.isArray(rawBatch) ? rawBatch : (await rawBatch) || [];

    if (!batch.length) return 0;

    let encryptedInBatch = 0;
    for (const row of batch) {
      const patch = {};
      for (const field of ["body", "listing_card_json", "activity_report_json"]) {
        const value = row[field];
        if (!value || (field === "body" && storageEncryption.isSystemMessageBody(value))) continue;
        if (storageEncryption.isEncryptedText(value) && storageEncryption.decryptText(value) !== value) continue;
        const encrypted = storageEncryption.encryptText(value);
        if (encrypted !== value) patch[field] = encrypted;
      }
      if (!Object.keys(patch).length) continue;
      await adminRun(dbKnex("chat_messages").where({ id: row.id }).update(patch));
      encryptedInBatch += 1;
    }

    if (encryptedInBatch > 0) adminSave();

    if (batch.length === BATCH_SIZE) {
      // Schedule next batch without blocking the event loop.
      setImmediate(() => { void encryptMessageBatch(offset + BATCH_SIZE); });
    }
    return encryptedInBatch;
  }

  try {
    // Start the message encryption batching.
    await encryptMessageBatch(0);

    // Files and avatars are typically fewer in number; process them once.
    const rawFileRows = adminGetAll(dbKnex("chat_message_files").select("id", "stored_name"));
    const fileRows = Array.isArray(rawFileRows) ? rawFileRows : (await rawFileRows) || [];
    let encryptedFiles = 0;

    for (const row of fileRows) {
      const storedName = path.basename(String(row?.stored_name || "").trim());
      if (!storedName) continue;

      const filePath = path.join(uploadRootDir, storedName);
      if (!fs.existsSync(filePath)) continue;

      if (storageEncryption.encryptFileInPlace(filePath)) {
        encryptedFiles += 1;
        // Keep the record in sync with the bytes.
        try {
          await adminRun(
            dbKnex("chat_message_files")
              .where({ id: row.id })
              .update({ encryption_type: "local" }),
          );
        } catch {}
      }
    }

    let encryptedAvatars = 0;
    if (fs.existsSync(avatarUploadRootDir)) {
      fs.readdirSync(avatarUploadRootDir, { withFileTypes: true }).forEach(
        (entry) => {
          if (!entry.isFile()) return;

          const filePath = path.join(avatarUploadRootDir, entry.name);
          if (storageEncryption.encryptFileInPlace(filePath)) {
            encryptedAvatars += 1;
          }
        },
      );
    }

    if (encryptedFiles > 0 || encryptedAvatars > 0) {
      adminSave();
      console.log(
        `[storage-encryption] encrypted ${encryptedFiles} file(s) and ${encryptedAvatars} avatar file(s) at rest.`,
      );
    }
  } catch (error) {
    writeStructuredLog({
      service: "ouj-chat",
      event: "storage_encryption.backfill_failed",
      errorCode: safeErrorCode(error, "backfill_failed"),
    }, "error");
  }
}

registerUploadRoutes(app, {
  adminGetRow,
  storageProvider,
  requireSession,
  getSessionFromRequest,
  findMessageById,
  findChatById,
  isMember,
});

const apiDeps = {
  ...nativeWebAuthRuntime.apiDeps,
  ...supportRuntime.apiDeps,
  verifyWebServiceRequest,
  startGuestHistoryLink: guestLinkRuntime.start,
  completeGuestHistoryLink: guestLinkRuntime.complete,
  crmTaskClient,
  cleanupDeletedFiles: messageFileJobs.cleanupDeletedFiles,
  mongoRepository,
  messagingDb,
  disconnectSession: (token) => {
    wsGateway.disconnectSession(token);
    disconnectSseSession(token);
  },
  disconnectUserSessions: (username, reason) => {
    wsGateway.disconnectUsername(username, reason);
    disconnectSseUsername(username);
  },
  dbConfig: readDbConfig(),
  postgresMaintenance: null,
  storageProvider,
  mediaQueueManager,
  storageProcessingMode: process.env.STORAGE_PROCESSING_MODE || "auto",
  mediaWorkerUrl: getSetting("WORKER_URL") || process.env.WORKER_URL || process.env.MEDIA_WORKER_URL || null,
  workerUrl: getSetting("WORKER_URL") || process.env.WORKER_URL || process.env.MEDIA_WORKER_URL || null,
  workerPort: process.env.WORKER_PORT || "8080",
  webhookSecret: process.env.WEBHOOK_SECRET || null,
  webhookCallbackUrl: resolveWebhookCallbackUrl(),
  ALLOWED_AVATAR_MIME_TYPES,
  redisClient,
  redisSessionStore,
  // APP_DEBUG intentionally NOT passed here — messages.js must call
  // getSetting("APP_DEBUG") at request time so admin-panel changes apply live.
  AVATAR_FILE_LIMITS,
  // FILE_UPLOAD, MESSAGE_FILE_RETENTION_DAYS, MESSAGE_TEXT_RETENTION_DAYS,
  // TRANSCODE_VIDEOS_TO_H264, NICKNAME_MAX, USERNAME_MAX, MESSAGE_MAX_CHARS,
  // and ACCOUNT_CREATION are intentionally NOT passed here — route handlers
  // must call getSetting("KEY") at request time so admin-panel changes take
  // effect live, instead of reading a value captured once at server startup.
  MESSAGE_FILE_LIMITS,
  USER_COLORS,
  REMOTE_CHANNELS: {
    enabled: REMOTE_CHANNEL_CONFIG.enabled,
    uiEnabled: REMOTE_CHANNEL_CONFIG.uiEnabled,
    mediaStreamEnabled: REMOTE_CHANNEL_CONFIG.mediaStreamEnabled,
    telegramConfigured: REMOTE_CHANNEL_CONFIG.telegramConfigured,
    oujChatConfigured: REMOTE_CHANNEL_CONFIG.enabled,
    proxyConfigured: REMOTE_CHANNEL_CONFIG.proxyConfigured,
  },
  USERNAME_REGEX,
  VAPID_PUBLIC_KEY: PUSH_ENABLED ? VAPID_PUBLIC_KEY : "",
  addChatMember,
  addSseClient,
  adminGetAll,
  adminGetRow,
  adminRun,
  adminSave,
  adminTransaction,
  ensureSavedChatForUser,
  avatarUploadRootDir,
  bcrypt,
  buildInspectSnapshot,
  buildTimestampSchedule,
  callManager,
  claimNextRemoteChannelQueueItem,
  chunkArray,
  cleanupMissingMessageFiles,
  clearGroupMemberRemoved,
  clearChatMemberLeft,
  clearSessionCookie,
  shouldUseSecureCookie,
  computeExpiryIso,
  createChat,
  createMessage,
  createOrReuseMessage,
  createMessageFiles,
  editMessage,
  createSession: createSessionCombined,
  createUser,
  crypto,
  debugLog,
  decodeOriginalFilename,
  deleteSession: deleteSessionCombined,
  deleteChatById,
  deleteUserById,
  disconnectPresence: (username, ref) => presenceTracker.markDisconnected(username, ref),
  emitChatEvent,
  emitSseEvent: (username, payload) => {
    emitSseEvent(username, payload);
    wsPresenceBroadcaster?.(username, payload);
  },
  broadcastAll: (payload) => {
    broadcastAll(payload);
    wsGlobalBroadcaster?.(payload);
  },
  broadcastPresence: (username) => presenceTracker.broadcastStatus(username),
  connectPresence: (username, ref) => presenceTracker.markConnected(username, ref),
  isUserConnected: (username) => presenceTracker.isConnected(username),
  enqueueRemoteChannelQueueItem,
  enqueueVideoTranscodeJob,
  ensureAvatarExists,
  ensureFfmpegAvailable,
  findChatById,
  findDmChat,
  findChatByGroupUsername,
  findChatByInviteToken,
  findMessageIdByClientRequestId,
  findMessageById,
  findUserById,
  findUserByUsername,
  findPlatformIdentityLinkByWebUserId,
  fs,
  getCachedMembers,
  getMessageReadCounts,
  getMessageAuthors,
  getMessageReadByUser,
  getMessages,
  getFirstUnreadMessage,
  getTotalUnreadCount,
  getOnlineCount: () => presenceTracker.getOnlineCount(),
  getRemoteChannelProviderState,
  getRemoteChannelQueueSummary,
  getRemoteChannelSourceByChatId,
  getRemoteChannelSourceById,
  getSessionFromRequest,
  getUploadKind,
  getUserPresence,
  hasEnoughFreeDiskSpace,
  hideChatsForUser,
  hideMessageForEveryone,
  hideMessageForUser,
  hydrateMissingVideoMetadata,
  inferMimeFromFilename,
  isConnected: (username) => presenceTracker.isConnected(username),
  getConnectedUsernames: () => presenceTracker.getConnectedUsernames(),
  isDangerousUploadFile,
  isLoopbackRequest,
  isMember,
  isGroupMemberRemoved,
  isVideoFileProcessing,
  listPushSubscriptionsByUserIds,
  listChatMembers,
  addAllEligibleChatMembers,
  listChatMembersForChats,
  listChatsForUser,
  listCallHistoryForUser,
  listEnabledRemoteChannelSources,
  listMessageFilesByMessageIds,
  listUsers,
  setMessageForwardOrigin,
  getChatMemberRole,
  setChatMemberRole,
  recordMessageReads,
  releaseStaleRemoteChannelQueueItems,
  markChatMemberLeft,
  markGroupMemberRemoved,
  markMessagesRead,
  markMessageRead,
  markRemoteChannelQueueItemDone,
  markRemoteChannelQueueItemRetry,
  markRemoteChannelQueueItemSkipped,
  parseCookies,
  parseUploadFileMetadata,
  path,
  projectRootDir,
  dataDir,
  http,
  skipAllRemoteChannelQueueItems,
  skipCurrentRemoteChannelQueueItem,
  updateRemoteChannelSourcePaused,
  probeVideoMetadata,
  regenerateGroupInviteToken,
  removeAllMessageUploads,
  removeAvatarByUrl,
  removeChatMember,
  deletePushSubscription,
  removeStoredFileNames,
  removeUploadedFiles,
  removeSseClient,
  requireSession,
  requireSessionUsernameMatch,
  sanitizeDurationSeconds,
  sanitizePositiveInt,
  searchUsers,
  searchPublicGroups,
  searchPublicChannels,
  setChatMuted,
  setMessageExpiresAt,
  setRemoteChannelProviderState,
  listMutedUserIdsForChat,
  setSessionCookie,
  recordPendingPresignedUpload,
  findPendingPresignedUpload,
  removePendingPresignedUploads,
  listPendingPresignedUploads,
  pruneOrphanRemoteObjects,
  pruneOrphanAvatarObjects,
  setUserColor,
  updateLastSeen,
  updateGroupChat,
  updateChannelChat,
  unhideChat,
  updateRemoteChannelSourceError,
  updateRemoteChannelSourceSeen,
  updateUserPassword,
  updateUserProfile,
  updateUserStatus,
  uploadAvatar,
  storeAvatarFile,
  uploadFiles,
  uploadRootDir,
  upsertRemoteChannelSource,
  upsertPushSubscription,
  sendPushNotificationToUsers,
  storageEncryption,
  setUserRole,
  isUserAdmin,
  isUserOwner,
  getOwnerUser,
  writeAdminAuditLog,
  readAdminAuditLogs,
  clearAdminAuditLogs,
  getAdminStats,
  adminListUsers,
  adminListChats,
  adminCountUsers,
  adminCountChats,
  adminBanUser,
  adminDeleteUser,
  adminDeleteChat,
  vacuumDatabase,
  reloadDatabase,
  restoreDatabase,
  adminClearAllMessages,
  adminResetDatabase,
  // Settings
  loadSettings,
  getSetting: (key, ...args) => CALLS_PAUSED && (key === "CALL" || key === "CALL_VIDEO") ? false : getSetting(key, ...args),
  getAllSettings,
  setSetting,
  setSettings,
  resetSetting,
  validateSetting,
  SETTING_DEFS,
  dbGetSetting,
  dbSetSetting,
  dbDeleteSetting,
  dbRun: adminRun,
  dbSave: adminSave,
};

apiDeps.postgresMaintenance = apiDeps.dbConfig.client === "postgres"
  ? createPostgresMaintenance({ config: apiDeps.dbConfig })
  : null;

// Mirror-job registry + worker dispatch (Option A). The manager is created
// below; the ref is filled right after so the fallback can finish inline.
const mirrorJobRegistry = createMirrorJobRegistry({});
const mirrorManagerRef = {};
const dispatchMirrorMedia = async ({
  descriptor,
  storedName,
  filePath,
  actualSize,
  messageId,
  chatId,
  authorId,
  authorUsername,
}) => {
  const { dispatched } = await dispatchMirrorJob({
    workerUrl: getSetting("WORKER_URL") || process.env.WORKER_URL || process.env.MEDIA_WORKER_URL || null,
    storageProcessingMode: process.env.STORAGE_PROCESSING_MODE || "auto",
    workerPort: process.env.WORKER_PORT || "8080",
    serverPort: process.env.PORT || process.env.SERVER_PORT || "5174",
    processingTimeoutMs: Number(getSetting("STORAGE_PROCESSING_TIMEOUT_MS")) || 120000,
    webhookSecret: process.env.WEBHOOK_SECRET || null,
    registry: mirrorJobRegistry,
    storageKey: `uploads/messages/${storedName}`,
    jobMeta: {
      filePath,
      storedName,
      mimeType: descriptor?.mimeType || null,
      kind: descriptor?.kind || null,
      originalName: descriptor?.originalName || null,
      widthPx: descriptor?.widthPx ?? null,
      heightPx: descriptor?.heightPx ?? null,
      durationSeconds: descriptor?.durationSeconds ?? null,
      maxBytes: FILE_UPLOAD_MAX_SIZE,
      actualSize,
      descriptor,
      messageId,
      chatId,
      authorId,
      authorUsername,
    },
    onFallback: async () => {
      const manager = mirrorManagerRef.current;
      if (!manager) return;
      // The queue item may have been retried while the worker was slow —
      // skip when the file is already attached (the temp is swept later).
      try {
        if (
          await manager.hasMirroredFile?.(
            messageId,
            descriptor?.originalName || storedName,
          )
        ) {
          return;
        }
      } catch {
        // Best effort — fall through to the attach attempt.
      }
      const finished = await manager.finishMirroredMediaFile({
        descriptor,
        storedName,
        filePath,
        actualSize,
      });
      if (finished?.file) {
        await manager.attachMirroredMedia({
          messageId,
          chatId,
          authorId,
          authorUsername,
          file: finished.file,
        });
      }
    },
  });
  return dispatched;
};
// Reap orphaned mirror temps (e.g. after an unclean shutdown).
const mirrorSweepTimer = setInterval(() => {
  try {
    mirrorJobRegistry.sweep();
  } catch {
    // Best effort only.
  }
}, 5 * 60 * 1000);
if (typeof mirrorSweepTimer.unref === "function") mirrorSweepTimer.unref();

const remoteChannelManager = createRemoteChannelManager({
  config: REMOTE_CHANNEL_CONFIG,
  computeExpiryIso,
  createMessageFiles,
  createOrReuseMessage,
  crypto,
  debugLog,
  dispatchMirrorMedia,
  emitChatEvent,
  emitSseEvent,
  enqueueVideoTranscodeJob,
  ensureFfmpegAvailable,
  findChatById,
  findUserById,
  fs,
  getRemoteChannelProviderState,
  getRemoteChannelSourceById,
  getUploadKind,
  hasEnoughFreeDiskSpace,
  isDangerousUploadFile,
  listEnabledRemoteChannelSources,
  listChatMembers,
  listMessageFilesByMessageIds,
  listMutedUserIdsForChat,
  enqueueRemoteChannelQueueItem,
  releaseStaleRemoteChannelQueueItems,
  claimNextRemoteChannelQueueItem,
  markRemoteChannelQueueItemDone,
  markRemoteChannelQueueItemRetry,
  markRemoteChannelQueueItemSkipped,
  skipAllRemoteChannelQueueItems,
  skipCurrentRemoteChannelQueueItem,
  getCurrentRemoteChannelQueueItemId,
  path,
  probeVideoMetadata,
  sanitizeDurationSeconds,
  sanitizePositiveInt,
  sendPushNotificationToUsers,
  isUserConnected: (username) => presenceTracker.isConnected(username),
  setMessageExpiresAt,
  setMessageForwardOrigin,
  setRemoteChannelProviderState,
  storageEncryption,
  storageProvider,
  updateChannelChat,
  updateRemoteChannelSourceError,
  updateRemoteChannelSourceSeen,
});

apiDeps.remoteChannelManager = remoteChannelManager;
apiDeps.mirrorJobRegistry = mirrorJobRegistry;
mirrorManagerRef.current = remoteChannelManager;

if (isProduction) {
  app.use("/api", apiLimiter);
  app.use("/api/admin", adminApiLimiter);
}

registerApiRoutes(app, apiDeps);

if (isProduction) {
  app.use(staticLimiter);

  const clientDist = path.resolve(serverDir, "..", "client", "dist");
  const setStaticCacheHeaders = (res, filePath) => {
    const normalizedPath = String(filePath || "").replace(/\\/g, "/");
    if (
      normalizedPath.endsWith("/index.html") ||
      normalizedPath.endsWith("/sw.js") ||
      normalizedPath.endsWith("/manifest.webmanifest")
    ) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      return;
    }
    if (normalizedPath.includes("/assets/")) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=3600");
  };

  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: setStaticCacheHeaders,
    }),
  );

  app.get("*path", (req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      if (req.path === "/api/profile/avatar") {
        return res.status(400).json({
          error: `Profile photo must be smaller than ${Math.round(AVATAR_FILE_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB.`,
        });
      }

      return res.status(400).json({
        error: `Each file must be smaller than ${Math.round(MESSAGE_FILE_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB.`,
      });
    }

    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        error: `Maximum ${MESSAGE_FILE_LIMITS.maxFiles} files per message.`,
      });
    }

    return res.status(400).json({ error: err.message });
  }
  return next(err);
});

async function cleanupExpiredTextOnlyMessages() { return cleanupMongoTextMessages(mongoRepository, getSetting("MESSAGE_TEXT_RETENTION"), emitChatEvent); }

async function backfillTextMessageExpiry() { return backfillMongoTextExpiry(mongoRepository, getSetting("MESSAGE_TEXT_RETENTION")); }

// Cleanup timers always run — each tick re-reads the live setting, so
// enabling/disabling retention via the admin panel takes effect without a
// server restart.
try {
  await pruneOrphanRemoteObjects();
  await pruneOrphanAvatarObjects();
  if (getSetting("MESSAGE_FILE_RETENTION") > 0) {
    await backfillMessageFileExpiry();
    await cleanupExpiredMessageFiles();
  }
} catch (_) {
  // best effort startup cleanup
}

const expiryCleanupTimer = setInterval(async () => {
  try {
    await pruneOrphanRemoteObjects();
    await pruneOrphanAvatarObjects();
    if (getSetting("MESSAGE_FILE_RETENTION") > 0) {
      await cleanupExpiredMessageFiles();
    }
  } catch (_) {
    // keep server alive if cleanup fails
  }
}, MESSAGE_FILE_CLEANUP_INTERVAL_MS);

if (typeof expiryCleanupTimer.unref === "function") {
  expiryCleanupTimer.unref();
}

try {
  if (getSetting("MESSAGE_TEXT_RETENTION") > 0) {
    await backfillTextMessageExpiry();
    await cleanupExpiredTextOnlyMessages();
  }
} catch (_) {
  // best effort startup cleanup
}

const textCleanupTimer = setInterval(async () => {
  try {
    if (getSetting("MESSAGE_TEXT_RETENTION") > 0) {
      await backfillTextMessageExpiry();
      await cleanupExpiredTextOnlyMessages();
    }
  } catch (_) {
    // keep server alive if cleanup fails
  }
}, MESSAGE_FILE_CLEANUP_INTERVAL_MS);

if (typeof textCleanupTimer.unref === "function") {
  textCleanupTimer.unref();
}

// Defer the storage encryption backfill so it doesn't block the event loop
// before the server starts accepting requests.
setImmediate(() => {
  try {
    backfillStorageEncryption();
  } catch (err) {
    writeStructuredLog({
      service: "ouj-chat",
      event: "storage_encryption.backfill_failed",
      errorCode: safeErrorCode(err, "backfill_failed"),
    }, "error");
  }
});
remoteChannelManager.start();
initAutoAddWorker({ db: { getAutoAddPublicChatIds, bulkAddMemberToChats, findUserById, findChatById, createMessage }, emitChatEvent });

// Periodically purge old done/skipped/failed remote channel queue rows to
// prevent the table growing without bound. Runs every 24 hours; keeps rows
// that are less than 7 days old.
if (REMOTE_CHANNEL) {
  const QUEUE_PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;
  const QUEUE_PURGE_KEEP_DAYS = 7;
  const runQueuePurge = () => {
    try {
      const cutoff = new Date(
        Date.now() - QUEUE_PURGE_KEEP_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString();
      purgeOldRemoteChannelQueueItems(cutoff);
    } catch (_) {
      // best effort — don't crash the server if purge fails
    }
  };
  // Run once at startup to clean up any accumulated rows.
  setImmediate(runQueuePurge);
  const queuePurgeTimer = setInterval(runQueuePurge, QUEUE_PURGE_INTERVAL_MS);
  if (typeof queuePurgeTimer.unref === "function") queuePurgeTimer.unref();
}

const server = app.listen(port, bindAddress, () => {
  console.log(`Ouj Melk Chat server running on http://${bindAddress}:${port}`);
  writeStructuredLog({
    service: "ouj-chat",
    event: "media_worker.callback_config",
    configured: Boolean(apiDeps.webhookCallbackUrl),
  });
  ensureLocalWorkerRunning({
    transcodeVideos: TRANSCODE_VIDEOS_TO_H264,
    getSetting,
  }).catch((err) => {
    writeStructuredLog({
      service: "ouj-chat",
      event: "media_worker.local_start_failed",
      errorCode: safeErrorCode(err, "local_worker_start_failed"),
    }, "warn");
  });
});

// Admin-panel DB values win when the env var is absent (getSetting resolves
// env → DB → default). Restart required — gateway timers are wired once.
const _wsEnv = parseEnv();
const wsHeartbeatIntervalMs = Number(getSetting("WS_HEARTBEAT_INTERVAL_MS")) || _wsEnv.wsHeartbeatIntervalMs;
const wsHeartbeatTimeoutMs = Number(getSetting("WS_HEARTBEAT_TIMEOUT_MS")) || _wsEnv.wsHeartbeatTimeoutMs;
const wsGateway = createWebSocketGateway({
  server,
  sseHub,
  redisClient,
  callsPaused: CALLS_PAUSED,
  callManager,
  getSessionFromToken: getValidatedSessionFromToken,
  onUserConnected: (username, ws) => presenceTracker.markConnected(username, ws),
  onUserDisconnected: (username, ws) => presenceTracker.markDisconnected(username, ws),
  heartbeatIntervalMs: wsHeartbeatIntervalMs,
  heartbeatTimeoutMs: wsHeartbeatTimeoutMs,
});
supportRuntime.attachWebSocket(server);
wsPresenceBroadcaster = (username, payload) => wsGateway.sendEvent(username, payload);
wsGlobalBroadcaster = (payload) => wsGateway.broadcastAll(payload);

// Graceful shutdown for container orchestrators. Close long-lived streams and
// bounded workers before waiting for the HTTP listener, otherwise SSE/WS can
// keep server.close() open until the forced timeout.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down gracefully...`);
  const forcedExit = setTimeout(() => {
    console.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
  forcedExit.unref?.();

  remoteChannelManager.stop();
  await Promise.allSettled([
    supportRuntime.close(),
    Promise.resolve().then(() => mediaQueueManager.close?.()),
    Promise.resolve().then(() => wsGateway.close()),
    Promise.resolve().then(() => sseHub.close()),
  ]);
  server.close(() => {
    clearTimeout(forcedExit);
    console.log("Server closed");
    process.exit(0);
  });
}

process.on("SIGTERM", () => { void shutdown("SIGTERM"); });
process.on("SIGINT", () => { void shutdown("SIGINT"); });
