import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { createMeRouter } from "./me";

export function createRouter(verify?: Parameters<typeof createMeRouter>[0]): IRouter {
const meRouter = createMeRouter(verify);
const router: IRouter = Router();

router.use(healthRouter);
router.use("/v1/me", meRouter);
router.use("/me", meRouter);

return router;
}
export default createRouter();
