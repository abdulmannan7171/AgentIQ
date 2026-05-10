import { db, flowsTable, flowStepsTable, flowContactsTable, flowExecutionsTable, contactsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { executeSteps } from "./flowExecutor";

export async function fireTrigger(
  accountId: number,
  triggerType: string,
  contactId: number,
  matchConfig?: Record<string, string>,
): Promise<void> {
  const activeFlows = await db
    .select()
    .from(flowsTable)
    .where(and(eq(flowsTable.accountId, accountId), eq(flowsTable.isActive, true)));

  for (const flow of activeFlows) {
    const steps = await db
      .select()
      .from(flowStepsTable)
      .where(eq(flowStepsTable.flowId, flow.id));
    steps.sort((a, b) => a.stepOrder - b.stepOrder);

    const triggerStep = steps.find(s => s.type === triggerType);
    if (!triggerStep) continue;

    if (matchConfig) {
      let stepConfig: Record<string, string> = {};
      try { stepConfig = JSON.parse(triggerStep.configJson); } catch {}
      const matches = Object.entries(matchConfig).every(([k, v]) => {
        const configured = String(stepConfig[k] ?? "");
        const val = String(v ?? "");
        return configured === "" || configured === "any" || configured === val;
      });
      if (!matches) continue;
    }

    const [contact] = await db
      .select()
      .from(contactsTable)
      .where(eq(contactsTable.id, contactId));
    if (!contact) continue;

    await db.insert(flowContactsTable).values({ flowId: flow.id, contactId, status: "running" });

    const outcome = await executeSteps(steps, contact as any, 0, []);

    if (outcome.status === "completed") {
      await db.update(flowContactsTable).set({ status: "completed" }).where(eq(flowContactsTable.flowId, flow.id));
    } else {
      await db.insert(flowExecutionsTable).values({
        flowId: flow.id,
        contactId,
        resumeStepIndex: outcome.resumeStepIndex,
        resumeAt: outcome.resumeAt,
        status: "pending",
        completedResults: outcome.results as any,
      });
    }

    await db.update(flowsTable)
      .set({ triggersThisMonth: (flow.triggersThisMonth ?? 0) + 1 })
      .where(eq(flowsTable.id, flow.id));
  }
}
