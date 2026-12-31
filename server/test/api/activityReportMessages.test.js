import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { makeApp, makeUserStore } from "../helpers/makeApp.js";
import { createCrmTaskClient } from "../../lib/crmTaskClient.js";
import { activityReportIntent } from "../../lib/activityReportCard.js";

const user = { id: "883180f9-12e1-47b9-af0a-1c956df5fc57", username: "alice", role: "user" };
const chatId = "15253a6e-0de7-4e35-a858-d4f97351b50a";
const messageId = "1882af17-0bde-44cb-9c1a-65c43ef21a0f";
const memberId = "a00efe56632d9a9d770745ae";
const self = { name: "Anna", role: "supervisor", id: "a00efe56632d9a9d770745af" };
const session = { ...user, auth_kind: "web_federated", web_subject: self.id, crm_actor_authorization: "delegated-proof" };
const ref = { days: 1, scope: "self" };
const input = { chatId, username: user.username, clientRequestId: "send-today", activityReportRef: ref };
const card = {
  ...ref, version: 1, from: "2026-10-12T20:30:00.000Z", to: "2026-10-13T10:14:03.123Z",
  name: self.name, role: self.role, total: 3, memberCount: 1, members: [],
  counts: { calls: 2, visits: 1, promotions: 0, tasks: 0, deals: 0, listings: 0, customers: 0, supplemental_reports: 0, other: 0 },
  outcomes: { listingUpgrades: 0, connectedCalls: 1, unansweredCalls: 1, plannedInspections: 0, plannedVisits: 1,
    recordedVisits: 0, completedInspections: 0, completedTasks: 0 },
};

function fixture(overrides = {}) {
  const deps = {
    getSessionFromRequest: vi.fn(async () => session), requireSession: vi.fn(async () => session),
    findChatById: () => ({ id: chatId, type: "group" }), isMember: () => true, getChatMemberRole: () => "owner",
    findMessageIdByClientRequestId: () => null, messagingDb: { isMessageVisible: () => true },
    crmTaskClient: { readActivityReport: vi.fn(async () => ({ ...card, id: self.id, notes: "omit" })) },
    createOrReuseMessage: vi.fn(async () => ({ id: messageId, deduped: false })), emitChatEvent: vi.fn(),
    ...overrides,
  };
  const { app } = makeApp({ userStore: makeUserStore([user]), deps });
  return { app, ...deps, read: deps.crmTaskClient.readActivityReport };
}

describe("CRM activity report cards", () => {
  it("only exposes the authorized roster to a federated sender and rejects proxying other selectors", async () => {
    const { app, read, getSessionFromRequest } = fixture();
    const member = { id: memberId, name: "Sam", role: "consultant" };
    read.mockResolvedValue({ self, members: [{ ...member, notes: "omit" }], nextCursor: memberId });
    const url = "/api/integrations/crm/activity-report";
    const result = await request(app).get(url).query({ cursor: memberId }).expect(200);
    expect(result.body).toEqual({ self, members: [member], nextCursor: memberId });
    expect(result.headers["cache-control"]).toContain("no-store");
    expect(getSessionFromRequest).toHaveBeenCalledWith(expect.anything(), { forceRefresh: true });
    expect(read).toHaveBeenCalledWith({ actorAuthorization: session.crm_actor_authorization,
      query: { cursor: memberId }, correlationId: result.headers["x-correlation-id"] });
    await request(app).get(url).query({ days: 1, scope: "self" }).expect(400);
    getSessionFromRequest.mockResolvedValue(user);
    await request(app).get(url).expect(403);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("publishes only the authoritative, allowlisted snapshot to storage, the sender and realtime", async () => {
    const { app, read, createOrReuseMessage, emitChatEvent } = fixture();
    const { body } = await request(app).post("/api/messages").send(input).expect(200);
    expect(read).toHaveBeenCalledExactlyOnceWith({ actorAuthorization: session.crm_actor_authorization, query: ref });
    expect(body.activityReportCard).toEqual(card);
    expect(body).not.toHaveProperty("activityReportIntent");
    const saved = createOrReuseMessage.mock.calls[0];
    expect(saved[6]).toEqual({ activityReportCard: card, activityReportIntent: activityReportIntent(ref) });
    expect(saved[2]).not.toContain(self.name);
    expect(emitChatEvent).toHaveBeenCalledWith(chatId, expect.objectContaining({ type: "chat_message", activityReportCard: card }));
    expect(emitChatEvent.mock.calls[0][1]).not.toHaveProperty("activityReportIntent");
  });

  it("calls the right Web endpoint with the scope, session proof and server token; forwards Web denials", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: "CRM_SCOPE_DENIED" }, { status: 403 }));
    const crmTaskClient = createCrmTaskClient({ endpoint: "https://web.test/api/internal/v1/crm/tasks", serviceToken: "x".repeat(32), fetchImpl });
    const { app, createOrReuseMessage } = fixture({ crmTaskClient });
    const query = { scope: "member", memberId, days: 7 };
    await request(app).post("/api/messages").send({ ...input, activityReportRef: query }).expect(403);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(new URL(url).pathname).toBe("/api/internal/v1/chat/activity-report");
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({ ...query, days: "7" });
    expect(init).toMatchObject({ method: "GET", headers: { authorization: "Bearer " + "x".repeat(32),
      "x-owj-actor-authorization": session.crm_actor_authorization } });
    expect(createOrReuseMessage).not.toHaveBeenCalled();
  });

  it("rejects forged fields, ambiguous selectors, native senders and unauthorized chats before contacting Web", async () => {
    for (const [deps, payload, status] of [
      [{}, { activityReportCard: card }, 400],
      [{}, { listingRef: { id: memberId, origin: "manual" } }, 400],
      [{}, { body: "Changed report" }, 400],
      [{}, { clientRequestId: "" }, 400],
      [{}, { topicId: { invalid: true } }, 400],
      [{}, { chatId: [chatId] }, 400],
      [{ getSessionFromRequest: () => ({ ...session, id: "another-account" }) }, {}, 403],
      [{}, { activityReportRef: { ...ref, total: 999 } }, 400],
      [{}, { activityReportRef: { ...ref, memberId } }, 400],
      [{}, { activityReportRef: { days: 30, scope: "member" } }, 400],
      [{}, { activityReportRef: { days: 7, scope: "team", role: "superadmin" } }, 400],
      [{}, { activityReportRef: { ...ref, days: 100 } }, 400],
      [{ getSessionFromRequest: () => user }, {}, 403],
      [{ isMember: () => false }, {}, 403],
      [{ findChatById: () => ({ type: "channel" }), getChatMemberRole: () => "member" }, {}, 403],
      [{ getChatMemberRole: () => "member", messagingDb: { policy: () => ({ members_can_send: 1, members_can_upload: 0 }) } }, {}, 403],
    ]) {
      const { app, read, createOrReuseMessage } = fixture(deps);
      await request(app).post("/api/messages").send({ ...input, ...payload }).expect(status);
      expect(read).not.toHaveBeenCalled();
      expect(createOrReuseMessage).not.toHaveBeenCalled();
    }
  });

  it("keeps total team counts, omits private member fields, rejects mismatched upstream results", async () => {
    const { app, read, createOrReuseMessage } = fixture();
    const team = { days: 30, scope: "team", role: "consultant" };
    const member = { role: team.role, name: "Sam", total: 3 };
    const snapshot = { ...card, ...team, name: "", members: [member] };
    read.mockResolvedValueOnce({ ...snapshot, members: [{ ...member, id: memberId, private: "omit" }] });
    const { body } = await request(app).post("/api/messages").send({ ...input, activityReportRef: team }).expect(200);
    expect(body.activityReportCard).toEqual(snapshot);
    await request(app).post("/api/messages").send({ ...input, activityReportRef: team }).expect(502);
    read.mockResolvedValueOnce({ ...card, total: 22 });
    await request(app).post("/api/messages").send(input).expect(502);
    expect(createOrReuseMessage).toHaveBeenCalledOnce();
  });

  it("reuses the same visible snapshot on retry, refuses different selectors, never revives hidden cards", async () => {
    const previous = { id: messageId, activityReportCard: card, activityReportIntent: activityReportIntent(ref) };
    const visible = vi.fn(() => true);
    const { app, read, createOrReuseMessage } = fixture({ findMessageIdByClientRequestId: () => messageId,
      findMessageById: () => previous, messagingDb: { isMessageVisible: visible } });
    const first = await request(app).post("/api/messages").send(input).expect(200);
    expect(first.body).toMatchObject({ deduped: true, activityReportCard: card });
    await request(app).post("/api/messages").send({ ...input, activityReportRef: { ...ref, days: 3 } }).expect(409);
    visible.mockReturnValue(false);
    const hidden = await request(app).post("/api/messages").send(input).expect(200);
    expect(hidden.body).not.toHaveProperty("activityReportCard");
    expect(read).not.toHaveBeenCalled();
    expect(createOrReuseMessage).not.toHaveBeenCalled();
  });

  it("refuses editing, only forwarding the original visible card", async () => {
    const createMessage = vi.fn(() => "forwarded");
    const visible = vi.fn(() => true);
    const { app } = fixture({ createMessage, messagingDb: { isMessageVisible: visible },
      findMessageById: () => ({ id: messageId, chat_id: chatId, user_id: user.id, activityReportCard: card }) });
    const payload = { username: user.username, body: "modified", sourceMessageId: messageId, targetChatIds: [chatId] };
    await request(app).post("/api/messages/edit").send({ ...payload, chatId, messageId }).expect(400);
    await request(app).post("/api/messages/forward").send(payload).expect(200);
    expect(createMessage.mock.calls[0][2]).not.toBe(payload.body);
    expect(createMessage.mock.calls[0][6]).toEqual({ activityReportCard: card });
    visible.mockReturnValue(false);
    await request(app).post("/api/messages/forward").send(payload).expect(404);
    expect(createMessage).toHaveBeenCalledOnce();
  });
});
