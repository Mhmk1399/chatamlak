import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import ChatWindowPanel from "../../../src/components/chat/ChatWindowPanel.jsx";
import { getTimelineViewport } from "../../../src/hooks/chat/useChatScroll.js";
import { MessagingContext } from "../../../src/hooks/chat/useMessagingTools.js";
import { setLocale, t } from "../../../src/i18n/locale.js";
import "../../../src/index.css";
import "../../../src/pages/conversation.css";
import styles from "../../../src/pages/ChatPage.module.css";

afterEach(async () => {
  setLocale("en");
  document.documentElement.classList.remove("dark");
  await page.viewport(1280, 800);
});

const messages = Array.from({ length: 22 }, (_, index) => ({
  id: "sample-" + index, username: index % 2 ? "me" : "peer",
  body: (index % 2 ? "زمان بازدید را هماهنگ کردم" : "پرونده را برای بررسی فرستادم") + " " + (index + 1),
  created_at: "2026-03-20T12:15:00Z",
}));

for (const [width, locale] of [[390, "fa"], [320, "en"], [1024, "en"]]) {
  test(`conversation scrolls behind the controls and clears both ends at ${width}px`, async () => {
    await page.viewport(width, 780);
    setLocale(locale);
    document.documentElement.classList.toggle("dark", locale === "fa");
    const pin = { id: "sample-1", body: "تغییر زمان بازدید" };
    const withPin = width === 390;
    const context = {
      activeChatId: "test", chat: { id: "test", type: "dm", members: [] },
      extras: { topics: [], pinnedMessages: withPin ? [pin] : [] }, setPanel: vi.fn(),
    };
    await render(
      <div className={`${styles.page} ${locale === "fa" ? "dark" : ""}`} style={{ position: "fixed", inset: 0 }}>
        <MessagingContext.Provider value={context}>
          <ChatWindowPanel activeChatId="test" activeChat={context.chat} activeFallbackTitle="گفتگوی تیم"
            isDesktop={width >= 768} isDmChat onStartVoiceCall={vi.fn()} activeHeaderPeer={{ username: "peer" }} onOpenHeaderProfile={vi.fn()}
            peerStatusLabel="online" isConnected user={{ id: "me", username: "me" }}
            messages={messages} formatTime={() => "۱۲:۱۵"} activeUploadProgress={null} pendingUploadFiles={[]} />
        </MessagingContext.Provider>
      </div>,
    );
    const log = page.getByRole("log");
    const title = page.getByRole("button", { name: "گفتگوی تیم", exact: true });
    const input = page.getByPlaceholder(t("Type a message"));
    const tools = page.getByRole("group", { name: t("Chat actions") });
    const first = page.getByText(messages[0].body, { exact: true });
    const last = page.getByText(messages.at(-1).body, { exact: true });
    await expect.element(log).toBeVisible();
    await expect.element(title).toBeVisible();
    await expect.element(input).toBeVisible();
    await expect.element(tools).toBeVisible();
    await expect.element(last).toBeInTheDocument();
    const rect = locator => locator.element().getBoundingClientRect();
    expect(rect(tools).left).toBeGreaterThanOrEqual(0);
    expect(rect(tools).right).toBeLessThanOrEqual(width);
    expect(rect(title).width).toBeGreaterThan(32);
    expect(rect(log).top).toBeLessThan(rect(title).top);
    expect(rect(log).bottom).toBeGreaterThan(rect(input).bottom);
    const scroller = log.element();
    const viewport = getTimelineViewport(scroller);
    expect(viewport.top).toBeGreaterThan(rect(title).bottom);
    expect(viewport.bottom).toBeLessThan(rect(input).top);
    if (withPin) {
      const pinned = page.getByRole("button", { name: new RegExp(pin.body) });
      await expect.element(pinned).toBeVisible();
      expect(viewport.top).toBeGreaterThanOrEqual(rect(pinned).bottom);
    }
    scroller.scrollTop = 0;
    expect(rect(first).top).toBeGreaterThan(viewport.top);
    scroller.scrollTop = scroller.scrollHeight;
    expect(rect(last).bottom).toBeLessThan(viewport.bottom);
    expect(scroller.scrollWidth).toBe(scroller.clientWidth);
  });
}
