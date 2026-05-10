import { Router } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router = Router();

// ─── List templates for account ───────────────────────────────────────────────
router.get("/accounts/:accountId/email-templates", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }
  try {
    const rows = await db.execute(sql`
      SELECT id, account_id, name, subject, preview_text, status, created_at, updated_at,
        LEFT(content::text, 200) as content_preview
      FROM email_templates WHERE account_id = ${accountId}
      ORDER BY updated_at DESC
    `);
    res.json(rows.rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── Get single template (full content) ───────────────────────────────────────
router.get("/accounts/:accountId/email-templates/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const id = parseInt(req.params["id"] ?? "0");
  if (!accountId || !id) { res.status(400).json({ error: "Invalid params" }); return; }
  try {
    const rows = await db.execute(sql`
      SELECT * FROM email_templates WHERE id = ${id} AND account_id = ${accountId}
    `);
    if (!rows.rows.length) { res.status(404).json({ error: "Not found" }); return; }
    res.json(rows.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── Create template ──────────────────────────────────────────────────────────
router.post("/accounts/:accountId/email-templates", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }
  const { name, subject, previewText } = req.body as { name: string; subject: string; previewText?: string };
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
  const defaultContent = JSON.stringify({
    bgColor: "#f4f4f5",
    contentWidth: 600,
    sections: []
  });
  try {
    const rows = await db.execute(sql`
      INSERT INTO email_templates (account_id, name, subject, preview_text, content, status)
      VALUES (${accountId}, ${name.trim()}, ${(subject || "").trim()}, ${previewText ?? null}, ${defaultContent}::jsonb, 'draft')
      RETURNING *
    `);
    res.status(201).json(rows.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── Update template (name/subject/content) ───────────────────────────────────
router.put("/accounts/:accountId/email-templates/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const id = parseInt(req.params["id"] ?? "0");
  if (!accountId || !id) { res.status(400).json({ error: "Invalid params" }); return; }
  const { name, subject, previewText, content, status } = req.body as {
    name?: string; subject?: string; previewText?: string; content?: object; status?: string;
  };
  try {
    const rows = await db.execute(sql`
      UPDATE email_templates SET
        name = COALESCE(${name ?? null}, name),
        subject = COALESCE(${subject ?? null}, subject),
        preview_text = COALESCE(${previewText ?? null}, preview_text),
        content = COALESCE(${content ? JSON.stringify(content) : null}::jsonb, content),
        status = COALESCE(${status ?? null}, status),
        updated_at = NOW()
      WHERE id = ${id} AND account_id = ${accountId}
      RETURNING *
    `);
    if (!rows.rows.length) { res.status(404).json({ error: "Not found" }); return; }
    res.json(rows.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── Duplicate template ────────────────────────────────────────────────────────
router.post("/accounts/:accountId/email-templates/:id/duplicate", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const id = parseInt(req.params["id"] ?? "0");
  if (!accountId || !id) { res.status(400).json({ error: "Invalid params" }); return; }
  try {
    const rows = await db.execute(sql`
      INSERT INTO email_templates (account_id, name, subject, preview_text, content, status)
      SELECT account_id, name || ' (Copy)', subject, preview_text, content, 'draft'
      FROM email_templates WHERE id = ${id} AND account_id = ${accountId}
      RETURNING *
    `);
    if (!rows.rows.length) { res.status(404).json({ error: "Not found" }); return; }
    res.json(rows.rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── Delete template ──────────────────────────────────────────────────────────
router.delete("/accounts/:accountId/email-templates/:id", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const id = parseInt(req.params["id"] ?? "0");
  if (!accountId || !id) { res.status(400).json({ error: "Invalid params" }); return; }
  try {
    await db.execute(sql`DELETE FROM email_templates WHERE id = ${id} AND account_id = ${accountId}`);
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
