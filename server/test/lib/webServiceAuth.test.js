import { describe, expect, it } from "vitest";
import { createServiceAuthHeaders } from "../../../shared/serviceAuth.js";
import { createWebServiceRequestVerifier } from "../../lib/webServiceAuth.js";

const secret = "w".repeat(32);
const now = () => 1_800_000_000_000;

function request(path, headers) {
  return { method: "POST", originalUrl: path, headers };
}

describe("Web service request verifier", () => {
  it("authenticates each allowed internal scope and blocks replay", async () => {
    const verify = createWebServiceRequestVerifier({ secret, now });
    const path = "/internal/v1/widget/unread";
    const headers = createServiceAuthHeaders({
      secret,
      method: "POST",
      path,
      timestampMs: now(),
      nonce: "widget_nonce_1234567890",
    });
    await expect(verify(request(path, headers), {
      requiredScope: "chat:widget:unread",
    })).resolves.toEqual({ service: "owj-web", scope: "chat:widget:unread" });
    await expect(verify(request(path, headers), {
      requiredScope: "chat:widget:unread",
    })).resolves.toBeNull();
  });

  it("fails closed when the secret or requested scope is unavailable", async () => {
    const unavailable = createWebServiceRequestVerifier({ secret: "", now });
    await expect(unavailable(request("/internal/v1/widget/unread", {}), {
      requiredScope: "chat:widget:unread",
    })).resolves.toBeNull();

    const verify = createWebServiceRequestVerifier({ secret, now });
    await expect(verify(request("/internal/v1/unknown", {}), {
      requiredScope: "chat:unknown",
    })).resolves.toBeNull();
  });
});
