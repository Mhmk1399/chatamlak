import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import DailyWorkReport from "../../../src/components/chat/business/DailyWorkReport.jsx";
import ToolDialog from "../../../src/components/chat/tools/ToolDialog.jsx";
import { setLocale } from "../../../src/i18n/locale.js";

const form = {
  id: "template-a", title: "بازدید ملک", requiredWeekdays: [0], fields: [
    { key: "client", label: "نام مشتری", type: "text", required: true },
    { key: "count", label: "تعداد", type: "number", required: true },
    { key: "summary", label: "توضیح", type: "textarea" },
    { key: "type", label: "نوع", type: "select", options: ["فروش", "اجاره"], required: true },
    { key: "date", label: "تاریخ", type: "date" },
    { key: "done", label: "تأیید", type: "checkbox", required: true },
  ],
};
const today = "2026-11-28";
const received = { id: "saved-id", templateId: form.id, templateTitle: form.title, reportDay: today, answers: [{ key: "count", label: "تعداد", type: "number", value: 0 }] };
const response = (data, status = 200) => new Response(JSON.stringify(data), { status });
afterEach(async () => { vi.restoreAllMocks(); setLocale("en"); await page.viewport(1280, 800); });

test("submits selectable supervisor activities, preserves unknown promotion counts, and reads advisor names in history", async () => {
  setLocale("en");
  await page.viewport(360, 800);
  const supervisor = { id: "supervisor-form", title: "گزارش سرپرست", fields: [
    { key: "daily", type: "supervisor_daily", required: true, label: "گزارش تیم" },
  ] };
  const metadata = { advisors: [{ id: "advisor-1", label: "مشاور نمونه" }],
    kinds: [{ value: "contract", label: "پیگیری قرارداد", actions: [
      { value: "handover", label: "تحویل واحد" }, { value: "lease", label: "تنظیم اجاره‌نامه" },
    ] }], periods: [{ value: "last_month", label: "ماه گذشته" }] };
  let sent;
  vi.spyOn(window, "fetch").mockImplementation(async (_url, init) => {
    if (init.method !== "POST") return response({ today, templates: [supervisor], reports: [], supervisorReport: metadata });
    sent = JSON.parse(init.body);
    const answer = sent.answers.daily;
    const snapshot = { activities: answer.activities.map(row => ({ ...row, advisorNames: ["نام ثبت‌شده"] })),
      performance: answer.performance.map(row => ({ ...row, advisorName: "نام ثبت‌شده" })) };
    return response({ report: { id: "submitted", templateId: supervisor.id, templateTitle: supervisor.title, reportDay: today,
      answers: [{ ...supervisor.fields[0], value: snapshot }] } }, 201);
  });
  await render(<DailyWorkReport accountKey="supervisor-test" />);
  await page.getByRole("button", { name: "+ پیگیری قرارداد", exact: true }).click();
  await page.getByRole("button", { name: "تحویل واحد", exact: true }).click();
  await page.getByRole("button", { name: "تنظیم اجاره‌نامه", exact: true }).click();
  await page.getByRole("combobox", { name: "Related period" }).click();
  await page.getByRole("option", { name: "ماه گذشته" }).click();
  await page.getByRole("combobox", { name: "Add an advisor to this activity" }).click();
  await page.getByRole("option", { name: "مشاور نمونه" }).click();
  await page.getByRole("combobox", { name: "Add an advisor's results" }).click();
  await page.getByRole("option", { name: "مشاور نمونه" }).click();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("Enter a count or mark a promotion for each advisor.");
  await page.getByRole("button", { name: "Increase Listing count" }).click();
  await page.getByRole("button", { name: "Decrease Listing count" }).click();
  await expect.element(page.getByRole("textbox", { name: "Listing count" })).toHaveValue("0");
  await page.getByRole("textbox", { name: "Listing count" }).fill("۳");
  await page.getByRole("checkbox", { name: "Promoted, count unknown" }).click();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.element(page.getByText("Your report was submitted.")).toBeVisible();
  expect(sent.answers.daily).toEqual({
    activities: [{ kind: "contract", actions: ["handover", "lease"], advisorIds: ["advisor-1"], period: "last_month" }],
    performance: [{ advisorId: "advisor-1", listings: 3, promotions: null, promoted: true }],
  });
  await page.getByText("گزارش سرپرست", { exact: true }).last().click();
  await expect.element(page.getByText(/تحویل واحد، تنظیم اجاره‌نامه، نام ثبت‌شده، ماه گذشته/)).toBeVisible();
  await expect.element(page.getByText(/3 listings، Promoted, count unknown/)).toBeVisible();
});

test("loads the actor's form, retains input on failure and reuses its submission key", async () => {
  setLocale("en");
  const close = vi.fn();
  const request = vi.spyOn(window, "fetch").mockResolvedValueOnce(response({ today, templates: [form], reports: [] }))
    .mockRejectedValueOnce(new TypeError("connection interrupted")).mockResolvedValueOnce(response({ report: received }, 201));
  await render(<ToolDialog title="Daily work report" variant="sheet" onClose={close}>
    <DailyWorkReport accountKey="actor-test" />
  </ToolDialog>);
  await expect.element(page.getByRole("group", { name: /تاریخ/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Submit report" }).click();
  expect(request).toHaveBeenCalledTimes(1);
  await page.getByRole("textbox", { name: /نام مشتری/ }).fill("نام آزمایشی");
  await page.getByRole("textbox", { name: /تعداد/ }).fill("۰");
  const type = page.getByRole("combobox", { name: /نوع/ });
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.element(type).toHaveFocus();
  await expect.element(type).toHaveAttribute("aria-invalid", "true");
  await type.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  expect(close).not.toHaveBeenCalled();
  await type.click();
  await page.getByRole("option", { name: "اجاره", exact: true }).click();
  await page.getByRole("button", { name: "Open calendar" }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByRole("checkbox", { name: /تأیید/ }).click();
  const submit = page.getByRole("button", { name: "Submit report" });
  await submit.click();
  await expect.element(page.getByRole("alert")).toBeVisible();
  await expect.element(page.getByRole("textbox", { name: /نام مشتری/ })).toHaveValue("نام آزمایشی");
  await submit.click();
  await expect.element(page.getByText("Your report was submitted.")).toBeVisible();
  const writes = request.mock.calls.filter(([, options]) => options.method === "POST");
  expect(writes).toHaveLength(2);
  expect(writes[0][1].headers["Idempotency-Key"]).toBeTruthy();
  expect(writes[1][1].headers["Idempotency-Key"]).toBe(writes[0][1].headers["Idempotency-Key"]);
  expect(JSON.parse(writes[1][1].body)).toMatchObject({ templateId: form.id, reportDay: today, answers: { count: 0, client: "نام آزمایشی", done: true, type: "اجاره", date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) } });
  expect(writes[1][1].credentials).toBe("include");
});

test("retries a failed load and shows today's submitted answers even with no active form", async () => {
  vi.spyOn(window, "fetch").mockResolvedValueOnce(response({}, 503))
    .mockResolvedValueOnce(response({ today, templates: [], reports: [received] }));
  await render(<DailyWorkReport accountKey="actor-test" />);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.element(page.getByText("No report form is assigned to you.")).toBeVisible();
  await page.getByText(form.title, { exact: true }).click();
  await expect.element(page.getByText("تعداد", { exact: true })).toBeVisible();
  await expect.element(page.getByText("0", { exact: true })).toBeVisible();
});

test("restores an unfinished form on reopening only for the same account and Tehran day", async () => {
  let day = today;
  vi.spyOn(window, "fetch").mockImplementation(async () => response({ today: day, templates: [form], reports: [] }));
  const draftRef = { current: null };
  const field = page.getByRole("textbox", { name: /نام مشتری/ });
  const original = await render(<DailyWorkReport accountKey="actor-a" draftRef={draftRef} />);
  await field.fill("گزارش بازدید");
  await original.unmount();
  const reopened = await render(<DailyWorkReport accountKey="actor-a" draftRef={draftRef} />);
  await expect.element(field).toHaveValue("گزارش بازدید");
  await reopened.unmount();
  const other = await render(<DailyWorkReport accountKey="actor-b" draftRef={draftRef} />);
  await expect.element(field).toHaveValue("");
  await other.unmount();
  day = "2026-11-29";
  await render(<DailyWorkReport accountKey="actor-a" draftRef={draftRef} />);
  await expect.element(field).toHaveValue("");
});

test("appends further forms and reflects a Tehran day change before resubmission", async () => {
  const another = { id: "template-b", title: "فعالیت اداری", fields: [] };
  const request = vi.spyOn(window, "fetch")
    .mockResolvedValueOnce(response({ today, templates: [form], reports: [], nextTemplateCursor: "second", nextReportCursor: null }))
    .mockResolvedValueOnce(response({ today, templates: [another], reports: [] }))
    .mockResolvedValueOnce(response({ error: { code: "REPORT_DAY_CHANGED" } }, 409))
    .mockResolvedValueOnce(response({ today: "2026-11-29", templates: [form, another], reports: [] }));
  await render(<DailyWorkReport accountKey="actor-test" />);
  const client = page.getByRole("textbox", { name: /نام مشتری/ });
  await client.fill("گزارش بازدید");
  await page.getByRole("button", { name: "Load more forms and reports" }).click();
  const reportForm = page.getByRole("combobox", { name: "Report form" });
  await reportForm.click();
  await page.getByRole("option", { name: another.title, exact: true }).click();
  await expect.element(client).not.toBeInTheDocument();
  await reportForm.click();
  await page.getByRole("option", { name: form.title, exact: true }).click();
  await expect.element(client).toHaveValue("گزارش بازدید");
  await reportForm.click();
  await page.getByRole("option", { name: another.title, exact: true }).click();
  expect(request.mock.calls[1][0]).toContain("templateCursor=second&reportCursor=end");
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect.element(page.getByText("The report date changed. Review your answers and submit for the new day.", { exact: true })).toBeVisible();
  await vi.waitFor(() => expect(document.querySelector("time").dateTime).toBe("2026-11-29"));
  expect(request.mock.calls.filter(([, opts]) => opts.method === "POST")).toHaveLength(1);
});
