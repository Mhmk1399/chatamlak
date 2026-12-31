import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { MessageComposer } from "../../../src/components/chat/messages/MessageComposer.jsx";
import { MessagingContext } from "../../../src/hooks/chat/useMessagingTools.js";
import { clearChatDraft } from "../../../src/utils/chatDrafts.js";
import { setLocale, t } from "../../../src/i18n/locale.js";
import "../../../src/index.css";

const owner = "business-preview-user";
const chat = "business-preview-chat";
const defaults = { activeChatId: chat, draftAccountId: owner, currentUsername: "consultant", isDesktop: false,
  handleSend: vi.fn(), pendingUploadFiles: [], activeUploadProgress: null, fileUploadEnabled: true, setShowUploadMenu: vi.fn() };

const listings = [
  { id: "1", title: "West apartment", listingOrigin: "crawler", transaction: "rent" },
  { id: "2", title: "East house", listingOrigin: "manual", transaction: "sale" },
  { id: "3", title: "City house", listingOrigin: "manual", transaction: "sale" },
];
beforeEach(() => {
  vi.spyOn(window, "fetch").mockImplementation(async input => {
    const url = new URL(input, location.origin);
    if (url.pathname === "/api/integrations/crm/my-listings") {
      const rows = listings.filter(row =>
        (!url.searchParams.get("transaction") || row.transaction === url.searchParams.get("transaction")) &&
        row.title.includes(url.searchParams.get("query") || ""));
      return Response.json({ listings: rows, pagination: { currentPage: 1, totalPages: rows.length ? 1 : 0, total: rows.length } });
    }
    if (url.pathname === "/api/integrations/crm/activity-report") return Response.json({
      self: { id: "supervisor", role: "supervisor", name: "آزاده امینی" },
      members: [{ id: "consultant1", role: "consultant", name: "رها نوری" }], nextCursor: null,
    });
    if (url.pathname === "/api/integrations/crm/work-report") return Response.json({
      today: "2026-11-28", templates: [{ id: "daily", title: "Daily rounds", description: "", requiredWeekdays: [], fields: [{ key: "visits", label: "Visits", type: "number", required: true }] }], reports: [],
    });
    throw new Error("Unexpected request " + url.pathname);
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  clearChatDraft(owner, chat); clearChatDraft(owner, "other-business-chat");
  clearChatDraft("other-business-user", chat);
  setLocale("en"); document.documentElement.classList.remove("dark");
  await page.viewport(1280, 800);
});

function Fixture(props) {
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  return <div className="fixed inset-x-0 bottom-0"><MessageComposer {...defaults} {...props} showUploadMenu={showUploadMenu} setShowUploadMenu={setShowUploadMenu} /></div>;
}

async function openPreview(label, keyboard = false) {
  const trigger = page.getByRole("button", { name: t("Attach file"), exact: true });
  if (keyboard) { trigger.element().focus(); await userEvent.keyboard("{Enter}"); }
  else await trigger.click();
  const item = page.getByRole("menuitem", { name: t(label), exact: true });
  await expect.element(item).toBeVisible();
  if (keyboard) { await userEvent.keyboard("{End}"); if (label === "My binder") await userEvent.keyboard("{ArrowUp}"); await expect.element(item).toHaveFocus(); await userEvent.keyboard("{Enter}"); }
  else await item.click();
  await expect.element(page.getByRole("dialog", { name: t(label), exact: true })).toBeVisible();
  expect(document.querySelectorAll('[role="menu"]').length).toBe(0);
  return trigger;
}

async function finishAnimations(dialog) {
  await Promise.all(dialog.element().closest(".ouj-tool-sheet").getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})));
}

test("shares only the chosen listing reference in the current topic and retries an unconfirmed send without duplicating it", async () => {
  const fetchListings = window.fetch.getMockImplementation();
  const sent = [];
  window.fetch.mockImplementation(async (input, options) => {
    if (new URL(input, location.origin).pathname !== "/api/messages") return fetchListings(input, options);
    sent.push(JSON.parse(options.body));
    if (sent.length === 1) throw new TypeError("Network error");
    return Response.json({ id: "server-message-1", deduped: true });
  });
  const refresh = vi.fn(), sendText = vi.fn();
  await render(<MessagingContext.Provider value={{ topic: "topic-1", onBusinessCardShared: refresh }}>
    <Fixture handleSend={sendText} />
  </MessagingContext.Provider>);
  const input = page.getByRole("textbox", { name: t("Type a message"), exact: true });
  await input.fill("unsent draft");
  const attachment = await openPreview("My binder");
  const article = page.getByRole("article", { name: "West apartment" });
  const button = article.getByRole("button");
  await button.click();
  await expect.element(page.getByRole("alert")).toBeVisible();
  expect(refresh).not.toHaveBeenCalled();
  await button.click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  expect(sent).toHaveLength(2);
  expect(sent[0]).toEqual({ chatId: chat, username: "consultant", listingRef: { id: "1", origin: "crawler" },
    topicId: "topic-1", clientRequestId: expect.any(String) });
  expect(sent[1]).toEqual(sent[0]);
  expect(refresh).toHaveBeenCalledWith(chat);
  expect(sendText).not.toHaveBeenCalled();
  await expect.element(attachment).toHaveFocus();
  await expect.element(input).toHaveValue("unsent draft");
});

test("send today's report in one tap, preserve the draft and retry the same request after a lost response", async () => {
  setLocale("fa");
  await page.viewport(320, 700);
  const sent = [], refresh = vi.fn();
  window.fetch.mockImplementation(async (input, options) => {
    if (new URL(input, location.origin).pathname === "/api/integrations/crm/activity-report") {
      return Response.json({ self: { id: "c", role: "consultant", name: "رها نوری" }, members: [], nextCursor: null });
    }
    sent.push(JSON.parse(options.body));
    if (sent.length === 1) throw new TypeError("Network error");
    return Response.json({ id: "report-1", deduped: true });
  });
  await render(<MessagingContext.Provider value={{ topic: "topic-2", onBusinessCardShared: refresh }}>
    <Fixture />
  </MessagingContext.Provider>);
  const input = page.getByRole("textbox", { name: t("Type a message"), exact: true });
  await input.fill("draft");
  const trigger = await openPreview("Work report");
  const send = page.getByRole("button", { name: "ارسال گزارش امروز من" });
  await expect.element(send).toBeVisible();
  expect(document.querySelector('[role="combobox"]')).toBeNull();
  const panel = document.querySelector(".automatic-report");
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
  await send.click();
  await expect.element(page.getByRole("alert")).toBeVisible();
  await send.click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  expect(sent).toHaveLength(2);
  expect(sent[0]).toEqual({ chatId: chat, username: "consultant", topicId: "topic-2",
    activityReportRef: { scope: "self", days: 1 }, clientRequestId: expect.any(String) });
  expect(sent[1]).toEqual(sent[0]);
  expect(refresh).toHaveBeenCalledOnce();
  await expect.element(input).toHaveValue("draft");
  await expect.element(trigger).toHaveFocus();
});

test("a manager can load further roster pages and cannot send a stale selection after access is withdrawn", async () => {
  setLocale("en");
  await page.viewport(390, 780);
  const self = { id: "manager", role: "marketing_manager", name: "Maryam" };
  const requests = [];
  window.fetch.mockImplementation(async (input, options) => {
    const url = new URL(input, location.origin);
    if (url.pathname === "/api/messages") {
      requests.push(JSON.parse(options.body).activityReportRef);
      return Response.json({}, { status: 403 });
    }
    if (url.searchParams.get("cursor") === "page-2") {
      return Response.json({ self, members: [{ id: "second", role: "supervisor", name: "Ava" }], nextCursor: null });
    }
    return Response.json({ self, members: [{ id: "first", role: "consultant", name: "Zahra" }], nextCursor: "page-2" });
  });
  const refresh = vi.fn();
  await render(<MessagingContext.Provider value={{ onBusinessCardShared: refresh }}><Fixture /></MessagingContext.Provider>);
  await openPreview("Work report");
  await page.getByRole("button", { name: "Load more colleagues" }).click();
  await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  await page.getByRole("combobox").click();
  for (const name of ["Entire team", "All supervisors", "All consultants"]) {
    await expect.element(page.getByRole("option", { name })).toBeVisible();
  }
  await page.getByRole("option", { name: /Ava/ }).click();
  await page.getByRole("button", { name: "3 days" }).click();
  await page.getByRole("button", { name: "Send to this chat" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("You cannot share this report in this chat.");
  expect(requests).toEqual([{ scope: "member", memberId: "second", days: 3 }]);
  expect(refresh).not.toHaveBeenCalled();
});

for (const team of [true, false]) {
  test(`share only the selected ${team ? "team" : "member"} and period`, async () => {
    setLocale("fa");
    await page.viewport(team ? 390 : 1120, 780);
    document.documentElement.classList.toggle("dark", team);
    const roster = window.fetch.getMockImplementation();
    const sent = [];
    window.fetch.mockImplementation(async (input, options) => {
      if (new URL(input, location.origin).pathname !== "/api/messages") return roster(input, options);
      sent.push(JSON.parse(options.body));
      return Response.json({ id: "report-2" });
    });
    await render(<Fixture isDesktop={!team} />);
    await openPreview("Work report");
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: team ? /همهٔ مشاوران/ : /رها نوری/ }).click();
    await page.getByRole("button", { name: team ? "۳۰ روز اخیر" : "۷ روز اخیر" }).click();
    await page.getByRole("button", { name: t("Send to this chat") }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toHaveLength(1);
    expect(sent[0].activityReportRef).toEqual(team
      ? { scope: "team", role: "consultant", days: 30 }
      : { scope: "member", memberId: "consultant1", days: 7 });
    expect(sent[0]).not.toHaveProperty("activityReportCard");
  });
}

for (const locale of ["fa", "en"]) for (const theme of ["light", "dark"]) for (const width of [320, 1280]) {
  test(`listings sheet and composer fit ${locale}/${theme} at ${width}px`, async () => {
    setLocale(locale); document.documentElement.classList.toggle("dark", theme === "dark");
    await page.viewport(width, 800); await render(<Fixture isDesktop={width >= 768} />);
    const attachment = page.getByRole("button", { name: t("Attach file"), exact: true });
    await expect.element(page.getByRole("button", { name: t("My binder"), exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: t("Work report"), exact: true })).not.toBeInTheDocument();
    const recording = page.getByRole("button", { name: t("Record voice message"), exact: true });
    const input = page.getByRole("textbox", { name: t("Type a message"), exact: true });
    for (const action of [attachment, recording]) {
      const rect = action.element().getBoundingClientRect();
      expect(rect.width).toBeGreaterThanOrEqual(44); expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.left).toBeGreaterThanOrEqual(0); expect(rect.right).toBeLessThanOrEqual(width);
    }
    const fieldRect = input.element().getBoundingClientRect();
    if (width === 320) expect(fieldRect.width).toBeGreaterThan(150);
    const attachmentRect = attachment.element().getBoundingClientRect();
    expect(Math.abs(attachmentRect.top + attachmentRect.height / 2 - fieldRect.top - fieldRect.height / 2)).toBeLessThanOrEqual(1);
    await attachment.click();
    const menu = page.getByRole("menu", { name: t("Attach file"), exact: true });
    await expect.element(menu).toBeVisible();
    expect(menu.element().querySelectorAll('[role="menuitem"]').length).toBe(6);
    for (const label of ["My binder", "Work report"]) {
      const action = page.getByRole("menuitem", { name: t(label), exact: true }); await expect.element(action).toBeVisible();
      expect(action.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    const browser = navigator.userAgent.includes("Firefox") ? "firefox" : "chromium";
    if (width === 320) await page.screenshot({ path: `../../../.vitest/business-attachment-menu-${locale}-${theme}-${browser}.png` });
    await page.getByRole("menuitem", { name: t("My binder"), exact: true }).click();
    const dialog = page.getByRole("dialog", { name: t("My binder"), exact: true });
    await expect.element(dialog).toBeVisible(); await finishAnimations(dialog);
    await expect.element(page.getByRole("article", { name: "West apartment" })).toBeVisible();
    await expect.poll(() => document.querySelectorAll(".ouj-business-listing").length).toBe(3);
    const sheet = dialog.element().closest(".ouj-tool-sheet"), rect = sheet.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(0); expect(rect.right).toBeLessThanOrEqual(width);
    expect(rect.top).toBeGreaterThanOrEqual(12); expect(Math.abs(rect.bottom - 800)).toBeLessThanOrEqual(1);
    expect(sheet.scrollWidth).toBeLessThanOrEqual(sheet.clientWidth);
    expect(getComputedStyle(page.getByRole("searchbox", { name: t("Search listings"), exact: true }).element()).fontSize).toBe("16px");
    if ((width === 320 && theme === "dark") || (width === 1280 && theme === "light")) {
      await page.screenshot({ path: `../../../.vitest/business-listings-${locale}-${theme}-${width}-${browser}.png` });
    }
    await userEvent.keyboard("{Escape}"); await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(attachment).toHaveFocus();
  });
}

for (const locale of ["fa", "en"]) {
  test(`local search/filter/clear and keyboard navigation preserve the ${locale} draft and attachments`, async () => {
    setLocale(locale); await page.viewport(390, 812);
    const send = vi.fn();
    await render(<Fixture isDesktop handleSend={send} pendingUploadFiles={[{ id: "file", name: "report.pdf", mimeType: "application/pdf", sizeBytes: 20 }]} pendingUploadType="document" />);
    const input = page.getByRole("textbox", { name: t("Type a message"), exact: true }); await input.fill("Unsent report");
    const trigger = await openPreview("My binder", true);
    const dialog = page.getByRole("dialog", { name: t("My binder"), exact: true }); await expect.element(dialog).toBeVisible();
    await page.getByRole("button", { name: t("For rent"), exact: true }).click(); await expect.poll(() => document.querySelectorAll(".ouj-business-listing").length).toBe(1);
    await expect.element(page.getByRole("button", { name: t("For rent"), exact: true })).toHaveAttribute("aria-pressed", "true");
    const search = page.getByRole("searchbox", { name: t("Search listings"), exact: true });
    await search.fill("nothing-matches"); await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText(t("No listings match your filters."), { exact: true })).toBeVisible();
    await page.getByRole("button", { name: t("Clear search"), exact: true }).click();
    await expect.element(search).toHaveFocus(); await expect.poll(() => document.querySelectorAll(".ouj-business-listing").length).toBe(1);
    await search.fill("nothing-matches"); await page.getByRole("button", { name: t("Clear filters"), exact: true }).click();
    await expect.poll(() => document.querySelectorAll(".ouj-business-listing").length).toBe(3);
    await expect.element(search).toHaveFocus();
    for (let step = 0; step < 9; step++) { await userEvent.keyboard("{Tab}"); expect(dialog.element().contains(document.activeElement), document.activeElement?.outerHTML).toBe(true); }
    await page.getByRole("button", { name: t("Close"), exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument(); await expect.element(trigger).toHaveFocus();
    await expect.element(input).toHaveValue("Unsent report"); await expect.element(page.getByText("report.pdf", { exact: true })).toBeVisible();
    expect(send).not.toHaveBeenCalled();
  });

  test(`daily report opens the assigned form and dismisses outside in ${locale}`, async () => {
    setLocale(locale); await page.viewport(390, 812); document.documentElement.classList.toggle("dark", locale === "fa");
    const send = vi.fn(); await render(<Fixture handleSend={send} />);
    const trigger = await openPreview("Work report");
    const dialog = page.getByRole("dialog", { name: t("Work report"), exact: true }); await expect.element(dialog).toBeVisible(); await finishAnimations(dialog);
    await dialog.getByRole("button", { name: t("Supplemental form") }).click();
    await expect.element(page.getByRole("heading", { name: "Daily rounds" })).toBeVisible();
    expect(dialog.element().querySelector("time").dateTime).toBe("2026-11-28");
    await expect.element(page.getByRole("textbox", { name: /Visits/ })).toBeVisible();
    const browser = navigator.userAgent.includes("Firefox") ? "firefox" : "chromium";
    await page.screenshot({ path: `../../../.vitest/business-report-${locale}-${browser}.png` });
    await userEvent.click(document.querySelector(".ouj-tool-sheet-overlay"), { position: { x: 2, y: 2 } });
    await expect.element(dialog).not.toBeInTheDocument(); await expect.element(trigger).toHaveFocus(); expect(send).not.toHaveBeenCalled();
  });
}

for (const changed of ["chat", "account"]) {
  test(`changing ${changed} closes the preview and returning does not reopen it`, async () => {
    const screen = await render(<Fixture />); await openPreview("My binder");
    await expect.element(page.getByRole("dialog", { name: "My binder", exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search listings", exact: true }).fill("nothing-matches");
    await screen.rerender(<Fixture {...(changed === "chat" ? { activeChatId: "other-business-chat" } : { draftAccountId: "other-business-user" })} />);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await screen.rerender(<Fixture />); await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await openPreview("My binder");
    await expect.element(page.getByRole("searchbox", { name: "Search listings", exact: true })).toHaveValue("");
    await expect.poll(() => document.querySelectorAll(".ouj-business-listing").length).toBe(3);
  });
}

test("uploading disables previews without changing the recording-mode switch", async () => {
  const screen = await render(<Fixture uploadBusy />);
  await expect.element(page.getByRole("button", { name: "Attach file", exact: true })).toBeDisabled();
  await expect.element(page.getByRole("menuitem", { name: "My binder", exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByRole("menuitem", { name: "Work report", exact: true })).not.toBeInTheDocument();
  await screen.rerender(<Fixture />);
  await page.getByRole("button", { name: "Record voice message", exact: true }).click();
  await expect.element(page.getByRole("button", { name: t("Record video message"), exact: true })).toBeVisible();
});

for (const locale of ["fa", "en"]) for (const label of ["My binder", "Work report"]) {
  test(`pulling the ${label} header closes the preview and restores the paperclip in ${locale}`, async () => {
    setLocale(locale); await page.viewport(390, 812); const send = vi.fn(); await render(<Fixture handleSend={send} />);
    const trigger = await openPreview(label);
    const dialog = page.getByRole("dialog", { name: t(label), exact: true }); await finishAnimations(dialog);
    const header = dialog.element().querySelector('[data-sheet-drag-region]');
    expect(header).not.toBeNull(); const rect = header.getBoundingClientRect();
    const init = { bubbles: true, composed: true, cancelable: true, pointerId: 44, pointerType: "touch", isPrimary: true, button: 0, clientX: rect.x + rect.width / 2, clientY: rect.y + 8 };
    header.dispatchEvent(new PointerEvent("pointerdown", { ...init, buttons: 1 }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...init, buttons: 1, clientY: init.clientY + 150 }));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    window.dispatchEvent(new PointerEvent("pointerup", { ...init, buttons: 0, clientY: init.clientY + 150 }));
    await expect.element(dialog).not.toBeInTheDocument(); await expect.element(trigger).toHaveFocus(); expect(send).not.toHaveBeenCalled();
  });
}
