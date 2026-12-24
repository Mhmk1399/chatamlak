import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import ChatSidebar from "../../../src/components/sidebar/layout/ChatSidebar.jsx";
import MobileTabMenu from "../../../src/components/navigation/MobileTabMenu.jsx";
import { MessagingContext } from "../../../src/hooks/chat/useMessagingTools.js";
import { setLocale, t } from "../../../src/i18n/locale.js";
import "../../../src/index.css";
import "../../../src/pages/conversation.css";
import styles from "../../../src/pages/ChatPage.module.css";

const user = { id: "me", username: "me", nickname: "Me" };
const chats = Array.from({ length: 19 }, (_, i) => ({
  id: "chat-" + i, type: "dm", last_message: "هماهنگی بازدید",
  members: [user, { id: "id-" + i, username: "user" + i, nickname: "Colleague " + i }],
}));

afterEach(async () => {
  setLocale("en");
  document.documentElement.classList.remove("dark");
  await page.viewport(1280, 800);
});

for (const [width, locale] of [[320, "en"], [390, "fa"]]) {
  test(`chat list scrolls under the floating controls at ${width}px without hiding rows`, async () => {
    await page.viewport(width, 686);
    setLocale(locale);
    document.documentElement.classList.toggle("dark", locale === "fa");
    const onDismiss = vi.fn();
    const context = { filter: "all", chats, preferences: [], setFilter: vi.fn() };
    const screen = (show) => (
      <div className={styles.page} style={{ position: "fixed", inset: 0 }}>
        <MessagingContext.Provider value={context}>
          <ChatSidebar user={user} mobileTab="chats" isConnected visibleChats={chats}
            toggleTheme={vi.fn()} permissionsPrompt={{ mode: "microphone", show, microphone: { show }, onDismiss }} />
          <MobileTabMenu mobileTab="chats" />
        </MessagingContext.Provider>
      </div>
    );
    const view = await render(screen(true));
    const list = page.getByRole("region", { name: t("Chats") });
    const folders = page.getByRole("navigation", { name: t("Chat folders") });
    const dock = page.getByRole("navigation", { name: t("Navigation") });
    const search = page.getByPlaceholder(t("Search"));
    const first = page.getByRole("button", { name: "Colleague 0", exact: true });
    const last = page.getByRole("button", { name: "Colleague 18", exact: true });
    const box = locator => locator.element().getBoundingClientRect();
    await expect.element(first).toBeVisible();
    await expect.element(folders).toBeVisible();
    await expect.element(dock).toBeVisible();
    expect(box(list).top).toBeLessThan(box(search).top);
    expect(box(list).bottom).toBeGreaterThan(box(dock).bottom);
    expect(box(first).top).toBeGreaterThanOrEqual(box(folders).bottom);
    const before = box(first).top;
    await page.getByRole("button", { name: t("Dismiss") }).click();
    expect(onDismiss).toHaveBeenCalledWith("microphone");
    await view.rerender(screen(false));
    await expect.poll(() => box(first).top).toBeLessThan(before - 30);
    expect(box(first).top).toBeGreaterThanOrEqual(box(folders).bottom);
    const scroll = list.element();
    expect(scroll.scrollWidth).toBe(scroll.clientWidth);
    const searchTop = box(search).top;
    scroll.scrollTop = scroll.scrollHeight;
    expect(box(search).top).toBe(searchTop);
    expect(box(last).bottom).toBeLessThanOrEqual(box(dock).top);
  });
}
