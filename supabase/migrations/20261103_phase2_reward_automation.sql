-- ============================================================================
-- ZENO FINANCE - PHASE 2: ATOMIC REWARD EVALUATION STORED FUNCTION
-- Migration: 20261103_phase2_reward_automation.sql
-- Description:
--   Atomic PostgreSQL stored function to evaluate promotional reward eligibility:
--   1. Enforces single-claim rule via public.reward_claims
--   2. Priority rule: Waitlist matches receive 6 calendar months (waitlist)
--   3. Standard new users receive 1 calendar month (welcome_trial)
--   4. Row locking (FOR UPDATE) prevents concurrent waitlist double-redemptions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.evaluate_user_promotional_rewards(
    p_user_id UUID,
    p_email TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_normalized_email TEXT;
    v_waitlist_id UUID;
    v_expires_at TIMESTAMPTZ;
    v_existing_claim_key TEXT;
BEGIN
    -- 1. Check if user already claimed any promotional reward
    SELECT reward_key INTO v_existing_claim_key
    FROM public.reward_claims
    WHERE user_id = p_user_id
      AND reward_key IN ('welcome_month', 'waitlist_six_month')
    LIMIT 1;

    IF v_existing_claim_key IS NOT NULL THEN
        RETURN jsonb_build_object(
            'granted', false,
            'already_claimed', true,
            'reward_key', v_existing_claim_key,
            'reason', 'User has already claimed a promotional reward'
        );
    END IF;

    v_normalized_email := LOWER(TRIM(COALESCE(p_email, '')));

    -- 2. Priority check: Eligible Waitlist Member (6 calendar months)
    IF v_normalized_email IS NOT NULL AND v_normalized_email <> '' THEN
        SELECT id INTO v_waitlist_id
        FROM public.waitlist
        WHERE email_normalized = v_normalized_email
          AND status = 'registered'
        FOR UPDATE SKIP LOCKED
        LIMIT 1;

        IF v_waitlist_id IS NOT NULL THEN
            v_expires_at := NOW() + INTERVAL '6 month';

            -- Mark waitlist entry claimed atomically
            UPDATE public.waitlist
            SET status = 'claimed',
                claimed_by = p_user_id,
                claimed_at = NOW(),
                updated_at = NOW()
            WHERE id = v_waitlist_id;

            -- Insert reward claim record
            INSERT INTO public.reward_claims (user_id, reward_key, claimed_at, expires_at, metadata)
            VALUES (
                p_user_id,
                'waitlist_six_month',
                NOW(),
                v_expires_at,
                jsonb_build_object('source', 'waitlist', 'email', v_normalized_email, 'waitlist_id', v_waitlist_id)
            )
            ON CONFLICT (user_id, reward_key) DO NOTHING;

            -- Provision entitlement
            INSERT INTO public.user_entitlements (
                user_id, email, entitlement_key, source, status, starts_at, expires_at, tier, is_active, granted_reason
            )
            VALUES (
                p_user_id,
                p_email,
                'premium',
                'waitlist',
                'active',
                NOW(),
                v_expires_at,
                'waitlist_premium',
                true,
                'Early waitlist member benefit (6 months premium)'
            );

            RETURN jsonb_build_object(
                'granted', true,
                'reward_key', 'waitlist_six_month',
                'source', 'waitlist',
                'duration_months', 6,
                'expires_at', v_expires_at
            );
        END IF;
    END IF;

    -- 3. Standard New User Welcome Reward (1 calendar month)
    v_expires_at := NOW() + INTERVAL '1 month';

    -- Insert reward claim record
    INSERT INTO public.reward_claims (user_id, reward_key, claimed_at, expires_at, metadata)
    VALUES (
        p_user_id,
        'welcome_month',
        NOW(),
        v_expires_at,
        jsonb_build_object('source', 'welcome_trial', 'email', v_normalized_email)
    )
    ON CONFLICT (user_id, reward_key) DO NOTHING;

    -- Provision entitlement
    INSERT INTO public.user_entitlements (
        user_id, email, entitlement_key, source, status, starts_at, expires_at, tier, is_active, granted_reason
    )
    VALUES (
        p_user_id,
        p_email,
        'premium',
        'welcome_trial',
        'active',
        NOW(),
        v_expires_at,
        'premium',
        true,
        'Welcome trial (1 month premium)'
    );

    RETURN jsonb_build_object(
        'granted', true,
        'reward_key', 'welcome_month',
        'source', 'welcome_trial',
        'duration_months', 1,
        'expires_at', v_expires_at
    );
END;
$$;

