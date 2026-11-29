import {
  pgTable,
  text,
  uuid,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * 1. User Profiles Table (public.profiles)
 * Linked 1:1 with auth.users.id.
 * Populated automatically via on_auth_user_created trigger.
 */
export const profilesTable = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_profiles_email").on(table.email),
  ],
);

export type Profile = typeof profilesTable.$inferSelect;
export type InsertProfile = typeof profilesTable.$inferInsert;

/**
 * 2. Waitlist Table (public.waitlist)
 * Preserves early registrations and provides 6-month entitlement claims.
 */
export const waitlistTable = pgTable(
  "waitlist",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    status: text("status").notNull().default("registered"), // 'registered' | 'invited' | 'claimed' | 'revoked'
    registeredAt: timestamp("registered_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    claimedBy: uuid("claimed_by"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("unique_waitlist_email_normalized").on(table.emailNormalized),
    index("idx_waitlist_claimed_by").on(table.claimedBy),
    index("idx_waitlist_status").on(table.status),
  ],
);

export type WaitlistEntry = typeof waitlistTable.$inferSelect;
export type InsertWaitlistEntry = typeof waitlistTable.$inferInsert;

/**
 * 3. User Entitlements Table (public.user_entitlements)
 * Tracks all active and past premium entitlement grants for a user.
 * Supports multiple concurrent or sequential grants (promotional trial + paid subscription).
 */
export const userEntitlementsTable = pgTable(
  "user_entitlements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    email: text("email").notNull(),
    entitlementKey: text("entitlement_key").notNull().default("premium"),
    source: text("source").notNull().default("welcome_trial"), // 'welcome_trial' | 'waitlist' | 'revenuecat' | 'admin'
    status: text("status").notNull().default("active"), // 'active' | 'expired' | 'revoked'
    startsAt: timestamp("starts_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    // Backward-compatible fields for existing mobile client
    tier: text("tier").notNull().default("free"),
    isActive: boolean("is_active").notNull().default(true),
    grantedReason: text("granted_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_user_entitlements_lookup").on(table.userId, table.entitlementKey, table.status),
    index("idx_user_entitlements_user_id").on(table.userId),
    index("idx_user_entitlements_email").on(table.email),
  ],
);

export type UserEntitlementRecord = typeof userEntitlementsTable.$inferSelect;
export type InsertUserEntitlementRecord = typeof userEntitlementsTable.$inferInsert;

/**
 * 4. User Reward Claims Table (public.reward_claims)
 * Prevents users from claiming promotional rewards repeatedly.
 * Enforces strictly unique claims per user per reward key.
 */
export const rewardClaimsTable = pgTable(
  "reward_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    rewardKey: text("reward_key").notNull(), // 'welcome_month' | 'waitlist_six_month' | 'referral_bonus' | 'promotional_campaign'
    claimedAt: timestamp("claimed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("unique_user_reward_claim").on(table.userId, table.rewardKey),
    index("idx_reward_claims_user_id").on(table.userId),
  ],
);

export type RewardClaim = typeof rewardClaimsTable.$inferSelect;
export type InsertRewardClaim = typeof rewardClaimsTable.$inferInsert;

/**
 * 5. Subscriptions Table (public.subscriptions)
 * Synchronized subscription metadata from RevenueCat.
 */
export const subscriptionsTable = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    revenuecatAppUserId: text("revenuecat_app_user_id").notNull(),
    productId: text("product_id").notNull(),
    entitlementKey: text("entitlement_key").notNull().default("premium"),
    store: text("store").notNull(), // 'play_store' | 'app_store' | 'stripe' | 'promotional' | 'unknown'
    status: text("status").notNull(), // 'active' | 'trialing' | 'grace_period' | 'canceled' | 'expired' | 'paused'
    originalPurchaseAt: timestamp("original_purchase_at", { withTimezone: true }),
    currentPeriodStartsAt: timestamp("current_period_starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    rawPayload: jsonb("raw_payload").default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_subscriptions_user_id").on(table.userId),
    index("idx_subscriptions_rc_user_id").on(table.revenuecatAppUserId),
    index("idx_subscriptions_status").on(table.status),
  ],
);

export type Subscription = typeof subscriptionsTable.$inferSelect;
export type InsertSubscription = typeof subscriptionsTable.$inferInsert;

/**
 * 6. Webhook Events Table (public.webhook_events)
 * Guarantees idempotency and stores an immutable audit log of incoming webhooks.
 */
export const webhookEventsTable = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull().default("revenuecat"), // 'revenuecat' | 'stripe' | 'apple' | 'google'
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").notNull().default("pending"), // 'pending' | 'processed' | 'failed' | 'ignored'
    errorMessage: text("error_message"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("unique_webhook_provider_event").on(table.providerEventId),
    index("idx_webhook_events_status").on(table.status),
  ],
);

export type WebhookEvent = typeof webhookEventsTable.$inferSelect;
export type InsertWebhookEvent = typeof webhookEventsTable.$inferInsert;

