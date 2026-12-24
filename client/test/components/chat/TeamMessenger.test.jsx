import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { useState } from "react";
import { useNewChatSearch } from "../../../src/hooks/chat/useNewChatSearch.js";
import { useNewGroupModal } from "../../../src/hooks/chat/useNewGroupModal.js";
import { MessagingContext } from "../../../src/hooks/chat/useMessagingTools.js";
import NewChatModal from "../../../src/components/modals/NewChatModal.jsx";
import NewGroupModal from "../../../src/components/modals/NewGroupModal.jsx";
import ChatToolsDialog from "../../../src/components/chat/tools/ChatToolsDialog.jsx";
import { messagingRequest } from "../../../src/api/messagingApi.js";
import { setLocale } from "../../../src/i18n/locale.js";
import { useFloatingDayChip } from "../../../src/hooks/chat/useFloatingDayChip.js";
import "../../../src/index.css";
import "../../../src/pages/conversation.css";

vi.mock("../../../src/api/messagingApi.js", () => ({ messagingRequest: vi.fn() }));
const colleague = { username: "staff:example", nickname: "همکار اول", staffRole: "supervisor" };
const searchUsers = vi.fn(async ({ cursor, query }) => Response.json({
  users: !cursor && !query ? [colleague] : [{ ...colleague, username: "other", nickname: "همکار دوم" }],
  nextCursor: cursor || query ? null : "next",
}));
const options = { user: { username: "me" }, searchUsers, debounceMs: 1 };

function Picker({ onStart }) {
  const state = useNewChatSearch(options);
  return <><button onClick={() => state.setNewChatOpen(true)}>open</button>
    <NewChatModal {...state} open={state.newChatOpen} directory={state.newChatDirectory}
      startDirectMessage={onStart} onComposeGroup={() => {}} onClose={() => state.setNewChatOpen(false)} /></>;
}

function Group() {
  const state = useNewGroupModal({ ...options, chats: [] });
  return <><button onClick={() => state.setNewGroupOpen(true)}>open</button>
    <NewGroupModal open={state.newGroupOpen} groupForm={state.newGroupForm} setGroupForm={state.setNewGroupForm}
      directory={state.groupDirectory} groupSearchQuery={state.newGroupSearch} setGroupSearchQuery={state.setNewGroupSearch}
      selectedGroupMembers={state.newGroupMembers} setSelectedGroupMembers={state.setNewGroupMembers}
      groupError="" setGroupError={state.setNewGroupError} onClose={() => {}} onCreate={() => {}} /></>;
}

afterEach(() => { vi.clearAllMocks(); setLocale("en"); });
function TimelineDay() {
  const { floatingDay, floatingChipRef, updateFloatingDayFromScroll } = useFloatingDayChip();
  return <>
    <span ref={floatingChipRef} style={{ position: "absolute", top: 10 }}>
      {!floatingDay.inlineVisible && floatingDay.label}
    </span>
    <div data-testid="timeline" onScroll={event => updateFloatingDayFromScroll(event.currentTarget)}
      style={{ height: 240, overflow: "auto" }}>
      <div style={{ height: 22 }} />
      <div id="day-group-today"><span data-day-chip>Today</span></div>
      <div style={{ height: 600 }} />
    </div>
  </>;
}
test("the floating day does not duplicate a date already visible above the messages", async () => {
  await render(<TimelineDay />);
  const timeline = page.getByTestId("timeline").element();
  timeline.scrollTop = 90;
  await expect.poll(() => page.getByText("Today").elements().length).toBe(2);
  timeline.scrollTop = 10;
  await expect.poll(() => page.getByText("Today").elements().length, { timeout: 1000 }).toBe(1);
});
test("new chat opens the staff list on a phone, loads another page and starts a DM by tapping a name", async () => {
  setLocale("fa");
  await page.viewport(320, 690);
  const onStart = vi.fn();
  await render(<Picker onStart={onStart} />);
  await page.getByText("open").click();
  await expect.element(page.getByText("همکار اول")).toBeVisible();
  expect(searchUsers).toHaveBeenCalledWith(expect.objectContaining({ query: "", directory: true }));
  await expect.element(page.getByText("سرپرست")).toBeVisible();
  await page.getByRole("button", { name: /بیشتر/ }).click();
  await expect.element(page.getByText("همکار دوم")).toBeVisible();
  await page.getByText("همکار اول").click();
  expect(onStart).toHaveBeenCalledWith(colleague);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
});
test("membership picker supports toggling a colleague without searching first", async () => {
  await page.viewport(390, 824);
  await render(<Group />);
  await page.getByText("open").click();
  const person = page.getByRole("button", { name: /همکار اول.*Office supervisor/ });
  await person.click();
  await expect.element(person).toHaveAttribute("aria-pressed", "true");
  await person.click();
  await expect.element(person).toHaveAttribute("aria-pressed", "false");
});
function Dialog({ initial }) {
  const [panel, setPanel] = useState(initial);
  return <MessagingContext.Provider value={{ panel, setPanel, user: { id: 1 }, activeChatId: "room" }}>
    <ChatToolsDialog />
  </MessagingContext.Provider>;
}
test("a group call never requests device access while calling is paused", async () => {
  await render(<Dialog initial="Group call" />);
  await expect.element(page.getByText(/temporarily unavailable/)).toBeVisible();
  expect(messagingRequest).not.toHaveBeenCalled();
});
test("private gallery opens a thumbnail, returns to files, filters and lazily loads audio", async () => {
  const pixel = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
  const row = { size_bytes: 12, created_at: new Date().toISOString() };
  messagingRequest.mockResolvedValue({ files: [
    { ...row, id: 1, mime_type: "image/png", original_name: "print.png", url: pixel },
    { ...row, id: 2, mime_type: "audio/mp4", original_name: "voice.mp4", url: "data:audio/mp4," },
    { ...row, id: 3, mime_type: "application/pdf", original_name: "note.pdf", url: "/api/uploads/file/3" },
  ] });
  await page.viewport(375, 775);
  await render(<Dialog initial="Media" />);
  await page.getByRole("button", { name: "print.png" }).click();
  await expect.element(page.getByRole("img", { name: "print.png" })).toBeVisible();
  await page.getByRole("button", { name: "Back to media" }).click();
  await expect.element(page.getByText("note.pdf")).toBeVisible();
  expect(document.querySelector("audio")).toBeNull();
  await page.getByRole("button", { name: "voice.mp4" }).click();
  expect(document.querySelector("audio")).toBeTruthy();
  await page.getByRole("button", { name: "Video notes" }).click();
  await expect.poll(() => messagingRequest.mock.calls.at(-1)?.[0]).toContain("kind=video_note&offset=0");
});
