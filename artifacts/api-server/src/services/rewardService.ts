import {
  IEntitlementRepository,
  getEntitlementRepository,
} from "../repositories/entitlementRepository";
import { logger } from "../lib/logger";

export interface RewardEvaluationResult {
  granted: boolean;
  alreadyClaimed?: boolean;
  rewardKey?: string;
  source?: string;
  durationMonths?: number;
  expiresAt?: Date | null;
  reason?: string;
}

/**
 * Normalizes email address for consistent, secure lookups.
 */
export function normalizeEmail(email: string): string {
  if (!email || typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

/**
 * Genuine calendar-month arithmetic.
 * Correctly accounts for months with 28, 29, 30, and 31 days.
 */
export function addCalendarMonths(startDate: Date, monthsToAdd: number): Date {
  const result = new Date(startDate.getTime());
  const originalDay = result.getDate();
  
  result.setMonth(result.getMonth() + monthsToAdd);
  
  // If date rolled over due to month having fewer days (e.g. Jan 31 + 1 month -> March 2/3)
  if (result.getDate() !== originalDay) {
    result.setDate(0); // Move to the last valid day of target month
  }
  return result;
}

export class RewardService {
  constructor(private customRepo?: IEntitlementRepository) {}

  private get repo(): IEntitlementRepository {
    return this.customRepo || getEntitlementRepository();
  }

  /**
   * Evaluates and claims promotional rewards atomically for an authenticated user.
   * Priority Rule:
   * - If verified email matches an unclaimed waitlist registration -> 6 calendar months (waitlist).
   * - Otherwise, if eligible new user -> 1 calendar month (welcome_trial).
   * - Never stacks both (grants 6 months total, not 7).
   * - Strictly idempotent: duplicate calls or subsequent logins return alreadyClaimed: true.
   */
  async evaluateAndClaimPromotionalReward(
    userId: string,
    email: string
  ): Promise<RewardEvaluationResult> {
    if (!userId) {
      throw new Error("Cannot evaluate reward: userId is required");
    }

    const normalizedEmail = normalizeEmail(email);

    // 1. Check if user has already claimed any promotional reward
    const existingClaims = await this.repo.getUserRewardClaims(userId);
    const promotionalClaim = existingClaims.find(
      (c) => c.rewardKey === "welcome_month" || c.rewardKey === "waitlist_six_month"
    );

    if (promotionalClaim) {
      logger.info(
        { userId, rewardKey: promotionalClaim.rewardKey },
        "User has already claimed a promotional reward"
      );
      return {
        granted: false,
        alreadyClaimed: true,
        rewardKey: promotionalClaim.rewardKey,
        expiresAt: promotionalClaim.expiresAt,
        reason: "Promotional reward already claimed for this account",
      };
    }

    const now = new Date();

    // 2. Priority check: Eligible Waitlist Member (6 months)
    const waitlistEntry = normalizedEmail
      ? await this.repo.findWaitlistByNormalizedEmail(normalizedEmail)
      : null;

    if (waitlistEntry && waitlistEntry.status === "registered") {
      // Attempt atomic claim on the waitlist spot
      const claimedSuccessfully = await this.repo.claimWaitlistEntry(
        waitlistEntry.id,
        userId
      );

      if (claimedSuccessfully) {
        const expiresAt = addCalendarMonths(now, 6);

        try {
          // Record claim in reward_claims
          await this.repo.createRewardClaim({
            userId,
            rewardKey: "waitlist_six_month",
            claimedAt: now,
            expiresAt,
            metadata: {
              source: "waitlist",
              email: normalizedEmail,
              waitlistId: waitlistEntry.id,
            },
          });

          // Provision entitlement
          await this.repo.createUserEntitlement({
            userId,
            email: email || normalizedEmail,
            entitlementKey: "premium",
            source: "waitlist",
            status: "active",
            startsAt: now,
            expiresAt,
            tier: "waitlist_premium",
            isActive: true,
            grantedReason: "Early waitlist member benefit (6 months premium)",
          });

          logger.info(
            { userId, email: normalizedEmail, expiresAt },
            "Granted 6-month waitlist promotional reward"
          );

          return {
            granted: true,
            rewardKey: "waitlist_six_month",
            source: "waitlist",
            durationMonths: 6,
            expiresAt,
          };
        } catch (err: any) {
          // Unique constraint violation (e.g. concurrent race condition)
          if (err.code === "23505" || err.message?.includes("Unique constraint")) {
            return {
              granted: false,
              alreadyClaimed: true,
              reason: "Reward claim already recorded",
            };
          }
          throw err;
        }
      }
    }

    // 3. Standard New User Welcome Reward (1 calendar month)
    const expiresAt = addCalendarMonths(now, 1);

    try {
      // Record claim in reward_claims
      await this.repo.createRewardClaim({
        userId,
        rewardKey: "welcome_month",
        claimedAt: now,
        expiresAt,
        metadata: {
          source: "welcome_trial",
          email: normalizedEmail,
        },
      });

      // Provision entitlement
      await this.repo.createUserEntitlement({
        userId,
        email: email || normalizedEmail,
        entitlementKey: "premium",
        source: "welcome_trial",
        status: "active",
        startsAt: now,
        expiresAt,
        tier: "premium",
        isActive: true,
        grantedReason: "Welcome trial (1 month premium)",
      });

      logger.info(
        { userId, email: normalizedEmail, expiresAt },
        "Granted 1-month welcome promotional reward"
      );

      return {
        granted: true,
        rewardKey: "welcome_month",
        source: "welcome_trial",
        durationMonths: 1,
        expiresAt,
      };
    } catch (err: any) {
      // Catch unique constraint violation in case of simultaneous requests
      if (err.code === "23505" || err.message?.includes("Unique constraint")) {
        return {
          granted: false,
          alreadyClaimed: true,
          reason: "Reward claim already recorded",
        };
      }
      throw err;
    }
  }
}

export const rewardService = new RewardService();

