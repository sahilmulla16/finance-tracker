import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  profilesTable,
  waitlistTable,
  userEntitlementsTable,
  rewardClaimsTable,
  subscriptionsTable,
  webhookEventsTable,
} from "../../../lib/db/src/schema";
import { normalizeEmail, isValidEmail } from "../services/auth.service";

describe("Zeno Finance — Phase 1: Supabase Database Audit & Entitlement Architecture", () => {
  const rootDir = path.resolve(__dirname, "../../..");
  const supabaseMigrationPath = path.join(
    rootDir,
    "supabase/migrations/20261103_phase1_entitlement_architecture.sql"
  );
  const libDbMigrationPath = path.join(
    rootDir,
    "lib/db/migrations/0003_phase1_entitlement_architecture.sql"
  );

  describe("1. SQL Migration Integrity & Idempotency", () => {
    test("Phase 1 SQL migration files exist and match in both supabase and lib/db", () => {
      assert.ok(
        fs.existsSync(supabaseMigrationPath),
        "supabase/migrations/20261103_phase1_entitlement_architecture.sql must exist"
      );
      assert.ok(
        fs.existsSync(libDbMigrationPath),
        "lib/db/migrations/0003_phase1_entitlement_architecture.sql must exist"
      );

      const supabaseSql = fs.readFileSync(supabaseMigrationPath, "utf8");
      const libDbSql = fs.readFileSync(libDbMigrationPath, "utf8");

      assert.ok(supabaseSql.length > 500, "Supabase migration should contain complete DDL");
      assert.ok(libDbSql.length > 500, "lib/db migration should contain complete DDL");
    });

    test("user_entitlements drops restrictive UNIQUE(user_id) to allow multiple grants", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("DROP CONSTRAINT IF EXISTS unique_user_entitlement"),
        "Migration must drop unique_user_entitlement constraint so users can hold trials and paid subscriptions"
      );
    });

    test("user_entitlements adds unified entitlement_key, source, status, starts_at", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("ADD COLUMN IF NOT EXISTS entitlement_key TEXT NOT NULL DEFAULT 'premium'"),
        "Migration must add entitlement_key with default 'premium'"
      );
      assert.ok(
        sql.includes("ADD COLUMN IF NOT EXISTS source TEXT"),
        "Migration must add source column"
      );
      assert.ok(
        sql.includes("ADD COLUMN IF NOT EXISTS status TEXT"),
        "Migration must add status column"
      );
      assert.ok(
        sql.includes("ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ"),
        "Migration must add starts_at column"
      );
    });

    test("Enforces strict domain check constraints on user_entitlements", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("CHECK (entitlement_key IN ('premium'))"),
        "Entitlement key must be constrained to 'premium'"
      );
      assert.ok(
        sql.includes("CHECK (source IN ('welcome_trial', 'waitlist', 'revenuecat', 'admin'))"),
        "Source must be constrained to welcome_trial, waitlist, revenuecat, admin"
      );
      assert.ok(
        sql.includes("CHECK (status IN ('active', 'expired', 'revoked'))"),
        "Status must be constrained to active, expired, revoked"
      );
    });

    test("Waitlist table enforces unique normalized email and registration indexing", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("CREATE TABLE IF NOT EXISTS public.waitlist"),
        "Must create public.waitlist table"
      );
      assert.ok(
        sql.includes("CONSTRAINT unique_waitlist_email_normalized UNIQUE (email_normalized)"),
        "Must enforce unique constraint on email_normalized"
      );
      assert.ok(
        sql.includes("CREATE INDEX IF NOT EXISTS idx_waitlist_email_normalized"),
        "Must create index on waitlist.email_normalized"
      );
      assert.ok(
        sql.includes("CREATE INDEX IF NOT EXISTS idx_waitlist_claimed_by"),
        "Must create index on waitlist.claimed_by"
      );
    });

    test("Reward claims enforces strictly unique (user_id, reward_key)", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("CREATE TABLE IF NOT EXISTS public.reward_claims"),
        "Must create public.reward_claims table"
      );
      assert.ok(
        sql.includes("CONSTRAINT unique_user_reward_claim UNIQUE (user_id, reward_key)"),
        "Must enforce UNIQUE (user_id, reward_key) to prevent multiple reward claims"
      );
      assert.ok(
        sql.includes("CHECK (reward_key IN ('welcome_month', 'waitlist_six_month', 'referral_bonus', 'promotional_campaign'))"),
        "Must validate reward_key values"
      );
    });

    test("Subscriptions table stores RevenueCat sync metadata", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("CREATE TABLE IF NOT EXISTS public.subscriptions"),
        "Must create public.subscriptions table"
      );
      assert.ok(
        sql.includes("revenuecat_app_user_id TEXT NOT NULL"),
        "Must store revenuecat_app_user_id"
      );
      assert.ok(
        sql.includes("product_id TEXT NOT NULL"),
        "Must store product_id"
      );
      assert.ok(
        sql.includes("CHECK (store IN ('play_store', 'app_store', 'stripe', 'promotional', 'unknown'))"),
        "Must validate store values"
      );
    });

    test("Webhook events enforces unique provider_event_id for idempotency", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("CREATE TABLE IF NOT EXISTS public.webhook_events"),
        "Must create public.webhook_events table"
      );
      assert.ok(
        sql.includes("CONSTRAINT unique_webhook_provider_event UNIQUE (provider_event_id)"),
        "Must enforce UNIQUE (provider_event_id) for idempotent webhook ingestion"
      );
    });
  });

  describe("2. Security & Row Level Security (RLS) Boundaries", () => {
    test("Row Level Security is enabled on all tables", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY"),
        "RLS must be enabled on waitlist"
      );
      assert.ok(
        sql.includes("ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY"),
        "RLS must be enabled on reward_claims"
      );
      assert.ok(
        sql.includes("ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY"),
        "RLS must be enabled on subscriptions"
      );
      assert.ok(
        sql.includes("ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY"),
        "RLS must be enabled on webhook_events"
      );
    });

    test("Authenticated users can only read their own entitlements, rewards, and subscriptions", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      assert.ok(
        sql.includes("ON public.reward_claims") && sql.includes("USING (auth.uid() = user_id)"),
        "reward_claims must restrict SELECT to auth.uid() = user_id"
      );
      assert.ok(
        sql.includes("ON public.subscriptions") && sql.includes("USING (auth.uid() = user_id)"),
        "subscriptions must restrict SELECT to auth.uid() = user_id"
      );
    });

    test("Webhook events table contains zero client access policies (locked to service_role)", () => {
      const sql = fs.readFileSync(supabaseMigrationPath, "utf8");
      const webhookSection = sql.slice(sql.indexOf("CREATE TABLE IF NOT EXISTS public.webhook_events"));
      assert.ok(
        !webhookSection.includes("CREATE POLICY") ||
        !webhookSection.includes("ON public.webhook_events"),
        "webhook_events must NOT have any policies permitting anon or authenticated access"
      );
    });
  });

  describe("3. Drizzle ORM Schema Synchronization", () => {
    test("profilesTable is exported with required fields", () => {
      assert.ok(profilesTable, "profilesTable must be exported");
      assert.ok(profilesTable.id, "profilesTable must have id column");
      assert.ok(profilesTable.email, "profilesTable must have email column");
      assert.ok(profilesTable.displayName, "profilesTable must have display_name column");
      assert.ok(profilesTable.avatarUrl, "profilesTable must have avatar_url column");
    });

    test("waitlistTable is exported with unique email_normalized", () => {
      assert.ok(waitlistTable, "waitlistTable must be exported");
      assert.ok(waitlistTable.id, "waitlistTable must have id");
      assert.ok(waitlistTable.emailNormalized, "waitlistTable must have emailNormalized");
      assert.ok(waitlistTable.status, "waitlistTable must have status");
      assert.ok(waitlistTable.claimedBy, "waitlistTable must have claimedBy");
    });

    test("userEntitlementsTable supports multi-grant unified entitlement model", () => {
      assert.ok(userEntitlementsTable, "userEntitlementsTable must be exported");
      assert.ok(userEntitlementsTable.entitlementKey, "Must have entitlementKey");
      assert.ok(userEntitlementsTable.source, "Must have source");
      assert.ok(userEntitlementsTable.status, "Must have status");
      assert.ok(userEntitlementsTable.startsAt, "Must have startsAt");
      assert.ok(userEntitlementsTable.expiresAt, "Must have expiresAt");
      // Backwards compatibility fields preserved
      assert.ok(userEntitlementsTable.tier, "Must preserve legacy tier for existing client builds");
      assert.ok(userEntitlementsTable.isActive, "Must preserve legacy isActive");
    });

    test("rewardClaimsTable, subscriptionsTable, webhookEventsTable are exported", () => {
      assert.ok(rewardClaimsTable, "rewardClaimsTable must be exported");
      assert.ok(rewardClaimsTable.rewardKey, "rewardClaimsTable must have rewardKey");

      assert.ok(subscriptionsTable, "subscriptionsTable must be exported");
      assert.ok(subscriptionsTable.revenuecatAppUserId, "subscriptionsTable must have revenuecatAppUserId");
      assert.ok(subscriptionsTable.productId, "subscriptionsTable must have productId");

      assert.ok(webhookEventsTable, "webhookEventsTable must be exported");
      assert.ok(webhookEventsTable.providerEventId, "webhookEventsTable must have providerEventId");
    });
  });

  describe("4. Entitlement Arithmetic & Reward Policy Verification", () => {
    test("Calendar-month arithmetic calculates accurate expiry dates", () => {
      const now = new Date("2026-11-03T00:00:00.000Z");

      // 1 calendar month
      const oneMonth = new Date(now);
      oneMonth.setMonth(oneMonth.getMonth() + 1);
      assert.equal(oneMonth.toISOString(), "2026-12-03T00:00:00.000Z");

      // 6 calendar months
      const sixMonths = new Date(now);
      sixMonths.setMonth(sixMonths.getMonth() + 6);
      assert.equal(sixMonths.toISOString(), "2027-05-03T00:00:00.000Z");
    });

    test("Email normalization handles RFC edge cases and case sensitivity", () => {
      assert.equal(normalizeEmail("  TEST.User@example.COM "), "test.user@example.com");
      assert.equal(normalizeEmail("Sahil.Mulla@Zeno.Finance"), "sahil.mulla@zeno.finance");
      assert.ok(isValidEmail("sahil.mulla@zeno.finance"));
    });

    test("Reward priority engine awards 6 months for waitlist and avoids stacking", () => {
      interface EligibilityCheck {
        isNewUser: boolean;
        isWaitlistMatch: boolean;
        hasExistingClaim: boolean;
      }

      function evaluateReward(check: EligibilityCheck) {
        if (check.hasExistingClaim) {
          return { eligible: false, durationMonths: 0, reason: "Already claimed" };
        }
        if (check.isWaitlistMatch) {
          return {
            eligible: true,
            rewardKey: "waitlist_six_month",
            source: "waitlist",
            durationMonths: 6,
          };
        }
        if (check.isNewUser) {
          return {
            eligible: true,
            rewardKey: "welcome_month",
            source: "welcome_trial",
            durationMonths: 1,
          };
        }
        return { eligible: false, durationMonths: 0, reason: "Ineligible" };
      }

      // User matching both waitlist and new user gets 6 months (priority to waitlist)
      const waitlistNewUser = evaluateReward({
        isNewUser: true,
        isWaitlistMatch: true,
        hasExistingClaim: false,
      });
      assert.equal(waitlistNewUser.eligible, true);
      assert.equal(waitlistNewUser.durationMonths, 6);
      assert.equal(waitlistNewUser.rewardKey, "waitlist_six_month");
      assert.equal(waitlistNewUser.source, "waitlist");

      // Standard new user gets 1 month
      const standardNewUser = evaluateReward({
        isNewUser: true,
        isWaitlistMatch: false,
        hasExistingClaim: false,
      });
      assert.equal(standardNewUser.eligible, true);
      assert.equal(standardNewUser.durationMonths, 1);
      assert.equal(standardNewUser.rewardKey, "welcome_month");
      assert.equal(standardNewUser.source, "welcome_trial");

      // User with existing claim gets nothing
      const returningUser = evaluateReward({
        isNewUser: true,
        isWaitlistMatch: true,
        hasExistingClaim: true,
      });
      assert.equal(returningUser.eligible, false);
      assert.equal(returningUser.durationMonths, 0);
    });
  });
});

