import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { registerWorkspaceWidgetRoutes } from "../../api/workspaceWidget.js";

function fixture(overrides = {}) {
  const deps = {
    verifyWebServiceRequest: vi.fn(async () => ({
      service: "owj-web",
      scope: "chat:widget:unread",
    })),
    findPlatformIdentityLinkByWebUserId: vi.fn(async () => ({
      provider: "owj-web",
      web_user_id: "507f1f77bcf86cd799439011",
      chat_user_id: "chat-user-1",
      status: "active",
    })),
    getTotalUnreadCount: vi.fn(async () => 7),
    ...overrides,
  };
  const app = express();
  app.use(express.json({ limit: "4kb" }));
  registerWorkspaceWidgetRoutes(app, deps);
  return { app, deps };
}

describe("admin workspace widget API", () => {
  it("returns only the bounded unread total for an active linked Web identity", async () => {
    const { app, deps } = fixture();
    const response = await request(app)
      .post("/internal/v1/widget/unread")
      .send({ webSubject: "507f1f77bcf86cd799439011" });

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store, max-age=0");
    expect(response.body).toEqual({ version: 1, linked: true, unreadCount: 7 });
    expect(deps.verifyWebServiceRequest).toHaveBeenCalledWith(
      expect.anything(),
      { requiredScope: "chat:widget:unread" },
    );
    expect(deps.getTotalUnreadCount).toHaveBeenCalledWith("chat-user-1");
  });

  it("does not reveal whether an unlinked or inactive identity exists", async () => {
    const { app, deps } = fixture({
      findPlatformIdentityLinkByWebUserId: vi.fn(async () => null),
    });
    const response = await request(app)
      .post("/internal/v1/widget/unread")
      .send({ webSubject: "507f1f77bcf86cd799439011" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ version: 1, linked: false, unreadCount: 0 });
    expect(deps.getTotalUnreadCount).not.toHaveBeenCalled();
  });

  it("fails closed for an invalid service credential or malformed subject", async () => {
    const denied = fixture({ verifyWebServiceRequest: vi.fn(async () => null) });
    const deniedResponse = await request(denied.app)
      .post("/internal/v1/widget/unread")
      .send({ webSubject: "507f1f77bcf86cd799439011" });
    expect(deniedResponse.status).toBe(401);
    expect(deniedResponse.body.error.code).toBe("WIDGET_SERVICE_UNAUTHORIZED");

    const malformed = fixture();
    const malformedResponse = await request(malformed.app)
      .post("/internal/v1/widget/unread")
      .send({ webSubject: "<invalid>" });
    expect(malformedResponse.status).toBe(400);
    expect(malformedResponse.body.error.code).toBe("WIDGET_REQUEST_INVALID");
  });

  it("clamps an unexpectedly large count before returning it to the browser", async () => {
    const { app } = fixture({ getTotalUnreadCount: vi.fn(async () => 9_999_999) });
    const response = await request(app)
      .post("/internal/v1/widget/unread")
      .send({ webSubject: "507f1f77bcf86cd799439011" });
    expect(response.body.unreadCount).toBe(999_999);
  });
});
