import { describe, expect, test } from "vitest";
import { R, db } from "./helpers.js";

describe("native Web auth persistence on isolated MongoDB", () => {
  test("browsing never creates users and a first invitation binds to the subsequent sign-in", async () => {
    const id = "b".repeat(24);
    expect(await R.staffLinks({ ids: [id] })).toEqual([]);
    const invited = await R.provisionNativeWebUser({ webUserId: id, nickname: "همکار" });
    const returning = await R.provisionNativeWebUser({ webUserId: id, nickname: "Other" });
    expect(returning.user.id).toBe(invited.user.id);
    expect(returning.user.nickname).toBe("همکار");
    const links = await R.staffLinks({ ids: [id] });
    expect(links).toEqual(await R.staffLinks({ usernames: [invited.user.username] }));
    expect(links[0].user.nickname).toBe("همکار");
    expect(links[0].user).not.toHaveProperty("password_hash");
  });
  test("consumes a browser-bound PKCE transaction exactly once", async () => {
    await R.createNativeWebAuthTransaction({
      id: "auth-transaction-1",
      stateDigest: `sha256:${"a".repeat(64)}`,
      browserTokenDigest: `sha256:${"b".repeat(64)}`,
      codeVerifier: "v".repeat(64),
      redirectUri: "https://chat.example.test/auth/web/callback",
      expiresAt: new Date(Date.now() + 60_000),
    });
    const results = await Promise.all(Array.from({ length: 4 }, () => R.consumeNativeWebAuthTransaction({
      stateDigest: `sha256:${"a".repeat(64)}`,
      browserTokenDigest: `sha256:${"b".repeat(64)}`,
    })));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.find(Boolean)).toMatchObject({ code_verifier: "v".repeat(64) });
  });

  test("does not consume an expired browser-bound transaction", async () => {
    await R.createNativeWebAuthTransaction({
      id: "auth-transaction-expired",
      stateDigest: `sha256:${"c".repeat(64)}`,
      browserTokenDigest: `sha256:${"d".repeat(64)}`,
      codeVerifier: "x".repeat(64),
      redirectUri: "https://chat.example.test/auth/web/callback",
      expiresAt: new Date(Date.now() - 1_000),
    });
    await expect(R.consumeNativeWebAuthTransaction({
      stateDigest: `sha256:${"c".repeat(64)}`,
      browserTokenDigest: `sha256:${"d".repeat(64)}`,
    })).resolves.toBeNull();
    expect(await db.collection("native_web_auth_transactions").findOne({
      id: "auth-transaction-expired",
    })).toMatchObject({ consumed_at: null });
  });

  test("provisions one isolated Chat user and reuses the explicit identity link", async () => {
    const subject = "507f1f77bcf86cd799439011";
    const results = await Promise.all(Array.from({ length: 3 }, () => R.provisionNativeWebUser({ webUserId: subject })));
    expect(new Set(results.map((result) => result.user.id)).size).toBe(1);
    expect(results[0].user.username).toMatch(/^w[a-f0-9]{15}$/);
    expect(results[0].user.password_hash).toBe("!web-federated!");
    expect(await db.collection("platform_identity_links").countDocuments({ web_user_id: subject })).toBe(1);
  });

  test("persists federated session metadata without returning the opaque token", async () => {
    const account = await R.provisionNativeWebUser({ webUserId: "507f191e810c19729de860ea" });
    await R.createSession(account.user.id, "opaque-browser-token", {
      authKind: "web_federated",
      webSubject: "507f191e810c19729de860ea",
      webScopes: ["chat:access", "chat:call"],
      authorizationEstablishedAt: "2026-11-23T08:00:00.000Z",
      sessionExpiresAt: "2099-11-23T09:00:00.000Z",
      authorizationCheckedAt: "2026-11-23T08:00:01.000Z",
      authorizationCacheMaxAgeSeconds: 60,
      crmActorAuthorization: "delegated-proof",
    });
    const session = await R.getSession("opaque-browser-token");
    expect(session).toMatchObject({
      auth_kind: "web_federated",
      web_subject: "507f191e810c19729de860ea",
      web_scopes: ["chat:access", "chat:call"],
      crm_actor_authorization: "delegated-proof",
    });
    expect(session).not.toHaveProperty("token");

    await R.updateNativeWebSession(session.session_id, {
      scopes: ["chat:access"],
      sessionExpiresAt: "2099-11-23T09:00:00.000Z",
      authorizationCheckedAt: "2026-11-23T08:05:00.000Z",
      authorizationCacheMaxAgeSeconds: 0,
      crmActorAuthorization: null,
    });
    expect((await R.getSession("opaque-browser-token")).crm_actor_authorization).toBeNull();
  });
});
