import { Router, type IRouter } from "express";
import { readFileSync } from "fs";
import { join } from "path";
import yaml from "js-yaml";
import { apiReference } from "@scalar/express-api-reference";

const router: IRouter = Router();

// process.cwd() = artifacts/api-server/ when run via pnpm; spec lives two levels up at repo root
const SPEC_PATH = join(process.cwd(), "../../lib/api-spec/openapi.yaml");

// ── GET /openapi.json ─────────────────────────────────────────────────────────
// Reads and converts the YAML spec to JSON on each request — always in sync.
router.get("/openapi.json", (_req, res): void => {
  try {
    const raw = readFileSync(SPEC_PATH, "utf-8");
    const spec = yaml.load(raw);
    res.setHeader("Content-Type", "application/json");
    res.json(spec);
  } catch (err) {
    res.status(500).json({ error: "Failed to load OpenAPI spec", detail: String(err) });
  }
});

// ── GET /docs ─────────────────────────────────────────────────────────────────
// Scalar interactive API reference UI.
router.get(
  "/docs",
  apiReference({
    url: "/api/openapi.json",
    darkMode: true,
    defaultHttpClient: { targetKey: "js", clientKey: "fetch" },
    authentication: {
      preferredSecurityScheme: "bearerAuth",
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          token: "",
        },
      },
    },
    layout: "modern",
    hideModels: false,
  }),
);

export default router;
