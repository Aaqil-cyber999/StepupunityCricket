// ---------------------------------------------------------------------------
// Database seed - bootstraps the platform's security-critical records:
//   * one SUPER_ADMIN account (credentials from the environment)
//   * the configurable SystemSetting rows (Section 8 defaults)
//
// There is deliberately no fake/demo match data here: every statistic in the
// product must come from real scorecard facts. Use the admin UI/CSV import for
// demo content.
// ---------------------------------------------------------------------------

import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { DEFAULT_SETTINGS } from "@stepup/shared";
import "dotenv/config";

const prisma = new PrismaClient();

const ARGON2_OPTIONS = {
  // argon2id, memory-hard parameters per OWASP guidance.
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

async function seedSuperAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@stepupunity.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "StepUp!Admin2026";
  const name = process.env.SEED_ADMIN_NAME ?? "Platform Owner";

  if (process.env.NODE_ENV === "production" && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be set when seeding a production database.",
    );
  }

  const passwordHash = await hash(password, ARGON2_OPTIONS);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      // Never silently reset an existing password on re-seed.
      name,
      role: "SUPER_ADMIN",
      isActive: true,
    },
    create: {
      email,
      name,
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
      mustChangePassword: true,
    },
  });

  console.log(`✓ SUPER_ADMIN ready: ${user.email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(`  temporary password: ${password} (change on first login)`);
  }
  return user;
}

async function seedSettings(updatedById: string) {
  const entries = Object.entries(DEFAULT_SETTINGS);
  for (const [key, value] of entries) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: {}, // preserve operator changes
      create: { key, value: value as never, updatedById },
    });
  }
  console.log(`✓ ${entries.length} system settings present`);
}

async function main() {
  const admin = await seedSuperAdmin();
  await seedSettings(admin.id);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
