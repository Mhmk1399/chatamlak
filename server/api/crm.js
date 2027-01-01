import crypto from "node:crypto";
import { buildCrmTaskCommandV1 } from "../lib/crmTaskCommand.js";
import { activityReportRoster } from "../lib/activityReportCard.js";

const fail = (code, message, status = 400) => { throw Object.assign(new Error(message), { code, status }); };

export function registerCrmRoutes(app, deps = {}) {
  app.use("/api/integrations/crm", (req, res, next) => {
    const candidate = req.get("x-correlation-id") || "";
    req.crmCorrelationId = /^[A-Za-z0-9._:-]{1,128}$/.test(candidate) ? candidate : crypto.randomUUID();
    res.set("X-Correlation-Id", req.crmCorrelationId);
    next();
  });
  async function currentActor(req, res) {
    res.set("Cache-Control", "private, no-store");
    const session = await deps.getSessionFromRequest?.(req, { forceRefresh: true });
    if (!session) fail("NOT_AUTHENTICATED", "Sign in is required.", 401);
    if (session.auth_kind !== "web_federated" || !session.web_subject || !session.crm_actor_authorization) {
      fail("CRM_WEB_IDENTITY_REQUIRED", "Sign in with your Ouj Melk account to access personal records.", 403);
    }
    return session.crm_actor_authorization;
  }

  for (const [path, action, allowed, project] of [
    ["my-listings", "readListings", ["page", "limit", "query", "transaction"]],
    ["market-matches", "readMarketMatches", []],
    ["work-report", "readWorkReport", ["templateCursor", "reportCursor"]],
    ["activity-report", "readActivityReport", ["cursor"], activityReportRoster],
    ["task-recipients", "readTaskRecipients", []],
  ]) {
    app.get("/api/integrations/crm/" + path, async (req, res) => {
      const actorAuthorization = await currentActor(req, res);
      const query = req.query;
      if (Object.entries(query).some(([key, value]) => !allowed.includes(key) || typeof value !== "string" || value.length > 200)) {
        fail("CRM_QUERY_INVALID", "The requested filter is invalid.");
      }
      if (!deps.crmTaskClient?.[action]) fail("CRM_PROVIDER_UNAVAILABLE", "The Web service is unavailable.", 503);
      const data = await deps.crmTaskClient[action]({ actorAuthorization, query, correlationId: req.crmCorrelationId });
      res.json(project ? project(data) : data);
    });
  }

  app.post("/api/integrations/crm/work-report", async (req, res) => {
    const actorAuthorization = await currentActor(req, res);
    if (!req.is("application/json")) fail("REPORT_INPUT_INVALID", "Send the form as JSON.", 415);
    const body = req.body;
    if (!body || Object.keys(body).some(key => !["templateId", "answers", "reportDay"].includes(key)) ||
      typeof body.templateId !== "string" || !body.answers || typeof body.answers !== "object" || Array.isArray(body.answers)) {
      fail("REPORT_INPUT_INVALID", "The report form is invalid.");
    }
    const idempotencyKey = req.get("idempotency-key") || "";
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) fail("CRM_IDEMPOTENCY_REQUIRED", "A stable idempotency key is required.");
    if (!deps.crmTaskClient?.submitWorkReport) fail("CRM_PROVIDER_UNAVAILABLE", "The Web service is unavailable.", 503);
    res.json(await deps.crmTaskClient.submitWorkReport({ actorAuthorization, body, idempotencyKey, correlationId: req.crmCorrelationId }));
  });

  app.post("/api/integrations/crm/tasks", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const session = await deps.getSessionFromRequest?.(req, { forceRefresh: true });
    if (!session) return res.status(401).json({ error: { code: "NOT_AUTHENTICATED", message: "Sign in is required." } });
    if (session.auth_kind !== "web_federated" || !session.web_subject) {
      fail("CRM_WEB_IDENTITY_REQUIRED", "A federated Ouj Melk Web session is required.", 403);
    }
    if (!session.crm_actor_authorization) {
      fail("CRM_ACTOR_AUTHORIZATION_REQUIRED", "Sign in with Ouj Melk again before creating a CRM task.", 403);
    }
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body) || Object.keys(req.body).some((key) => !["conversationId", "task"].includes(key))) {
      fail("CRM_TASK_INVALID", "The CRM task input is invalid.", 400);
    }
    const conversationId = String(req.body.conversationId || "").trim();
    if (!await deps.isMember?.(conversationId, session.id)) {
      fail("CRM_CONVERSATION_DENIED", "The source conversation is not available to this account.", 403);
    }
    const idempotencyKey = String(req.headers["idempotency-key"] || "").trim();
    const command = buildCrmTaskCommandV1({ conversationId, task: req.body.task });
    if (!deps.crmTaskClient?.createTask) fail("CRM_PROVIDER_UNAVAILABLE", "The Web CRM service is unavailable.", 503);
    const correlationId = req.crmCorrelationId;
    const result = await deps.crmTaskClient.createTask({
      command,
      actorAuthorization: session.crm_actor_authorization,
      idempotencyKey,
      correlationId,
    });
    res.set("X-Correlation-Id", result.correlationId);
    return res.status(result.deduped ? 200 : 201).json(result);
  });
}
