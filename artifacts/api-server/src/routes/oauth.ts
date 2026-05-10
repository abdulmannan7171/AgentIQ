import { Router, type IRouter } from "express";
import { randomUUID } from "crypto";
import { db, integrationsTable, accountIntegrationsTable, calendarConnectionsTable, calendarExternalEventsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { syncGoogleCalendarEvents, syncMicrosoftCalendarEvents } from "./calendar-sync-helper";

const router: IRouter = Router();

const FACEBOOK_APP_ID = process.env["FACEBOOK_APP_ID"] ?? "";
const FACEBOOK_APP_SECRET = process.env["FACEBOOK_APP_SECRET"] ?? "";
const REPLIT_DEV_DOMAIN = process.env["REPLIT_DEV_DOMAIN"] ?? "";
const GOOGLE_CLIENT_ID = process.env["GOOGLE_CLIENT_ID"] ?? "";
const GOOGLE_CLIENT_SECRET = process.env["GOOGLE_CLIENT_SECRET"] ?? "";
const MICROSOFT_CLIENT_ID = process.env["MICROSOFT_CLIENT_ID"] ?? "";
const MICROSOFT_CLIENT_SECRET = process.env["MICROSOFT_CLIENT_SECRET"] ?? "";

function getRedirectUri() {
  return `https://${REPLIT_DEV_DOMAIN}/api/oauth/facebook/callback`;
}

function getFrontendOrigin() {
  return `https://${REPLIT_DEV_DOMAIN}`;
}

const oauthSessions = new Map<string, {
  pages?: Array<{ id: string; name: string; accessToken: string; category?: string }>;
  igAccounts?: Array<{ id: string; name: string; username: string; accessToken: string }>;
  error?: string;
  accountId?: string;
  createdAt: number;
}>();

setInterval(() => {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [key, val] of oauthSessions.entries()) {
    if (val.createdAt < cutoff) oauthSessions.delete(key);
  }
}, 60_000);

router.get("/oauth/facebook/status", (_req, res): void => {
  const configured = !!(FACEBOOK_APP_ID && FACEBOOK_APP_SECRET);
  res.json({ configured, appId: configured ? FACEBOOK_APP_ID : null, redirectUri: getRedirectUri() });
});

router.get("/oauth/facebook/start", (req, res): void => {
  if (!FACEBOOK_APP_ID || !FACEBOOK_APP_SECRET) {
    res.status(400).send("Facebook App ID and Secret not configured. Set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET environment secrets.");
    return;
  }
  const stateId = randomUUID();
  const mode = (req.query["mode"] as string) ?? "facebook";
  const accountId = (req.query["accountId"] as string) ?? "agency";
  const scope = mode === "instagram"
    ? "pages_show_list,pages_read_engagement,instagram_basic,instagram_manage_messages"
    : "pages_show_list,pages_read_engagement,pages_messaging";

  const params = new URLSearchParams({
    client_id: FACEBOOK_APP_ID,
    redirect_uri: getRedirectUri(),
    scope,
    response_type: "code",
    state: `${stateId}::${mode}::${accountId}`,
  });
  res.redirect(`https://www.facebook.com/dialog/oauth?${params.toString()}`);
});

router.get("/oauth/facebook/callback", async (req, res): Promise<void> => {
  const { code, state, error } = req.query as Record<string, string>;

  if (error) {
    const sid = randomUUID();
    oauthSessions.set(sid, { error: error, createdAt: Date.now() });
    res.redirect(`${getFrontendOrigin()}/oauth-callback?sid=${sid}&provider=facebook`);
    return;
  }

  if (!code || !state) {
    const sid = randomUUID();
    oauthSessions.set(sid, { error: "Missing code or state", createdAt: Date.now() });
    res.redirect(`${getFrontendOrigin()}/oauth-callback?sid=${sid}&provider=facebook`);
    return;
  }

  const parts = state.split("::");
  const mode = parts[1] ?? "facebook";
  const accountId = parts[2] ?? "agency";
  const sid = randomUUID();

  try {
    const tokenParams = new URLSearchParams({
      client_id: FACEBOOK_APP_ID,
      client_secret: FACEBOOK_APP_SECRET,
      redirect_uri: getRedirectUri(),
      code,
    });
    const tokenResp = await fetch(`https://graph.facebook.com/v18.0/oauth/access_token?${tokenParams.toString()}`);
    const tokenData = await tokenResp.json() as { access_token?: string; error?: { message: string } };

    if (!tokenData.access_token) {
      oauthSessions.set(sid, { error: tokenData.error?.message ?? "Failed to get access token", createdAt: Date.now() });
      res.redirect(`${getFrontendOrigin()}/oauth-callback?sid=${sid}&provider=facebook`);
      return;
    }

    const userToken = tokenData.access_token;

    const longTokenParams = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: FACEBOOK_APP_ID,
      client_secret: FACEBOOK_APP_SECRET,
      fb_exchange_token: userToken,
    });
    const longTokenResp = await fetch(`https://graph.facebook.com/v18.0/oauth/access_token?${longTokenParams.toString()}`);
    const longTokenData = await longTokenResp.json() as { access_token?: string };
    const longLivedToken = longTokenData.access_token ?? userToken;

    const pagesResp = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,category,access_token&access_token=${longLivedToken}`
    );
    const pagesData = await pagesResp.json() as {
      data?: Array<{ id: string; name: string; category?: string; access_token: string }>;
    };

    const pages = (pagesData.data ?? []).map(p => ({
      id: p.id,
      name: p.name,
      category: p.category,
      accessToken: p.access_token,
    }));

    if (mode === "instagram") {
      const igAccounts: Array<{ id: string; name: string; username: string; accessToken: string }> = [];
      for (const page of pages) {
        const igResp = await fetch(
          `https://graph.facebook.com/v18.0/${page.id}/instagram_accounts?fields=id,name,username&access_token=${page.accessToken}`
        );
        const igData = await igResp.json() as { data?: Array<{ id: string; name?: string; username?: string }> };
        for (const ig of (igData.data ?? [])) {
          igAccounts.push({
            id: ig.id,
            name: ig.name ?? ig.username ?? ig.id,
            username: ig.username ?? ig.id,
            accessToken: page.accessToken,
          });
        }
      }
      oauthSessions.set(sid, { igAccounts, pages, accountId, createdAt: Date.now() });
    } else {
      oauthSessions.set(sid, { pages, accountId, createdAt: Date.now() });
    }
  } catch (e: any) {
    oauthSessions.set(sid, { error: e.message ?? "OAuth failed", accountId, createdAt: Date.now() });
  }

  const provider = mode === "instagram" ? "instagram" : "facebook";
  const accountParam = accountId !== "agency" ? `&accountId=${accountId}` : "";
  res.redirect(`${getFrontendOrigin()}/oauth-callback?sid=${sid}&provider=${provider}${accountParam}`);
});

router.get("/oauth/session/:sid", (req, res): void => {
  const session = oauthSessions.get(req.params["sid"] ?? "");
  if (!session) {
    res.status(404).json({ error: "Session not found or expired" });
    return;
  }
  res.json(session);
});

router.post("/oauth/facebook/save", async (req, res): Promise<void> => {
  const { pageId, pageName, pageAccessToken, accountId } = req.body as {
    pageId: string;
    pageName: string;
    pageAccessToken: string;
    accountId?: number;
  };
  if (!pageId || !pageAccessToken) {
    res.status(400).json({ error: "pageId and pageAccessToken required" });
    return;
  }
  const config = JSON.stringify({ pageAccessToken, pageId, pageName });

  if (accountId) {
    const { and: dbAnd } = await import("drizzle-orm");
    const existing = await db.select().from(accountIntegrationsTable)
      .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "facebook")));
    if (existing.length > 0) {
      await db.update(accountIntegrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() })
        .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "facebook")));
    } else {
      await db.insert(accountIntegrationsTable).values({ accountId, provider: "facebook", configJson: config, isActive: true, updatedAt: new Date() });
    }
  } else {
    const existing = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, "facebook"));
    if (existing.length > 0) {
      await db.update(integrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() }).where(eq(integrationsTable.provider, "facebook"));
    } else {
      await db.insert(integrationsTable).values({ provider: "facebook", configJson: config, isActive: true, updatedAt: new Date() });
    }
  }
  res.json({ ok: true, pageName });
});

router.post("/oauth/instagram/save", async (req, res): Promise<void> => {
  const { igAccountId, igName, igUsername, igAccessToken, accountId } = req.body as {
    igAccountId: string;
    igName: string;
    igUsername: string;
    igAccessToken: string;
    accountId?: number;
  };
  if (!igAccountId || !igAccessToken) {
    res.status(400).json({ error: "igAccountId and igAccessToken required" });
    return;
  }
  const config = JSON.stringify({ accessToken: igAccessToken, igUserId: igAccountId, igName, igUsername });
  const { and: dbAnd } = await import("drizzle-orm");
  if (accountId) {
    const existing = await db.select().from(accountIntegrationsTable)
      .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "instagram")));
    if (existing.length > 0) {
      await db.update(accountIntegrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() })
        .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "instagram")));
    } else {
      await db.insert(accountIntegrationsTable).values({ accountId, provider: "instagram", configJson: config, isActive: true, updatedAt: new Date() });
    }
  } else {
    const existing = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, "instagram"));
    if (existing.length > 0) {
      await db.update(integrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() }).where(eq(integrationsTable.provider, "instagram"));
    } else {
      await db.insert(integrationsTable).values({ provider: "instagram", configJson: config, isActive: true, updatedAt: new Date() });
    }
  }
  res.json({ ok: true, igUsername });
});

// ─── LinkedIn OAuth ─────────────────────────────────────────────────────────────

const LINKEDIN_CLIENT_ID = process.env["LINKEDIN_CLIENT_ID"] ?? "";
const LINKEDIN_CLIENT_SECRET = process.env["LINKEDIN_CLIENT_SECRET"] ?? "";

router.get("/oauth/linkedin/status", (_req, res): void => {
  const configured = !!(LINKEDIN_CLIENT_ID && LINKEDIN_CLIENT_SECRET);
  res.json({ configured });
});

router.get("/oauth/linkedin/start", (req, res): void => {
  if (!LINKEDIN_CLIENT_ID || !LINKEDIN_CLIENT_SECRET) {
    res.status(400).send("LinkedIn Client ID and Secret not configured. Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET environment secrets.");
    return;
  }
  const accountId = (req.query["accountId"] as string) ?? "";
  const stateId = randomUUID();
  const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/linkedin/callback`;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: LINKEDIN_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: "r_liteprofile r_emailaddress",
    state: `${stateId}::${accountId}`,
  });
  res.redirect(`https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
});

router.get("/oauth/linkedin/callback", async (req, res): Promise<void> => {
  const { code, state, error } = req.query as Record<string, string>;
  const sid = randomUUID();
  const parts = (state ?? "").split("::");
  const accountId = parts[1] ?? "";
  const frontendOrigin = getFrontendOrigin();

  if (error || !code) {
    oauthSessions.set(sid, { error: error ?? "Authorization denied", createdAt: Date.now(), accountId });
    res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=linkedin&accountId=${accountId}`);
    return;
  }

  try {
    const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/linkedin/callback`;
    const tokenResp = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: LINKEDIN_CLIENT_ID,
        client_secret: LINKEDIN_CLIENT_SECRET,
      }).toString(),
    });
    const tokenData = await tokenResp.json() as { access_token?: string; error?: string };
    if (!tokenData.access_token) {
      oauthSessions.set(sid, { error: tokenData.error ?? "Failed to get access token", createdAt: Date.now(), accountId });
      res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=linkedin&accountId=${accountId}`);
      return;
    }

    const profileResp = await fetch("https://api.linkedin.com/v2/me?projection=(id,localizedFirstName,localizedLastName)", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileResp.json() as { id?: string; localizedFirstName?: string; localizedLastName?: string };
    const name = `${profile.localizedFirstName ?? ""} ${profile.localizedLastName ?? ""}`.trim() || "LinkedIn User";

    oauthSessions.set(sid, {
      pages: [{ id: profile.id ?? "", name, accessToken: tokenData.access_token, category: "LinkedIn" }],
      accountId,
      createdAt: Date.now(),
    });
  } catch (e: any) {
    oauthSessions.set(sid, { error: e.message ?? "OAuth failed", createdAt: Date.now(), accountId });
  }
  res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=linkedin&accountId=${accountId}`);
});

router.post("/oauth/linkedin/save", async (req, res): Promise<void> => {
  const { linkedinId, name, accessToken, accountId } = req.body as {
    linkedinId: string; name: string; accessToken: string; accountId?: number;
  };
  if (!linkedinId || !accessToken) {
    res.status(400).json({ error: "linkedinId and accessToken required" });
    return;
  }
  const config = JSON.stringify({ accessToken, linkedinId, name });
  const { and: dbAnd } = await import("drizzle-orm");
  if (accountId) {
    const existing = await db.select().from(accountIntegrationsTable)
      .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "linkedin")));
    if (existing.length > 0) {
      await db.update(accountIntegrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() })
        .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "linkedin")));
    } else {
      await db.insert(accountIntegrationsTable).values({ accountId, provider: "linkedin", configJson: config, isActive: true, updatedAt: new Date() });
    }
  } else {
    const existing = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, "linkedin"));
    if (existing.length > 0) {
      await db.update(integrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() }).where(eq(integrationsTable.provider, "linkedin"));
    } else {
      await db.insert(integrationsTable).values({ provider: "linkedin", configJson: config, isActive: true, updatedAt: new Date() });
    }
  }
  res.json({ ok: true, name });
});

// ─── Google Calendar OAuth ─────────────────────────────────────────────────────

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
].join(" ");

router.get("/oauth/google-calendar/status", (_req, res): void => {
  res.json({ configured: !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) });
});

router.get("/oauth/google-calendar/start", (req, res): void => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    res.status(400).send("Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
    return;
  }
  const accountId = (req.query["accountId"] as string) ?? "";
  const stateId = randomUUID();
  const state = `${stateId}::${accountId}`;
  const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/google-calendar/callback`;
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get("/oauth/google-calendar/callback", async (req, res): Promise<void> => {
  const { code, state, error } = req.query as Record<string, string>;
  const frontendOrigin = `https://${REPLIT_DEV_DOMAIN}`;
  const sid = randomUUID();

  const parts = (state ?? "").split("::");
  const accountId = parts[1] ?? "";

  if (error || !code) {
    oauthSessions.set(sid, { error: error ?? "Authorization denied", createdAt: Date.now() });
    res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=google-calendar&accountId=${accountId}`);
    return;
  }

  try {
    const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/google-calendar/callback`;
    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });
    const tokenData = await tokenResp.json() as {
      access_token?: string; refresh_token?: string; expires_in?: number; error?: string;
    };

    if (!tokenData.access_token) {
      oauthSessions.set(sid, { error: tokenData.error ?? "Failed to get access token", createdAt: Date.now() });
      res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=google-calendar&accountId=${accountId}`);
      return;
    }

    const userResp = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const user = await userResp.json() as { email?: string; name?: string };

    oauthSessions.set(sid, {
      accountId,
      createdAt: Date.now(),
      pages: [{
        id: "google-calendar",
        name: user.name ?? user.email ?? "Google Calendar",
        accessToken: JSON.stringify({
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token ?? "",
          expires_at: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
          email: user.email ?? "",
          name: user.name ?? user.email ?? "Google Calendar",
        }),
      }],
    });
  } catch (e: any) {
    oauthSessions.set(sid, { error: e.message ?? "OAuth failed", createdAt: Date.now() });
  }

  const frontendUrl = `${frontendOrigin}/oauth-callback?sid=${sid}&provider=google-calendar&accountId=${accountId}`;
  res.redirect(frontendUrl);
});

router.post("/oauth/google-calendar/save", async (req, res): Promise<void> => {
  const { accountId, accessToken, email, displayName } = req.body as {
    accountId: number; accessToken: string; email: string; displayName: string;
  };
  if (!accountId || !accessToken) {
    res.status(400).json({ error: "accountId and accessToken required" });
    return;
  }

  const tokenInfo = JSON.parse(accessToken) as {
    access_token: string; refresh_token: string; expires_at: number; email: string; name: string;
  };

  const existing = await db.select().from(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.accountId, accountId), eq(calendarConnectionsTable.provider, "google")));

  const settings = {
    accessToken: tokenInfo.access_token,
    refreshToken: tokenInfo.refresh_token,
    expiresAt: tokenInfo.expires_at,
    scope: GOOGLE_SCOPES,
  };

  let conn: typeof calendarConnectionsTable.$inferSelect;
  if (existing.length > 0) {
    const [updated] = await db.update(calendarConnectionsTable)
      .set({ email: tokenInfo.email, displayName: tokenInfo.name, status: "active", syncedAt: new Date(), settings })
      .where(and(eq(calendarConnectionsTable.accountId, accountId), eq(calendarConnectionsTable.provider, "google")))
      .returning();
    conn = updated;
    await db.delete(calendarExternalEventsTable)
      .where(and(eq(calendarExternalEventsTable.accountId, accountId), eq(calendarExternalEventsTable.connectionId, conn.id)));
  } else {
    const [created] = await db.insert(calendarConnectionsTable).values({
      accountId,
      provider: "google",
      email: tokenInfo.email,
      displayName: tokenInfo.name,
      status: "active",
      syncedAt: new Date(),
      settings,
    }).returning();
    conn = created;
  }

  await syncGoogleCalendarEvents(conn.id, accountId, tokenInfo.access_token);
  res.json({ ok: true, connection: conn });
});

// ─── Microsoft Calendar OAuth ──────────────────────────────────────────────────

const MICROSOFT_SCOPES = "Calendars.ReadWrite User.Read offline_access";

router.get("/oauth/microsoft-calendar/status", (_req, res): void => {
  res.json({ configured: !!(MICROSOFT_CLIENT_ID && MICROSOFT_CLIENT_SECRET) });
});

router.get("/oauth/microsoft-calendar/start", (req, res): void => {
  if (!MICROSOFT_CLIENT_ID || !MICROSOFT_CLIENT_SECRET) {
    res.status(400).send("Microsoft OAuth credentials not configured. Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET.");
    return;
  }
  const accountId = (req.query["accountId"] as string) ?? "";
  const stateId = randomUUID();
  const state = `${stateId}::${accountId}`;
  const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/microsoft-calendar/callback`;
  const params = new URLSearchParams({
    client_id: MICROSOFT_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: MICROSOFT_SCOPES,
    response_mode: "query",
    state,
  });
  res.redirect(`https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`);
});

router.get("/oauth/microsoft-calendar/callback", async (req, res): Promise<void> => {
  const { code, state, error } = req.query as Record<string, string>;
  const frontendOrigin = `https://${REPLIT_DEV_DOMAIN}`;
  const sid = randomUUID();

  const parts = (state ?? "").split("::");
  const accountId = parts[1] ?? "";

  if (error || !code) {
    oauthSessions.set(sid, { error: error ?? "Authorization denied", createdAt: Date.now() });
    res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=microsoft-calendar&accountId=${accountId}`);
    return;
  }

  try {
    const redirectUri = `https://${REPLIT_DEV_DOMAIN}/api/oauth/microsoft-calendar/callback`;
    const tokenResp = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: MICROSOFT_CLIENT_ID,
        client_secret: MICROSOFT_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        scope: MICROSOFT_SCOPES,
      }).toString(),
    });
    const tokenData = await tokenResp.json() as {
      access_token?: string; refresh_token?: string; expires_in?: number; error?: string;
    };

    if (!tokenData.access_token) {
      oauthSessions.set(sid, { error: tokenData.error ?? "Failed to get access token", createdAt: Date.now() });
      res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=microsoft-calendar&accountId=${accountId}`);
      return;
    }

    const profileResp = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileResp.json() as { mail?: string; userPrincipalName?: string; displayName?: string };
    const email = profile.mail ?? profile.userPrincipalName ?? "";

    oauthSessions.set(sid, {
      accountId,
      createdAt: Date.now(),
      pages: [{
        id: "microsoft-calendar",
        name: profile.displayName ?? email,
        accessToken: JSON.stringify({
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token ?? "",
          expires_at: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
          email,
          name: profile.displayName ?? email,
        }),
      }],
    });
  } catch (e: any) {
    oauthSessions.set(sid, { error: e.message ?? "OAuth failed", createdAt: Date.now() });
  }

  res.redirect(`${frontendOrigin}/oauth-callback?sid=${sid}&provider=microsoft-calendar&accountId=${accountId}`);
});

router.post("/oauth/microsoft-calendar/save", async (req, res): Promise<void> => {
  const { accountId, accessToken } = req.body as { accountId: number; accessToken: string };
  if (!accountId || !accessToken) {
    res.status(400).json({ error: "accountId and accessToken required" });
    return;
  }

  const tokenInfo = JSON.parse(accessToken) as {
    access_token: string; refresh_token: string; expires_at: number; email: string; name: string;
  };

  const existing = await db.select().from(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.accountId, accountId), eq(calendarConnectionsTable.provider, "outlook")));

  const settings = {
    accessToken: tokenInfo.access_token,
    refreshToken: tokenInfo.refresh_token,
    expiresAt: tokenInfo.expires_at,
    scope: MICROSOFT_SCOPES,
  };

  let conn: typeof calendarConnectionsTable.$inferSelect;
  if (existing.length > 0) {
    const [updated] = await db.update(calendarConnectionsTable)
      .set({ email: tokenInfo.email, displayName: tokenInfo.name, status: "active", syncedAt: new Date(), settings })
      .where(and(eq(calendarConnectionsTable.accountId, accountId), eq(calendarConnectionsTable.provider, "outlook")))
      .returning();
    conn = updated;
    await db.delete(calendarExternalEventsTable)
      .where(and(eq(calendarExternalEventsTable.accountId, accountId), eq(calendarExternalEventsTable.connectionId, conn.id)));
  } else {
    const [created] = await db.insert(calendarConnectionsTable).values({
      accountId,
      provider: "outlook",
      email: tokenInfo.email,
      displayName: tokenInfo.name,
      status: "active",
      syncedAt: new Date(),
      settings,
    }).returning();
    conn = created;
  }

  await syncMicrosoftCalendarEvents(conn.id, accountId, tokenInfo.access_token);
  res.json({ ok: true, connection: conn });
});

router.post("/oauth/calendar/refresh-sync/:connId", async (req, res): Promise<void> => {
  const connId = parseInt(req.params["connId"] ?? "");
  const accountId = parseInt(req.body.accountId ?? "");
  if (isNaN(connId) || isNaN(accountId)) { res.status(400).json({ error: "Invalid IDs" }); return; }

  const [conn] = await db.select().from(calendarConnectionsTable)
    .where(and(eq(calendarConnectionsTable.id, connId), eq(calendarConnectionsTable.accountId, accountId)));
  if (!conn) { res.status(404).json({ error: "Connection not found" }); return; }

  const settings = conn.settings as any;
  const accessToken = settings?.accessToken;
  if (!accessToken) { res.status(400).json({ error: "No access token stored for this connection" }); return; }

  await db.delete(calendarExternalEventsTable)
    .where(and(eq(calendarExternalEventsTable.connectionId, connId), eq(calendarExternalEventsTable.accountId, accountId)));

  if (conn.provider === "google") {
    await syncGoogleCalendarEvents(connId, accountId, accessToken);
  } else if (conn.provider === "outlook") {
    await syncMicrosoftCalendarEvents(connId, accountId, accessToken);
  }

  const [updated] = await db.update(calendarConnectionsTable)
    .set({ syncedAt: new Date() })
    .where(eq(calendarConnectionsTable.id, connId))
    .returning();

  res.json({ success: true, connection: updated });
});

router.post("/oauth/instagram/save", async (req, res): Promise<void> => {
  const { igUserId, username, accessToken, accountId } = req.body as {
    igUserId: string;
    username: string;
    accessToken: string;
    accountId?: number;
  };
  if (!igUserId || !accessToken) {
    res.status(400).json({ error: "igUserId and accessToken required" });
    return;
  }
  const config = JSON.stringify({ accessToken, igUserId, username });

  if (accountId) {
    const { and: dbAnd } = await import("drizzle-orm");
    const existing = await db.select().from(accountIntegrationsTable)
      .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "instagram")));
    if (existing.length > 0) {
      await db.update(accountIntegrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() })
        .where(dbAnd(eq(accountIntegrationsTable.accountId, accountId), eq(accountIntegrationsTable.provider, "instagram")));
    } else {
      await db.insert(accountIntegrationsTable).values({ accountId, provider: "instagram", configJson: config, isActive: true, updatedAt: new Date() });
    }
  } else {
    const existing = await db.select().from(integrationsTable).where(eq(integrationsTable.provider, "instagram"));
    if (existing.length > 0) {
      await db.update(integrationsTable).set({ configJson: config, isActive: true, updatedAt: new Date() }).where(eq(integrationsTable.provider, "instagram"));
    } else {
      await db.insert(integrationsTable).values({ provider: "instagram", configJson: config, isActive: true, updatedAt: new Date() });
    }
  }
  res.json({ ok: true, username });
});

export default router;
