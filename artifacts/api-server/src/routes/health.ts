import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { verifyDatabaseReadiness } from "../lib/readiness";

const router: IRouter = Router();

router.get("/readyz", async (_req, res) => {
  try {
    await verifyDatabaseReadiness();
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

export default router;
