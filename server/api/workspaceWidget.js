const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
};

class WorkspaceWidgetError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = "WorkspaceWidgetError";
    this.code = code;
    this.status = status;
  }
}

function fail(code, message, status) {
  throw new WorkspaceWidgetError(code, message, status);
}

function webSubject(value) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!/^[a-f0-9]{24}$/i.test(normalized)) {
    fail("WIDGET_REQUEST_INVALID", "The Web identity is invalid.", 400);
  }
  return normalized;
}

function unreadCount(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(999_999, Math.max(0, Math.trunc(parsed)));
}

function errorResponse(res, error) {
  const known = error instanceof WorkspaceWidgetError;
  res.set(PRIVATE_HEADERS);
  return res.status(known ? error.status : 503).json({
    error: {
      code: known ? error.code : "WIDGET_PROVIDER_UNAVAILABLE",
      message: known ? error.message : "The Chat notification service is unavailable.",
    },
  });
}

export function registerWorkspaceWidgetRoutes(app, deps = {}) {
  app.post("/internal/v1/widget/conversations", async (req, res) => {
    try {
      if (typeof deps.verifyWebServiceRequest !== "function" || !await deps.verifyWebServiceRequest(req, { requiredScope: "chat:widget:unread" })) {
        fail("WIDGET_SERVICE_UNAUTHORIZED", "The Web service credential is invalid.", 401);
      }
      const bodyKeys = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? Object.keys(req.body) : [];
      if (bodyKeys.length !== 1 || bodyKeys[0] !== "webSubject") fail("WIDGET_REQUEST_INVALID", "The widget request is invalid.", 400);
      const subject = webSubject(req.body?.webSubject);
      if (typeof deps.findPlatformIdentityLinkByWebUserId !== "function" || typeof deps.listChatsForUser !== "function") fail("WIDGET_PROVIDER_UNAVAILABLE", "Chat identity persistence is unavailable.", 503);
      const link = await deps.findPlatformIdentityLinkByWebUserId("owj-web", subject);
      if (!link || link.status !== "active" || !link.chat_user_id) {
        res.set(PRIVATE_HEADERS); return res.json({ version: 1, linked: false, unreadCount: 0, conversations: [] });
      }
      const rows = await deps.listChatsForUser(link.chat_user_id);
      if (!Array.isArray(rows)) fail("WIDGET_PROVIDER_UNAVAILABLE", "Chat persistence is unavailable.", 503);
      const conversations = rows.flatMap((row) => {
        const id = typeof row.id === "string" ? row.id : "";
        const count = unreadCount(row.unread_count);
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || Number(row.muted) || !count) return [];
        const title = typeof row.name === "string" ? row.name.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 120) : "";
        return [{ id, title: title || "گفت‌وگو", unreadCount: count }];
      });
      res.set(PRIVATE_HEADERS);
      return res.json({ version: 1, linked: true, unreadCount: unreadCount(conversations.reduce((sum, item) => sum + item.unreadCount, 0)), conversations: conversations.slice(0, 20) });
    } catch (error) { return errorResponse(res, error); }
  });
  app.post("/internal/v1/widget/unread", async (req, res) => {
    try {
      if (typeof deps.verifyWebServiceRequest !== "function") {
        fail("WIDGET_PROVIDER_UNAVAILABLE", "Web service authentication is unavailable.", 503);
      }
      const service = await deps.verifyWebServiceRequest(req, {
        requiredScope: "chat:widget:unread",
      });
      if (!service) {
        fail("WIDGET_SERVICE_UNAUTHORIZED", "The Web service credential is invalid.", 401);
      }
      const bodyKeys = req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? Object.keys(req.body)
        : [];
      if (bodyKeys.length !== 1 || bodyKeys[0] !== "webSubject") {
        fail("WIDGET_REQUEST_INVALID", "The widget request is invalid.", 400);
      }
      const subject = webSubject(req.body?.webSubject);
      if (
        typeof deps.findPlatformIdentityLinkByWebUserId !== "function" ||
        typeof deps.getTotalUnreadCount !== "function"
      ) {
        fail("WIDGET_PROVIDER_UNAVAILABLE", "Chat identity persistence is unavailable.", 503);
      }

      const link = await deps.findPlatformIdentityLinkByWebUserId("owj-web", subject);
      if (!link || link.status !== "active" || !link.chat_user_id) {
        res.set(PRIVATE_HEADERS);
        return res.json({ version: 1, linked: false, unreadCount: 0 });
      }

      const total = await deps.getTotalUnreadCount(link.chat_user_id);
      res.set(PRIVATE_HEADERS);
      return res.json({
        version: 1,
        linked: true,
        unreadCount: unreadCount(total),
      });
    } catch (error) {
      return errorResponse(res, error);
    }
  });
}

export { WorkspaceWidgetError };
