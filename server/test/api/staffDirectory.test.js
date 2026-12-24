import { describe, test, expect, vi } from "vitest";
import request from "supertest";
import { makeApp } from "../helpers/makeApp.js";
import { createStaffDirectory } from "../../lib/staffDirectory.js";

const subject = "a".repeat(24);
const id = "b".repeat(24);
const actor = { id: "1", username: "alice", auth_kind: "web_federated", web_subject: subject,
  web_authorization_established_at: new Date().toISOString(), web_scopes: ["chat:access"] };
const user = { id: "2", username: "bob", nickname: "Neda" };
function setup({ users = [{ id, name: "Neda", role: "supervisor" }], session = actor, links = [], overrides = {} } = {}) {
  const directory = vi.fn(async () => ({ users, nextCursor: null }));
  const provisionNativeWebUser = vi.fn(async () => ({ user, link: { status: "active" } }));
  const repository = { provisionNativeWebUser, staffLinks: async () => links };
  const createChat = vi.fn(() => "example");
  const addChatMember = vi.fn();
  const notify = vi.fn();
  const { app } = makeApp({ deps: {
    sendPushNotificationToUsers: notify, listMutedUserIdsForChat: async () => [],
    staffDirectory: createStaffDirectory({ client: { directory }, repository }),
    nativeAuthMode: "federated", requireSession: () => session,
    findUserByUsername: name => name === "alice" ? actor : name === "bob" ? user : null,
    findDmChat: () => null, createChat, addChatMember, findChatByGroupUsername: () => null,
    ...overrides,
  } });
  return { app, directory, provisionNativeWebUser, createChat, addChatMember, notify };
}
describe("Ouj colleagues", () => {
  test("browses before typing without writing accounts or trusting a browser actor", async () => {
    const { app, directory, provisionNativeWebUser } = setup();
    const res = await request(app).get("/api/users?directory=1&subject=other").expect(200);
    expect(directory).toHaveBeenCalledWith(expect.objectContaining({ subject, query: "" }));
    expect(res.body.users).toEqual([expect.objectContaining({ nickname: "Neda", staffRole: "supervisor", username: "staff:" + id })]);
    expect(provisionNativeWebUser).not.toHaveBeenCalled();
    expect(res.headers["cache-control"]).toContain("no-store");
  });
  test("provisions a first-time recipient only after validation on send", async () => {
    const { app, provisionNativeWebUser, addChatMember } = setup();
    await request(app).post("/api/chats/dm").send({ from: "alice", to: "staff:" + id }).expect(200);
    expect(provisionNativeWebUser).toHaveBeenCalledWith(expect.objectContaining({ webUserId: id, nickname: "Neda" }));
    expect(addChatMember).toHaveBeenCalledWith("example", "2", "member");
  });
  test.each(["group", "channel"])("resolves selected people before creating a %s", async type => {
    const { app, addChatMember, notify } = setup();
    await request(app).post("/api/chats/group").send({ type, creator: "alice", nickname: "Team", username: "owj_team", members: ["staff:" + id] }).expect(200);
    expect(addChatMember).toHaveBeenCalledWith("example", "2", "member");
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith(["2"], expect.objectContaining({
      title: "Team", data: { chatId: "example", event: "joined_" + type },
    })));
  });
  test("a disabled or out-of-office account cannot be added", async () => {
    const { app, createChat, provisionNativeWebUser } = setup({ users: [] });
    await request(app).post("/api/chats/group").send({ creator: "alice", nickname: "Test", username: "example", members: ["staff:" + id] }).expect(403);
    expect(provisionNativeWebUser).not.toHaveBeenCalled();
    expect(createChat).not.toHaveBeenCalled();
  });
  test.each(["group", "channel"])("only new members of an existing %s are checked and notified", async type => {
    const chatId = "e49017a4-70af-40ad-a6fb-7645e075d870";
    const { app, notify, addChatMember, directory, provisionNativeWebUser } = setup({
      links: [{ web_user_id: id, status: "active", user }],
      overrides: {
        findChatById: () => ({ id: chatId, type }),
        listChatMembers: () => [{ ...actor, role: "owner" }, { id: "3", username: "existing" }],
      },
    });
    await request(app).put("/api/chats/group/" + chatId).send({
      username: "alice", nickname: "Team", groupUsername: "owj_team", members: ["existing", "bob", "bob"],
    }).expect(200);
    expect(directory).toHaveBeenCalledWith(expect.objectContaining({ subjects: [id] }));
    expect(provisionNativeWebUser).not.toHaveBeenCalled();
    expect(addChatMember).toHaveBeenCalledExactlyOnceWith(chatId, "2", "member");
    await vi.waitFor(() => expect(notify).toHaveBeenCalledExactlyOnceWith(["2"], expect.objectContaining({ title: "Team" })));
  });
  test("does not accept an existing Chat username if Web access was revoked after search", async () => {
    const { app, createChat, directory } = setup({ users: [], links: [{ web_user_id: id, status: "active", user }] });
    await request(app).post("/api/chats/dm").send({ from: "alice", to: "bob" }).expect(403);
    expect(directory).toHaveBeenCalledWith(expect.objectContaining({ subjects: [id] }));
    expect(createChat).not.toHaveBeenCalled();
  });
  test("denies unlinked sessions and never falls back to local users", async () => {
    const { app, directory } = setup({ session: { ...actor, auth_kind: "native_local" } });
    await request(app).get("/api/users?directory=1").expect(403);
    expect(directory).not.toHaveBeenCalled();
  });
});
