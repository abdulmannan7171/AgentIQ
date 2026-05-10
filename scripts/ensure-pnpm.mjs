import { existsSync, unlinkSync } from "node:fs";

for (const f of ["package-lock.json", "yarn.lock"]) {
  try {
    if (existsSync(f)) unlinkSync(f);
  } catch {
    /* ignore */
  }
}

const ua = process.env.npm_config_user_agent ?? "";
if (!ua.includes("pnpm")) {
  console.error(
    "This workspace must be installed with pnpm (npm/yarn are blocked).",
  );
  process.exit(1);
}
