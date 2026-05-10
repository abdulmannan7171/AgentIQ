import { Router, type IRouter } from "express";
import { db, accountIntegrationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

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

async function getAccountIntegrationConfig(accountId: number, provider: string): Promise<Record<string, string> | null> {
  const [row] = await db.select().from(accountIntegrationsTable)
    .where(and(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, provider)));
  if (!row || !row.isActive) return null;
  try { return JSON.parse(row.configJson); } catch { return null; }
}

router.get("/accounts/:accountId/integrations", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const rows = await db.select().from(accountIntegrationsTable)
    .where(eq(accountIntegrationsTable.accountId, accountId));

  const result = rows.map(r => {
    let config: Record<string, string> = {};
    try { config = JSON.parse(r.configJson); } catch {}
    return { id: r.id, provider: r.provider, isActive: r.isActive, maskedConfig: maskConfig(config) };
  });
  res.json(result);
});

router.post("/accounts/:accountId/integrations/test/twilio", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const config = await getAccountIntegrationConfig(accountId, "twilio");
  if (!config) { res.status(400).json({ error: "Twilio not configured for this account" }); return; }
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

router.post("/accounts/:accountId/integrations/test/mailgun", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const config = await getAccountIntegrationConfig(accountId, "mailgun");
  if (!config) { res.status(400).json({ error: "Mailgun not configured for this account" }); return; }
  const { apiKey, domain, region } = config;
  if (!apiKey || !domain) { res.status(400).json({ error: "Missing apiKey or domain" }); return; }

  try {
    const auth = Buffer.from(`api:${apiKey}`).toString("base64");
    const baseUrl = region === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";

    const domainResp = await fetch(`${baseUrl}/v3/domains/${domain}`, { headers: { Authorization: `Basic ${auth}` } });
    if (domainResp.ok) {
      res.json({ ok: true, message: `Connected: ${domain}` });
      return;
    }

    if (domainResp.status === 401 || domainResp.status === 403) {
      const listResp = await fetch(`${baseUrl}/v3/domains?limit=5`, { headers: { Authorization: `Basic ${auth}` } });
      if (listResp.ok) {
        const data = await listResp.json() as { items?: Array<{ name: string }> };
        const found = data.items?.some(d => d.name === domain);
        if (found) {
          res.json({ ok: true, message: `Connected: ${domain}` });
        } else {
          const listed = data.items?.map(d => d.name).join(", ") ?? "none";
          res.status(400).json({ ok: false, error: `API key valid but domain "${domain}" not found. Domains: ${listed}` });
        }
        return;
      }
    }

    const body = await domainResp.text();
    let detail = body;
    try { detail = (JSON.parse(body) as { message?: string }).message ?? body; } catch {}
    if (domainResp.status === 404) {
      res.status(400).json({ ok: false, error: `Domain "${domain}" not found in Mailgun.` });
    } else {
      res.status(400).json({ ok: false, error: `Mailgun error ${domainResp.status}: ${detail || "Unknown error"}` });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ─── Test: WhatsApp Business ──────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/whatsapp", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "whatsapp");
  const config = (stored || req.body) as Record<string, string>;
  const { accessToken, phoneNumberId } = config;
  if (!accessToken || !phoneNumberId) { res.status(400).json({ ok: false, error: "Missing accessToken or phoneNumberId" }); return; }

  try {
    const resp = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}?fields=display_phone_number,verified_name&access_token=${accessToken}`
    );
    const data = await resp.json() as { display_phone_number?: string; verified_name?: string; error?: { message: string } };
    if (resp.ok && data.display_phone_number) {
      res.json({ ok: true, message: `Connected: ${data.verified_name ?? ""} (${data.display_phone_number})` });
    } else {
      res.json({ ok: false, error: data.error?.message ?? "Invalid WhatsApp credentials" });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ─── Test: Slack ──────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/slack", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "slack");
  const config = (stored || req.body) as Record<string, string>;
  const { botToken } = config;
  if (!botToken) { res.status(400).json({ ok: false, error: "Missing Bot Token" }); return; }

  try {
    const resp = await fetch("https://slack.com/api/auth.test", {
      method: "POST",
      headers: { Authorization: `Bearer ${botToken}`, "Content-Type": "application/json" },
    });
    const data = await resp.json() as { ok: boolean; team?: string; user?: string; error?: string };
    if (data.ok) {
      res.json({ ok: true, message: `Connected to workspace: ${data.team} as @${data.user}` });
    } else {
      res.json({ ok: false, error: data.error ?? "Invalid Slack token" });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ─── Test: LinkedIn ───────────────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/linkedin", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "linkedin");
  const config = (stored || req.body) as Record<string, string>;
  const { accessToken } = config;
  if (!accessToken) { res.status(400).json({ ok: false, error: "Missing Access Token" }); return; }

  try {
    const resp = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await resp.json() as { name?: string; email?: string; sub?: string; message?: string };
    if (resp.ok && data.sub) {
      res.json({ ok: true, message: `Connected: ${data.name ?? data.email ?? data.sub}` });
    } else {
      res.json({ ok: false, error: (data as any).message ?? "Invalid LinkedIn access token" });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ─── Test: YouTube ────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/youtube", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "youtube");
  const config = (stored || req.body) as Record<string, string>;
  const { apiKey, channelId } = config;
  if (!apiKey) { res.status(400).json({ ok: false, error: "Missing API Key" }); return; }

  try {
    const url = channelId
      ? `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${channelId}&key=${apiKey}`
      : `https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true&key=${apiKey}`;
    const resp = await fetch(url);
    const data = await resp.json() as { items?: Array<{ snippet: { title: string } }>; error?: { message: string } };
    if (resp.ok && data.items && data.items.length > 0) {
      res.json({ ok: true, message: `Connected: ${data.items[0].snippet.title}` });
    } else if (resp.ok && (!data.items || data.items.length === 0)) {
      res.json({ ok: false, error: channelId ? `Channel ID not found: ${channelId}` : "No YouTube channel found for this API key" });
    } else {
      res.json({ ok: false, error: data.error?.message ?? "Invalid YouTube API key" });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ─── Test: TikTok ─────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/tiktok", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "tiktok");
  const config = (stored || req.body) as Record<string, string>;
  const { accessToken } = config;
  if (!accessToken) { res.status(400).json({ ok: false, error: "Missing Access Token" }); return; }

  try {
    const resp = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name", {
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    });
    const data = await resp.json() as { data?: { user?: { display_name?: string; open_id?: string } }; error?: { code: string; message: string } };
    if (resp.ok && data.data?.user?.open_id) {
      res.json({ ok: true, message: `Connected: ${data.data.user.display_name ?? data.data.user.open_id}` });
    } else {
      res.json({ ok: false, error: data.error?.message ?? "Invalid TikTok access token. Ensure your app is approved and the token is valid." });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ─── Test: Threads ────────────────────────────────────────────────────────────
router.post("/accounts/:accountId/integrations/test/threads", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  if (!accountId) { res.status(400).json({ error: "Invalid accountId" }); return; }

  const stored = await getAccountIntegrationConfig(accountId, "threads");
  const config = (stored || req.body) as Record<string, string>;
  const { accessToken, userId } = config;
  if (!accessToken) { res.status(400).json({ ok: false, error: "Missing Access Token" }); return; }

  try {
    const endpoint = userId
      ? `https://graph.threads.net/${userId}?fields=id,username,name,threads_profile_picture_url&access_token=${accessToken}`
      : `https://graph.threads.net/me?fields=id,username,name&access_token=${accessToken}`;
    const resp = await fetch(endpoint);
    const data = await resp.json() as { id?: string; username?: string; name?: string; error?: { message: string } };
    if (resp.ok && (data.id || data.username)) {
      res.json({ ok: true, message: `Connected: @${data.username ?? data.name ?? data.id}` });
    } else {
      res.json({ ok: false, error: data.error?.message ?? "Invalid Threads access token" });
    }
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

router.put("/accounts/:accountId/integrations/:provider", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const { provider } = req.params;
  const config = req.body as Record<string, string>;
  if (!accountId || !provider) { res.status(400).json({ error: "Invalid accountId or provider" }); return; }

  const configJson = JSON.stringify(config);
  const existing = await db.select().from(accountIntegrationsTable)
    .where(and(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, provider)));

  if (existing.length > 0) {
    const [updated] = await db.update(accountIntegrationsTable)
      .set({ configJson, isActive: true, updatedAt: new Date() })
      .where(and(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, provider)))
      .returning();
    res.json({ ...updated, maskedConfig: maskConfig(config) });
  } else {
    const [created] = await db.insert(accountIntegrationsTable)
      .values({ accountId, provider, configJson, isActive: true, updatedAt: new Date() })
      .returning();
    res.status(201).json({ ...created, maskedConfig: maskConfig(config) });
  }
});

router.delete("/accounts/:accountId/integrations/:provider", async (req, res): Promise<void> => {
  const accountId = parseInt(req.params["accountId"] ?? "0");
  const { provider } = req.params;
  if (!accountId || !provider) { res.status(400).json({ error: "Invalid" }); return; }

  await db.update(accountIntegrationsTable)
    .set({ isActive: false, configJson: "{}", updatedAt: new Date() })
    .where(and(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, provider)));
  res.json({ ok: true });
});

export default router;
