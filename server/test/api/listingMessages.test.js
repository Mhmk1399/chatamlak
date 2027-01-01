import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { makeApp, makeUserStore } from "../helpers/makeApp.js";

const chatId = "15253a6e-0de7-4e35-a858-d4f97351b50a";
const userId = "883180f9-12e1-47b9-af0a-1c956df5fc57";
const id = "a00efe56632d9a9d770745ae";
const ref = { id, origin: "crawler" };
const listing = { id, title: "واحد اجاره", listingOrigin: "crawler", transaction: "rent", location: "ونک", area: 85, rooms: 1,
  totalPrice: null, deposit: 10, rent: 0, photoUrl: "https://web.test/photo.jpg" };
const input = { chatId, username: "alice", clientRequestId: "share-once", listingRef: ref };

function fixture(overrides = {}) {
  const user = { id: userId, username: "alice", banned: false, role: "user" };
  const session = { ...user, auth_kind: "web_federated", web_subject: id, crm_actor_authorization: "delegated-proof" };
  const readListings = vi.fn(async () => ({ listing: { ...listing, privateNotes: "omit me" } }));
  const publish = vi.fn(async () => ({ id: "msg", deduped: false }));
  const emitChatEvent = vi.fn();
  const deps = { getSessionFromRequest: vi.fn(async () => session), requireSession: vi.fn(async () => session),
    findChatById: vi.fn(async () => ({ id: chatId, type: "group" })), isMember: vi.fn(async () => true),
    findMessageIdByClientRequestId: vi.fn(async () => null), crmTaskClient: { readListings },
    createOrReuseMessage: publish, emitChatEvent, ...overrides };
  return { app: makeApp({ userStore: makeUserStore([user]), deps }).app, readListings, publish, emitChatEvent };
}

describe("listing messages", () => {
  it("publishes only Web's owner-scoped snapshot and sends it in the live event", async () => {
    const { app, readListings, publish, emitChatEvent } = fixture();
    const { body } = await request(app).post("/api/messages").send(input).expect(200);
    expect(body.listingCard).toEqual(listing);
    expect(readListings).toHaveBeenCalledExactlyOnceWith({ actorAuthorization: "delegated-proof", query: ref });
    expect(publish.mock.calls[0][6].listingCard).toEqual(listing);
    expect(emitChatEvent).toHaveBeenCalledWith(chatId, expect.objectContaining({ type: "chat_message", listingCard: listing }));
  });
  it("rejects caller-supplied snapshots, non-members and unlinked accounts before reading Web", async () => {
    for (const [deps, payload, status] of [
      [{}, { ...input, listingCard: listing }, 400],
      [{}, { ...input, listingRef: { ...ref, title: "override" } }, 400],
      [{ isMember: () => false }, input, 403],
      [{ getSessionFromRequest: async () => ({ id: userId, username: "alice", auth_kind: "native_local" }) }, input, 403],
    ]) {
      const { app, readListings, publish } = fixture(deps);
      await request(app).post("/api/messages").send(payload).expect(status);
      expect(readListings).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    }
  });
  it("reuses the first snapshot on retry, including when the upstream listing is now unavailable", async () => {
    const { app, readListings, publish } = fixture({ findMessageIdByClientRequestId: () => "sent",
      findMessageById: () => ({ id: "sent", body: "آگهی ملک", listingCard: listing }) });
    const { body } = await request(app).post("/api/messages").send(input).expect(200);
    expect(body).toMatchObject({ id: "sent", listingCard: listing, deduped: true });
    await request(app).post("/api/messages").send({ ...input, listingRef: { ...ref, origin: "manual" } }).expect(409);
    expect(readListings).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it("preserves the original snapshot on forward and refuses text edits", async () => {
    const messageId = "1882af17-0bde-44cb-9c1a-65c43ef21a0f";
    const target = "61c916ab-342f-4a8c-bff1-d6d939de2864";
    const createMessage = vi.fn(() => "forward");
    const { app } = fixture({ createMessage, getChatMemberRole: () => "owner",
      findMessageById: () => ({ id: messageId, chat_id: chatId, user_id: userId, listingCard: listing }),
      messagingDb: { isMessageVisible: () => true },
    });
    await request(app).post("/api/messages/edit").send({ chatId, username: "alice", messageId, body: "Changed price" }).expect(400);
    await request(app).post("/api/messages/forward").send({ username: "alice", sourceMessageId: messageId,
      targetChatIds: [target], body: "Changed price" }).expect(200);
    expect(createMessage.mock.calls[0][2]).toContain(listing.title);
    expect(createMessage.mock.calls[0][6]).toEqual({ listingCard: listing });
  });
});

it("prevents imported source and authenticated image URLs in shared cards, including older snapshots", async () => {
  const { hydrateListingCard } = await import("../../lib/listingCard.js");
  for (const photoUrl of ["https://pics.kashano.ir/1.jpg", "https://s100.divarcdn.com/photo.jpg", "https://web.test/api/v1/market/catalog/secret/photos/0"]) {
    const card = { ...listing, title: listing.title + " | کاشانو", photoUrl };
    const { app } = fixture({ crmTaskClient: { readListings: async () => ({ listing: card }) } });
    const { body } = await request(app).post("/api/messages").send(input).expect(200);
    expect(body.listingCard).toEqual({ ...listing, photoUrl: null });
    expect(hydrateListingCard({ listing_card_json: JSON.stringify(card) }, { decryptText: value => value }).listingCard)
      .toEqual({ ...listing, photoUrl: null });
  }
});
