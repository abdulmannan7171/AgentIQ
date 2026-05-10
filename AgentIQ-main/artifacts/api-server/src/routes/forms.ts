import { Router } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { fireTrigger } from "../lib/triggerFlows";

const router = Router();

// List forms for an account
router.get("/accounts/:accountId/forms", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid account ID" }); return; }
  const rows = await db.execute(sql`
    SELECT id, account_id, name, description, status, submissions, created_at, updated_at
    FROM forms WHERE account_id = ${accountId} ORDER BY updated_at DESC
  `);
  res.json(rows.rows);
});

// Get single form
router.get("/accounts/:accountId/forms/:formId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const formId = parseInt(req.params.formId);
  if (isNaN(accountId) || isNaN(formId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const rows = await db.execute(sql`
    SELECT * FROM forms WHERE id = ${formId} AND account_id = ${accountId}
  `);
  if (rows.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }
  res.json(rows.rows[0]);
});

// Create form
router.post("/accounts/:accountId/forms", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  if (isNaN(accountId)) { res.status(400).json({ error: "Invalid account ID" }); return; }
  const { name = "Untitled Form", description = "" } = req.body;
  const defaultStyle = JSON.stringify({ bgColor: "#ffffff", textColor: "#374151", labelColor: "#111827", inputBgColor: "#ffffff", inputBorderColor: "#d1d5db", buttonBgColor: "#1e40af", buttonTextColor: "#ffffff", buttonBorderRadius: 6, buttonAlign: "center", buttonText: "Submit", fontFamily: "Arial, sans-serif", padding: 24, labelSize: 14, inputBorderRadius: 6, fullWidth: false });
  const defaultSettings = JSON.stringify({ onSubmit: "message", successMessage: "Thank you! We'll be in touch shortly.", redirectUrl: "", notificationEnabled: true, notificationEmail: "", notificationSubject: "New Form Submission", notifyLead: false, leadEmailField: "email" });
  const rows = await db.execute(sql`
    INSERT INTO forms (account_id, name, description, fields, style, settings)
    VALUES (${accountId}, ${name}, ${description}, '[]'::jsonb, ${defaultStyle}::jsonb, ${defaultSettings}::jsonb)
    RETURNING *
  `);
  res.status(201).json(rows.rows[0]);
});

// Update form
router.put("/accounts/:accountId/forms/:formId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const formId = parseInt(req.params.formId);
  if (isNaN(accountId) || isNaN(formId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  const { name, description, fields, style, settings, status } = req.body;
  const rows = await db.execute(sql`
    UPDATE forms SET
      name = COALESCE(${name ?? null}, name),
      description = COALESCE(${description ?? null}, description),
      fields = COALESCE(${fields !== undefined ? JSON.stringify(fields) : null}::jsonb, fields),
      style = COALESCE(${style !== undefined ? JSON.stringify(style) : null}::jsonb, style),
      settings = COALESCE(${settings !== undefined ? JSON.stringify(settings) : null}::jsonb, settings),
      status = COALESCE(${status ?? null}, status),
      updated_at = NOW()
    WHERE id = ${formId} AND account_id = ${accountId}
    RETURNING *
  `);
  if (rows.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }
  res.json(rows.rows[0]);
});

// Duplicate form
router.post("/accounts/:accountId/forms/:formId/duplicate", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const formId = parseInt(req.params.formId);
  const src = await db.execute(sql`SELECT * FROM forms WHERE id = ${formId} AND account_id = ${accountId}`);
  if (src.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }
  const s = src.rows[0] as any;
  const rows = await db.execute(sql`
    INSERT INTO forms (account_id, name, description, fields, style, settings, status)
    VALUES (${accountId}, ${s.name + " (Copy)"}, ${s.description ?? ""}, ${JSON.stringify(s.fields)}::jsonb, ${JSON.stringify(s.style)}::jsonb, ${JSON.stringify(s.settings)}::jsonb, 'draft')
    RETURNING *
  `);
  res.status(201).json(rows.rows[0]);
});

// Delete form
router.delete("/accounts/:accountId/forms/:formId", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const formId = parseInt(req.params.formId);
  await db.execute(sql`DELETE FROM forms WHERE id = ${formId} AND account_id = ${accountId}`);
  res.status(204).end();
});

// Submit a form (public-facing — creates/finds contact, increments submissions count)
router.post("/accounts/:accountId/forms/:formId/submit", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.accountId);
  const formId = parseInt(req.params.formId);
  if (isNaN(accountId) || isNaN(formId)) { res.status(400).json({ error: "Invalid ID" }); return; }

  const form = await db.execute(sql`SELECT * FROM forms WHERE id = ${formId} AND account_id = ${accountId}`);
  if (form.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }

  const formFields: any[] = (form.rows[0] as any).fields || [];
  const data: Record<string, any> = req.body || {};
  const { email, firstName, lastName, phone } = extractContactFields(formFields, data);

  let contactId: number | null = null;
  try {
    if (email) {
      const existing = await db.execute(sql`
        SELECT id FROM contacts WHERE account_id = ${accountId} AND email = ${email} LIMIT 1
      `);
      if (existing.rows.length > 0) {
        contactId = (existing.rows[0] as any).id;
        await db.execute(sql`
          UPDATE contacts SET
            first_name = COALESCE(first_name, ${firstName}),
            last_name = COALESCE(last_name, ${lastName}),
            phone = COALESCE(phone, ${phone}),
            updated_at = NOW()
          WHERE id = ${contactId}
        `);
      } else {
        const fullName = [firstName, lastName].filter(Boolean).join(" ") || null;
        const created = await db.execute(sql`
          INSERT INTO contacts (account_id, email, first_name, last_name, name, phone, source)
          VALUES (${accountId}, ${email}, ${firstName}, ${lastName}, ${fullName}, ${phone}, 'form')
          RETURNING id
        `);
        contactId = (created.rows[0] as any).id;
      }
    } else if (firstName || lastName || phone) {
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Unknown";
      const created = await db.execute(sql`
        INSERT INTO contacts (account_id, first_name, last_name, name, phone, source)
        VALUES (${accountId}, ${firstName}, ${lastName}, ${fullName}, ${phone}, 'form')
        RETURNING id
      `);
      contactId = (created.rows[0] as any).id;
    }
  } catch { /* ignore contact creation errors */ }

  await db.execute(sql`UPDATE forms SET submissions = submissions + 1, updated_at = NOW() WHERE id = ${formId}`);

  if (contactId) {
    fireTrigger(accountId, "trigger_form_submitted", contactId, {
      formId: String(formId), formName: (form.rows[0] as any).name,
    }).catch(() => {});
  }

  const settings = (form.rows[0] as any).settings || {};
  res.json({ success: true, contactId, settings });
});

// Public GET form (no auth required) — returns form definition for rendering
router.get("/public/forms/:formId", async (req, res): Promise<void> => {
  const formId = parseInt(req.params.formId);
  if (isNaN(formId)) { res.status(400).json({ error: "Invalid form ID" }); return; }
  const form = await db.execute(sql`
    SELECT id, name, description, fields, style, settings FROM forms WHERE id = ${formId}
  `);
  if (form.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }
  res.json(form.rows[0]);
});

// Helper: extract contact fields from submitted data using form field definitions
function extractContactFields(fields: any[], data: Record<string, any>) {
  let email: string | null = null;
  let firstName: string | null = null;
  let lastName: string | null = null;
  let phone: string | null = null;

  for (const field of fields) {
    // Look up by field.id first, then by field.type as fallback for backward compat
    const val: string | undefined = data[field.id] ?? data[field.type] ?? undefined;
    if (!val) continue;
    const v = String(val).trim();
    if (!v) continue;

    switch (field.type) {
      case "email": email = email || v; break;
      case "phone": phone = phone || v; break;
      case "firstName": firstName = firstName || v; break;
      case "lastName": lastName = lastName || v; break;
      case "fullName": {
        const parts = v.split(" ");
        if (!firstName) firstName = parts[0] || null;
        if (!lastName) lastName = parts.slice(1).join(" ") || null;
        break;
      }
    }
  }

  // Also check top-level keys for backward compat (when submitted by field type)
  if (!email) email = data.email || data.Email || null;
  if (!firstName) firstName = data.firstName || data.first_name || (data.name ? String(data.name).split(" ")[0] : null) || null;
  if (!lastName) lastName = data.lastName || data.last_name || (data.name ? String(data.name).split(" ").slice(1).join(" ") : null) || null;
  if (!phone) phone = data.phone || data.Phone || null;

  return { email, firstName, lastName, phone };
}

// Public form submit (no auth required) — same endpoint but at /public/ prefix
router.post("/public/forms/:formId/submit", async (req, res): Promise<void> => {
  const formId = parseInt(req.params.formId);
  if (isNaN(formId)) { res.status(400).json({ error: "Invalid form ID" }); return; }

  const form = await db.execute(sql`SELECT * FROM forms WHERE id = ${formId}`);
  if (form.rows.length === 0) { res.status(404).json({ error: "Form not found" }); return; }

  const accountId = (form.rows[0] as any).account_id;
  const formFields: any[] = (form.rows[0] as any).fields || [];
  const data: Record<string, any> = req.body || {};

  const { email, firstName, lastName, phone } = extractContactFields(formFields, data);

  let contactId: number | null = null;
  try {
    if (email) {
      const existing = await db.execute(sql`
        SELECT id FROM contacts WHERE account_id = ${accountId} AND email = ${email} LIMIT 1
      `);
      if (existing.rows.length > 0) {
        contactId = (existing.rows[0] as any).id;
        // Update contact with submitted data (fill in missing fields)
        await db.execute(sql`
          UPDATE contacts SET
            first_name = COALESCE(first_name, ${firstName}),
            last_name = COALESCE(last_name, ${lastName}),
            phone = COALESCE(phone, ${phone}),
            updated_at = NOW()
          WHERE id = ${contactId}
        `);
      } else {
        const fullName = [firstName, lastName].filter(Boolean).join(" ") || null;
        const created = await db.execute(sql`
          INSERT INTO contacts (account_id, email, first_name, last_name, name, phone, source)
          VALUES (${accountId}, ${email}, ${firstName}, ${lastName}, ${fullName}, ${phone}, 'form')
          RETURNING id
        `);
        contactId = (created.rows[0] as any).id;
      }
    } else if (firstName || lastName || phone) {
      // No email — still create a contact
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Unknown";
      const created = await db.execute(sql`
        INSERT INTO contacts (account_id, first_name, last_name, name, phone, source)
        VALUES (${accountId}, ${firstName}, ${lastName}, ${fullName}, ${phone}, 'form')
        RETURNING id
      `);
      contactId = (created.rows[0] as any).id;
    }
  } catch { /* ignore contact errors */ }

  await db.execute(sql`UPDATE forms SET submissions = submissions + 1, updated_at = NOW() WHERE id = ${formId}`);

  if (contactId) {
    fireTrigger(accountId, "trigger_form_submitted", contactId, {
      formId: String(formId), formName: (form.rows[0] as any).name,
    }).catch(() => {});
  }

  const settings = (form.rows[0] as any).settings || {};
  res.json({ success: true, contactId, settings });
});

export default router;
