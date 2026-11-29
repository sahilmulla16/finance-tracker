import {
  IEntitlementRepository,
  getEntitlementRepository,
} from "../repositories/entitlementRepository";
import { UserEntitlementRecord } from "@workspace/db/schema";
import { logger } from "../lib/logger";

export interface PremiumEntitlementState {
  active: boolean;
  sources: string[];
  expiresAt: string | null;
}

export interface EntitlementsResponse {
  entitlements: {
    premium: PremiumEntitlementState;
  };
}

export class EntitlementService {
  constructor(private customRepo?: IEntitlementRepository) {}

  private get repo(): IEntitlementRepository {
    return this.customRepo || getEntitlementRepository();
  }

  /**
   * Resolves the current unified Premium entitlement for an authenticated user.
   * - Evaluates status, starts_at, and expires_at across all user entitlement grants.
   * - Supports multiple concurrent and overlapping grants (e.g. promotional trial + paid subscription).
   * - Guarantees that expired or revoked grants never deactivate or override valid active grants.
   */
  async resolveEntitlements(userId: string): Promise<EntitlementsResponse> {
    if (!userId) {
      return {
        entitlements: {
          premium: {
            active: false,
            sources: [],
            expiresAt: null,
          },
        },
      };
    }

    const allGrants = await this.repo.getUserEntitlements(userId);
    const premiumGrants = allGrants.filter((g) => g.entitlementKey === "premium");

    const now = new Date();

    // Determine which grants are currently active and valid
    const activeGrants = premiumGrants.filter((grant) => {
      // Must be status 'active' (not 'expired' or 'revoked')
      if (grant.status !== "active") return false;

      // Must have started
      const startsAt = new Date(grant.startsAt);
      if (startsAt > now) return false;

      // Must not have passed its expiry timestamp (null implies lifetime or indefinite)
      if (grant.expiresAt !== null && grant.expiresAt !== undefined) {
        const expiresAt = new Date(grant.expiresAt);
        if (expiresAt <= now) return false;
      }

      return true;
    });

    if (activeGrants.length === 0) {
      return {
        entitlements: {
          premium: {
            active: false,
            sources: [],
            expiresAt: null,
          },
        },
      };
    }

    // Extract unique active sources
    const activeSources = Array.from(new Set(activeGrants.map((g) => g.source)));

    // Calculate effective expiration date
    // If ANY active grant has no expiration (lifetime or open-ended), expiresAt is null
    const hasIndefiniteGrant = activeGrants.some((g) => g.expiresAt === null);

    let effectiveExpiresAt: string | null = null;

    if (!hasIndefiniteGrant) {
      // Find the furthest expiration timestamp among all active grants
      const latestDate = activeGrants.reduce<Date>((furthest, current) => {
        const currentDate = new Date(current.expiresAt!);
        return currentDate > furthest ? currentDate : furthest;
      }, new Date(activeGrants[0].expiresAt!));

      effectiveExpiresAt = latestDate.toISOString();
    }

    logger.debug(
      { userId, activeSources, effectiveExpiresAt },
      "Resolved active premium entitlements"
    );

    return {
      entitlements: {
        premium: {
          active: true,
          sources: activeSources,
          expiresAt: effectiveExpiresAt,
        },
      },
    };
  }
}

export const entitlementService = new EntitlementService();

