import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import "../../../src/index.css";
import { setLocale } from "../../../src/i18n/locale.js";
import UsersTab from "../../../src/components/admin/UsersTab.jsx";
import ChatsTab from "../../../src/components/admin/ChatsTab.jsx";
import AdminPanel from "../../../src/components/admin/AdminPanel.jsx";
import { TypedConfirmModal } from "../../../src/components/admin/AdminCommon.jsx";
import UserActions from "../../../src/components/admin/UserActions.jsx";
import LogsTab from "../../../src/components/admin/LogsTab.jsx";

const owner = { id: 1, role: "owner", username: "manager" };
const member = { id: 2, role: "user", username: "agent_007", nickname: "Admin" };
const group = { id: 3, name: "Team 09", type: "group", group_visibility: "private", member_count: 7, message_count: 50 };

beforeEach(async () => {
  await page.viewport(1180, 800);
  setLocale("fa");
  vi.stubGlobal("fetch", vi.fn(async url => {
    const data = String(url).includes("/users") ? { users: [member], total: 1 }
      : String(url).includes("/chats") ? { chats: [group], total: 1 }
      : String(url).includes("/system") ? { memory: { systemUsed: 1, systemTotal: 2, heapUsed: 1, heapTotal: 2 } }
      : { totalUsers: 12, onlineUsers: 3, totalChats: 6, messagesLast24h: 50 };
    return { ok: true, json: async () => data };
  }));
});
afterEach(() => {
  setLocale("en");
  vi.unstubAllGlobals();
});

test("Persian deletion confirmation keeps the exact username and explains permanence", async () => {
  render(<UsersTab currentUser={owner} />);
  await page.getByRole("button", { name: /اقدامات بیشتر/ }).click();
  await page.getByRole("menuitem", { name: "حذف" }).click();
  const dialog = page.getByRole("dialog");
  await expect.element(page.getByText(/@agent_007.*قابل بازگشت نیست/)).toBeVisible();
  await dialog.getByRole("button", { name: "انصراف" }).click();
  expect(fetch.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
});

test("Persian chat labels and confirmation keep the group name unchanged", async () => {
  render(<ChatsTab />);
  await page.getByRole("button", { name: "حذف", exact: true }).click();
  await expect.element(page.getByText(/Team 09.*قابل بازگشت نیست/)).toBeVisible();
  setLocale("en");
  await expect.element(page.getByText('Permanently delete "Team 09"? This cannot be undone.')).toBeVisible();
});

test("admin events localize server-generated details without translating account names", async () => {
  const logs = [
    { action: "user.role", targetLabel: "@Admin", details: "role=admin" },
    { action: "chat.create", targetLabel: "Team 09", details: "type=group added_all=12 skipped_left=3" },
    { action: "service.restart_blocked", status: "failure" },
  ];
  fetch.mockImplementation(async () => ({ ok: true, json: async () => ({ logs, total: logs.length }) }));
  render(<LogsTab currentUser={owner} />);
  await expect.element(page.getByText(/@Admin.*نقش.*مدیر/)).toBeVisible();
  await expect.element(page.getByText(/Team 09.*گروه.*۱۲.*۳/)).toBeVisible();
  await expect.element(page.getByText("درخواست راه‌اندازی دوبارهٔ سرویس رد شد")).toBeVisible();
  setLocale("en");
  await expect.element(page.getByText(/@Admin.*role=admin/)).toBeVisible();
});

test("mobile managers can return to the simple menu after visiting advanced tools", async () => {
  await page.viewport(360, 720);
  render(<div style={{ height: 720 }}><AdminPanel user={owner} onBack={() => {}} /></div>);
  const advanced = page.getByRole("button", { name: "ابزارهای پیشرفته" });
  await advanced.click();
  await page.getByRole("button", { name: "گزارش رویدادها", exact: true }).click();
  await page.getByRole("button", { name: "بازگشت به منو" }).click();
  await advanced.click();
  await expect.element(page.getByRole("button", { name: "گزارش رویدادها", exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "کاربران", exact: true })).toBeVisible();
});

test("manager starts with the essentials and technical work is opt-in", async () => {
  render(<div style={{ height: 800 }}><AdminPanel user={owner} onBack={() => {}} /></div>);
  const advanced = page.getByRole("button", { name: "ابزارهای پیشرفته" });
  await expect.element(advanced).toHaveAttribute("aria-expanded", "false");
  await expect.element(page.getByRole("button", { name: "تنظیمات", exact: true })).not.toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => String(url).includes("/admin/system"))).toBe(false);
  await advanced.click();
  await expect.element(page.getByRole("button", { name: "تنظیمات", exact: true })).toBeVisible();
  await advanced.click();
  const resources = page.getByRole("button", { name: "آمار بیشتر و منابع سرور" });
  await resources.click();
  await expect.element(page.getByRole("heading", { name: "منابع", exact: true })).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => String(url).includes("/admin/system"))).toHaveLength(1);
  await resources.click();
  await page.getByRole("button", { name: "به‌روزرسانی آمار" }).click();
  expect(fetch.mock.calls.filter(([url]) => String(url).includes("/admin/system"))).toHaveLength(1);
});

test("Persian role and ban prompts include the account and do not send a request on cancel", async () => {
  render(<UsersTab currentUser={owner} />);
  for (const [label, warning] of [
    ["ارتقا به مدیر", /@agent_007.*دسترسی مدیریت/],
    ["مسدودکردن", /@agent_007.*دیگر نمی‌تواند وارد شود/],
  ]) {
    await page.getByRole("button", { name: /اقدامات بیشتر/ }).click();
    await page.getByRole("menuitem", { name: label }).click();
    await expect.element(page.getByText(warning)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "انصراف" }).click();
  }
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
});

test("mobile filters fit the RTL viewport and failed deletion stays open in Persian", async () => {
  await page.viewport(360, 760);
  render(<UsersTab currentUser={owner} />);
  const filter = page.getByRole("button", { name: "فیلتر", exact: true });
  await filter.click();
  const option = page.getByRole("button", { name: "همهٔ نقش‌ها" });
  await expect.element(option).toBeVisible();
  const rect = option.element().getBoundingClientRect();
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(360);
  await filter.click();
  await page.getByRole("button", { name: /اقدامات بیشتر/ }).click();
  await page.getByRole("menuitem", { name: "حذف" }).click();
  fetch.mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Internal server failure" }) });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "حذف", exact: true }).click();
  await expect.element(dialog.getByRole("alert")).toBeVisible();
  expect(dialog.getByRole("alert").element().textContent).toMatch(/انجام این کار/);
  expect(fetch.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(1);
});

test("the empty Persian search and password visibility controls have localized labels", async () => {
  render(<UsersTab currentUser={owner} />);
  const search = page.getByRole("textbox", { name: /جست‌وجوی کاربران/ });
  await expect.element(search).toHaveAttribute("dir", "rtl");
  await search.fill("agent");
  await expect.element(search).toHaveAttribute("dir", "ltr");
  await search.clear();
  await expect.element(search).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "کاربر جدید" }).click();
  const dialog = page.getByRole("dialog");
  const show = dialog.getByRole("button", { name: "نمایش رمز عبور", exact: true }).first();
  await show.click();
  await expect.element(dialog.getByRole("button", { name: "پنهان‌کردن رمز عبور", exact: true })).toBeVisible();
});

test("sensitive actions remain unavailable on self and protected accounts", async () => {
  render(<>
    <UserActions user={owner} currentUser={owner} />
    <UserActions user={owner} currentUser={{ ...member, role: "admin" }} />
  </>);
  await expect.element(page.getByText("فقط مشاهده")).toBeVisible();
  await expect.element(page.getByRole("button", { name: /اقدامات بیشتر/ })).not.toBeInTheDocument();
});

test("dangerous operations require the exact visible Persian phrase", async () => {
  const confirm = vi.fn();
  render(<TypedConfirmModal open title="Clear all messages" message="Confirm" phrase="clear messages" onConfirm={confirm} />);
  const input = page.getByRole("textbox");
  await expect.element(input).toHaveAttribute("placeholder", "حذف همه پیام ها");
  const button = page.getByRole("dialog").getByRole("button").last();
  await input.fill("حذف");
  await expect.element(button).toBeDisabled();
  await input.fill("حذف همه پیام ها");
  await button.click();
  expect(confirm).toHaveBeenCalledOnce();
});
