import { describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { useAppReleaseInfo } from "../../../src/hooks/useAppReleaseInfo.js";
import { SettingsMenuActions } from "../../../src/components/settings/menus/SettingsMenuActions.jsx";

vi.mock("../../../src/api/appMetaApi.js", () => ({
  fetchAppInfo: vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ version: "0.13.2", changelog: "New features", remoteChannels: { enabled: true } }),
  }),
}));

function ReleaseInfoProbe() {
  const { appInfo, whatsNewOpen } = useAppReleaseInfo();
  return <div><span>{appInfo?.remoteChannels?.enabled ? "configuration loaded" : "loading"}</span><span>{whatsNewOpen ? "release notice open" : "no release notice"}</span></div>;
}

describe("release notices", () => {
  test("loads app configuration without opening a release notice", async () => {
    render(<ReleaseInfoProbe />);
    await expect.element(page.getByText("configuration loaded")).toBeInTheDocument();
    await expect.element(page.getByText("release notice open")).not.toBeInTheDocument();
  });

  test("does not offer a release notice in the settings menu", async () => {
    render(<SettingsMenuActions setSettingsPanel={vi.fn()} handleLogout={vi.fn()} />);
    await expect.element(page.getByRole("button", { name: "What's new" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "About" })).toBeInTheDocument();
  });
});
