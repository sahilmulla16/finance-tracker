-- ============================================================================
-- ZENO FINANCE - PHASE 1: UNIFIED PREMIUM ENTITLEMENT ARCHITECTURE
-- Migration: 20261103_phase1_entitlement_architecture.sql
-- Description:
--   1. Reconcile public.user_entitlements (drop single-grant constraint, add unified
--      premium key, source, status, starts_at while preserving legacy fields)
--   2. Create public.waitlist for early member tracking and 6-month benefit claims
--   3. Create public.reward_claims with strict UNIQUE(user_id, reward_key)
--   4. Create public.subscriptions for RevenueCat synchronization
--   5. Create public.webhook_events for webhook idempotency and audit logs
--   6. Enforce strict Row Level Security (RLS) across all tables
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RECONCILE public.user_entitlements
-- ----------------------------------------------------------------------------
-- A user can have multiple grants over time (e.g. welcome trial followed by
-- a RevenueCat subscription or waitlist reward). Drop the restrictive 1:1 constraint.
ALTER TABLE public.user_entitlements
    DROP CONSTRAINT IF EXISTS unique_user_entitlement;

-- Add target columns with non-destructive defaults
ALTER TABLE public.user_entitlements
    ADD COLUMN IF NOT EXISTS entitlement_key TEXT NOT NULL DEFAULT 'premium';

ALTER TABLE public.user_entitlements
    ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'welcome_trial';

ALTER TABLE public.user_entitlements
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

ALTER TABLE public.user_entitlements
    ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Add domain constraints
ALTER TABLE public.user_entitlements
    DROP CONSTRAINT IF EXISTS user_entitlements_entitlement_key_check;
ALTER TABLE public.user_entitlements
    ADD CONSTRAINT user_entitlements_entitlement_key_check
    CHECK (entitlement_key IN ('premium'));

ALTER TABLE public.user_entitlements
    DROP CONSTRAINT IF EXISTS user_entitlements_source_check;
ALTER TABLE public.user_entitlements
    ADD CONSTRAINT user_entitlements_source_check
    CHECK (source IN ('welcome_trial', 'waitlist', 'revenuecat', 'admin'));

ALTER TABLE public.user_entitlements
    DROP CONSTRAINT IF EXISTS user_entitlements_status_check;
ALTER TABLE public.user_entitlements
    ADD CONSTRAINT user_entitlements_status_check
    CHECK (status IN ('active', 'expired', 'revoked'));

-- Backfill source and status based on existing legacy tier if present
UPDATE public.user_entitlements
SET
    source = CASE
        WHEN tier = 'waitlist_premium' THEN 'waitlist'
        WHEN tier = 'premium' THEN 'revenuecat'
        ELSE 'welcome_trial'
    END,
    status = CASE
        WHEN is_active = false THEN 'revoked'
        WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 'expired'
        ELSE 'active'
    END
WHERE source IS NULL OR status IS NULL;

-- High-performance lookup indexes
CREATE INDEX IF NOT EXISTS idx_user_entitlements_user_key_status
    ON public.user_entitlements (user_id, entitlement_key, status);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_active_expiry
    ON public.user_entitlements (expires_at)
    WHERE status = 'active';

-- ----------------------------------------------------------------------------
-- 2. CREATE public.waitlist
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.waitlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    email_normalized TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'invited', 'claimed', 'revoked')),
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    claimed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    claimed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_waitlist_email_normalized UNIQUE (email_normalized)
);

CREATE INDEX IF NOT EXISTS idx_waitlist_email_normalized
    ON public.waitlist (email_normalized);

CREATE INDEX IF NOT EXISTS idx_waitlist_claimed_by
    ON public.waitlist (claimed_by);

CREATE INDEX IF NOT EXISTS idx_waitlist_status
    ON public.waitlist (status);

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Clients cannot directly insert, update or delete waitlist registrations.
-- Only authenticated users can view if their account has claimed a waitlist spot.
DROP POLICY IF EXISTS "Users can view claimed waitlist record" ON public.waitlist;
CREATE POLICY "Users can view claimed waitlist record"
    ON public.waitlist
    FOR SELECT
    USING (auth.uid() = claimed_by);

-- ----------------------------------------------------------------------------
-- 3. CREATE public.reward_claims
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reward_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reward_key TEXT NOT NULL CHECK (reward_key IN ('welcome_month', 'waitlist_six_month', 'referral_bonus', 'promotional_campaign')),
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_reward_claim UNIQUE (user_id, reward_key)
);

CREATE INDEX IF NOT EXISTS idx_reward_claims_user_reward
    ON public.reward_claims (user_id, reward_key);

CREATE INDEX IF NOT EXISTS idx_reward_claims_user_id
    ON public.reward_claims (user_id);

ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own reward claims" ON public.reward_claims;
CREATE POLICY "Users can view own reward claims"
    ON public.reward_claims
    FOR SELECT
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. CREATE public.subscriptions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    revenuecat_app_user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    entitlement_key TEXT NOT NULL DEFAULT 'premium',
    store TEXT NOT NULL CHECK (store IN ('play_store', 'app_store', 'stripe', 'promotional', 'unknown')),
    status TEXT NOT NULL CHECK (status IN ('active', 'trialing', 'grace_period', 'canceled', 'expired', 'paused')),
    original_purchase_at TIMESTAMPTZ,
    current_period_starts_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
    raw_payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id
    ON public.subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_subscriptions_rc_user_id
    ON public.subscriptions (revenuecat_app_user_id);

CREATE INDEX IF NOT EXISTS idx_subscriptions_status
    ON public.subscriptions (status);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own subscriptions" ON public.subscriptions;
CREATE POLICY "Users can view own subscriptions"
    ON public.subscriptions
    FOR SELECT
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. CREATE public.webhook_events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL DEFAULT 'revenuecat' CHECK (provider IN ('revenuecat', 'stripe', 'apple', 'google')),
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed', 'ignored')),
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_webhook_provider_event UNIQUE (provider_event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_provider_event
    ON public.webhook_events (provider_event_id);

CREATE INDEX IF NOT EXISTS idx_webhook_events_status
    ON public.webhook_events (status);

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
-- No public or authenticated policies: strictly backend service_role only.

-- ----------------------------------------------------------------------------
-- 6. REUSABLE UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_waitlist_updated_at ON public.waitlist;
CREATE TRIGGER trg_waitlist_updated_at
    BEFORE UPDATE ON public.waitlist
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at
    BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_user_entitlements_updated_at ON public.user_entitlements;
CREATE TRIGGER trg_user_entitlements_updated_at
    BEFORE UPDATE ON public.user_entitlements
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

