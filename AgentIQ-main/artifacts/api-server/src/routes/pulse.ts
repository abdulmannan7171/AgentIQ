import { Router, type IRouter } from "express";
import { db, pulseEventsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { GetPulseActivityParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/accounts/:accountId/pulse/activity", async (req, res): Promise<void> => {
  const params = GetPulseActivityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const events = await db
    .select()
    .from(pulseEventsTable)
    .where(eq(pulseEventsTable.accountId, params.data.accountId))
    .orderBy(desc(pulseEventsTable.timestamp))
    .limit(30);
  res.json(events);
});

export default router;
