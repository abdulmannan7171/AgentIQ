import { Router, type IRouter } from "express";
import { getFromAddress, isSmtpConfigured, sendGenericEmail } from "../lib/email";

const router: IRouter = Router();

/** GET /email/from — returns the configured sender address for the email compose UI. */
router.get("/email/from", async (_req, res): Promise<void> => {
  res.json({
    from: getFromAddress(),
    configured: isSmtpConfigured(),
  });
});

/** POST /email/send — send a plain email via the configured SMTP adapter. */
router.post("/email/send", async (req, res): Promise<void> => {
  const { to, subject, body } = req.body as { to: string; subject: string; body: string };
  if (!to || !subject || !body) {
    res.status(400).json({ error: "to, subject, and body are required" });
    return;
  }
  if (!isSmtpConfigured()) {
    res.status(503).json({ error: "SMTP is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env" });
    return;
  }
  const result = await sendGenericEmail(to, subject, body);
  if (result.ok) {
    res.json({ ok: true });
  } else {
    res.status(500).json({ error: result.error });
  }
});

export default router;
