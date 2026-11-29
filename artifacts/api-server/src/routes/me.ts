import { Router, Request, Response, type IRouter } from "express";
import { createRequireAuth } from "../middlewares/auth";
import { entitlementService } from "../services/entitlementService";
import { rewardService } from "../services/rewardService";
import { logger } from "../lib/logger";

export function createMeRouter(verify?: Parameters<typeof createRequireAuth>[0]): IRouter {
const requireAuth = createRequireAuth(verify);
const router: IRouter = Router();

/**
 * GET /api/v1/me/entitlements
 * Returns active entitlement grants for the authenticated user.
 * Automatically evaluates promotional reward eligibility on first fetch.
 */
router.get("/entitlements", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!;

    // Idempotently ensure promotional reward is evaluated for newly authenticated user
    if (user.id) {
      try {
        await rewardService.evaluateAndClaimPromotionalReward(user.id, user.email);
      } catch (err: any) {
        logger.warn(
          { userId: user.id, err: err?.message },
          "Non-fatal warning during automatic reward evaluation"
        );
      }
    }

    const entitlements = await entitlementService.resolveEntitlements(user.id);
    res.status(200).json(entitlements);
  } catch (error: any) {
    logger.error({ error: error?.message }, "Failed to resolve user entitlements");
    res.status(500).json({
      error: "InternalServerError",
      message: "An unexpected error occurred while resolving entitlements.",
    });
  }
});

/**
 * POST /api/v1/me/rewards/evaluate
 * Explicit endpoint to evaluate and claim promotional rewards for the authenticated account.
 */
router.post("/rewards/evaluate", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rewardOutcome = await rewardService.evaluateAndClaimPromotionalReward(
      user.id,
      user.email
    );

    const entitlements = await entitlementService.resolveEntitlements(user.id);

    res.status(200).json({
      success: true,
      reward: rewardOutcome,
      ...entitlements,
    });
  } catch (error: any) {
    logger.error({ error: error?.message }, "Failed to evaluate user promotional reward");
    res.status(500).json({
      error: "InternalServerError",
      message: "An unexpected error occurred while evaluating rewards.",
    });
  }
});

return router;
}
export default createMeRouter();

