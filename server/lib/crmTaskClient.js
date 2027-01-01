import { randomUUID } from "node:crypto";
import { PlatformContractError, validateCrmTaskResultV1 } from "./crmTaskCommand.js";

const fail = (code, message, status = 503) => { throw new PlatformContractError(code, message, status); };

const marketMatchesPath = "/api/internal/v1/chat/market-matches";

function publicOrigin(value, allowHttp) {
  try {
    const url = new URL(value);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost");
    if (!url.username && !url.password &&
      (url.protocol === "https:" || (allowHttp && local && url.protocol === "http:"))) return url.origin;
  } catch { /* Missing or invalid Web configuration. */ }
  return null;
}

function marketLinks(result, origin) {
  if (result?.version !== 1 || !Array.isArray(result.matches) || result.matches.length > 8) {
    fail("CRM_RESULT_INVALID", "Invalid market matches.", 502);
  }
  const matches = result.matches.map(item => {
    if (typeof item?.token !== "string" || !/^(?!(?:kashano|divar)_)[A-Za-z0-9_-]{1,200}$/i.test(item.token)
      || !Number.isInteger(item.score) || item.score < 70 || item.score > 100) {
      fail("CRM_RESULT_INVALID", "Invalid market match.", 502);
    }
    return { url: origin + "/admin/market/listing/" + item.token, score: item.score };
  });
  return { version: 1, catalogUrl: origin + "/admin/market/catalog", matches };
}

export function createCrmTaskClient({ endpoint, webAuthorizeUrl, serviceToken, fetchImpl = globalThis.fetch, allowHttp = false, timeoutMs = 6_000 } = {}) {
  let target = null;
  try { target = new URL(String(endpoint || "").trim()); } catch { target = null; }
  const configured = target && !target.username && !target.password && !target.hash &&
    (target.protocol === "https:" || (allowHttp && target.protocol === "http:")) &&
    typeof serviceToken === "string" && serviceToken.trim().length >= 32;

  async function request({ path, method, query, body, actorAuthorization, idempotencyKey, correlationId = randomUUID() }) {
    correlationId = typeof correlationId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(correlationId) ? correlationId : randomUUID();
    try {
    if (!configured || typeof fetchImpl !== "function") fail("CRM_PROVIDER_UNAVAILABLE", "The Web CRM service is unavailable.");
    if (typeof actorAuthorization !== "string" || !actorAuthorization.trim()) fail("CRM_ACTOR_AUTHORIZATION_REQUIRED", "A current delegated Web actor proof is required.", 403);
    if (method === "POST" && (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey))) fail("CRM_IDEMPOTENCY_REQUIRED", "A stable idempotency key is required.", 400);
    const url = path ? new URL(path, target) : new URL(target);
    for (const [key, value] of Object.entries(query || {})) url.searchParams.set(key, value);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    timeout.unref?.();
    let response;
    try {
      response = await fetchImpl(url.toString(), {
        method, redirect: "error", cache: "no-store", signal: controller.signal,
        headers: {
          accept: "application/json", authorization: `Bearer ${serviceToken.trim()}`,
          ...(body && { "content-type": "application/json" }), "x-owj-service": "owj-chat-crm",
          "x-owj-actor-authorization": actorAuthorization,
          ...(idempotencyKey && { "idempotency-key": idempotencyKey }), "x-correlation-id": correlationId,
        },
        ...(body && { body: JSON.stringify(body) }),
      });
      const limit = path && path !== marketMatchesPath ? 4 * 1024 * 1024 : 32 * 1024;
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body || []) {
        size += chunk.length;
        if (size > limit) fail("CRM_RESULT_INVALID", "The Web response exceeded its size limit.", 502);
        chunks.push(chunk);
      }
      let result;
      try { result = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { fail("CRM_RESULT_INVALID", "Web returned an invalid response.", 502); }
      if (!response.ok) {
        const rawCode = typeof result?.error === "string" ? result.error : result?.error?.code;
        const code = typeof rawCode === "string" ? rawCode.slice(0, 100) : "CRM_PROVIDER_UNAVAILABLE";
        const status = response.status >= 400 && response.status < 500 ? response.status : 503;
        fail(code, status === 503 ? "The Web CRM service is unavailable." : "The Web request was denied.", status);
      }
      return result;
    } catch (error) {
      if (error instanceof PlatformContractError) throw error;
      fail("CRM_PROVIDER_UNAVAILABLE", "The Web CRM service is unavailable.");
    } finally {
      clearTimeout(timeout);
    }
    } catch (error) {
      const failure = error instanceof PlatformContractError ? error : new PlatformContractError("CRM_PROVIDER_UNAVAILABLE", "The Web CRM service is unavailable.", 503);
      failure.requestId = correlationId;
      if (failure.status >= 500) {
        const code = /^[A-Za-z0-9._:-]{1,100}$/.test(failure.code) ? failure.code : "CRM_PROVIDER_UNAVAILABLE";
        console.error(JSON.stringify({ service: "ouj-chat", event: "crm.upstream.failed", requestId: correlationId, code, status: failure.status }));
        failure.crmLogged = true;
      }
      throw failure;
    }
  }
  return {
    async createTask({ command, actorAuthorization, idempotencyKey, correlationId } = {}) {
      return validateCrmTaskResultV1(await request({ method: "POST", body: command, actorAuthorization, idempotencyKey, correlationId }));
    },
    async readMarketMatches({ actorAuthorization, correlationId }) {
      // The service endpoint is often private. Only the configured browser login origin is navigable.
      const origin = publicOrigin(webAuthorizeUrl, allowHttp);
      if (!origin) fail("CRM_PROVIDER_UNAVAILABLE", "Web links are unavailable.");
      const result = await request({ path: marketMatchesPath, method: "GET", actorAuthorization, correlationId });
      return marketLinks(result, origin);
    },
    readListings: ({ actorAuthorization, query, correlationId }) => request({ path: "/api/internal/v1/chat/my-listings", method: "GET", actorAuthorization, query, correlationId }),
    readWorkReport: ({ actorAuthorization, query, correlationId }) => request({ path: "/api/internal/v1/chat/work-report", method: "GET", actorAuthorization, query, correlationId }),
    readActivityReport: ({ actorAuthorization, query, correlationId }) => request({ path: "/api/internal/v1/chat/activity-report", method: "GET", actorAuthorization, query, correlationId }),
    readTaskRecipients: ({ actorAuthorization, query, correlationId }) => request({ path: "/api/internal/v1/chat/task-recipients", method: "GET", actorAuthorization, query, correlationId }),
    submitWorkReport: ({ actorAuthorization, body, idempotencyKey, correlationId }) => request({ path: "/api/internal/v1/chat/work-report", method: "POST", actorAuthorization, body, idempotencyKey, correlationId }),
  };
}
