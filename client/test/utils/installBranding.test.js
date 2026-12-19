import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("install branding", () => {
  it("uses the same brand on the page, the home screen and both localized manifests", () => {
    const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
    const page = read("index.html");
    expect(page).toContain("<title>گفتگوی اوج ملک</title>");
    expect(page).toContain('name="apple-mobile-web-app-title" content="چت اوج ملک"');
    expect(JSON.parse(read("public/manifest.webmanifest"))).toMatchObject({
      name: "گفتگوی اوج ملک", short_name: "چت اوج ملک", id: "/", start_url: "/",
    });
    expect(JSON.parse(read("public/manifest.en.webmanifest"))).toMatchObject({
      name: "Ouj Melk Chat", short_name: "Ouj Melk Chat", id: "/", start_url: "/",
    });
  });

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
