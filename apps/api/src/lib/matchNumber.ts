import { prisma } from "./prisma.js";

export function formatMatchNumber(index: number): string {
  return `M-${String(index + 1).padStart(3, "0")}`;
}

export function buildMatchNumberMap(
  rows: Array<{
    id: string;
    tournamentId: string;
    scheduledAt: Date | null;
    createdAt: Date;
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
      const aSched = a.scheduledAt ? a.scheduledAt.getTime() : 0;
      const bSched = b.scheduledAt ? b.scheduledAt.getTime() : 0;
      if (aSched !== bSched) return aSched - bSched;
      const aCreated = a.createdAt.getTime();
      const bCreated = b.createdAt.getTime();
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

  const rows = await prisma.match.findMany({
    where: uniqueIds ? { tournamentId: { in: uniqueIds } } : undefined,
    select: {
      id: true,
      tournamentId: true,
      scheduledAt: true,
      createdAt: true,
    },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
  });

  return buildMatchNumberMap(rows);
}
