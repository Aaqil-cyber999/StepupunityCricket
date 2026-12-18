import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { DismissalType, PlayerCareerStats, SystemSettings } from "@stepup/shared";
import { computeCareer } from "@stepup/shared";
import { db, schema } from "./db/client.ts";
import { loadSystemSettings, parseOversToBalls } from "./standings.ts";

interface DraftBattingEntry {
  name?: unknown;
  dismissal?: unknown;
  runs?: unknown;
  balls?: unknown;
  fours?: unknown;
  sixes?: unknown;
  bowler?: unknown;
  fielder?: unknown;
}

interface DraftBowlingEntry {
  name?: unknown;
  overs?: unknown;
  maidens?: unknown;
  runs?: unknown;
  wickets?: unknown;
}

interface DraftInnings {
  team?: unknown;
  runs?: unknown;
  wickets?: unknown;
  overs?: unknown;
  batting?: DraftBattingEntry[];
  bowling?: DraftBowlingEntry[];
}

interface DraftScorecard {
  innings?: DraftInnings[];
  playerOfMatch?: unknown;
  tossWinner?: unknown;
  tossDecision?: unknown;
}

function mapDismissal(raw: unknown): DismissalType {
  const value = typeof raw === "string" ? raw.trim().toUpperCase() : "NOT_OUT";
  if (value === "RETIRED") return "RETIRED_HURT";
  const allowed: DismissalType[] = [
    "NOT_OUT",
    "BOWLED",
    "CAUGHT",
    "LBW",
    "RUN_OUT",
    "STUMPED",
    "HIT_WICKET",
    "RETIRED_HURT",
    "RETIRED_OUT",
    "OBSTRUCTING",
    "TIMED_OUT",
    "DID_NOT_BAT",
  ];
  return (allowed as string[]).includes(value) ? (value as DismissalType) : "NOT_OUT";
}

function needsBowler(kind: DismissalType): boolean {
  return ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(kind);
}

function needsFielder(kind: DismissalType): boolean {
  return ["CAUGHT", "RUN_OUT", "STUMPED"].includes(kind);
}

function toInt(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;
}

function cleanName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function nameKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isPlaceholderName(value: string): boolean {
  const key = nameKey(value);
  return !key || key === "unnamed" || key === "unknown" || key === "unknown player";
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.split(" ").filter(Boolean);
  if (parts.length === 0) return { firstName: "Unknown", lastName: "Player" };
  if (parts.length === 1) return { firstName: parts[0]!, lastName: "" };
  return { firstName: parts[0]!, lastName: parts.slice(1).join(" ") };
}

type RoleHint = "BATTER" | "BOWLER" | "ALL_ROUNDER";

interface ResolvedPlayer {
  id: string;
  name: string;
}

interface NameResolver {
  resolve: (name: string, teamId: string, hint: RoleHint) => Promise<ResolvedPlayer | null>;
  lookup: (name: string, preferredTeamIds?: string[]) => ResolvedPlayer | null;
  teamForPlayer: Map<string, string>;
  playerNames: Map<string, string>;
}

type TxClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function buildNameResolver(
  tx: TxClient,
  tournamentId: string,
): Promise<NameResolver> {
  const [memberships, playerRows] = await Promise.all([
    tx
      .select({
        teamId: schema.teamMemberships.teamId,
        playerId: schema.teamMemberships.playerId,
      })
      .from(schema.teamMemberships)
      .where(
        and(
          eq(schema.teamMemberships.tournamentId, tournamentId),
          isNull(schema.teamMemberships.leftAt),
        ),
      ),
    tx
      .select({
        id: schema.players.id,
        firstName: schema.players.firstName,
        lastName: schema.players.lastName,
        displayName: schema.players.displayName,
      })
      .from(schema.players)
      .where(isNull(schema.players.mergedIntoId)),
  ]);

  const byName = new Map<string, string>();
  const byTeamAndName = new Map<string, string>();
  const playerNames = new Map<string, string>();
  const playerKeys = new Map<string, string[]>();
  const teamForActivePlayer = new Map<string, string>();

  for (const player of playerRows) {
    const display = player.displayName?.trim() || "";
    const legal = [player.firstName, player.lastName].filter(Boolean).join(" ").trim();
    const name = display || legal;
    if (!name) continue;
    playerNames.set(player.id, name);
    const keys: string[] = [];
    const displayKey = nameKey(display);
    if (displayKey) {
      keys.push(displayKey);
      if (!byName.has(displayKey)) byName.set(displayKey, player.id);
    }
    const legalKey = nameKey(legal);
    if (legalKey && legalKey !== displayKey) {
      keys.push(legalKey);
    }
    playerKeys.set(player.id, keys);
  }
  for (const player of playerRows) {
    const legal = [player.firstName, player.lastName].filter(Boolean).join(" ").trim();
    const key = nameKey(legal);
    if (key && !byName.has(key)) byName.set(key, player.id);
  }

  const teamForPlayer = new Map<string, string>();
  for (const membership of memberships) {
    teamForActivePlayer.set(membership.playerId, membership.teamId);
    if (!teamForPlayer.has(membership.playerId)) {
      teamForPlayer.set(membership.playerId, membership.teamId);
    }
    for (const key of playerKeys.get(membership.playerId) ?? []) {
      const scoped = `${membership.teamId}:${key}`;
      if (!byTeamAndName.has(scoped)) byTeamAndName.set(scoped, membership.playerId);
    }
  }

  return {
    teamForPlayer,
    playerNames,
    lookup(name, preferredTeamIds) {
      const key = nameKey(cleanName(name));
      if (!key) return null;
      if (preferredTeamIds) {
        for (const tid of preferredTeamIds) {
          const scopedId = byTeamAndName.get(`${tid}:${key}`);
          if (scopedId) {
            return { id: scopedId, name: playerNames.get(scopedId) ?? cleanName(name) };
          }
        }
      }
      const playerId = byName.get(key);
      if (!playerId) return null;
      return { id: playerId, name: playerNames.get(playerId) ?? cleanName(name) };
    },
    async resolve(name, teamId, hint) {
      const clean = cleanName(name);
      const key = nameKey(clean);
      if (!key || isPlaceholderName(clean)) return null;

      let playerId = byTeamAndName.get(`${teamId}:${key}`);
      if (!playerId) {
        const candidateId = byName.get(key);
        if (candidateId && teamForActivePlayer.get(candidateId) === undefined) {
          playerId = candidateId;
        }
      }
      if (!playerId) {
        const { firstName, lastName } = splitName(clean);
        const now = new Date();
        const [created] = await tx
          .insert(schema.players)
          .values({
            id: crypto.randomUUID(),
            firstName,
            lastName,
            displayName: clean,
            playingRole: hint,
            battingStyle: "RIGHT_HAND",
            bowlingStyle: hint === "BATTER" ? "NONE" : "RIGHT_ARM_MEDIUM",
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: schema.players.id });
        playerId = created!.id;
        if (!byName.has(key)) byName.set(key, playerId);
        byTeamAndName.set(`${teamId}:${key}`, playerId);
        playerNames.set(playerId, clean);
        await tx.insert(schema.teamMemberships).values({
          id: crypto.randomUUID(),
          teamId,
          tournamentId,
          playerId,
        });
        teamForActivePlayer.set(playerId, teamId);
        teamForPlayer.set(playerId, teamId);
        return { id: playerId, name: clean };
      }

      const display = playerNames.get(playerId) ?? clean;
      const activeTeam = teamForActivePlayer.get(playerId);
      if (activeTeam === undefined) {
        await tx
          .insert(schema.teamMemberships)
          .values({
            id: crypto.randomUUID(),
            teamId,
            tournamentId,
            playerId,
          })
          .onConflictDoUpdate({
            target: [schema.teamMemberships.teamId, schema.teamMemberships.playerId],
            set: { leftAt: null },
          });
        teamForActivePlayer.set(playerId, teamId);
        byTeamAndName.set(`${teamId}:${key}`, playerId);
      }
      if (!teamForPlayer.has(playerId)) teamForPlayer.set(playerId, teamId);
      return { id: playerId, name: display };
    },
  };
}

function matchTeamId(
  index: number,
  teamName: string,
  teamA: { id: string; name: string },
  teamB: { id: string; name: string },
): string {
  const key = nameKey(teamName);
  if (key && key === nameKey(teamA.name)) return teamA.id;
  if (key && key === nameKey(teamB.name)) return teamB.id;
  return index === 0 ? teamA.id : teamB.id;
}

async function persistScorecard(
  matchId: string,
  rawDraft: unknown,
  { finalize, userId }: { finalize: boolean; userId?: string | null },
): Promise<string[]> {
  const draft =
    rawDraft && typeof rawDraft === "object" ? (rawDraft as DraftScorecard) : {};
  const inningsInput = Array.isArray(draft.innings) ? draft.innings.slice(0, 2) : [];

  const match = await db.query.matches.findFirst({
    where: eq(schema.matches.id, matchId),
    with: {
      team_teamAId: { columns: { id: true, name: true } },
      team_teamBId: { columns: { id: true, name: true } },
    },
  });
  if (!match) throw new Error(`Match ${matchId} not found`);

  if (
    !finalize &&
    ["COMPLETED", "NO_RESULT", "ABANDONED", "CANCELLED"].includes(match.status)
  ) {
    return [];
  }

  const teamA = match.team_teamAId;
  const teamB = match.team_teamBId;

  const affectedPlayerIds = await db.transaction(async (tx) => {
    const resolver = await buildNameResolver(tx, match.tournamentId);
    const touched = new Set<string>();

    const hints = new Map<string, Set<RoleHint>>();
    const addHint = (name: string, hint: RoleHint) => {
      const key = nameKey(name);
      if (!key || isPlaceholderName(name)) return;
      const set = hints.get(key) ?? new Set<RoleHint>();
      set.add(hint);
      hints.set(key, set);
    };
    const hintFor = (name: string): RoleHint => {
      const set = hints.get(nameKey(name));
      if (set?.has("BATTER") && set?.has("BOWLER")) return "ALL_ROUNDER";
      if (set?.has("BOWLER")) return "BOWLER";
      return "BATTER";
    };

    for (const inn of inningsInput) {
      for (const entry of inn.batting ?? []) {
        const name = cleanName(entry.name);
        if (name) addHint(name, "BATTER");
      }
      for (const entry of inn.bowling ?? []) {
        const name = cleanName(entry.name);
        if (name) addHint(name, "BOWLER");
      }
      for (const entry of inn.batting ?? []) {
        const bowler = cleanName(entry.bowler);
        if (bowler) addHint(bowler, "BOWLER");
        const fielder = cleanName(entry.fielder);
        if (fielder) addHint(fielder, "BOWLER");
      }
    }

    const [previousSelections, previousBatting, previousBowling] = await Promise.all([
      tx
        .select({ playerId: schema.matchPlayers.playerId })
        .from(schema.matchPlayers)
        .where(eq(schema.matchPlayers.matchId, matchId)),
      tx
        .select({
          playerId: schema.battingEntries.playerId,
          fielderId: schema.battingEntries.fielderId,
          secondFielderId: schema.battingEntries.secondFielderId,
        })
        .from(schema.battingEntries)
        .where(eq(schema.battingEntries.matchId, matchId)),
      tx
        .select({ playerId: schema.bowlingEntries.playerId })
        .from(schema.bowlingEntries)
        .where(eq(schema.bowlingEntries.matchId, matchId)),
    ]);

    for (const row of previousSelections) touched.add(row.playerId);
    for (const row of previousBatting) {
      touched.add(row.playerId);
      if (row.fielderId) touched.add(row.fielderId);
      if (row.secondFielderId) touched.add(row.secondFielderId);
    }
    for (const row of previousBowling) touched.add(row.playerId);

    await tx.delete(schema.battingEntries).where(eq(schema.battingEntries.matchId, matchId));
    await tx.delete(schema.bowlingEntries).where(eq(schema.bowlingEntries.matchId, matchId));
    await tx.delete(schema.innings).where(eq(schema.innings.matchId, matchId));
    await tx.delete(schema.matchPlayers).where(eq(schema.matchPlayers.matchId, matchId));

    const now = new Date();

    for (const [index, inn] of inningsInput.entries()) {
      const battingTeamId = matchTeamId(index, cleanName(inn.team), teamA, teamB);
      const bowlingTeamId = battingTeamId === teamA.id ? teamB.id : teamA.id;
      const previousRuns = index === 0 ? 0 : toInt(inningsInput[0]?.runs);

      const [createdInnings] = await tx
        .insert(schema.innings)
        .values({
          id: crypto.randomUUID(),
          matchId,
          inningsNumber: index + 1,
          battingTeamId,
          bowlingTeamId,
          mode: "FULL",
          runs: toInt(inn.runs),
          wickets: toInt(inn.wickets),
          legalBalls: parseOversToBalls(inn.overs),
          targetRuns: index === 1 ? previousRuns + 1 : null,
          ballsUnknown: false,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: schema.innings.id });

      const battingRows = (inn.batting ?? []).filter(
        (entry) => cleanName(entry.name).length > 0,
      );

      for (const [position, entry] of battingRows.entries()) {
        const name = cleanName(entry.name);
        const batter = await resolver.resolve(name, battingTeamId, hintFor(name));
        if (!batter) continue;
        touched.add(batter.id);

        const dismissal = mapDismissal(entry.dismissal);
        const bowlerName = cleanName(entry.bowler);
        const fielderName = cleanName(entry.fielder);

        const bowler =
          needsBowler(dismissal) && bowlerName
            ? await resolver.resolve(bowlerName, bowlingTeamId, hintFor(bowlerName))
            : null;
        const fielder =
          needsFielder(dismissal) && fielderName
            ? await resolver.resolve(fielderName, bowlingTeamId, hintFor(fielderName))
            : null;

        if (bowler) touched.add(bowler.id);
        if (fielder) touched.add(fielder.id);

        await tx.insert(schema.battingEntries).values({
          id: crypto.randomUUID(),
          matchId,
          inningsId: createdInnings!.id,
          teamId: battingTeamId,
          playerId: batter.id,
          battingPosition: position + 1,
          runs: toInt(entry.runs),
          balls: toInt(entry.balls),
          fours: toInt(entry.fours),
          sixes: toInt(entry.sixes),
          dismissalType: dismissal,
          bowlerId: bowler?.id ?? null,
          fielderId: fielder?.id ?? null,
        });

        const existingSelection = resolver.teamForPlayer.get(batter.id);
        const matchPlayerInsert = tx.insert(schema.matchPlayers).values({
          id: crypto.randomUUID(),
          matchId,
          teamId: battingTeamId,
          playerId: batter.id,
          battingOrder: position + 1,
        });
        if (existingSelection === battingTeamId) {
          await matchPlayerInsert.onConflictDoUpdate({
            target: [schema.matchPlayers.matchId, schema.matchPlayers.playerId],
            set: { battingOrder: position + 1 },
          });
        } else {
          await matchPlayerInsert.onConflictDoNothing({
            target: [schema.matchPlayers.matchId, schema.matchPlayers.playerId],
          });
        }
        resolver.teamForPlayer.set(batter.id, battingTeamId);
      }

      for (const entry of inn.bowling ?? []) {
        const name = cleanName(entry.name);
        if (!name) continue;
        const bowler = await resolver.resolve(name, bowlingTeamId, hintFor(name));
        if (!bowler) continue;
        touched.add(bowler.id);

        await tx.insert(schema.bowlingEntries).values({
          id: crypto.randomUUID(),
          matchId,
          inningsId: createdInnings!.id,
          teamId: bowlingTeamId,
          playerId: bowler.id,
          legalBalls: parseOversToBalls(entry.overs),
          maidens: toInt(entry.maidens),
          runsConceded: toInt(entry.runs),
          wickets: toInt(entry.wickets),
        });

        await tx
          .insert(schema.matchPlayers)
          .values({
            id: crypto.randomUUID(),
            matchId,
            teamId: bowlingTeamId,
            playerId: bowler.id,
          })
          .onConflictDoNothing({
            target: [schema.matchPlayers.matchId, schema.matchPlayers.playerId],
          });
        if (!resolver.teamForPlayer.has(bowler.id)) {
          resolver.teamForPlayer.set(bowler.id, bowlingTeamId);
        }
      }
    }

    const pomName = cleanName(draft.playerOfMatch);
    let playerOfMatchId: string | null = null;
    if (pomName) {
      const resolved = resolver.lookup(pomName, [match.teamAId, match.teamBId]);
      if (resolved) {
        playerOfMatchId = resolved.id;
        touched.add(resolved.id);
      }
    }

    const tossName = cleanName(draft.tossWinner);
    const tossWonByTeamId = tossName
      ? matchTeamId(0, tossName, teamA, teamB)
      : undefined;
    const tossDecision =
      draft.tossDecision === "BAT" || draft.tossDecision === "BOWL"
        ? draft.tossDecision
        : undefined;

    await tx
      .update(schema.matches)
      .set(
        finalize
          ? {
              status: "COMPLETED",
              finalizedAt: now,
              finalizedById: userId ?? null,
              correctedAt: match.status === "COMPLETED" ? now : undefined,
              correctedById: match.status === "COMPLETED" ? userId ?? null : undefined,
              scorecardVersion: sql`${schema.matches.scorecardVersion} + 1`,
              dataCompleteness: "FULL",
              playerOfMatchId,
              tossWonByTeamId,
              tossDecision,
              updatedAt: now,
            }
          : {
              dataCompleteness: "PARTIAL",
              tossWonByTeamId,
              tossDecision,
              updatedAt: now,
            },
      )
      .where(eq(schema.matches.id, matchId));

    return [...touched];
  });

  await recomputePlayerStats(affectedPlayerIds);
  return affectedPlayerIds;
}

export async function applyScorecard(
  matchId: string,
  rawDraft: unknown,
  userId?: string | null,
): Promise<{ playerIds: string[] }> {
  const playerIds = await persistScorecard(matchId, rawDraft, { finalize: true, userId });
  return { playerIds };
}

export async function applyLiveScorecard(
  matchId: string,
  rawDraft: unknown,
): Promise<{ playerIds: string[] }> {
  const playerIds = await persistScorecard(matchId, rawDraft, { finalize: false });
  return { playerIds };
}

export async function clearScorecardFacts(matchId: string): Promise<void> {
  const previousPlayerIds = await db.transaction(async (tx) => {
    const [selections, batting, bowling] = await Promise.all([
      tx
        .select({ playerId: schema.matchPlayers.playerId })
        .from(schema.matchPlayers)
        .where(eq(schema.matchPlayers.matchId, matchId)),
      tx
        .select({
          playerId: schema.battingEntries.playerId,
          fielderId: schema.battingEntries.fielderId,
          secondFielderId: schema.battingEntries.secondFielderId,
        })
        .from(schema.battingEntries)
        .where(eq(schema.battingEntries.matchId, matchId)),
      tx
        .select({ playerId: schema.bowlingEntries.playerId })
        .from(schema.bowlingEntries)
        .where(eq(schema.bowlingEntries.matchId, matchId)),
    ]);

    const ids = new Set<string>();
    for (const row of selections) ids.add(row.playerId);
    for (const row of batting) {
      ids.add(row.playerId);
      if (row.fielderId) ids.add(row.fielderId);
      if (row.secondFielderId) ids.add(row.secondFielderId);
    }
    for (const row of bowling) ids.add(row.playerId);

    await tx.delete(schema.battingEntries).where(eq(schema.battingEntries.matchId, matchId));
    await tx.delete(schema.bowlingEntries).where(eq(schema.bowlingEntries.matchId, matchId));
    await tx.delete(schema.innings).where(eq(schema.innings.matchId, matchId));
    await tx.delete(schema.matchPlayers).where(eq(schema.matchPlayers.matchId, matchId));
    await tx
      .update(schema.matches)
      .set({
        dataCompleteness: "PARTIAL",
        playerOfMatchId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.matches.id, matchId));

    return [...ids];
  });

  await recomputePlayerStats(previousPlayerIds);
}

interface MatchFacts {
  matchId: string;
  teamId: string;
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "ABANDONED" | "CANCELLED" | "NO_RESULT";
  resultType: "WIN" | "TIE" | "NO_RESULT" | "ABANDONED" | "FORFEIT" | "SUPER_OVER" | null;
  winnerTeamId: string | null;
  dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
  legalBallsBowled: number;
  playerOfMatch: boolean;
}

export async function recomputePlayerStats(
  playerIds: string[],
  settings?: SystemSettings,
): Promise<void> {
  const unique = [...new Set(playerIds.filter(Boolean))];
  if (unique.length === 0) return;
  const cfg = settings ?? (await loadSystemSettings());

  function groupByPlayer<T extends { playerId: string }>(rows: T[]): Map<string, T[]> {
    const grouped = new Map<string, T[]>();
    for (const row of rows) {
      const list = grouped.get(row.playerId);
      if (list) list.push(row);
      else grouped.set(row.playerId, [row]);
    }
    return grouped;
  }

  const [selections, batting, bowling, fielding] = await Promise.all([
    db.query.matchPlayers.findMany({
      where: inArray(schema.matchPlayers.playerId, unique),
      columns: { playerId: true, matchId: true, teamId: true },
      with: {
        match: {
          columns: {
            status: true,
            resultType: true,
            winnerTeamId: true,
            dataCompleteness: true,
            playerOfMatchId: true,
          },
          with: {
            innings: { columns: { legalBalls: true } },
          },
        },
      },
    }),
    db
      .select({
        playerId: schema.battingEntries.playerId,
        matchId: schema.battingEntries.matchId,
        runs: schema.battingEntries.runs,
        balls: schema.battingEntries.balls,
        fours: schema.battingEntries.fours,
        sixes: schema.battingEntries.sixes,
        dismissalType: schema.battingEntries.dismissalType,
      })
      .from(schema.battingEntries)
      .where(inArray(schema.battingEntries.playerId, unique)),
    db
      .select({
        playerId: schema.bowlingEntries.playerId,
        matchId: schema.bowlingEntries.matchId,
        legalBalls: schema.bowlingEntries.legalBalls,
        maidens: schema.bowlingEntries.maidens,
        runsConceded: schema.bowlingEntries.runsConceded,
        wickets: schema.bowlingEntries.wickets,
      })
      .from(schema.bowlingEntries)
      .where(inArray(schema.bowlingEntries.playerId, unique)),
    db
      .select({
        matchId: schema.battingEntries.matchId,
        playerId: schema.battingEntries.playerId,
        dismissalType: schema.battingEntries.dismissalType,
        fielderId: schema.battingEntries.fielderId,
        secondFielderId: schema.battingEntries.secondFielderId,
      })
      .from(schema.battingEntries)
      .where(
        or(
          inArray(schema.battingEntries.fielderId, unique),
          inArray(schema.battingEntries.secondFielderId, unique),
        ),
      ),
  ]);

  const selectionsByPlayer = groupByPlayer(selections);
  const battingByPlayer = groupByPlayer(batting);
  const bowlingByPlayer = groupByPlayer(bowling);
  const fieldingByPlayer = new Map<string, typeof fielding>();
  for (const row of fielding) {
    for (const id of new Set(
      [row.fielderId, row.secondFielderId].filter((value): value is string => Boolean(value)),
    )) {
      const list = fieldingByPlayer.get(id);
      if (list) list.push(row);
      else fieldingByPlayer.set(id, [row]);
    }
  }

  const now = new Date();
  const rows = unique.map((playerId) => {
    const playerSelections = selectionsByPlayer.get(playerId) ?? [];
    const playerBatting = battingByPlayer.get(playerId) ?? [];
    const playerBowling = bowlingByPlayer.get(playerId) ?? [];
    const playerFielding = fieldingByPlayer.get(playerId) ?? [];

    const matches: MatchFacts[] = playerSelections.map((selection) => ({
      matchId: selection.matchId,
      teamId: selection.teamId,
      status: selection.match.status,
      resultType: selection.match.resultType,
      winnerTeamId: selection.match.winnerTeamId,
      dataCompleteness: selection.match.dataCompleteness,
      legalBallsBowled: selection.match.innings.reduce(
        (total, inn) => total + inn.legalBalls,
        0,
      ),
      playerOfMatch: selection.match.playerOfMatchId === playerId,
    }));

    const stats: PlayerCareerStats = computeCareer(
      {
        playerId,
        matches,
        batting: playerBatting.map((entry) => ({
          matchId: entry.matchId,
          runs: entry.runs,
          balls: entry.balls,
          fours: entry.fours,
          sixes: entry.sixes,
          dismissalType: entry.dismissalType,
        })),
        bowling: playerBowling.map((entry) => ({
          matchId: entry.matchId,
          legalBalls: entry.legalBalls,
          maidens: entry.maidens,
          runsConceded: entry.runsConceded,
          wickets: entry.wickets,
        })),
        dismissals: playerFielding.map((entry) => ({
          matchId: entry.matchId,
          playerId: entry.playerId,
          dismissalType: entry.dismissalType,
          fielderId: entry.fielderId,
          secondFielderId: entry.secondFielderId,
        })),
      },
      cfg,
    );

    return {
      playerId,
      matchesPlayed: stats.matchesPlayed,
      wins: stats.wins,
      playerOfMatchCount: stats.playerOfMatchCount,
      battingInnings: stats.batting.inningsBatted,
      runs: stats.batting.runs,
      ballsFaced: stats.batting.balls,
      notOuts: stats.batting.notOuts,
      fours: stats.batting.fours,
      sixes: stats.batting.sixes,
      highScore: stats.batting.highScore,
      highScoreNotOut: stats.batting.highScoreNotOut,
      fifties: stats.batting.fifties,
      hundreds: stats.batting.hundreds,
      bowlingInnings: stats.bowling.inningsBowled,
      bowlingBalls: stats.bowling.balls,
      maidens: stats.bowling.maidens,
      runsConceded: stats.bowling.runsConceded,
      wickets: stats.bowling.wickets,
      bestWickets: stats.bowling.best?.wickets ?? 0,
      bestRunsConceded: stats.bowling.best?.runsConceded ?? 0,
      catches: stats.fielding.catches,
      stumpings: stats.fielding.stumpings,
      runOutsDirect: stats.fielding.runOutsDirect,
      runOutsAssisted: stats.fielding.runOutsAssisted,
      computedAt: now,
    };
  });

  await db.transaction(async (tx) => {
    for (const data of rows) {
      await tx
        .insert(schema.playerStatCache)
        .values(data)
        .onConflictDoUpdate({
          target: schema.playerStatCache.playerId,
          set: data,
        });
    }
  });
}

export async function recomputeMatchStats(matchId: string): Promise<void> {
  const [selections, batting, bowling, fielding] = await Promise.all([
    db
      .select({ playerId: schema.matchPlayers.playerId })
      .from(schema.matchPlayers)
      .where(eq(schema.matchPlayers.matchId, matchId)),
    db
      .select({ playerId: schema.battingEntries.playerId })
      .from(schema.battingEntries)
      .where(eq(schema.battingEntries.matchId, matchId)),
    db
      .select({ playerId: schema.bowlingEntries.playerId })
      .from(schema.bowlingEntries)
      .where(eq(schema.bowlingEntries.matchId, matchId)),
    db
      .select({
        fielderId: schema.battingEntries.fielderId,
        secondFielderId: schema.battingEntries.secondFielderId,
      })
      .from(schema.battingEntries)
      .where(
        and(
          eq(schema.battingEntries.matchId, matchId),
          or(
            isNotNull(schema.battingEntries.fielderId),
            isNotNull(schema.battingEntries.secondFielderId),
          ),
        ),
      ),
  ]);

  const ids = [
    ...selections.map((row) => row.playerId),
    ...batting.map((row) => row.playerId),
    ...bowling.map((row) => row.playerId),
    ...fielding.flatMap((row) => [row.fielderId, row.secondFielderId]),
  ].filter((id): id is string => Boolean(id));

  await recomputePlayerStats(ids);
}

export async function rebuildAllPlayerStats(): Promise<number> {
  const settings = await loadSystemSettings();
  const playerRows = await db
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(isNull(schema.players.mergedIntoId));
  await recomputePlayerStats(
    playerRows.map((player) => player.id),
    settings,
  );
  return playerRows.length;
}
