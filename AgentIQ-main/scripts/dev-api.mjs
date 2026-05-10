import { spawnSync } from "node:child_process";
import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env") });

process.env.NODE_ENV = process.env.NODE_ENV ?? "development";
process.env.PORT = process.env.API_PORT ?? process.env.PORT ?? "8080";

function run(args) {
  const r = spawnSync("pnpm", args, {
    cwd: root,
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run(["--filter", "@workspace/api-server", "run", "build"]);
run(["--filter", "@workspace/api-server", "run", "start"]);
