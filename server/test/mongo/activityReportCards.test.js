import { describe, expect, it } from "vitest";
import { alice, bob, db, group, R } from "./helpers.js";
import { activityReportIntent } from "../../lib/activityReportCard.js";

describe("activity report storage", () => {
  it("keeps the original encrypted snapshot across concurrent retries, sync and pinning, with private selectors", async () => {
    const chat = await group();
    const card = { version: 1, scope: "member", days: 7, name: "Example consultant", role: "consultant", total: 3 };
    const memberId = "a00efe56632d9a9d770745ae";
    const marker = activityReportIntent({ ...card, memberId });
    const save = (snapshot, intent = marker) => R.createOrReuseMessage(chat, alice, "گزارش عملکرد", null, null,
      "send-report", { activityReportCard: snapshot, activityReportIntent: intent });
    const [a, b] = await Promise.all([save(card), save(card)]);
    expect(a.id).toBe(b.id);
    expect(a.deduped).not.toBe(b.deduped);
    expect(await save({ ...card, total: 8 })).toMatchObject({ deduped: true, conflict: false, activityReportCard: card });
    const otherMarker = activityReportIntent({ ...card, memberId: "a00efe56632d9a9d770745af" });
    expect(await save(card, otherMarker)).toMatchObject({ conflict: true, reportConflict: true });
    expect(await R.createOrReuseMessage(chat, alice, "body", null, null, "send-report")).toMatchObject({ reportConflict: true });
    const row = await db.collection("chat_messages").findOne({ id: a.id });
    expect(row.activity_report_json).toBeTruthy();
    expect(row.activity_report_json).not.toContain(card.name);
    expect(row.activity_report_json).not.toContain(marker);
    expect(await R.findMessageById(a.id, { includeReportIntent: true })).toMatchObject({ activityReportIntent: marker });
    const history = await R.getMessages(chat, { viewerUserId: bob });
    expect(history.messages).toMatchObject([{ activityReportCard: card }]);
    expect(history.messages[0]).not.toHaveProperty("activity_report_json");
    expect(history.messages[0]).not.toHaveProperty("activityReportIntent");
    expect(await R.messagingDb.messageChanges(bob, chat, [a.id])).toMatchObject([{ activityReportCard: card }]);
    await R.messagingDb.pin(chat, a.id, alice, true);
    expect((await R.messagingDb.messageExtras(chat, bob, [a.id])).pinnedMessages[0]).toMatchObject({ activityReportCard: card });
    await R.hideMessageForEveryone(a.id);
    expect(await R.messagingDb.messageChanges(bob, chat, [a.id])).toEqual([{ id: a.id, deleted: true }]);
  });
});
