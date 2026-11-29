import test from "node:test";
import assert from "node:assert/strict";
import { createRequireAuth } from "../src/middlewares/auth";
import { validateStorageConfiguration } from "../src/lib/readiness";
import { verifyAuthToken, getSupabaseAdmin } from "../src/lib/supabase";

async function authenticate(header: string | undefined, verify: Parameters<typeof createRequireAuth>[0]) {
  const req: any = { headers: { authorization: header }, body: { userId: "forged" } };
  let status = 200, next = false;
  const res: any = { status(code: number) { status = code; return this; }, json() {} };
  await createRequireAuth(verify)(req, res, () => { next = true; });
  return { status, next, user: req.user };
}

test("middleware trusts only the verifier identity and fails closed", async () => {
  const verified = { id: "verified-user", email: "verified@example.invalid" };
  const verifier = async (token: string) => token === "valid" ? verified : null;
  assert.deepEqual((await authenticate("Bearer valid", verifier)).user, verified);
  for (const header of [undefined, "", "Basic valid", "Bearer ", "Bearer forged", "Bearer expired", "Bearer test-token:forged:email"]) {
    const result = await authenticate(header, verifier);
    assert.equal(result.status, 401);
    assert.equal(result.next, false);
    assert.equal(result.user, undefined);
  }
  assert.equal((await authenticate("Bearer valid", async () => { throw new Error("unavailable"); })).status, 401);
});

test("production requires valid persistent storage even when memory is requested", () => {
  for (const env of [
    { NODE_ENV: "production" },
    { NODE_ENV: "production", ENTITLEMENT_STORAGE: "memory" },
    { NODE_ENV: "production", DATABASE_URL: "https://example.invalid" },
  ]) assert.throws(() => validateStorageConfiguration(env));
  assert.doesNotThrow(() => validateStorageConfiguration({ NODE_ENV: "development", ENTITLEMENT_STORAGE: "memory" }));
  assert.doesNotThrow(() => validateStorageConfiguration({ NODE_ENV: "production", DATABASE_URL: "postgresql://localhost/zeno" }));
});

test("production verifier never interprets synthetic identities", async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    // With no configured client this fails closed; if configured, replace only
    // the external Auth transport so this test never calls a live service.
    let client: ReturnType<typeof getSupabaseAdmin> | undefined;
    try { client = getSupabaseAdmin(); } catch {}
    const original = client?.auth.getUser;
    let observed: string | undefined;
    if (client) client.auth.getUser = (async (token: string) => {
      observed = token;
      return { data: { user: null }, error: new Error("invalid token") };
    }) as any;
    try {
      assert.equal(await verifyAuthToken("test-token:forged:email"), null);
      if (client) assert.equal(observed, "test-token:forged:email");
    } finally { if (client && original) client.auth.getUser = original; }
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
