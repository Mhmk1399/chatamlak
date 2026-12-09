import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import CrmTaskModal from "../../../src/components/modals/CrmTaskModal.jsx";
import { setLocale } from "../../../src/i18n/locale.js";
import "../../../src/index.css";

afterEach(() => {
  vi.restoreAllMocks();
  setLocale("en");
});

test("keeps task fields and actions reachable inside a short mobile viewport", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ recipients: [], truncated: false }), { status: 200 }));
  const previousViewport = { width: window.innerWidth, height: window.innerHeight };
  const root = document.documentElement;
  await page.viewport(320, 690);
  root.style.setProperty("--ouj-viewport-height", "340px");
  root.style.setProperty("--ouj-viewport-top", "18px");
  try {
    await render(<CrmTaskModal open conversationId="chat-123" onClose={() => {}} />);
    const dialog = page.getByRole("dialog").element();
    const title = page.getByRole("textbox", { name: "Task title", exact: true }).element();
    expect(getComputedStyle(title).fontSize).toBe("16px");
    expect(dialog.getBoundingClientRect().top).toBeGreaterThanOrEqual(18);
    expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(358);
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
    const submit = page.getByRole("button", { name: "Create task", exact: true }).element();
    submit.scrollIntoView({ block: "nearest" });
    expect(submit.getBoundingClientRect().bottom).toBeLessThanOrEqual(358);
    expect(submit.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  } finally {
    root.style.removeProperty("--ouj-viewport-height");
    root.style.removeProperty("--ouj-viewport-top");
    await page.viewport(previousViewport.width, previousViewport.height);
  }
});

test.each([["normal", null], ["urgent", "Urgent"]])("sends the %s priority without conversation content and exposes the Web task id", async (priority, choice) => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async url => new Response(
    JSON.stringify(String(url).includes("task-recipients") ? { recipients: [{ id: "advisor-1", name: "Advisor" }], truncated: false } : { task: { id: "web-task-42" } }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));
  const close = vi.fn();
  await render(<CrmTaskModal open conversationId="chat-123" onClose={close} />);

  await page.getByRole("combobox", { name: "Assign to", exact: true }).click();
  await page.getByRole("option", { name: "Advisor", exact: true }).click();

  if (choice) {
    await page.getByRole("combobox", { name: "Priority", exact: true }).click();
    await page.getByRole("option", { name: choice, exact: true }).click();
  }
  await page.getByRole("textbox", { name: "Task title", exact: true }).fill("Call the seller");
  await page.getByRole("textbox", { name: "Instructions", exact: true }).fill("Confirm viewing time");
  await page.getByLabelText("Due date", { exact: true }).fill("2027-01-02T10:00");
  await page.getByRole("button", { name: "Create task", exact: true }).click();

  await expect.element(page.getByText("CRM task created", { exact: true })).toBeVisible();
  await expect.element(page.getByText("web-task-42", { exact: true })).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, options] = fetchMock.mock.calls[1];
  expect(url).toBe("/api/integrations/crm/tasks");
  expect(options.credentials).toBe("include");
  const body = JSON.parse(options.body);
  expect(body).toEqual({
    conversationId: "chat-123",
    task: {
      type: "call",
      title: "Call the seller",
      priority,
      assignedUserId: "advisor-1",
      dueAt: "2027-01-02T06:30:00.000Z",
      instructions: "Confirm viewing time",
      steps: [{ title: "Call the seller", required: true }],
    },
  });
  expect(JSON.stringify(body)).not.toContain("message");
});

test("keeps the same task request key after an uncertain timeout and displays its tracking ID", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify({ recipients: [{ id: "advisor-1", name: "Advisor" }], truncated: false }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Timed out", requestId: "trace-test-1" } }), { status: 408, headers: { "Content-Type": "application/json" } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ task: { id: "web-task-retry" } }), { status: 201, headers: { "Content-Type": "application/json" } }));
  await render(<CrmTaskModal open conversationId="chat-retry-test" onClose={() => {}} />);
  await page.getByRole("combobox", { name: "Assign to", exact: true }).click();
  await page.getByRole("option", { name: "Advisor", exact: true }).click();
  await page.getByRole("textbox", { name: "Task title", exact: true }).fill("Retry safely");
  await page.getByLabelText("Due date", { exact: true }).fill("2027-01-02T10:00");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await expect.element(page.getByText("trace-test-1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await expect.element(page.getByText("web-task-retry", { exact: true })).toBeVisible();
  expect(fetchMock.mock.calls[1][1].headers["Idempotency-Key"]).toBe(fetchMock.mock.calls[2][1].headers["Idempotency-Key"]);
});

test("requires a permitted team member and includes the selection in the task", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => new Response(
    JSON.stringify(String(url).includes("task-recipients") ? { recipients: [{ id: "507f1f77bcf86cd799439011", name: "Advisor" }], truncated: false } : { task: { id: "assigned-task" } }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));
  await render(<CrmTaskModal open conversationId="chat-team-test" onClose={() => {}} />);
  await page.getByRole("combobox", { name: "Assign to", exact: true }).click();
  await page.getByRole("option", { name: "Advisor", exact: true }).click();
  await page.getByRole("textbox", { name: "Task title", exact: true }).fill("Team follow-up");
  await page.getByLabelText("Due date", { exact: true }).fill("2027-01-02T10:00");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await expect.element(page.getByText("assigned-task", { exact: true })).toBeVisible();
  const post = fetchMock.mock.calls.find(([, options]) => options?.method === "POST");
  expect(JSON.parse(post[1].body).task.assignedUserId).toBe("507f1f77bcf86cd799439011");
});
