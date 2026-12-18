import { Prisma } from "@prisma/client";
import type { DismissalType, PlayerCareerStats, SystemSettings } from "@stepup/shared";
import { computeCareer } from "@stepup/shared";
import { prisma } from "./prisma.js";
import { loadSystemSettings, parseOversToBalls } from "./standings.js";

// ---------------------------------------------------------------------------
// Scorecard -> fact tables -> PlayerStatCache.
//
// The admin scoring wizard posts a name-based scorecard (people type names, not
// database ids). This module is the single "god API" path that turns that
// payload into the normalised fact rows (Innings, MatchPlayer, BattingEntry,
// BowlingEntry), auto-provisioning players/squad memberships for names it has
// never seen, and then rebuilding the derived PlayerStatCache so every public
// page moves as soon as a scorecard is finalised.
// ---------------------------------------------------------------------------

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

/** The wizard stores "RETIRED"; the database distinguishes hurt/out. */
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

/** Dismissals where the scorecard records the bowler who took the wicket. */
function needsBowler(kind: DismissalType): boolean {
  return ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(kind);
}

/** Dismissals where a fielder (or keeper) is recorded. */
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

/**
 * The wizard builds a row as soon as anything is typed. Until a real player is
 * picked it sends placeholders like "Unnamed"; autosaving those must never
 * create ghost players or pollute the career tables.
 */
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

/**
 * Builds a name -> player resolver scoped to one tournament. Existing squad
 * members are preferred, then any known player, then a new player + squad
 * membership is created so free-text scorecards still produce career stats.
 */
async function buildNameResolver(
  tx: Prisma.TransactionClient,
  tournamentId: string,
): Promise<NameResolver> {
  const [memberships, players] = await Promise.all([
    tx.teamMembership.findMany({
      where: { tournamentId, leftAt: null },
      select: { teamId: true, playerId: true },
    }),
    tx.player.findMany({
      where: { mergedIntoId: null },
      select: { id: true, firstName: true, lastName: true, displayName: true },
    }),
  ]);

  const byName = new Map<string, string>();
  const byTeamAndName = new Map<string, string>();
  const playerNames = new Map<string, string>();
  const playerKeys = new Map<string, string[]>();
  const teamForActivePlayer = new Map<string, string>();

  for (const player of players) {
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
  for (const player of players) {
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
        const created = await tx.player.create({
          data: {
            firstName,
            lastName,
            displayName: clean,
            playingRole: hint,
            battingStyle: "RIGHT_HAND",
            bowlingStyle: hint === "BATTER" ? "NONE" : "RIGHT_ARM_MEDIUM",
          },
          select: { id: true },
        });
        playerId = created.id;
        if (!byName.has(key)) byName.set(key, playerId);
        byTeamAndName.set(`${teamId}:${key}`, playerId);
        playerNames.set(playerId, clean);
        await tx.teamMembership.create({
          data: { teamId, tournamentId, playerId },
        });
        teamForActivePlayer.set(playerId, teamId);
        teamForPlayer.set(playerId, teamId);
        return { id: playerId, name: clean };
      }

      const display = playerNames.get(playerId) ?? clean;
      const activeTeam = teamForActivePlayer.get(playerId);
      if (activeTeam === undefined) {
        await tx.teamMembership.upsert({
          where: { teamId_playerId: { teamId, playerId } },
          create: { teamId, tournamentId, playerId },
          update: { leftAt: null },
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

/**
 * Replaces every fact row for a match. Live autosaves use this with
 * `finalize: false` so runs, wickets and fielding credits reach the career
 * tables after the very first ball, while the fixture stays LIVE. Finalising
 * uses the same path and additionally records the result metadata.
 *
 * Safe to call for corrections: existing innings/entries/selections are
 * deleted first, so no statistic is ever double counted.
 */
async function persistScorecard(
  matchId: string,
  rawDraft: unknown,
  { finalize, userId }: { finalize: boolean; userId?: string | null },
): Promise<string[]> {
  const draft =
    rawDraft && typeof rawDraft === "object" ? (rawDraft as DraftScorecard) : {};
  const inningsInput = Array.isArray(draft.innings) ? draft.innings.slice(0, 2) : [];

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
      tournament: { select: { id: true, oversPerInnings: true, playersPerSide: true } },
    },
  });
  if (!match) throw new Error(`Match ${matchId} not found`);

  // Never let a late live autosave overwrite a finalised scorecard.
  if (
    !finalize &&
    ["COMPLETED", "NO_RESULT", "ABANDONED", "CANCELLED"].includes(match.status)
  ) {
    return [];
  }

  const affectedPlayerIds = await prisma.$transaction(
    async (tx) => {
      const resolver = await buildNameResolver(tx, match.tournamentId);
      const touched = new Set<string>();

      // Gather role hints across the whole card before resolution so a person
      // who both bats and bowls is created as an all-rounder.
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

      for (const innings of inningsInput) {
        for (const entry of innings.batting ?? []) {
          const name = cleanName(entry.name);
          if (name) addHint(name, "BATTER");
        }
        for (const entry of innings.bowling ?? []) {
          const name = cleanName(entry.name);
          if (name) addHint(name, "BOWLER");
        }
        for (const entry of innings.batting ?? []) {
          const bowler = cleanName(entry.bowler);
          if (bowler) addHint(bowler, "BOWLER");
          const fielder = cleanName(entry.fielder);
          if (fielder) addHint(fielder, "BOWLER");
        }
      }

      // Remember everyone already attached to this match so a correction that
      // removes a player still refreshes that player's cache.
      const [previousSelections, previousBatting, previousBowling] = await Promise.all([
        tx.matchPlayer.findMany({ where: { matchId }, select: { playerId: true } }),
        tx.battingEntry.findMany({
          where: { matchId },
          select: { playerId: true, fielderId: true, secondFielderId: true },
        }),
        tx.bowlingEntry.findMany({ where: { matchId }, select: { playerId: true } }),
      ]);
      const previousPlayerIds = new Set<string>();
      for (const row of previousSelections) previousPlayerIds.add(row.playerId);
      for (const row of previousBatting) {
        previousPlayerIds.add(row.playerId);
        if (row.fielderId) previousPlayerIds.add(row.fielderId);
        if (row.secondFielderId) previousPlayerIds.add(row.secondFielderId);
      }
      for (const row of previousBowling) previousPlayerIds.add(row.playerId);
      // Include removed players in the recompute so their cache drops the stale
      // live/finalised figures.
      for (const playerId of previousPlayerIds) touched.add(playerId);

      // Clean slate: children first, then parent rows.
      await tx.battingEntry.deleteMany({ where: { matchId } });
      await tx.bowlingEntry.deleteMany({ where: { matchId } });
      await tx.innings.deleteMany({ where: { matchId } });
      await tx.matchPlayer.deleteMany({ where: { matchId } });

      for (const [index, innings] of inningsInput.entries()) {
        const battingTeamId = matchTeamId(
          index,
          cleanName(innings.team),
          match.teamA,
          match.teamB,
        );
        const bowlingTeamId = battingTeamId === match.teamA.id ? match.teamB.id : match.teamA.id;
        const previousRuns = index === 0 ? 0 : toInt(inningsInput[0]?.runs);

        const createdInnings = await tx.innings.create({
          data: {
            matchId,
            inningsNumber: index + 1,
            battingTeamId,
            bowlingTeamId,
            mode: "FULL",
            runs: toInt(innings.runs),
            wickets: toInt(innings.wickets),
            legalBalls: parseOversToBalls(innings.overs),
            targetRuns: index === 1 ? previousRuns + 1 : null,
            ballsUnknown: false,
          },
          select: { id: true },
        });

        const battingRows = (innings.batting ?? []).filter(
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

          await tx.battingEntry.create({
            data: {
              matchId,
              inningsId: createdInnings.id,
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
            },
          });

          const existingSelection = resolver.teamForPlayer.get(batter.id);
          await tx.matchPlayer.upsert({
            where: { matchId_playerId: { matchId, playerId: batter.id } },
            create: {
              matchId,
              teamId: battingTeamId,
              playerId: batter.id,
              battingOrder: position + 1,
            },
            update: {
              battingOrder: existingSelection === battingTeamId ? position + 1 : undefined,
            },
          });
          resolver.teamForPlayer.set(batter.id, battingTeamId);
        }

        for (const entry of innings.bowling ?? []) {
          const name = cleanName(entry.name);
          if (!name) continue;
          const bowler = await resolver.resolve(name, bowlingTeamId, hintFor(name));
          if (!bowler) continue;
          touched.add(bowler.id);

          await tx.bowlingEntry.create({
            data: {
              matchId,
              inningsId: createdInnings.id,
              teamId: bowlingTeamId,
              playerId: bowler.id,
              legalBalls: parseOversToBalls(entry.overs),
              maidens: toInt(entry.maidens),
              runsConceded: toInt(entry.runs),
              wickets: toInt(entry.wickets),
            },
          });

          await tx.matchPlayer.upsert({
            where: { matchId_playerId: { matchId, playerId: bowler.id } },
            create: { matchId, teamId: bowlingTeamId, playerId: bowler.id },
            update: {},
          });
          if (!resolver.teamForPlayer.has(bowler.id)) {
            resolver.teamForPlayer.set(bowler.id, bowlingTeamId);
          }
        }
      }

      // Player of the match is stored by name in the wizard payload. Look it
      // up only - it must be a player already on the card, never a ghost squad
      // member added because of a typo.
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
        ? matchTeamId(0, tossName, match.teamA, match.teamB)
        : undefined;
      const tossDecision =
        draft.tossDecision === "BAT" || draft.tossDecision === "BOWL"
          ? draft.tossDecision
          : undefined;

      await tx.match.update({
        where: { id: matchId },
        data: finalize
          ? {
              status: "COMPLETED",
              finalizedAt: new Date(),
              finalizedById: userId ?? null,
              correctedAt: match.status === "COMPLETED" ? new Date() : undefined,
              correctedById: match.status === "COMPLETED" ? userId ?? null : undefined,
              scorecardVersion: { increment: 1 },
              dataCompleteness: "FULL",
              playerOfMatchId,
              tossWonByTeamId,
              tossDecision,
            }
          : {
              // Live drafts are deliberately partial until the scorer finishes.
              dataCompleteness: "PARTIAL",
              tossWonByTeamId,
              tossDecision,
            },
      });

      return [...touched];
    },
    { maxWait: 10_000, timeout: 30_000 },
  );

  await recomputePlayerStats(affectedPlayerIds);
  return affectedPlayerIds;
}

/** Finalise a match scorecard (also the correction path). */
export async function applyScorecard(
  matchId: string,
  rawDraft: unknown,
  userId?: string | null,
): Promise<{ playerIds: string[] }> {
  const playerIds = await persistScorecard(matchId, rawDraft, { finalize: true, userId });
  return { playerIds };
}

/**
 * Persist an in-progress scorecard so public stats and leaderboards move after
 * every ball, without marking the fixture complete.
 */
export async function applyLiveScorecard(
  matchId: string,
  rawDraft: unknown,
): Promise<{ playerIds: string[] }> {
  const playerIds = await persistScorecard(matchId, rawDraft, { finalize: false });
  return { playerIds };
}

/** Remove every fact row for an unfinished match (draft cleared). */
export async function clearScorecardFacts(matchId: string): Promise<void> {
  const previousPlayerIds = await prisma.$transaction(async (tx) => {
    const [selections, batting, bowling] = await Promise.all([
      tx.matchPlayer.findMany({ where: { matchId }, select: { playerId: true } }),
      tx.battingEntry.findMany({
        where: { matchId },
        select: { playerId: true, fielderId: true, secondFielderId: true },
      }),
      tx.bowlingEntry.findMany({ where: { matchId }, select: { playerId: true } }),
    ]);

    const ids = new Set<string>();
    for (const row of selections) ids.add(row.playerId);
    for (const row of batting) {
      ids.add(row.playerId);
      if (row.fielderId) ids.add(row.fielderId);
      if (row.secondFielderId) ids.add(row.secondFielderId);
    }
    for (const row of bowling) ids.add(row.playerId);

    await tx.battingEntry.deleteMany({ where: { matchId } });
    await tx.bowlingEntry.deleteMany({ where: { matchId } });
    await tx.innings.deleteMany({ where: { matchId } });
    await tx.matchPlayer.deleteMany({ where: { matchId } });
    await tx.match.update({
      where: { id: matchId },
      data: { dataCompleteness: "PARTIAL", playerOfMatchId: null },
    });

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

/**
 * Rebuild PlayerStatCache rows from the fact rows. The cache is disposable:
 * deleting it and reopening the app would show the same numbers.
 *
 * Facts are loaded in four batched queries and grouped in memory so a live
 * autosave touching a full XI does not turn into hundreds of round trips.
 */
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
    prisma.matchPlayer.findMany({
      where: { playerId: { in: unique } },
      select: {
        playerId: true,
        matchId: true,
        teamId: true,
        match: {
          select: {
            status: true,
            resultType: true,
            winnerTeamId: true,
            dataCompleteness: true,
            playerOfMatchId: true,
            innings: { select: { legalBalls: true } },
          },
        },
      },
    }),
    prisma.battingEntry.findMany({
      where: { playerId: { in: unique } },
      select: {
        playerId: true,
        matchId: true,
        runs: true,
        balls: true,
        fours: true,
        sixes: true,
        dismissalType: true,
      },
    }),
    prisma.bowlingEntry.findMany({
      where: { playerId: { in: unique } },
      select: {
        playerId: true,
        matchId: true,
        legalBalls: true,
        maidens: true,
        runsConceded: true,
        wickets: true,
      },
    }),
    prisma.battingEntry.findMany({
      where: {
        OR: [
          { fielderId: { in: unique } },
          { secondFielderId: { in: unique } },
        ],
      },
      select: {
        matchId: true,
        playerId: true,
        dismissalType: true,
        fielderId: true,
        secondFielderId: true,
      },
    }),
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

  const upserts = unique.map((playerId) => {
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
        (total, innings) => total + innings.legalBalls,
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

    const data = {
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
      computedAt: new Date(),
    };

    return prisma.playerStatCache.upsert({
      where: { playerId },
      create: { playerId, ...data },
      update: data,
    });
  });

  await prisma.$transaction(upserts);
}

/** Recompute every player who appears anywhere in a match (used after corrections). */
export async function recomputeMatchStats(matchId: string): Promise<void> {
  const [selections, batting, bowling, fielding] = await Promise.all([
    prisma.matchPlayer.findMany({ where: { matchId }, select: { playerId: true } }),
    prisma.battingEntry.findMany({ where: { matchId }, select: { playerId: true } }),
    prisma.bowlingEntry.findMany({ where: { matchId }, select: { playerId: true } }),
    prisma.battingEntry.findMany({
      where: { matchId, OR: [{ fielderId: { not: null } }, { secondFielderId: { not: null } }] },
      select: { fielderId: true, secondFielderId: true },
    }),
  ]);

  const ids = [
    ...selections.map((row) => row.playerId),
    ...batting.map((row) => row.playerId),
    ...bowling.map((row) => row.playerId),
    ...fielding.flatMap((row) => [row.fielderId, row.secondFielderId]),
  ].filter((id): id is string => Boolean(id));

  await recomputePlayerStats(ids);
}

/** Rebuild the whole cache (admin maintenance action / after data imports). */
export async function rebuildAllPlayerStats(): Promise<number> {
  const settings = await loadSystemSettings();
  const players = await prisma.player.findMany({
    where: { mergedIntoId: null },
    select: { id: true },
  });
  await recomputePlayerStats(
    players.map((player) => player.id),
    settings,
  );
  return players.length;
}
