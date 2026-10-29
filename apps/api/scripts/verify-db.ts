// ---------------------------------------------------------------------------
// Database security verification (run: npm run db:verify -w @stepup/api)
//
// Checks the deployed database is what the migrations promise:
//   * every public table has RLS enabled
//   * anon/authenticated have no table privileges
//   * CHECK constraints and the extra unique indexes exist
//   * audit_logs / match_revisions reject UPDATE and DELETE
//   * a SUPER_ADMIN exists and its hash is argon2id
//   * system settings are present
// Exits non-zero on any failure.
// ---------------------------------------------------------------------------

import { PrismaClient } from "@prisma/client";
import "../src/loadEnv.js";

const prisma = new PrismaClient();
const failures: string[] = [];

function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(name);
}

async function main() {
  // 1. Tables + RLS ---------------------------------------------------------
  const tables = await prisma.$queryRaw<
    Array<{ tablename: string; rowsecurity: boolean }>
  >`
    SELECT t.tablename, c.relrowsecurity AS rowsecurity
    FROM pg_tables t
    JOIN pg_class c ON c.relname = t.tablename AND c.relnamespace = 'public'::regnamespace
    WHERE t.schemaname = 'public'
    ORDER BY t.tablename
  `;
  const expectedTables = [
    "audit_logs",
    "awards",
    "batting_entries",
    "bowling_entries",
    "group_teams",
    "innings",
    "match_players",
    "match_revisions",
    "matches",
    "player_registrations",
    "player_stat_cache",
    "players",
    "system_settings",
    "team_memberships",
    "teams",
    "tournament_groups",
    "tournaments",
    "users",
  ];
  const names = tables.map((t) => t.tablename);
  check("all expected tables exist", expectedTables.every((t) => names.includes(t)), `${names.length} tables`);
  const withoutRls = tables.filter((t) => !t.rowsecurity).map((t) => t.tablename);
  check("row level security enabled on every table", withoutRls.length === 0, withoutRls.join(", ") || "all");

  // 2. Client roles have no access -----------------------------------------
  const grants = await prisma.$queryRaw<Array<{ grantee: string; n: bigint }>>`
    SELECT grantee, count(*)::bigint AS n
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
    GROUP BY grantee
  `;
  check("anon/authenticated hold no table privileges", grants.length === 0,
    grants.map((g) => `${g.grantee}:${g.n}`).join(", ") || "none");

  const schemaUsage = await prisma.$queryRaw<Array<{ grantee: string; readable: bigint; total: bigint }>>`
    SELECT r.rolname AS grantee,
           count(*) FILTER (WHERE has_table_privilege(r.rolname, format('public.%I', t.tablename), 'SELECT'))::bigint AS readable,
           count(*)::bigint AS total
    FROM pg_roles r
    CROSS JOIN pg_tables t
    WHERE r.rolname IN ('anon', 'authenticated') AND t.schemaname = 'public'
    GROUP BY r.rolname
  `;
  check(
    "anon/authenticated cannot read any table",
    schemaUsage.every((s) => Number(s.readable) === 0),
    schemaUsage.map((s) => `${s.grantee}:${s.readable}/${s.total}`).join(", ") || "roles not present",
  );

  // 3. CHECK constraints + indexes -----------------------------------------
  const checkConstraints = await prisma.$queryRaw<Array<{ n: bigint }>>`
    SELECT count(*)::bigint AS n FROM pg_constraint
    WHERE contype = 'c' AND connamespace = 'public'::regnamespace
  `;
  check("CHECK constraints deployed", Number(checkConstraints[0].n) >= 30, `${checkConstraints[0].n} constraints`);

  const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN ('team_memberships_one_active_squad', 'users_email_lower_key')
  `;
  check("partial unique indexes deployed", indexes.length === 2, indexes.map((i) => i.indexname).join(", "));

  // 4. Append-only audit trail ---------------------------------------------
  let updateBlocked = false;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          action: "SECURITY_VERIFY",
          entityType: "security",
          entityId: "verification",
          reason: "append-only probe (rolled back)",
        },
      });
      await tx.auditLog.updateMany({
        where: { action: "SECURITY_VERIFY" },
        data: { reason: "tampered" },
      });
    });
  } catch {
    updateBlocked = true; // transaction rolled back by the trigger
  }
  check("audit_logs rejects UPDATE", updateBlocked);

  let deleteBlocked = false;
  try {
    await prisma.$transaction(async (tx) => {
      const row = await tx.auditLog.create({
        data: {
          action: "SECURITY_VERIFY",
          entityType: "security",
          entityId: "verification",
          reason: "append-only probe (rolled back)",
        },
      });
      await tx.auditLog.delete({ where: { id: row.id } });
    });
  } catch {
    deleteBlocked = true;
  }
  check("audit_logs rejects DELETE", deleteBlocked);

  // 5. Domain constraint probe ---------------------------------------------
  let badTournamentBlocked = false;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.tournament.create({
        data: {
          name: "Invalid tournament probe",
          slug: `invalid-probe-${Date.now()}`,
          startDate: new Date(),
          venue: "nowhere",
          oversPerInnings: 0, // violates tournaments_overs_range
        },
      });
    });
  } catch {
    badTournamentBlocked = true;
  }
  check("CHECK constraint rejects oversPerInnings = 0", badTournamentBlocked);

  // 6. Seed state -----------------------------------------------------------
  const admins = await prisma.user.findMany({
    where: { role: "SUPER_ADMIN", isActive: true },
    select: { email: true, passwordHash: true },
  });
  check("an active SUPER_ADMIN exists", admins.length >= 1, admins.map((a) => a.email).join(", "));
  check(
    "password hashes use argon2id",
    admins.every((a) => a.passwordHash.startsWith("$argon2id$")),
  );

  const settingCount = await prisma.systemSetting.count();
  check("system settings seeded", settingCount > 0, `${settingCount} settings`);

  console.log("");
  if (failures.length > 0) {
    console.error(`✗ ${failures.length} security check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log("✓ all security checks passed");
  }
}

main()
  .catch((error) => {
    console.error("Verification failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
