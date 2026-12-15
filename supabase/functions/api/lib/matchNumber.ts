import { asc, inArray } from "drizzle-orm";
import { db, schema } from "./db/client.ts";

export function formatMatchNumber(index: number): string {
  return `M-${String(index + 1).padStart(3, "0")}`;
}

export function buildMatchNumberMap(
  rows: Array<{
    id: string;
    tournamentId: string;
    scheduledAt: Date | string | null;
    createdAt: Date | string;
  }>,
): Map<string, string> {
  const byTournament = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byTournament.get(row.tournamentId);
    if (list) list.push(row);
    else byTournament.set(row.tournamentId, [row]);
  }

  const map = new Map<string, string>();
  for (const list of byTournament.values()) {
    list.sort((a, b) => {
      const aSched = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0;
      const bSched = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0;
      if (aSched !== bSched) return aSched - bSched;
      const aCreated = new Date(a.createdAt).getTime();
      const bCreated = new Date(b.createdAt).getTime();
      if (aCreated !== bCreated) return aCreated - bCreated;
      return a.id.localeCompare(b.id);
    });
    list.forEach((row, index) => {
      map.set(row.id, formatMatchNumber(index));
    });
  }
  return map;
}

export async function loadMatchNumberMap(
  tournamentIds?: string[],
): Promise<Map<string, string>> {
  const uniqueIds = tournamentIds
    ? [...new Set(tournamentIds.filter(Boolean))]
    : undefined;
  if (uniqueIds && uniqueIds.length === 0) return new Map();

  const rows = await db
    .select({
      id: schema.matches.id,
      tournamentId: schema.matches.tournamentId,
      scheduledAt: schema.matches.scheduledAt,
      createdAt: schema.matches.createdAt,
    })
    .from(schema.matches)
    .where(
      uniqueIds ? inArray(schema.matches.tournamentId, uniqueIds) : undefined,
    )
    .orderBy(asc(schema.matches.scheduledAt), asc(schema.matches.createdAt));

  return buildMatchNumberMap(rows);
}
