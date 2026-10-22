import { PrismaClient } from "@prisma/client";
import "dotenv/config";

const url = process.env.DATABASE_URL!;

async function inspect(dbName: string) {
  const u = new URL(url);
  u.pathname = `/${dbName}`;
  const prisma = new PrismaClient({ datasourceUrl: u.toString() });
  try {
    const dbs = await prisma.$queryRaw<Array<{ datname: string }>>`
      SELECT datname FROM pg_database
      WHERE datistemplate = false AND datallowconn = true
      ORDER BY datname
    `;
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
    `;
    console.log(`\n[${dbName}] databases: ${dbs.map((d) => d.datname).join(", ")}`);
    console.log(`[${dbName}] public tables (${tables.length}): ${tables.map((t) => t.tablename).join(", ") || "(none)"}`);
  } catch (e) {
    console.log(`\n[${dbName}] ERROR: ${(e as Error).message.split("\n")[0]}`);
  } finally {
    await prisma.$disconnect();
  }
}

await inspect("stepup");
await inspect("postgres");
