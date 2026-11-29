import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { makeApp } from "../helpers/makeApp.js";

const federated = { id: "chat-user", auth_kind: "web_federated", web_subject: "507f1f77bcf86cd799439011", crm_actor_authorization: "session-proof" };
function fixture(session = federated) {
  const getSessionFromRequest = vi.fn(async () => session);
  const readListings = vi.fn(async () => ({ listings: [], pagination: { currentPage: 1, totalPages: 0, total: 0 } }));
  const readWorkReport = vi.fn(async () => ({ today: "2026-11-28", templates: [], reports: [] }));
  const submitWorkReport = vi.fn(async () => ({ report: { id: "new-report" } }));
  const app = makeApp({ deps: { getSessionFromRequest, crmTaskClient: { readListings, readWorkReport, submitWorkReport } } }).app;
  return { app, readListings, readWorkReport, submitWorkReport, getSessionFromRequest };
}
const base = "/api/integrations/crm";
describe("private composer tools", () => {
  it("reads listings with the session proof and supported filters", async () => {
    const { app, readListings, getSessionFromRequest } = fixture();
    const res = await request(app).get(base + "/my-listings?page=2&transaction=rent").expect(200);
    expect(res.headers["cache-control"]).toContain("no-store");
    expect(readListings).toHaveBeenCalledWith({ actorAuthorization: "session-proof", query: { page: "2", transaction: "rent" } });
    expect(getSessionFromRequest).toHaveBeenCalledWith(expect.anything(), { forceRefresh: true });
    await request(app).get(base + "/my-listings?userId=another").expect(400);
    expect(readListings).toHaveBeenCalledTimes(1);
  });
  it("loads the personal report and submits only the form with its retry key", async () => {
    const { app, readWorkReport, submitWorkReport } = fixture();
    await request(app).get(base + "/work-report").expect(200);
    expect(readWorkReport).toHaveBeenCalledWith({ actorAuthorization: "session-proof", query: {} });
    const body = { templateId: "template", answers: { visits: 0 } };
    await request(app).post(base + "/work-report").send(body).expect(400);
    await request(app).post(base + "/work-report").set("Idempotency-Key", "report:test:01").send(body).expect(200);
    expect(submitWorkReport).toHaveBeenCalledExactlyOnceWith({ actorAuthorization: "session-proof", body, idempotencyKey: "report:test:01" });
  });
  it("relays scoped supervisor choices and structured answers without losing zero or unknown counts", async () => {
    const { app, readWorkReport, submitWorkReport } = fixture();
    const choices = { advisors: [{ id: "advisor-a", label: "Team member" }], kinds: [], periods: [] };
    readWorkReport.mockResolvedValueOnce({ today: "2026-11-28", templates: [], reports: [], supervisorReport: choices });
    const res = await request(app).get(base + "/work-report").expect(200);
    expect(res.body.supervisorReport).toEqual(choices);
    const daily = {
      activities: [{ kind: "contract", actions: ["handover"], advisorIds: ["advisor-a"], period: "last_month" }],
      performance: [{ advisorId: "advisor-a", listings: 0, promotions: null, promoted: true }],
    };
    const body = { templateId: "supervisor", answers: { daily }, reportDay: "2026-11-28" };
    await request(app).post(base + "/work-report").set("Idempotency-Key", "report:supervisor:01").send(body).expect(200);
    expect(submitWorkReport).toHaveBeenCalledExactlyOnceWith({ actorAuthorization: "session-proof", body, idempotencyKey: "report:supervisor:01" });
  });
  it.each([[null, 401], [{ auth_kind: "native_local" }, 403], [{ ...federated, crm_actor_authorization: null }, 403]])(
    "requires an authenticated linked account", async (session, status) => {
      const f = fixture(session);
      await request(f.app).get(base + "/my-listings").expect(status);
      await request(f.app).get(base + "/work-report").expect(status);
      await request(f.app).post(base + "/work-report").send({}).expect(status);
      expect(f.readListings).not.toHaveBeenCalled();
      expect(f.submitWorkReport).not.toHaveBeenCalled();
    });
});
