import { describe, expect, it, vi } from "vitest";
import { createCrmTaskClient } from "../../lib/crmTaskClient.js";

describe("CRM task Web client", () => {
  it("preserves the real Web flat error code", async () => {
    const client = createCrmTaskClient({
      endpoint: "https://web.example.test/api/internal/v1/crm/tasks",
      serviceToken: "x".repeat(32),
      fetchImpl: vi.fn(async () => new Response(JSON.stringify({
        error: "CRM_IDEMPOTENCY_KEY_REUSED",
      }), { status: 409 })),
    });

    await expect(client.createTask({
      command: { version: 1, source: { conversationId: "chat-1" }, task: { title: "Follow up" } },
      actorAuthorization: "delegated-proof",
      idempotencyKey: "chat:crm:test-0001",
    })).rejects.toMatchObject({
      code: "CRM_IDEMPOTENCY_KEY_REUSED",
      status: 409,
    });
  });

  it("enforces the Web idempotency-key maximum of 128 characters", async () => {
    const fetchImpl = vi.fn();
    const client = createCrmTaskClient({
      endpoint: "https://web.example.test/api/internal/v1/crm/tasks",
      serviceToken: "x".repeat(32),
      fetchImpl,
    });

    await expect(client.createTask({
      command: { version: 1, source: { conversationId: "chat-1" }, task: {} },
      actorAuthorization: "delegated-proof",
      idempotencyKey: `chat:${"x".repeat(124)}`,
    })).rejects.toMatchObject({ code: "CRM_IDEMPOTENCY_REQUIRED", status: 400 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns and logs a safe correlation ID after a network failure without leaking the request", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const client = createCrmTaskClient({ endpoint: "https://web.example.test/api/internal/v1/crm/tasks", serviceToken: "secret-".repeat(6), fetchImpl: vi.fn(async () => { throw new Error("sensitive network detail"); }) });
      await expect(client.createTask({ command: { secret: "private-content" }, actorAuthorization: "private-proof", idempotencyKey: "chat:crm:retry-01", correlationId: "trace-safe-123" })).rejects.toMatchObject({ code: "CRM_PROVIDER_UNAVAILABLE", status: 503, requestId: "trace-safe-123" });
      expect(JSON.stringify(log.mock.calls)).toContain("trace-safe-123");
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/private-content|private-proof|sensitive network detail/);
    } finally { log.mockRestore(); }
  });
});

describe("private market links", () => {
  function client(matches, webAuthorizeUrl = "https://web.test/api/v1/chat/authorize") {
    const fetchImpl = vi.fn(async () => Response.json({ version: 1, matches }));
    const provider = createCrmTaskClient({ endpoint: "https://private.service/api/internal/v1/crm/tasks",
      webAuthorizeUrl, serviceToken: "x".repeat(32), fetchImpl });
    return { fetchImpl, read: () => provider.readMarketMatches({ actorAuthorization: "delegated-proof" }) };
  }
  it("uses only the configured public Web origin and discards private fields", async () => {
    const { fetchImpl, read } = client([{ token: "p_abcdef1234567890abcdef12", score: 81, url: "https://other.invalid/", buyer: "private" }]);
    expect(await read()).toEqual({ version: 1, catalogUrl: "https://web.test/admin/market/catalog",
      matches: [{ url: "https://web.test/admin/market/listing/p_abcdef1234567890abcdef12", score: 81 }] });
    expect(fetchImpl).toHaveBeenCalledWith("https://private.service/api/internal/v1/chat/market-matches", expect.objectContaining({
      method: "GET", headers: expect.objectContaining({ "x-owj-actor-authorization": "delegated-proof" }),
    }));
  });
  it("refuses invalid responses, provider IDs and non-public destinations", async () => {
    for (const token of ["../../admin", "kashano_secret", "file?user=private", "divar_raw"]) {
      await expect(client([{ token, score: 95 }]).read()).rejects.toMatchObject({ status: 502 });
    }
    await expect(client([{ token: "file", score: 101 }]).read()).rejects.toMatchObject({ status: 502 });
    await expect(client([], "http://insecure.example").read()).rejects.toMatchObject({ status: 503 });
    await expect(client([], "https://me:password@web.test").read()).rejects.toMatchObject({ status: 503 });
  });
});
