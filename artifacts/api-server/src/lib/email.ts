/**
 * Email service — provider-agnostic interface with adapters.
 *
 * To swap providers in production (e.g. Mailgun, SendGrid, AWS SES):
 *  1. Add a new function that returns a `nodemailer.Transporter` (or use their own SDK).
 *  2. Implement the `EmailAdapter` interface.
 *  3. Change `getAdapter()` to return the new adapter.
 *
 * Required env vars (Gmail SMTP / dev):
 *   SMTP_HOST      — e.g. smtp.gmail.com
 *   SMTP_PORT      — e.g. 587
 *   SMTP_SECURE    — "true" for port 465 (SSL), "false" for STARTTLS
 *   SMTP_USER      — your Gmail address
 *   SMTP_PASS      — Gmail App Password (not your Google account password)
 *   EMAIL_FROM     — display name + address, e.g. "AgentIQ <you@gmail.com>"
 *   APP_BASE_URL   — frontend origin, e.g. http://localhost:5173
 */

import nodemailer, { type Transporter } from "nodemailer";

// ── Provider interface ────────────────────────────────────────────────────────

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailAdapter {
  send(opts: SendMailOptions): Promise<void>;
}

// ── Gmail / SMTP adapter ──────────────────────────────────────────────────────

class SmtpAdapter implements EmailAdapter {
  private transporter: Transporter;
  private from: string;

  constructor() {
    const host = process.env["SMTP_HOST"];
    const port = parseInt(process.env["SMTP_PORT"] ?? "587", 10);
    const secure = process.env["SMTP_SECURE"] === "true";
    const user = process.env["SMTP_USER"];
    const pass = process.env["SMTP_PASS"];
    this.from = process.env["EMAIL_FROM"] ?? `AgentIQ <${user}>`;

    if (!host || !user || !pass) {
      throw new Error(
        "Missing SMTP config. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env"
      );
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }

  async send(opts: SendMailOptions): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
  }
}

// ── Null adapter (logs to console — fallback when SMTP is not configured) ─────

class ConsoleAdapter implements EmailAdapter {
  async send(opts: SendMailOptions): Promise<void> {
    console.warn(
      "[email] SMTP not configured — would have sent:\n" +
        `  To:      ${opts.to}\n` +
        `  Subject: ${opts.subject}\n` +
        `  Body:    ${opts.text}`
    );
  }
}

// ── Adapter factory ───────────────────────────────────────────────────────────

function getAdapter(): EmailAdapter {
  if (process.env["SMTP_HOST"] && process.env["SMTP_USER"] && process.env["SMTP_PASS"]) {
    return new SmtpAdapter();
  }
  return new ConsoleAdapter();
}

// Singleton — created once on first use so startup errors surface early.
let _adapter: EmailAdapter | null = null;
function adapter(): EmailAdapter {
  if (!_adapter) _adapter = getAdapter();
  return _adapter;
}

// ── Public helpers ────────────────────────────────────────────────────────────

/** Returns the configured EMAIL_FROM value (e.g. "AgentIQ <you@gmail.com>"). */
export function getFromAddress(): string {
  return process.env["EMAIL_FROM"] ?? `AgentIQ <${process.env["SMTP_USER"] ?? "noreply@example.com"}>`;
}

/** Returns true when SMTP credentials are present in the environment. */
export function isSmtpConfigured(): boolean {
  return !!(process.env["SMTP_HOST"] && process.env["SMTP_USER"] && process.env["SMTP_PASS"]);
}

/**
 * Send a plain-text / HTML email via the configured SMTP adapter.
 * Used by the contact-detail email panel and anywhere a generic email send is needed.
 */
export async function sendGenericEmail(
  to: string,
  subject: string,
  body: string,
  _fromName?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await adapter().send({
      to,
      subject,
      text: body,
      html: body.replace(/\n/g, "<br>"),
    });
    return { ok: true };
  } catch (e: any) {
    console.error("[sendGenericEmail] SMTP error:", e?.message);
    return { ok: false, error: e?.message ?? "Failed to send email" };
  }
}

const baseUrl = () =>
  (process.env["APP_BASE_URL"] ?? "http://localhost:5173").replace(/\/$/, "");

/**
 * Send a password-reset link to the user.
 * The raw token (not the hash) is embedded in the URL — the recipient
 * clicks the link, which passes it to /reset-password?token=<rawToken>.
 */
export async function sendPasswordResetEmail(
  to: string,
  rawToken: string
): Promise<void> {
  const url = `${baseUrl()}/reset-password?token=${rawToken}`;

  await adapter().send({
    to,
    subject: "Reset your AgentIQ password",
    text: [
      "You requested a password reset for your AgentIQ account.",
      "",
      "Click the link below to set a new password (expires in 1 hour):",
      url,
      "",
      "If you did not request this, you can safely ignore this email.",
      "Your password will not change until you click the link above.",
    ].join("\n"),
    html: `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:system-ui,Arial,sans-serif;background:#f4f4f5">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 0">
    <tr><td align="center">
      <table width="480" cellpadding="0" cellspacing="0"
             style="background:#fff;border-radius:8px;padding:40px 32px;border:1px solid #e4e4e7">
        <tr><td>
          <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#71717a;text-transform:uppercase;letter-spacing:.05em">AgentIQ</p>
          <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#09090b">Reset your password</h1>
          <p style="margin:0 0 24px;font-size:15px;color:#3f3f46;line-height:1.6">
            Someone requested a password reset for the AgentIQ account associated with this email address.
            If this was you, click the button below.
          </p>
          <a href="${url}"
             style="display:inline-block;padding:12px 24px;background:#09090b;color:#fff;border-radius:6px;
                    font-size:14px;font-weight:600;text-decoration:none;letter-spacing:.01em">
            Reset password
          </a>
          <p style="margin:24px 0 0;font-size:13px;color:#71717a;line-height:1.6">
            This link expires in <strong>1 hour</strong>. If you didn't request a reset, ignore this email —
            your password won't change.
          </p>
          <hr style="margin:24px 0;border:none;border-top:1px solid #e4e4e7">
          <p style="margin:0;font-size:12px;color:#a1a1aa">
            Can't click the button? Copy and paste this URL into your browser:<br>
            <span style="color:#3f3f46;word-break:break-all">${url}</span>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });
}

// ── Registration confirmation email ──────────────────────────────────────────

/**
 * Sent immediately after a user self-registers via /register.
 * No temporary password — the user chose their own.
 */
export async function sendRegistrationConfirmationEmail(opts: {
  to: string;
  firstName: string;
}): Promise<void> {
  const { to, firstName } = opts;
  const loginUrl = `${baseUrl()}/login`;

  const text = [
    `Hi ${firstName},`,
    "",
    "Your AgentIQ account has been created successfully.",
    "",
    `Sign in at: ${loginUrl}`,
    "",
    "If you didn't create this account, contact support immediately.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Welcome to AgentIQ</title>
</head>
<body style="margin:0;padding:0;font-family:system-ui,-apple-system,Arial,sans-serif;background:#f4f4f5">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="padding:32px 16px">
    <tr><td align="center">

      <table width="520" cellpadding="0" cellspacing="0" role="presentation"
             style="background:#ffffff;border-radius:10px;border:1px solid #e4e4e7;overflow:hidden">

        <!-- Header -->
        <tr>
          <td style="background:#09090b;padding:20px 32px">
            <p style="margin:0;font-size:13px;font-weight:700;color:#ffffff;letter-spacing:.08em;text-transform:uppercase">
              AgentIQ
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:36px 32px 28px">
            <h1 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#09090b;line-height:1.3">
              Welcome to AgentIQ
            </h1>
            <p style="margin:0 0 4px;font-size:15px;color:#71717a">Hi ${firstName},</p>

            <p style="margin:20px 0 28px;font-size:15px;color:#3f3f46;line-height:1.65">
              Your account has been created successfully. You're all set — click below to sign in and get started.
            </p>

            <table cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td style="border-radius:6px;background:#09090b">
                  <a href="${loginUrl}"
                     style="display:inline-block;padding:13px 28px;color:#ffffff;font-size:14px;font-weight:600;
                            text-decoration:none;letter-spacing:.01em;border-radius:6px">
                    Sign in to AgentIQ
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="border-top:1px solid #e4e4e7;padding:18px 32px;background:#fafafa">
            <p style="margin:0;font-size:12px;color:#a1a1aa;line-height:1.6">
              If you didn't create this account, please contact support immediately.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await adapter().send({
    to,
    subject: "Welcome to AgentIQ — your account is ready",
    text,
    html,
  });
}

// ── Welcome email ─────────────────────────────────────────────────────────────

/** Context under which a welcome email is being sent. */
export interface WelcomeEmailContext {
  /** Who triggered the creation — drives the subject line and body copy. */
  type: "admin" | "agency" | "account";
  /** Display name of the agency or sub-account (omitted for admin-created). */
  teamName?: string;
  /** Role the user has been assigned (e.g. "admin", "member"). */
  role?: string;
  /** Full name of the person who created / invited them. */
  invitedBy?: string;
}

/**
 * Send a welcome email to a newly-created user with their temporary password.
 *
 * Called from three places:
 *  • POST /admin/users           → context.type = "admin"
 *  • POST /agencies/:id/members  → context.type = "agency"
 *  • POST /accounts/:id/members  → context.type = "account"
 */
export async function sendWelcomeEmail(opts: {
  to: string;
  firstName: string;
  temporaryPassword: string;
  context: WelcomeEmailContext;
}): Promise<void> {
  const { to, firstName, temporaryPassword, context } = opts;
  const loginUrl = `${baseUrl()}/login`;

  // ── Subject line ────────────────────────────────────────────────────────────
  const subject =
    context.type === "admin"
      ? "Your AgentIQ account is ready"
      : context.type === "agency"
        ? `You've been added to ${context.teamName ?? "an agency"} on AgentIQ`
        : `You've been added to ${context.teamName ?? "an account"} on AgentIQ`;

  // ── Context-specific headline + intro ───────────────────────────────────────
  const headline =
    context.type === "admin" ? "Welcome to AgentIQ" : `You're invited to ${context.teamName ?? "AgentIQ"}`;

  const inviterLine = context.invitedBy
    ? `<strong>${context.invitedBy}</strong> has `
    : "An administrator has ";

  const roleBadge = context.role
    ? `<span style="display:inline-block;padding:2px 10px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:99px;font-size:12px;font-weight:600;color:#3f3f46;letter-spacing:.02em;text-transform:capitalize">${context.role}</span>`
    : "";

  const introPara =
    context.type === "admin"
      ? `${inviterLine}created an AgentIQ account for you${context.role ? ` with the <strong>${context.role}</strong> role` : ""}. Use the temporary password below to sign in — you will be asked to set a new one on your first login.`
      : context.type === "agency"
        ? `${inviterLine}added you to the <strong>${context.teamName ?? "agency"}</strong> workspace on AgentIQ${context.role ? ` as ${roleBadge}` : ""}. Your account has been created — use the temporary password below to get started.`
        : `${inviterLine}added you to the <strong>${context.teamName ?? "account"}</strong> on AgentIQ${context.role ? ` as ${roleBadge}` : ""}. Your account has been created — use the temporary password below to get started.`;

  // ── Plain-text fallback ─────────────────────────────────────────────────────
  const text = [
    `Hi ${firstName},`,
    "",
    context.type === "admin"
      ? `Your AgentIQ account has been created${context.role ? ` with the ${context.role} role` : ""}.`
      : `You have been added to ${context.teamName ?? "AgentIQ"}${context.role ? ` as ${context.role}` : ""}.`,
    context.invitedBy ? `Invited by: ${context.invitedBy}` : "",
    "",
    `Sign in at: ${loginUrl}`,
    `Email:      ${to}`,
    `Temporary password: ${temporaryPassword}`,
    "",
    "You will be prompted to set a new password when you first sign in.",
    "",
    "If you were not expecting this email, please contact your administrator.",
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  // ── HTML template ───────────────────────────────────────────────────────────
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;font-family:system-ui,-apple-system,Arial,sans-serif;background:#f4f4f5">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="padding:32px 16px">
    <tr><td align="center">

      <!-- Card -->
      <table width="520" cellpadding="0" cellspacing="0" role="presentation"
             style="background:#ffffff;border-radius:10px;border:1px solid #e4e4e7;overflow:hidden">

        <!-- Header bar -->
        <tr>
          <td style="background:#09090b;padding:20px 32px">
            <p style="margin:0;font-size:13px;font-weight:700;color:#ffffff;letter-spacing:.08em;text-transform:uppercase">
              AgentIQ
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:36px 32px 28px">

            <h1 style="margin:0 0 6px;font-size:22px;font-weight:700;color:#09090b;line-height:1.3">
              ${headline}
            </h1>
            <p style="margin:0 0 4px;font-size:15px;color:#71717a">Hi ${firstName},</p>

            <p style="margin:20px 0 28px;font-size:15px;color:#3f3f46;line-height:1.65">
              ${introPara}
            </p>

            <!-- Credentials box -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
                   style="background:#f9f9f9;border:1px solid #e4e4e7;border-radius:8px;margin:0 0 28px">
              <tr>
                <td style="padding:20px 24px">
                  <p style="margin:0 0 14px;font-size:11px;font-weight:700;color:#71717a;text-transform:uppercase;letter-spacing:.07em">
                    Your login details
                  </p>

                  <!-- Email row -->
                  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 10px">
                    <tr>
                      <td width="100" style="font-size:12px;font-weight:600;color:#71717a;padding:4px 0;vertical-align:top">Email</td>
                      <td style="font-size:14px;color:#09090b;padding:4px 0;word-break:break-all">${to}</td>
                    </tr>
                  </table>

                  <!-- Password row -->
                  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                    <tr>
                      <td width="100" style="font-size:12px;font-weight:600;color:#71717a;padding:4px 0;vertical-align:top">Temp password</td>
                      <td style="padding:4px 0">
                        <code style="display:inline-block;background:#09090b;color:#f4f4f5;padding:6px 12px;border-radius:5px;font-size:14px;letter-spacing:.04em;font-family:ui-monospace,monospace;word-break:break-all">
                          ${temporaryPassword}
                        </code>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- CTA -->
            <table cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td style="border-radius:6px;background:#09090b">
                  <a href="${loginUrl}"
                     style="display:inline-block;padding:13px 28px;color:#ffffff;font-size:14px;font-weight:600;
                            text-decoration:none;letter-spacing:.01em;border-radius:6px">
                    Sign in to AgentIQ
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:20px 0 0;font-size:13px;color:#71717a;line-height:1.6">
              You will be asked to set a permanent password on your first login.
            </p>

          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="border-top:1px solid #e4e4e7;padding:18px 32px;background:#fafafa">
            <p style="margin:0;font-size:12px;color:#a1a1aa;line-height:1.6">
              If you weren't expecting this email, you can safely ignore it or contact your administrator.
              <br>
              Can't click the button? Copy this URL into your browser:
              <span style="color:#3f3f46;word-break:break-all">${loginUrl}</span>
            </p>
          </td>
        </tr>

      </table>
      <!-- /Card -->

    </td></tr>
  </table>
</body>
</html>`;

  await adapter().send({ to, subject, text, html });
}
