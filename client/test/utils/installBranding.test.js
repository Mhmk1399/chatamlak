import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("install branding", () => {
  it("uses the installable app icon in the banner and install guide", () => {
    const app = readFileSync(new URL("../../src/App.jsx", import.meta.url), "utf8");
    const manifest = JSON.parse(readFileSync(new URL("../../public/manifest.webmanifest", import.meta.url), "utf8"));
    const icon = manifest.icons.find((item) => item.sizes === "192x192" && item.purpose === "any").src;
    for (const component of ["InstallBar", "InstallGuideModal"]) {
      const props = app.match(new RegExp(`<${component}\\b([\\s\\S]*?)\\n\\s*/>`))?.[1];
      expect(props, `${component} exists`).toBeTruthy();
      expect(props).toContain(`iconSrc="${icon}"`);
    }
  });
});
