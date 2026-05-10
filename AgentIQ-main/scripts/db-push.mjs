import { spawnSync } from "node:child_process";
import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env") });

const r = spawnSync(
  "pnpm",
  ["--filter", "@workspace/db", "run", "push"],
  { cwd: root, stdio: "inherit", shell: true, env: process.env },
);
process.exit(r.status ?? 1);
