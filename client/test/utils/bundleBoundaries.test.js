import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (relativePath) =>
  readFileSync(new URL(relativePath, import.meta.url), "utf8");

describe("lazy feature bundle boundaries", () => {
  it("keeps desktop settings modals out of the eager sidebar barrel", () => {
    const sidebar = read("../../src/components/sidebar/layout/ChatSidebar.jsx");
    const settingsIndex = read("../../src/components/settings/index.js");

    expect(sidebar).not.toContain('from "../../settings/index.js"');
    expect(settingsIndex).not.toContain("DesktopSettingsModal");
    expect(settingsIndex).not.toContain("NotificationsSettingsModal");
  });

  it("loads the media viewer only when media is focused", () => {
    const chatWindow = read("../../src/components/chat/ChatWindowPanel.jsx");

    expect(chatWindow).not.toContain('from "./index.js"');
    expect(chatWindow).toMatch(/lazy\(loadFocusedMediaModal\)/);
    expect(chatWindow).toMatch(/focusedMedia\s*&&/);
  });

  it("loads the full call surface only after a call starts", () => {
    const chatPage = read("../../src/pages/ChatPage.jsx");

    expect(chatPage).not.toContain('import { CallScreen } from');
    expect(chatPage).toMatch(/lazy\(loadCallScreen\)/);
    expect(chatPage).toMatch(/callState\s*!==\s*["']idle["']/);
  });

  it("keeps context and CRM action dialogs out of the eager chat chunk", () => {
    const chatPage = read("../../src/pages/ChatPage.jsx");
    const headerActions = read("../../src/components/chat/ChatHeaderActions.jsx");

    expect(chatPage).not.toContain('import AppContextMenu from');
    expect(chatPage).toMatch(/lazy\(loadAppContextMenu\)/);
    expect(chatPage).toMatch(/contextMenu\s*&&/);
    expect(headerActions).toMatch(/lazy\(\(\) => import\(["']\.\.\/modals\/CrmTaskModal\.jsx["']\)\)/);
    expect(headerActions).toMatch(/crmOpen\s*&&/);
  });

  it("splits the emoji catalog from its runtime and enforces the 500 kB budget", () => {
    const viteConfig = read("../../vite.config.js");

    expect(viteConfig).toMatch(/chunkSizeWarningLimit:\s*500/);
    expect(viteConfig).toContain('name: "emoji-data"');
    expect(viteConfig).toContain('name: "emoji-runtime-core"');
    expect(viteConfig).toContain('name: "emoji-runtime-ui"');
  });
});
