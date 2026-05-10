import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(dir, "../../../.env") });

if (!process.env.PORT) {
  process.env.PORT = process.env.API_PORT ?? "8080";
}
