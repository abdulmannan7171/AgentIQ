import { Router, type IRouter } from "express";
import { db, integrationsTable, inboxMessagesTable, contactsTable, flowContactsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

function maskConfig(config: Record<string, string>): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [k, v] of Object.entries(config)) {
    if (v && v.length > 8) {
      masked[k] = v.slice(0, 4) + "•".repeat(8) + v.slice(-4);
    } else if (v) {
      masked[k] = "•".repeat(v.length);
    } else {
      masked[k] = "";
    }
  }
  return masked;
}

router.get("/integrations", async (_req, res): Promise<void> => {
  const rows = await db.select().from(integrationsTable);
  const result = rows.map(r => {
    let config: Record<string, string> = {};
    try { config = JSON.parse(r.configJson); } catch {}
    return { id: r.id, provider: r.provider, isActive: r.isActive, maskedConfig: maskConfig(config) };
  });
  res.json(result);
});

router.put("/integrations/:provider", async (req, res): Promise<void> => {
  const { provider } = req.params;
  const config = req.body as Record<string, string>;
  if (!config || typeof config !== "object") {
    res.status(400).json({ error: "config must be an object" });
    return;
  }
  const configJson = JSON.stringify(config);
  const existing = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, provider));
  if (existing.length > 0) {
    const [updated] = await db.update(integrationsTable)
      .set({ configJson, isActive: true, updatedAt: new Date() })
      .where(eq(integrationsTable.provider, provider))
      .returning();
    res.json({ ...updated, maskedConfig: maskConfig(config) });
  } else {
    const [created] = await db.insert(integrationsTable)
      .values({ provider, configJson, isActive: true, updatedAt: new Date() })
      .returning();
    res.status(201).json({ ...created, maskedConfig: maskConfig(config) });
  }
});

router.delete("/integrations/:provider", async (req, res): Promise<void> => {
  const { provider } = req.params;
  await db.update(integrationsTable)
    .set({ isActive: false, configJson: "{}", updatedAt: new Date() })
    .where(eq(integrationsTable.provider, provider));
  res.json({ ok: true });
});

async function getIntegrationConfig(provider: string): Promise<Record<string, string> | null> {
  const [row] = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, provider));
  if (!row || !row.isActive) return null;
  try { return JSON.parse(row.configJson); } catch { return null; }
}

router.post("/integrations/test/twilio", async (_req, res): Promise<void> => {
  const config = await getIntegrationConfig("twilio");
  if (!config) { res.status(400).json({ error: "Twilio not configured" }); return; }
  const { accountSid, authToken } = config;
  if (!accountSid || !authToken) { res.status(400).json({ error: "Missing accountSid or authToken" }); return; }
  try {
    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}.json`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (resp.ok) {
      const data = await resp.json() as { friendly_name?: string };
      res.json({ ok: true, message: `Connected: ${data.friendly_name ?? accountSid}` });
    } else {
      res.status(400).json({ ok: false, error: "Invalid Twilio credentials" });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.post("/integrations/test/mailgun", async (_req, res): Promise<void> => {
  const config = await getIntegrationConfig("mailgun");
  if (!config) { res.status(400).json({ error: "Mailgun not configured" }); return; }
  const { apiKey, domain, region } = config;
  if (!apiKey || !domain) { res.status(400).json({ error: "Missing apiKey or domain" }); return; }
  try {
    const auth = Buffer.from(`api:${apiKey}`).toString("base64");
    const baseUrl = region === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";

    // Try the domain-specific endpoint first (works with both old key- and new HTTP API key formats)
    const domainResp = await fetch(`${baseUrl}/v3/domains/${domain}`, { headers: { Authorization: `Basic ${auth}` } });
    if (domainResp.ok) {
      res.json({ ok: true, message: `Connected: ${domain}` });
      return;
    }

    // If domain lookup fails with 401/403, the key might be an HTTP Sending API key (newer format).
    // Those keys only work for the /messages endpoint, not management. Try listing domains instead.
    if (domainResp.status === 401 || domainResp.status === 403) {
      const listResp = await fetch(`${baseUrl}/v3/domains?limit=5`, { headers: { Authorization: `Basic ${auth}` } });
      if (listResp.ok) {
        const data = await listResp.json() as { items?: Array<{ name: string }> };
        const found = data.items?.some(d => d.name === domain);
        if (found) {
          res.json({ ok: true, message: `Connected: ${domain}` });
        } else {
          const listed = data.items?.map(d => d.name).join(", ") ?? "none";
          res.status(400).json({ ok: false, error: `API key is valid but domain "${domain}" was not found. Domains on this account: ${listed}` });
        }
        return;
      }
    }

    // Final fallback: report the actual error
    const body = await domainResp.text();
    let detail = body;
    try { detail = (JSON.parse(body) as { message?: string }).message ?? body; } catch {}
    console.error(`[Mailgun test] ${domainResp.status} from ${baseUrl}: ${detail}`);
    if (domainResp.status === 404) {
      res.status(400).json({ ok: false, error: `Domain "${domain}" not found in Mailgun. Check spelling exactly as it appears in your Mailgun dashboard.` });
    } else {
      res.status(400).json({ ok: false, error: `Mailgun error ${domainResp.status}: ${detail || "Unknown error"}` });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.post("/integrations/test/facebook", async (_req, res): Promise<void> => {
  const config = await getIntegrationConfig("facebook");
  if (!config) { res.status(400).json({ error: "Facebook not configured" }); return; }
  const { pageAccessToken } = config;
  if (!pageAccessToken) { res.status(400).json({ error: "Missing pageAccessToken" }); return; }
  try {
    const resp = await fetch(`https://graph.facebook.com/v18.0/me?access_token=${pageAccessToken}`);
    if (resp.ok) {
      const data = await resp.json() as { name?: string };
      res.json({ ok: true, message: `Connected: ${data.name ?? "Facebook Page"}` });
    } else {
      res.status(400).json({ ok: false, error: "Invalid Facebook credentials" });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.post("/integrations/test/instagram", async (_req, res): Promise<void> => {
  const config = await getIntegrationConfig("instagram");
  if (!config) { res.status(400).json({ error: "Instagram not configured" }); return; }
  const { accessToken, igUserId } = config;
  if (!accessToken || !igUserId) { res.status(400).json({ error: "Missing accessToken or igUserId" }); return; }
  try {
    const resp = await fetch(`https://graph.facebook.com/v18.0/${igUserId}?fields=name,username&access_token=${accessToken}`);
    if (resp.ok) {
      const data = await resp.json() as { username?: string; name?: string };
      res.json({ ok: true, message: `Connected: @${data.username ?? data.name ?? igUserId}` });
    } else {
      res.status(400).json({ ok: false, error: "Invalid Instagram credentials" });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

async function safeJsonError(resp: Response, fallback: string): Promise<string> {
  try {
    const text = await resp.text();
    try {
      const parsed = JSON.parse(text) as { message?: string; error?: string };
      return parsed.message ?? parsed.error ?? fallback;
    } catch {
      return text.slice(0, 200) || fallback;
    }
  } catch {
    return fallback;
  }
}

export async function sendSms(to: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const config = await getIntegrationConfig("twilio");
  if (!config) return { ok: false, error: "Twilio not connected" };
  const { accountSid, authToken, phoneNumber } = config;
  if (!accountSid || !authToken || !phoneNumber) return { ok: false, error: "Twilio missing credentials" };
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const params = new URLSearchParams({ To: to, From: phoneNumber, Body: body });
  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (resp.ok) return { ok: true };
  const errMsg = await safeJsonError(resp, "Failed to send SMS");
  return { ok: false, error: errMsg };
}

export async function sendEmail(to: string, subject: string, body: string, fromName?: string): Promise<{ ok: boolean; error?: string }> {
  const config = await getIntegrationConfig("mailgun");
  if (!config) return { ok: false, error: "Mailgun not connected" };
  const { apiKey, domain, fromEmail, region } = config;
  if (!apiKey || !domain) return { ok: false, error: "Mailgun missing credentials" };
  const from = fromEmail ? `${fromName ?? "AgentIQ"} <${fromEmail}>` : `noreply@${domain}`;
  const auth = Buffer.from(`api:${apiKey}`).toString("base64");
  const params = new URLSearchParams({ from, to, subject, text: body });
  const baseUrl = region === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";
  const url = `${baseUrl}/v3/${domain}/messages`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (resp.ok) return { ok: true };
  const rawBody = await resp.text();
  let detail = rawBody;
  try { detail = (JSON.parse(rawBody) as { message?: string }).message ?? rawBody; } catch {}
  console.error(`[sendEmail] Mailgun ${resp.status} to ${url}: ${detail}`);
  if (resp.status === 404) {
    return { ok: false, error: `Mailgun domain "${domain}" not found. Check the domain name exactly as shown in your Mailgun dashboard, or set region to "eu" if you are on an EU account.` };
  }
  if (resp.status === 401 || resp.status === 403) {
    return { ok: false, error: `Mailgun API key rejected (${resp.status}): ${detail || "Unauthorized"}` };
  }
  return { ok: false, error: detail || `Mailgun error (${resp.status})` };
}

export async function sendFbDm(recipientId: string, message: string): Promise<{ ok: boolean; error?: string }> {
  const config = await getIntegrationConfig("facebook");
  if (!config) return { ok: false, error: "Facebook not connected" };
  const { pageAccessToken } = config;
  const resp = await fetch(`https://graph.facebook.com/v18.0/me/messages?access_token=${pageAccessToken}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: { id: recipientId }, message: { text: message } }),
  });
  if (resp.ok) return { ok: true };
  const errMsg = await safeJsonError(resp, "Failed to send FB DM");
  return { ok: false, error: errMsg };
}

export async function sendInstaDm(recipientId: string, message: string): Promise<{ ok: boolean; error?: string }> {
  const config = await getIntegrationConfig("instagram");
  if (!config) return { ok: false, error: "Instagram not connected" };
  const { accessToken, igUserId } = config;
  const resp = await fetch(`https://graph.facebook.com/v18.0/${igUserId}/messages?access_token=${accessToken}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: { id: recipientId }, message: { text: message } }),
  });
  if (resp.ok) return { ok: true };
  const errMsg = await safeJsonError(resp, "Failed to send Instagram DM");
  return { ok: false, error: errMsg };
}

router.post("/send/sms", async (req, res): Promise<void> => {
  const { to, message, contactName, accountId } = req.body as { to: string; message: string; contactName?: string; accountId?: number };
  if (!to || !message) { res.status(400).json({ error: "to and message are required" }); return; }
  const result = await sendSms(to, message);
  if (result.ok && accountId && contactName) {
    await db.insert(inboxMessagesTable).values({
      accountId,
      contactName: contactName ?? to,
      channel: "sms",
      preview: message.slice(0, 80),
      isUnread: false,
      isAiHandled: false,
      avatarInitials: (contactName ?? to).slice(0, 2).toUpperCase(),
    });
  }
  if (result.ok) { res.json({ ok: true }); } else { res.status(500).json({ error: result.error }); }
});

router.post("/send/email", async (req, res): Promise<void> => {
  const { to, subject, body, contactName, accountId } = req.body as { to: string; subject: string; body: string; contactName?: string; accountId?: number };
  if (!to || !subject || !body) { res.status(400).json({ error: "to, subject, and body are required" }); return; }
  const result = await sendEmail(to, subject, body);
  if (result.ok && accountId && contactName) {
    await db.insert(inboxMessagesTable).values({
      accountId,
      contactName: contactName ?? to,
      channel: "email",
      preview: subject,
      isUnread: false,
      isAiHandled: false,
      avatarInitials: (contactName ?? to).slice(0, 2).toUpperCase(),
    });
  }
  if (result.ok) { res.json({ ok: true }); } else { res.status(500).json({ error: result.error }); }
});

router.post("/send/fb-dm", async (req, res): Promise<void> => {
  const { recipientId, message, contactName, accountId } = req.body as { recipientId: string; message: string; contactName?: string; accountId?: number };
  if (!recipientId || !message) { res.status(400).json({ error: "recipientId and message required" }); return; }
  const result = await sendFbDm(recipientId, message);
  if (result.ok && accountId && contactName) {
    await db.insert(inboxMessagesTable).values({
      accountId,
      contactName: contactName ?? recipientId,
      channel: "facebook",
      preview: message.slice(0, 80),
      isUnread: false,
      isAiHandled: false,
      avatarInitials: (contactName ?? "FB").slice(0, 2).toUpperCase(),
    });
  }
  if (result.ok) { res.json({ ok: true }); } else { res.status(500).json({ error: result.error }); }
});

router.post("/send/insta-dm", async (req, res): Promise<void> => {
  const { recipientId, message, contactName, accountId } = req.body as { recipientId: string; message: string; contactName?: string; accountId?: number };
  if (!recipientId || !message) { res.status(400).json({ error: "recipientId and message required" }); return; }
  const result = await sendInstaDm(recipientId, message);
  if (result.ok && accountId && contactName) {
    await db.insert(inboxMessagesTable).values({
      accountId,
      contactName: contactName ?? recipientId,
      channel: "instagram",
      preview: message.slice(0, 80),
      isUnread: false,
      isAiHandled: false,
      avatarInitials: (contactName ?? "IG").slice(0, 2).toUpperCase(),
    });
  }
  if (result.ok) { res.json({ ok: true }); } else { res.status(500).json({ error: result.error }); }
});

export default router;
