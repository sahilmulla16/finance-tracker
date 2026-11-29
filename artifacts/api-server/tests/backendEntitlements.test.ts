import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app";
const app = createApp(async (token) => {
 const [prefix, id, email] = token.split(":");
 return prefix === "test-token" && id && email ? {id, email} : null;
});
import {
  InMemoryEntitlementRepository,
  setEntitlementRepository,
} from "../src/repositories/entitlementRepository";
import {
  RewardService,
  addCalendarMonths,
  normalizeEmail,
} from "../src/services/rewardService";
import { EntitlementService } from "../src/services/entitlementService";

describe("Phase 2: Backend Entitlement & Promotional Reward Automation", () => {
  let memoryRepo: InMemoryEntitlementRepository;
  let rewardService: RewardService;
  let entitlementService: EntitlementService;

  beforeEach(() => {
    memoryRepo = new InMemoryEntitlementRepository();
    setEntitlementRepository(memoryRepo);
    rewardService = new RewardService(memoryRepo);
    entitlementService = new EntitlementService(memoryRepo);
  });

  describe("Calendar Arithmetic & Email Normalization Utilities", () => {
    test("addCalendarMonths correctly performs calendar-month arithmetic", () => {
      // 1 calendar month
      const start = new Date("2026-11-03T10:00:00.000Z");
      const oneMonth = addCalendarMonths(start, 1);
      assert.equal(oneMonth.toISOString(), "2026-12-03T10:00:00.000Z");

      // 6 calendar months
      const sixMonths = addCalendarMonths(start, 6);
      assert.equal(sixMonths.toISOString(), "2027-05-03T10:00:00.000Z");

      // Month-end rollover edge case: Jan 31 + 1 month -> Feb 28
      const jan31 = new Date("2026-01-31T00:00:00.000Z");
      const febResult = addCalendarMonths(jan31, 1);
      assert.equal(febResult.getUTCMonth(), 1); // February
      assert.equal(febResult.getUTCDate(), 28);
    });

    test("normalizeEmail standardizes addresses for consistent lookups", () => {
      assert.equal(
        normalizeEmail("  Early.Tester@ZENO.Finance  "),
        "early.tester@zeno.finance"
      );
      assert.equal(normalizeEmail("USER@domain.com"), "user@domain.com");
      assert.equal(normalizeEmail(""), "");
    });
  });

  describe("Required Test Cases 1-12", () => {
    const newUser = {
      id: "11111111-1111-4111-a111-111111111111",
      email: "newuser@example.com",
    };

    const waitlistUser = {
      id: "22222222-2222-4222-a222-222222222222",
      email: "early.backer@example.com",
    };

    const secondWaitlistUser = {
      id: "33333333-3333-4333-a333-333333333333",
      email: "early.backer@example.com", // attempts to reuse same email
    };

    test("1. New user receives one-month welcome reward", async () => {
      const outcome = await rewardService.evaluateAndClaimPromotionalReward(
        newUser.id,
        newUser.email
      );

      assert.equal(outcome.granted, true);
      assert.equal(outcome.rewardKey, "welcome_month");
      assert.equal(outcome.source, "welcome_trial");
      assert.equal(outcome.durationMonths, 1);
      assert.ok(outcome.expiresAt, "Expires at must be defined");

      // Verify entitlement resolution reflects active premium
      const res = await entitlementService.resolveEntitlements(newUser.id);
      assert.equal(res.entitlements.premium.active, true);
      assert.deepEqual(res.entitlements.premium.sources, ["welcome_trial"]);
      assert.ok(res.entitlements.premium.expiresAt);
    });

    test("2. Welcome reward cannot be claimed twice by the same account", async () => {
      // First claim succeeds
      const first = await rewardService.evaluateAndClaimPromotionalReward(
        newUser.id,
        newUser.email
      );
      assert.equal(first.granted, true);

      // Second claim attempt is safely rejected as already claimed
      const second = await rewardService.evaluateAndClaimPromotionalReward(
        newUser.id,
        newUser.email
      );
      assert.equal(second.granted, false);
      assert.equal(second.alreadyClaimed, true);
      assert.equal(second.rewardKey, "welcome_month");

      // Entitlements should still have exactly one grant
      const grants = await memoryRepo.getUserEntitlements(newUser.id);
      assert.equal(grants.length, 1);
    });

    test("3. Waitlist user receives six-month reward", async () => {
      // Seed eligible waitlist record
      await memoryRepo.addWaitlistEntry({
        email: "Early.Backer@Example.com",
        emailNormalized: "early.backer@example.com",
        status: "registered",
      });

      const outcome = await rewardService.evaluateAndClaimPromotionalReward(
        waitlistUser.id,
        waitlistUser.email
      );

      assert.equal(outcome.granted, true);
      assert.equal(outcome.rewardKey, "waitlist_six_month");
      assert.equal(outcome.source, "waitlist");
      assert.equal(outcome.durationMonths, 6);

      // Waitlist entry must now be claimed
      const updated = await memoryRepo.findWaitlistByNormalizedEmail("early.backer@example.com");
      assert.equal(updated?.status, "claimed");
      assert.equal(updated?.claimedBy, waitlistUser.id);
      assert.ok(updated?.claimedAt);
    });

    test("4. Waitlist reward takes priority over welcome reward (no 7-month stacking)", async () => {
      // Seed waitlist entry
      await memoryRepo.addWaitlistEntry({
        email: "early.backer@example.com",
        emailNormalized: "early.backer@example.com",
        status: "registered",
      });

      const outcome = await rewardService.evaluateAndClaimPromotionalReward(
        waitlistUser.id,
        waitlistUser.email
      );

      // Must be 6 months, NOT 1 month and NOT 7 months
      assert.equal(outcome.durationMonths, 6);
      assert.equal(outcome.rewardKey, "waitlist_six_month");

      // Verify reward claims contain only ONE claim
      const claims = await memoryRepo.getUserRewardClaims(waitlistUser.id);
      assert.equal(claims.length, 1);
      assert.equal(claims[0].rewardKey, "waitlist_six_month");

      const res = await entitlementService.resolveEntitlements(waitlistUser.id);
      assert.deepEqual(res.entitlements.premium.sources, ["waitlist"]);
    });

    test("5. Same waitlist registration cannot be claimed by two accounts", async () => {
      // Seed waitlist entry
      await memoryRepo.addWaitlistEntry({
        email: "early.backer@example.com",
        emailNormalized: "early.backer@example.com",
        status: "registered",
      });

      // Account 1 claims waitlist
      const outcome1 = await rewardService.evaluateAndClaimPromotionalReward(
        waitlistUser.id,
        waitlistUser.email
      );
      assert.equal(outcome1.rewardKey, "waitlist_six_month");

      // Account 2 with same email tries to claim
      const outcome2 = await rewardService.evaluateAndClaimPromotionalReward(
        secondWaitlistUser.id,
        secondWaitlistUser.email
      );

      // Account 2 cannot claim waitlist because it is already claimed!
      // Account 2 receives the standard 1-month welcome reward instead
      assert.equal(outcome2.rewardKey, "welcome_month");
      assert.equal(outcome2.durationMonths, 1);

      // Waitlist entry remains linked to Account 1
      const waitlistRecord = await memoryRepo.findWaitlistByNormalizedEmail("early.backer@example.com");
      assert.equal(waitlistRecord?.claimedBy, waitlistUser.id);
    });

    test("6. Existing user logging in again receives no new welcome reward", async () => {
      // Initial registration & claim
      await rewardService.evaluateAndClaimPromotionalReward(newUser.id, newUser.email);

      // Simulated subsequent login
      const subsequentLogin = await rewardService.evaluateAndClaimPromotionalReward(
        newUser.id,
        newUser.email
      );
      assert.equal(subsequentLogin.granted, false);
      assert.equal(subsequentLogin.alreadyClaimed, true);

      // Claims remain strictly 1
      const claims = await memoryRepo.getUserRewardClaims(newUser.id);
      assert.equal(claims.length, 1);
    });

    test("7. Expired reward does not grant Premium", async () => {
      const pastDate = new Date(Date.now() - 1000 * 60 * 60 * 24); // 1 day in the past

      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "welcome_trial",
        status: "active",
        startsAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35),
        expiresAt: pastDate,
      });

      const res = await entitlementService.resolveEntitlements(newUser.id);
      assert.equal(res.entitlements.premium.active, false);
      assert.deepEqual(res.entitlements.premium.sources, []);
      assert.equal(res.entitlements.premium.expiresAt, null);
    });

    test("8. Revoked reward does not grant Premium", async () => {
      const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);

      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "admin",
        status: "revoked", // explicitly revoked
        startsAt: new Date(),
        expiresAt: futureDate,
      });

      const res = await entitlementService.resolveEntitlements(newUser.id);
      assert.equal(res.entitlements.premium.active, false);
      assert.deepEqual(res.entitlements.premium.sources, []);
    });

    test("9. Valid paid grant can coexist with a promotional grant", async () => {
      const promoExpiry = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30); // 30 days
      const subExpiry = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365); // 1 year

      // Promotional grant
      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "welcome_trial",
        status: "active",
        startsAt: new Date(),
        expiresAt: promoExpiry,
      });

      // Paid RevenueCat grant
      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "revenuecat",
        status: "active",
        startsAt: new Date(),
        expiresAt: subExpiry,
      });

      const res = await entitlementService.resolveEntitlements(newUser.id);
      assert.equal(res.entitlements.premium.active, true);
      assert.ok(res.entitlements.premium.sources.includes("welcome_trial"));
      assert.ok(res.entitlements.premium.sources.includes("revenuecat"));
      // Effective expiry should be the longer 1-year date
      assert.equal(res.entitlements.premium.expiresAt, subExpiry.toISOString());
    });

    test("10. One expired grant does not override another active grant", async () => {
      const expiredDate = new Date(Date.now() - 1000 * 60 * 60 * 24 * 5); // 5 days ago
      const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 25); // 25 days future

      // Old expired trial
      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "welcome_trial",
        status: "expired",
        startsAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35),
        expiresAt: expiredDate,
      });

      // Active annual subscription
      await memoryRepo.createUserEntitlement({
        userId: newUser.id,
        email: newUser.email,
        entitlementKey: "premium",
        source: "revenuecat",
        status: "active",
        startsAt: new Date(),
        expiresAt: futureDate,
      });

      const res = await entitlementService.resolveEntitlements(newUser.id);
      // Must remain ACTIVE because the revenuecat grant is active
      assert.equal(res.entitlements.premium.active, true);
      assert.deepEqual(res.entitlements.premium.sources, ["revenuecat"]);
      assert.equal(res.entitlements.premium.expiresAt, futureDate.toISOString());
    });

    test("11. Unauthorized users cannot access another user's entitlement", async () => {
      // Populate User A's premium
      await rewardService.evaluateAndClaimPromotionalReward(newUser.id, newUser.email);

      // User B with empty state
      const otherUserId = "99999999-9999-4999-a999-999999999999";
      const otherRes = await entitlementService.resolveEntitlements(otherUserId);

      // User B has no access to User A's grant
      assert.equal(otherRes.entitlements.premium.active, false);
      assert.deepEqual(otherRes.entitlements.premium.sources, []);
    });

    test("12. Repeated API requests do not create duplicate grants", async () => {
      // Simulate 5 rapid simultaneous evaluations
      const promises = Array.from({ length: 5 }).map(() =>
        rewardService.evaluateAndClaimPromotionalReward(newUser.id, newUser.email)
      );

      const results = await Promise.all(promises);
      const grantedCount = results.filter((r) => r.granted).length;

      // Exactly ONE must succeed in granting
      assert.equal(grantedCount, 1);

      // Database contains strictly 1 grant and 1 claim
      const grants = await memoryRepo.getUserEntitlements(newUser.id);
      assert.equal(grants.length, 1);

      const claims = await memoryRepo.getUserRewardClaims(newUser.id);
      assert.equal(claims.length, 1);
    });
  });

  describe("API Server Route Integration & Security", () => {
    test("GET /api/v1/me/entitlements rejects request without Bearer token (401)", async () => {
      const res = await mockRequest(app, "GET", "/api/v1/me/entitlements");
      assert.equal(res.status, 401);
      assert.equal(res.body.error, "Unauthorized");
    });

    test("GET /api/v1/me/entitlements returns active premium with verified token (200)", async () => {
      const testUser = {
        id: "44444444-4444-4444-a444-444444444444",
        email: "api.user@example.com",
      };

      // Synthetic test token format handled by verifyAuthToken in test mode: "test-token:<userId>:<email>"
      const token = `test-token:${testUser.id}:${testUser.email}`;

      const res = await mockRequest(app, "GET", "/api/v1/me/entitlements", {
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      assert.equal(res.status, 200);
      assert.ok(res.body.entitlements);
      assert.equal(res.body.entitlements.premium.active, true);
      assert.deepEqual(res.body.entitlements.premium.sources, ["welcome_trial"]);
      assert.ok(res.body.entitlements.premium.expiresAt);
    });

    test("POST /api/v1/me/rewards/evaluate awards waitlist grant if email matches", async () => {
      const testUser = {
        id: "55555555-5555-4555-a555-555555555555",
        email: "vip.waitlist@zeno.co",
      };

      // Pre-seed waitlist record
      await memoryRepo.addWaitlistEntry({
        email: "VIP.Waitlist@Zeno.Co",
        emailNormalized: "vip.waitlist@zeno.co",
        status: "registered",
      });

      const token = `test-token:${testUser.id}:${testUser.email}`;

      const res = await mockRequest(app, "POST", "/api/v1/me/rewards/evaluate", {
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.reward.granted, true);
      assert.equal(res.body.reward.rewardKey, "waitlist_six_month");
      assert.equal(res.body.reward.durationMonths, 6);
      assert.equal(res.body.entitlements.premium.active, true);
      assert.deepEqual(res.body.entitlements.premium.sources, ["waitlist"]);
    });
  });
});

/**
 * Lightweight mock HTTP request helper for testing Express apps without opening a live TCP socket.
 */
async function mockRequest(
  app: any,
  method: string,
  url: string,
  options: { headers?: Record<string, string>; body?: any } = {}
): Promise<{ status: number; body: any; headers: Record<string, string> }> {
  return new Promise((resolve) => {
    const headers: Record<string, string> = {
      host: "localhost:3000",
      ...(options.headers || {}),
    };

    const req: any = {
      method,
      url,
      headers,
      query: {},
      params: {},
      body: options.body || {},
    };

    let statusCode = 200;
    const responseHeaders: Record<string, string> = {};
    let responseBody: any = null;

    const res: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      setHeader(name: string, value: string) {
        responseHeaders[name.toLowerCase()] = value;
        return this;
      },
      getHeader(name: string) {
        return responseHeaders[name.toLowerCase()];
      },
      json(data: any) {
        responseBody = data;
        resolve({
          status: statusCode,
          body: responseBody,
          headers: responseHeaders,
        });
        return this;
      },
      send(data: any) {
        responseBody = data;
        resolve({
          status: statusCode,
          body: responseBody,
          headers: responseHeaders,
        });
        return this;
      },
      end() {
        resolve({
          status: statusCode,
          body: responseBody,
          headers: responseHeaders,
        });
      },
    };

    app(req, res, () => {
      resolve({
        status: 404,
        body: { error: "Not Found" },
        headers: responseHeaders,
      });
    });
  });
}

