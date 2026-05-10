import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import adminRouter from "./admin";
import agencyRouter from "./agency";
import agencyManagementRouter from "./agency-management";
import accountsRouter from "./accounts";
import contactsRouter from "./contacts";
import pipelineRouter from "./pipeline";
import inboxRouter from "./inbox";
import flowsRouter from "./flows";
import integrationsRouter from "./integrations";
import oauthRouter from "./oauth";
import accountIntegrationsRouter from "./account-integrations";
import calendarRouter from "./calendar";
import reviewsRouter from "./reviews";
import reportsRouter from "./reports";
import pulseRouter from "./pulse";
import nicheRouter from "./niche";
import socialRouter from "./social";
import emailTemplatesRouter from "./email-templates";
import formsRouter from "./forms";
import mediaRouter from "./media";
import hashtagGroupsRouter from "./hashtag-groups";
import aiSocialRouter from "./ai-social";
import usersRouter from "./users";
import productsRouter from "./products";
import posRouter from "./pos";
import emailRouter from "./email";
import { auditMiddleware } from "../middlewares/auditMiddleware.js";

const router: IRouter = Router();

// Global audit middleware — captures before/after on all POST/PATCH/DELETE
router.use(auditMiddleware);

// Auth routes are first (no authMiddleware wrapper here — routes handle it internally)
router.use(healthRouter);
router.use(authRouter);
router.use(adminRouter);
router.use(agencyRouter);
router.use(agencyManagementRouter);
router.use(accountsRouter);
router.use(contactsRouter);
router.use(pipelineRouter);
router.use(inboxRouter);
router.use(flowsRouter);
router.use(integrationsRouter);
router.use(oauthRouter);
router.use(accountIntegrationsRouter);
router.use(calendarRouter);
router.use(reviewsRouter);
router.use(reportsRouter);
router.use(pulseRouter);
router.use(nicheRouter);
router.use(socialRouter);
router.use(emailTemplatesRouter);
router.use(formsRouter);
router.use(mediaRouter);
router.use(hashtagGroupsRouter);
router.use(aiSocialRouter);
router.use(usersRouter);
router.use(productsRouter);
router.use(posRouter);
router.use(emailRouter);

export default router;
