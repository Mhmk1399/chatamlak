import {
  createServiceReplayGuard,
  verifyServiceAuth,
} from "../../shared/serviceAuth.js";

const WEB_SERVICE_SCOPES = new Set([
  "chat:support:bootstrap",
  "chat:widget:unread",
]);

export function createWebServiceRequestVerifier({
  secret,
  now = Date.now,
} = {}) {
  const configuredSecret = typeof secret === "string" ? secret.trim() : "";
  const configured = configuredSecret.length >= 32;
  const replayGuard = createServiceReplayGuard({
    maxEntries: 10_000,
    ttlMs: 10 * 60_000,
    now,
  });

  return async function verifyWebServiceRequest(req, {
    requiredScope = "chat:support:bootstrap",
  } = {}) {
    if (!configured || !WEB_SERVICE_SCOPES.has(requiredScope)) return null;
    const result = verifyServiceAuth({
      headers: req?.headers,
      secret: configuredSecret,
      method: req?.method,
      path: String(req?.originalUrl || req?.url || "").split("?")[0],
      now,
      replayGuard,
    });
    return result.ok ? { service: "owj-web", scope: requiredScope } : null;
  };
}

export { WEB_SERVICE_SCOPES };
