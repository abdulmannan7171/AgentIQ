import { Router, type IRouter } from "express";
import multer from "multer";
import { db, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { authMiddleware, requireAuth } from "../middlewares/authMiddleware.js";
import { requireAccountAccess } from "../middlewares/tenancyMiddleware.js";
import { requirePermission } from "../middlewares/permissionMiddleware.js";
import { googleDriveStorage } from "../services/storage/googleDriveStorage.js";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /image\/(jpeg|jpg|png|gif|webp)|video\/(mp4|mov|avi|webm|quicktime)/;
    if (allowed.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only images and videos are allowed"));
  },
});

router.post(
  "/accounts/:accountId/media/upload",
  authMiddleware,
  requireAuth,
  requireAccountAccess,
  requirePermission("social:write", "account"),
  upload.single("file"),
  async (req, res): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    try {
      const accountId = parseInt(String(req.params["accountId"] ?? ""), 10);

      const [account] = await db
        .select({ agencyId: accountsTable.agencyId })
        .from(accountsTable)
        .where(eq(accountsTable.id, accountId));

      const agencyId = account?.agencyId ?? 0;

      const result = await googleDriveStorage.uploadFile({
        fileBuffer: req.file.buffer,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        folderPath: [
          `agency-${agencyId}`,
          `account-${accountId}`,
          "media",
        ],
      });

      res.json({ url: result.url, fileId: result.fileId });
    } catch (err) {
      console.error("[media/upload]", err);
      const message = err instanceof Error ? err.message : "Upload failed";
      res.status(500).json({ error: message });
    }
  },
);

export default router;
