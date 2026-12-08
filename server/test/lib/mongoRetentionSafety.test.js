import { describe, expect, it, vi } from "vitest";
import { createMongoFileJobs } from "../../lib/mongoFileJobs.js";
import { SETTING_DEFS } from "../../lib/appSettings.js";

describe("message retention safety", () => {
  it("keeps message files indefinitely by default", () => {
    expect(SETTING_DEFS.find((setting) => setting.key === "MESSAGE_FILE_RETENTION").defaultVal).toBe(0);
    expect(SETTING_DEFS.find((setting) => setting.key === "MESSAGE_TEXT_RETENTION").defaultVal).toBe(0);
  });

  it("does not delete a message when its local file is temporarily missing", async () => {
    const removeMessages = vi.fn();
    const jobs = createMongoFileJobs({
      mongoRepository: { store: { many: vi.fn().mockResolvedValue([{ message_id: "m1", stored_name: "image.jpg" }]) }, removeMessages },
      fs: { existsSync: () => false },
      path: { join: (...parts) => parts.join("/"), basename: (value) => value },
      uploadRootDir: "/uploads/messages",
      getSetting: () => 0,
    });
    const result = await jobs.cleanupMissingMessageFiles();
    expect(result.changed).toBe(false);
    expect(removeMessages).not.toHaveBeenCalled();
  });
});
