import { db, contactsTable, agencyContactsTable, flowStepsTable, flowExecutionsTable, dealsTable } from "@workspace/db";
import { eq, and, lte } from "drizzle-orm";
import { sendSms, sendEmail, sendFbDm, sendInstaDm } from "../routes/integrations";
import { getOrCreateConversation, logConversationMessage } from "../routes/inbox";

export type StepResult = { type: string; ok: boolean; error?: string; note?: string };

function template(tpl: string, contact: { name: string; email?: string | null; phone?: string | null }, payload?: Record<string, unknown>): string {
  let result = tpl
    .replace(/\{\{contact\.name\}\}/g, contact.name)
    .replace(/\{\{contact\.email\}\}/g, contact.email ?? "")
    .replace(/\{\{contact\.phone\}\}/g, contact.phone ?? "");
  if (payload) {
    result = result.replace(/\{\{webhook\.([^}]+)\}\}/g, (_match, path) => {
      return String(resolvePath(payload, path) ?? "");
    });
  }
  return result;
}

function toSeconds(duration: number, unit: string): number {
  switch (unit) {
    case "minutes": return duration * 60;
    case "hours":   return duration * 3600;
    case "days":    return duration * 86400;
    default:        return duration;
  }
}

function resolvePath(payload: Record<string, unknown>, path: string): string | undefined {
  if (!path.trim()) return undefined;
  const parts = path.trim().split(".");
  let val: unknown = payload;
  for (const p of parts) {
    if (val == null || typeof val !== "object") return undefined;
    val = (val as Record<string, unknown>)[p];
  }
  return val != null ? String(val) : undefined;
}

export async function executeSteps(
  steps: Array<{ id: number; type: string; configJson: string; stepOrder: number }>,
  contact: {
    id: number; name: string; email?: string | null; phone?: string | null;
    tags?: string[] | null; score?: string | null; address?: string | null;
    [key: string]: unknown;
  },
  startIndex: number,
  priorResults: StepResult[],
  payload?: Record<string, unknown>,
): Promise<
  | { status: "completed"; results: StepResult[] }
  | { status: "paused"; resumeAt: Date; resumeStepIndex: number; results: StepResult[] }
> {
  const results: StepResult[] = [...priorResults];

  for (let i = startIndex; i < steps.length; i++) {
    const step = steps[i];
    if (step.type.startsWith("trigger_")) continue;

    let config: Record<string, string> = {};
    try { config = JSON.parse(step.configJson); } catch {}
    const tpl = (s: string) => template(s, contact, payload);

    let result: StepResult = { type: step.type, ok: false, error: "Unknown step type" };
    try {
      if (step.type === "action_sms") {
        if (!contact.phone) {
          result = { type: step.type, ok: false, error: "Contact has no phone number" };
        } else {
          const r = await sendSms(contact.phone, tpl(config.message ?? ""));
          result = { type: step.type, ...r };
          const accountId = (contact as any).accountId ?? null;
          if (accountId) {
            const convId = await getOrCreateConversation(accountId, contact.id, "sms");
            await logConversationMessage(convId, "outbound", "sms", tpl(config.message ?? ""), {
              senderName: "Automation",
              status: r.ok ? "delivered" : "failed",
            }).catch(() => {});
          }
        }

      } else if (step.type === "action_email") {
        if (!contact.email) {
          result = { type: step.type, ok: false, error: "Contact has no email" };
        } else {
          const r = await sendEmail(contact.email, tpl(config.subject ?? ""), tpl(config.body ?? ""));
          result = { type: step.type, ...r };
          const accountId = (contact as any).accountId ?? null;
          if (accountId) {
            const convId = await getOrCreateConversation(accountId, contact.id, "email", { subject: tpl(config.subject ?? "") });
            await logConversationMessage(convId, "outbound", "email", tpl(config.body ?? ""), {
              subject: tpl(config.subject ?? ""),
              senderName: "Automation",
              status: r.ok ? "delivered" : "failed",
            }).catch(() => {});
          }
        }

      } else if (step.type === "action_fb_dm") {
        if (!config.recipientId) result = { type: step.type, ok: false, error: "No recipient ID configured" };
        else result = { type: step.type, ...await sendFbDm(config.recipientId, tpl(config.message ?? "")) };

      } else if (step.type === "action_insta_dm") {
        if (!config.recipientId) result = { type: step.type, ok: false, error: "No recipient ID configured" };
        else result = { type: step.type, ...await sendInstaDm(config.recipientId, tpl(config.message ?? "")) };

      } else if (step.type === "action_add_tag") {
        const newTags = (config.tags ?? "").split(",").map(t => t.trim()).filter(Boolean);
        const merged = Array.from(new Set([...(contact.tags ?? []), ...newTags]));
        await db.update(contactsTable).set({ tags: merged }).where(eq(contactsTable.id, contact.id));
        contact.tags = merged;
        result = { type: step.type, ok: true };

      } else if (step.type === "action_remove_tag") {
        const removeTags = new Set((config.tags ?? "").split(",").map(t => t.trim()).filter(Boolean));
        const filtered = (contact.tags ?? []).filter((t: string) => !removeTags.has(t));
        await db.update(contactsTable).set({ tags: filtered }).where(eq(contactsTable.id, contact.id));
        contact.tags = filtered;
        result = { type: step.type, ok: true };

      } else if (step.type === "action_update_field") {
        const allowed = ["name", "phone", "email", "address", "score"];
        const field = config.field;
        if (!field || !allowed.includes(field)) {
          result = { type: step.type, ok: false, error: `Invalid field: ${field ?? "(none)"}` };
        } else {
          const value = tpl(config.value ?? "");
          await db.update(contactsTable).set({ [field]: value } as any).where(eq(contactsTable.id, contact.id));
          (contact as any)[field] = value;
          result = { type: step.type, ok: true };
        }

      } else if (step.type === "action_webhook") {
        const url = config.url?.trim();
        if (!url) {
          result = { type: step.type, ok: false, error: "No webhook URL configured" };
        } else {
          const payload = {
            contact: { id: contact.id, name: contact.name, email: contact.email ?? null, phone: contact.phone ?? null, tags: contact.tags, score: contact.score, address: contact.address ?? null },
            triggeredAt: new Date().toISOString(),
          };
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (config.secret?.trim()) headers["X-Webhook-Secret"] = config.secret.trim();
          const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
          result = r.ok ? { type: step.type, ok: true } : { type: step.type, ok: false, error: `Webhook returned HTTP ${r.status}` };
        }

      } else if (step.type === "action_wait") {
        const mode = config.mode ?? "duration";

        if (mode === "duration") {
          const raw = parseInt(config.duration ?? config.seconds ?? "5");
          const duration = isNaN(raw) ? 5 : Math.max(1, raw);
          const unit = config.unit ?? "seconds";
          const resumeAt = new Date(Date.now() + toSeconds(duration, unit) * 1000);
          results.push({ type: step.type, ok: true, note: `Queued: resume after ${duration} ${unit} at ${resumeAt.toISOString()}` });
          return { status: "paused", resumeAt, resumeStepIndex: i + 1, results };

        } else if (mode === "until_time") {
          const target = (config.until_time ?? "").trim();
          const [hStr, mStr] = target.split(":");
          const h = parseInt(hStr ?? "9");
          const m = parseInt(mStr ?? "0");
          if (isNaN(h) || isNaN(m)) {
            result = { type: step.type, ok: false, error: `Invalid time format: "${target}" — expected HH:MM` };
          } else {
            const now = new Date();
            const resumeAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
            if (resumeAt <= now) resumeAt.setDate(resumeAt.getDate() + 1);
            results.push({ type: step.type, ok: true, note: `Queued: resume at ${target} (${resumeAt.toISOString()})` });
            return { status: "paused", resumeAt, resumeStepIndex: i + 1, results };
          }

        } else if (mode === "business_hours") {
          const now = new Date();
          const day = now.getDay();
          const hour = now.getHours();
          const isWeekday = day >= 1 && day <= 5;
          const afterOpen = hour >= 9;
          const beforeClose = hour < 17;
          if (isWeekday && afterOpen && beforeClose) {
            result = { type: step.type, ok: true, note: "Within business hours — proceeding" };
          } else {
            const nextOpen = new Date(now);
            nextOpen.setSeconds(0); nextOpen.setMilliseconds(0);
            if (hour >= 17 || !isWeekday) {
              nextOpen.setDate(nextOpen.getDate() + 1);
              while (nextOpen.getDay() === 0 || nextOpen.getDay() === 6) nextOpen.setDate(nextOpen.getDate() + 1);
            }
            nextOpen.setHours(9, 0, 0, 0);
            results.push({ type: step.type, ok: true, note: `Queued: resume at next business hours open (${nextOpen.toISOString()})` });
            return { status: "paused", resumeAt: nextOpen, resumeStepIndex: i + 1, results };
          }

        } else {
          result = { type: step.type, ok: false, error: `Unknown wait mode: ${mode}` };
        }

      } else if (step.type === "action_create_contact") {
        if (!payload) {
          result = { type: step.type, ok: false, error: "No webhook payload available — this step requires an Inbound Webhook trigger" };
        } else {
          const name = (config.map_name ? resolvePath(payload, config.map_name) : undefined) ?? "Webhook Contact";
          const company = config.map_company ? resolvePath(payload, config.map_company) : undefined;
          const email = config.map_email ? resolvePath(payload, config.map_email) : undefined;
          const phone = config.map_phone ? resolvePath(payload, config.map_phone) : undefined;
          const status = config.map_status ? resolvePath(payload, config.map_status) : undefined;
          const source = (config.map_source ? resolvePath(payload, config.map_source) : undefined) ?? "webhook";
          const notes = config.map_notes ? resolvePath(payload, config.map_notes) : undefined;

          let agencyContact;
          if (email) {
            const [existing] = await db.select().from(agencyContactsTable).where(eq(agencyContactsTable.email, email));
            if (existing) agencyContact = existing;
          }

          if (!agencyContact) {
            const insertData: Record<string, unknown> = { name, status: status ?? "prospect", source };
            if (company) insertData.company = company;
            if (email) insertData.email = email;
            if (phone) insertData.phone = phone;
            if (notes) insertData.notes = notes;
            [agencyContact] = await db.insert(agencyContactsTable).values(insertData as any).returning();
          } else {
            const updateData: Record<string, unknown> = { name };
            if (company) updateData.company = company;
            if (phone) updateData.phone = phone;
            if (status) updateData.status = status;
            if (notes) updateData.notes = notes;
            [agencyContact] = await db.update(agencyContactsTable).set(updateData as any).where(eq(agencyContactsTable.id, agencyContact.id)).returning();
          }

          contact.id = agencyContact.id;
          contact.name = agencyContact.name;
          contact.email = agencyContact.email ?? null;
          contact.phone = agencyContact.phone ?? null;
          result = { type: step.type, ok: true, note: `Contact ${agencyContact.id} ${agencyContact.createdAt ? "created" : "updated"}: ${agencyContact.name}` };
        }

      } else if (step.type === "action_pipeline_stage") {
        const pipelineId = config.pipelineId ? parseInt(config.pipelineId) : null;
        const toStage = config.toStage || "";
        const newStatus = config.status || "";

        if (!pipelineId) {
          result = { type: step.type, ok: false, error: "No pipeline selected" };
        } else if (!toStage) {
          result = { type: step.type, ok: false, error: "No target stage selected" };
        } else {
          const deals = await db.select().from(dealsTable)
            .where(and(eq(dealsTable.contactId, contact.id), eq(dealsTable.pipelineId, pipelineId)));

          if (deals.length === 0) {
            result = { type: step.type, ok: false, error: "No deals found for this contact in the selected pipeline" };
          } else {
            let updated = 0;
            for (const deal of deals) {
              const updates: Record<string, unknown> = {
                stage: toStage,
                stageEnteredAt: new Date(),
              };
              if (newStatus) {
                updates.status = newStatus;
                if (newStatus === "won" || newStatus === "lost") updates.closedAt = new Date();
                if (newStatus === "open" || newStatus === "abandoned") updates.closedAt = null;
              }
              await db.update(dealsTable).set(updates).where(eq(dealsTable.id, deal.id));
              updated++;
            }
            result = { type: step.type, ok: true, note: `Moved ${updated} deal(s) to stage "${toStage}"${newStatus ? ` with status "${newStatus}"` : ""}` };
          }
        }

      } else {
        result = { type: step.type, ok: false, error: "Unknown step type" };
      }
    } catch (err: any) {
      result = { type: step.type, ok: false, error: err?.message ?? "Step execution failed" };
    }

    results.push(result);
  }

  return { status: "completed", results };
}

export async function runPendingExecutions(): Promise<void> {
  const now = new Date();
  const pending = await db
    .select()
    .from(flowExecutionsTable)
    .where(and(eq(flowExecutionsTable.status, "pending"), lte(flowExecutionsTable.resumeAt, now)));

  for (const exec of pending) {
    await db.update(flowExecutionsTable).set({ status: "running" }).where(eq(flowExecutionsTable.id, exec.id));
    try {
      const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, exec.contactId));
      if (!contact) {
        await db.update(flowExecutionsTable).set({ status: "failed" }).where(eq(flowExecutionsTable.id, exec.id));
        continue;
      }
      const steps = await db.select().from(flowStepsTable).where(eq(flowStepsTable.flowId, exec.flowId));
      steps.sort((a, b) => a.stepOrder - b.stepOrder);

      const priorResults = (exec.completedResults as StepResult[]) ?? [];
      const outcome = await executeSteps(steps, contact as any, exec.resumeStepIndex, priorResults);

      if (outcome.status === "completed") {
        await db.update(flowExecutionsTable)
          .set({ status: "done", completedResults: outcome.results as any })
          .where(eq(flowExecutionsTable.id, exec.id));
      } else {
        await db.update(flowExecutionsTable)
          .set({ status: "pending", resumeAt: outcome.resumeAt, resumeStepIndex: outcome.resumeStepIndex, completedResults: outcome.results as any })
          .where(eq(flowExecutionsTable.id, exec.id));
      }
    } catch (err) {
      await db.update(flowExecutionsTable).set({ status: "failed" }).where(eq(flowExecutionsTable.id, exec.id));
    }
  }
}
