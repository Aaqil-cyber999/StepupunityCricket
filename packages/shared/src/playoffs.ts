import { z } from "zod";
import type { MatchStage } from "./enums";

// ---------------------------------------------------------------------------
// Knockout / play-off planning
//
// Tournaments choose a bracket size when they are created. Once every group
// fixture is finished, the best teams from each group are ranked by group
// position first, then points, wins, net run rate and name. The bracket then
// uses a standard seed order so group winners meet runners-up from other
// groups wherever the draw allows it.
// ---------------------------------------------------------------------------

/** Bracket sizes offered when creating a tournament (0 = group stage only). */
export const knockoutTeamOptions = [0, 2, 4, 8, 16] as const;
export type KnockoutTeamCount = (typeof knockoutTeamOptions)[number];
export const knockoutTeamCountSchema = z.union([
  z.literal(0),
  z.literal(2),
  z.literal(4),
  z.literal(8),
  z.literal(16),
]);

const knockoutStageSequences: Record<Exclude<KnockoutTeamCount, 0>, MatchStage[]> = {
  2: ["FINAL"],
  4: ["SEMI", "FINAL"],
  8: ["QUARTER", "SEMI", "FINAL"],
  16: ["ROUND_OF_16", "QUARTER", "SEMI", "FINAL"],
};

/** The knockout rounds required for a bracket size, in playing order. */
export function knockoutStages(size: number): MatchStage[] {
  if (!knockoutTeamOptions.includes(size as KnockoutTeamCount) || size === 0) return [];
  return [...knockoutStageSequences[size as Exclude<KnockoutTeamCount, 0>]];
}

/** Standard bracket seed order: 1 v 8, 4 v 5, 2 v 7, 3 v 6 for an 8-team draw. */
export function knockoutSeedOrder(size: number): number[] {
  if (size < 2 || (size & (size - 1)) !== 0) return [];
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const next: number[] = [];
    for (const seed of order) {
      next.push(seed, nextSize + 1 - seed);
    }
    order = next;
  }
  return order;
}

export interface GroupStandingTeam {
  teamId: string;
  teamName: string;
  colorHex?: string;
  points: number;
  wins: number;
  nrr: number | null;
}

export interface GroupStandingGroup {
  groupId: string;
  groupName: string;
  /** Already sorted best first by the group table. */
  teams: GroupStandingTeam[];
}

export interface KnockoutQualifier extends GroupStandingTeam {
  groupId: string;
  groupName: string;
  /** 1 = group winner, 2 = runner-up, and so on. */
  position: number;
}

function compareQualifiers(a: KnockoutQualifier, b: KnockoutQualifier): number {
  if (a.position !== b.position) return a.position - b.position;
  if (a.points !== b.points) return b.points - a.points;
  if (a.wins !== b.wins) return b.wins - a.wins;
  const nrrA = a.nrr ?? 0;
  const nrrB = b.nrr ?? 0;
  if (nrrA !== nrrB) return nrrB - nrrA;
  const byName = a.teamName.localeCompare(b.teamName);
  if (byName !== 0) return byName;
  return a.groupName.localeCompare(b.groupName);
}

/**
 * Rank every team in the group tables and take the best `size` teams.
 *
 * All group winners rank first, then all runners-up, then third places and so
 * on. That keeps the top-two-per-group rule true for normal bracket sizes while
 * still letting a larger bracket be filled from lower positions when there are
 * not enough groups.
 */
export function selectQualifiers(
  groups: GroupStandingGroup[],
  size: number,
): KnockoutQualifier[] {
  if (size <= 0) return [];

  const pool: KnockoutQualifier[] = [];
  for (const group of groups) {
    group.teams.forEach((team, index) => {
      pool.push({
        ...team,
        groupId: group.groupId,
        groupName: group.groupName,
        position: index + 1,
      });
    });
  }

  pool.sort(compareQualifiers);
  return pool.slice(0, size);
}

export interface KnockoutPairing {
  slot: number;
  teamAId: string;
  teamBId: string;
  teamA: KnockoutQualifier;
  teamB: KnockoutQualifier;
}

/**
 * Build the first knockout round. Seeds are paired with the standard bracket
 * order, then same-group matches are swapped with another pair when a fair
 * alternative exists.
 */
export function buildFirstRound(
  qualifiers: KnockoutQualifier[],
  size: number,
): KnockoutPairing[] {
  const order = knockoutSeedOrder(size);
  if (order.length === 0 || qualifiers.length < size) return [];

  const pairs: KnockoutPairing[] = [];
  for (let index = 0; index < order.length; index += 2) {
    const teamA = qualifiers[order[index]! - 1];
    const teamB = qualifiers[order[index + 1]! - 1];
    if (!teamA || !teamB) return [];
    pairs.push({
      slot: index / 2,
      teamAId: teamA.teamId,
      teamBId: teamB.teamId,
      teamA,
      teamB,
    });
  }

  avoidSameGroup(pairs);
  return pairs;
}

/**
 * Swap teams between the same side of two pairs (seeded team with seeded team,
 * unseeded with unseeded) while that removes a same-group first-round match.
 */
function avoidSameGroup(pairs: KnockoutPairing[]): void {
  for (let index = 0; index < pairs.length; index += 1) {
    const pair = pairs[index]!;
    if (pair.teamA.groupId !== pair.teamB.groupId) continue;

    let fixed = false;
    for (let other = 0; other < pairs.length && !fixed; other += 1) {
      if (other === index) continue;
      const candidatePair = pairs[other]!;

      for (const side of ["teamA", "teamB"] as const) {
        const current = pair[side];
        const candidate = candidatePair[side];
        if (candidate.groupId === current.groupId) continue;

        const nextPair =
          side === "teamA"
            ? { ...pair, teamA: candidate, teamAId: candidate.teamId }
            : { ...pair, teamB: candidate, teamBId: candidate.teamId };
        const nextCandidate =
          side === "teamA"
            ? { ...candidatePair, teamA: current, teamAId: current.teamId }
            : { ...candidatePair, teamB: current, teamBId: current.teamId };

        if (
          nextPair.teamA.groupId !== nextPair.teamB.groupId &&
          nextCandidate.teamA.groupId !== nextCandidate.teamB.groupId
        ) {
          pairs[index] = nextPair;
          pairs[other] = nextCandidate;
          fixed = true;
          break;
        }
      }
    }
  }
}

export interface CompletedKnockoutMatch {
  bracketSlot: number | null;
  winnerTeamId: string | null;
}

export interface KnockoutNextPairing {
  slot: number;
  teamAId: string;
  teamBId: string;
}

/**
 * Pair the winners of one knockout round into the next round. Matches are
 * ordered by bracket slot so the bracket always progresses deterministically.
 * Returns an empty list until every previous match has a winner.
 */
export function pairKnockoutWinners(
  previous: CompletedKnockoutMatch[],
): KnockoutNextPairing[] {
  const ordered = previous
    .filter(
      (match): match is CompletedKnockoutMatch & { bracketSlot: number } =>
        typeof match.bracketSlot === "number",
    )
    .sort((a, b) => a.bracketSlot - b.bracketSlot);

  if (ordered.length < 2 || ordered.length % 2 !== 0) return [];

  const pairs: KnockoutNextPairing[] = [];
  for (let index = 0; index < ordered.length; index += 2) {
    const first = ordered[index]!;
    const second = ordered[index + 1]!;
    if (!first.winnerTeamId || !second.winnerTeamId) return [];
    pairs.push({
      slot: index / 2,
      teamAId: first.winnerTeamId,
      teamBId: second.winnerTeamId,
    });
  }

  return pairs;
}
