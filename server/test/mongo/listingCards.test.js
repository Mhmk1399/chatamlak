import { describe, expect, it } from "vitest";
import { alice, bob, db, group, R } from "./helpers.js";

describe("listing card persistence", () => {
  it("preserves an encrypted snapshot across delivery, sync, pinning and repeated sends", async () => {
    const chat = await group();
    const card = { id: "a00efe56632d9a9d770745ae", listingOrigin: "crawler", title: "Example listing", rent: 0, photoUrl: "https://web.test/p.webp" };
    const save = snapshot => R.createOrReuseMessage(chat, alice, snapshot.title, null, null, "share-request", { listingCard: snapshot });
    const created = await save(card);
    const duplicate = await save({ ...card, title: "Upstream price changed" });
    expect(duplicate).toMatchObject({ id: created.id, listingCard: card, deduped: true, conflict: false });
    expect(await save({ ...card, listingOrigin: "manual" })).toMatchObject({ conflict: true, listingConflict: true });
    const stored = await db.collection("chat_messages").findOne({ id: created.id });
    expect(stored.listing_card_json).toBeTruthy();
    expect(stored.listing_card_json).not.toContain(card.photoUrl);
    const history = await R.getMessages(chat, { viewerUserId: bob });
    expect(history.messages[0]).toMatchObject({ listingCard: card });
    expect(history.messages[0]).not.toHaveProperty("listing_card_json");
    expect(await R.messagingDb.messageChanges(bob, chat, [created.id])).toMatchObject([{ listingCard: card }]);
    await R.messagingDb.pin(chat, created.id, alice, true);
    expect((await R.messagingDb.messageExtras(chat, bob, [created.id])).pinnedMessages[0]).toMatchObject({ listingCard: card });
    expect(await R.messagingDb.isMessageVisible(bob, chat, created.id)).toBe(true);
    await R.hideMessageForEveryone(created.id);
    expect(await R.messagingDb.isMessageVisible(bob, chat, created.id)).toBe(false);
    expect(await R.messagingDb.messageChanges(bob, chat, [created.id])).toEqual([{ id: created.id, deleted: true }]);
  });
});
