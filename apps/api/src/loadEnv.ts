import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

// The API, its seed script and its maintenance scripts all run from different
// working directories (repo root, apps/api, apps/api/prisma). Resolve the
// repository-level .env from the module location so it is always found, while
// still letting a closer .env win. dotenv never overrides variables that are
// already set, so values from the shell keep priority.
const repositoryEnv = fileURLToPath(new URL("../../../.env", import.meta.url));

const candidates = [
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "../../.env"),
  resolve(process.cwd(), "../.env"),
  repositoryEnv,
];

for (const candidate of new Set(candidates)) {
  if (existsSync(candidate)) {
    loadEnv({ path: candidate });
    break;
  }
}
