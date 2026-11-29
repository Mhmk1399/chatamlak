import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import DynamicSelect from "../../../src/components/common/DynamicSelect.jsx";
import ToolDialog from "../../../src/components/chat/tools/ToolDialog.jsx";
import { setLocale, t } from "../../../src/i18n/locale.js";
import "../../../src/index.css";

const options = [
  { value: "", label: "All topics" }, { value: "first", label: "گزارش ۱" },
  { value: "unavailable", label: "Disabled", disabled: true }, { value: "last", label: "گزارش ۲" },
];
function Form({ onChange = () => {}, ...props }) {
  const [value, setValue] = useState("");
  return <form aria-label="Test form">
    <DynamicSelect label="Topic" name="topic" value={value} options={options}
      onChange={(next) => { setValue(next); onChange(next); }} {...props} />
    <button type="button">After</button>
  </form>;
}

afterEach(async () => { setLocale("en"); await page.viewport(1280, 800); });

test("arrow keys skip disabled options and commit once, including the empty value", async () => {
  const change = vi.fn();
  await render(<Form onChange={change} required />);
  const trigger = page.getByRole("combobox", { name: "Topic" });
  const form = page.getByRole("form", { name: "Test form" });
  expect(form.element().checkValidity()).toBe(false);
  await trigger.click();
  await expect.element(page.getByRole("listbox")).toHaveFocus();
  await userEvent.keyboard("{Home}{ArrowDown}{ArrowDown}{Enter}");
  await expect.element(trigger).toHaveTextContent("گزارش ۲");
  await expect.element(trigger).toHaveFocus();
  expect(new FormData(form.element()).get("topic")).toBe("last");
  expect(form.element().checkValidity()).toBe(true);
  expect(change).toHaveBeenCalledTimes(1);
  await userEvent.keyboard("{ArrowUp}{Home}{Enter}");
  await expect.element(trigger).toHaveTextContent("All topics");
  expect(new FormData(form.element()).get("topic")).toBe("");
  expect(form.element().checkValidity()).toBe(false);
});

test("desktop Tab dismisses without committing and continues in form order", async () => {
  const change = vi.fn(); await render(<Form onChange={change} />);
  await page.getByRole("combobox").click();
  await userEvent.keyboard("{End}{Tab}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
});

test("mobile picker fills the viewport, searches Persian labels and closes independently of its parent", async () => {
  setLocale("fa"); await page.viewport(320, 700);
  const close = vi.fn();
  await render(<ToolDialog title="Chat tools" onClose={close}><Form searchable /></ToolDialog>);
  const trigger = page.getByRole("combobox", { name: "Topic" });
  await trigger.click();
  const picker = page.getByRole("dialog", { name: "Topic", exact: true });
  await expect.element(picker).toBeVisible();
  const rect = picker.element().getBoundingClientRect();
  expect(Math.round(rect.width)).toBe(320); expect(Math.round(rect.height)).toBe(700);
  const dismiss = picker.getByRole("button", { name: t("Close") });
  expect(dismiss.element().getBoundingClientRect().left).toBeLessThan(24);
  await userEvent.keyboard("{Escape}");
  await expect.element(picker).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus(); expect(close).not.toHaveBeenCalled();
  await trigger.click();
  await page.getByRole("searchbox").fill("2");
  await expect.element(page.getByRole("option")).toHaveTextContent("گزارش ۲");
  await page.getByRole("option").click();
  await expect.element(trigger).toHaveTextContent("گزارش ۲");
  await expect.element(trigger).toHaveFocus(); expect(close).not.toHaveBeenCalled();
});
