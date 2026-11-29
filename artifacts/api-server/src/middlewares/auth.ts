import { Request, Response, NextFunction } from "express";
import { verifyAuthToken, VerifiedUser } from "../lib/supabase";
import { logger } from "../lib/logger";

declare global {
  namespace Express {
    interface Request {
      user?: VerifiedUser;
    }
  }
}

/**
 * Authentication middleware that requires a valid Supabase Bearer JWT.
 * Populates req.user with verified user identity (id, email).
 */
export function createRequireAuth(verify: typeof verifyAuthToken = verifyAuthToken) {
return async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Missing or invalid authorization token",
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Bearer token cannot be empty",
    });
    return;
  }

  const verifiedUser = await verify(token).catch(() => null);
  if (!verifiedUser || !verifiedUser.id) {
    logger.warn("Request rejected: invalid or expired authorization token");
    res.status(401).json({
      error: "Unauthorized",
      message: "Invalid or expired authorization token",
    });
    return;
  }

  req.user = verifiedUser;
  next();
}


}
export const requireAuth = createRequireAuth();
