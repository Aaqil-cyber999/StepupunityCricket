import { describe, it, expect } from "vitest";
import { computeStandings, type StandingsMatchFact } from "../standings";
import { buildLeaderboard } from "../stats/leaderboard";
import { computeCareer } from "../stats/career";
import { deriveResult } from "../result";
import { foldFielding, runOutsTotal } from "../stats/fielding";
import { foldBatting, formatHighScore } from "../stats/batting";
import { bowlingStrikeRate } from "../stats/bowling";
import { decimalOvers, parseOvers } from "../overs";
import { parseCsv } from "../csv";
import { validateMatchDraft, type InningsDraft } from "../scoring";
import { DEFAULT_SETTINGS } from "../settings";

const cfg = (over: Partial<Parameters<typeof computeStandings>[2]> = {}) => ({
  pointsForWin: 2,
  pointsForTie: 1,
  pointsForNoResult: 1,
  nrrEnabled: true,
  countTiedMatchesAsPlayed: true,
  countNoResultMatchesAsPlayed: true,
  playersPerSide: 11,
  oversPerInnings: 20,
  ballsPerOver: 6,
  ...over,
});

const w = (matchId: string, winner: string, a: string, b: string, aRuns: number, bRuns: number): StandingsMatchFact => ({
  matchId,
  status: "COMPLETED",
  resultType: "WIN",
  winnerTeamId: winner,
  teamAId: a,
  teamBId: b,
  innings: [
    { battingTeamId: a, runs: aRuns, wickets: 5, legalBalls: 120 },
    { battingTeamId: b, runs: bRuns, wickets: 5, legalBalls: 120 },
  ],
});

describe("standings tie-breaker chain", () => {
  it("wins tie-break before NRR (same points, different wins)", () => {
    const matches = [
      w("1", "A", "A", "C", 150, 100),
      w("2", "A", "A", "C", 150, 100),
      w("3", "B", "B", "C", 150, 100),
      { matchId: "4", status: "COMPLETED" as const, resultType: "TIE" as const, winnerTeamId: null, teamAId: "B", teamBId: "C", innings: [
        { battingTeamId: "B", runs: 100, wickets: 5, legalBalls: 120 },
        { battingTeamId: "C", runs: 100, wickets: 5, legalBalls: 120 },
      ] },
      { matchId: "5", status: "COMPLETED" as const, resultType: "TIE" as const, winnerTeamId: null, teamAId: "B", teamBId: "C", innings: [
        { battingTeamId: "B", runs: 100, wickets: 5, legalBalls: 120 },
        { battingTeamId: "C", runs: 100, wickets: 5, legalBalls: 120 },
      ] },
    ];
    const table = computeStandings(matches, ["A", "B", "C"], cfg());
    // A: 2 wins = 4 pts; B: 1 win + 2 ties = 4 pts -> A first on wins
    expect(table[0].teamId).toBe("A");
    expect(table[0].won).toBe(2);
    expect(table[1].won).toBe(1);
  });

  it("head-to-head decides when points, wins and NRR all tie", () => {
    const matches = [
      w("1", "A", "A", "B", 150, 100),
      w("2", "A", "A", "B", 150, 100),
      w("3", "B", "B", "C", 150, 100),
      w("4", "B", "B", "C", 150, 100),
      w("5", "B", "B", "D", 150, 100),
      w("6", "B", "B", "D", 150, 100),
      w("7", "A", "A", "D", 150, 100),
      w("8", "A", "A", "D", 150, 100),
      w("9", "C", "C", "A", 150, 100),
      w("10", "C", "C", "A", 150, 100),
    ];
    const table = computeStandings(matches, ["A", "B", "C", "D"], cfg());
    // A and B: 4 pts, 4 wins, identical NRR -> A won both head-to-heads
    const aIdx = table.findIndex((t) => t.teamId === "A");
    const bIdx = table.findIndex((t) => t.teamId === "B");
    expect(aIdx).toBeLessThan(bIdx);
    expect(table[aIdx].points).toBe(table[bIdx].points);
    expect(table[aIdx].won).toBe(table[bIdx].won);
    expect(table[aIdx].nrr).toBeCloseTo(table[bIdx].nrr!, 6);
  });
});

describe("leaderboard remaining branches", () => {
  const career = (id: string, runs: number, balls: number, wickets: number, bowlBalls: number, bowlRuns: number) =>
    computeCareer(
      {
        playerId: id,
        matches: [
          { matchId: "m1", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "m2", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "m3", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
        ],
        batting: [
          { matchId: "m1", runs, balls, fours: 0, sixes: 0, dismissalType: "BOWLED" },
          { matchId: "m2", runs, balls, fours: 0, sixes: 0, dismissalType: "BOWLED" },
          { matchId: "m3", runs, balls, fours: 0, sixes: 0, dismissalType: "BOWLED" },
        ],
        bowling: [
          { matchId: "m1", legalBalls: bowlBalls, maidens: 0, runsConceded: bowlRuns, wickets },
          { matchId: "m2", legalBalls: bowlBalls, maidens: 0, runsConceded: bowlRuns, wickets },
          { matchId: "m3", legalBalls: bowlBalls, maidens: 0, runsConceded: bowlRuns, wickets },
        ],
        dismissals: [],
      },
      DEFAULT_SETTINGS,
    );

  it("BEST_BOWLING_AVERAGE metric and qualification", () => {
    const r = buildLeaderboard(
      [
        { playerId: "p1", stats: career("p1", 10, 10, 3, 24, 20) },
        { playerId: "p2", stats: career("p2", 10, 10, 1, 24, 10) },
      ],
      "BEST_BOWLING_AVERAGE",
      DEFAULT_SETTINGS,
    );
    expect(r.rows[0].playerId).toBe("p1");
    expect(r.rows[0].value).toBeCloseTo(60 / 9, 2);
  });

  it("equal values sort by experience then playerId", () => {
    const r = buildLeaderboard(
      [
        { playerId: "zz", stats: career("zz", 50, 40, 1, 24, 20) },
        { playerId: "aa", stats: career("aa", 50, 40, 1, 24, 20) },
      ],
      "MOST_RUNS",
      DEFAULT_SETTINGS,
    );
    expect(r.rows.map((x) => x.playerId)).toEqual(["aa", "zz"]);
  });
});

describe("remaining utility branches", () => {
  it("fielding runOutsTotal helper", () => {
    const f = foldFielding("p", [{ playerId: "b", dismissalType: "RUN_OUT", fielderId: "p", secondFielderId: "q" }]);
    expect(runOutsTotal(f)).toBe(1);
  });

  it("batting high-score not-out tie both ways", () => {
    const a = foldBatting([
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "BOWLED" },
    ]);
    expect(formatHighScore(a)).toBe("50*");
    const b = foldBatting([
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "BOWLED" },
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
    ]);
    expect(formatHighScore(b)).toBe("50*");
    expect(formatHighScore({ highScore: 0, highScoreNotOut: false })).toBe("-");
    expect(formatHighScore({ highScore: 7, highScoreNotOut: false })).toBe("7");
  });

  it("bowling strike rate positive branch", () => {
    expect(bowlingStrikeRate(30, 3)).toBe(10);
  });

  it("overs guards", () => {
    expect(decimalOvers(-5)).toBe(0);
    expect(decimalOvers(60, 0)).toBe(0);
    expect(parseOvers("3.45")).toBeNaN();
    expect(parseOvers("  2.3 ")).toBe(15);
  });

  it("csv lone-CR line endings", () => {
    const p = parseCsv("a,b\r1,2\r3,4\r");
    expect(p.rows.length).toBe(2);
  });

  it("deriveResult null when first side ahead but chase incomplete", () => {
    const i1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", mode: "TOTALS_ONLY", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 100, wickets: 5, legalBalls: 60 } };
    const i2: InningsDraft = { ...i1, battingTeamId: "B", bowlingTeamId: "A", totalsOnly: { runs: 99, wickets: 5, legalBalls: 59 } };
    expect(deriveResult(i1, i2, { playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6 })).toBeNull();
  });

  it("validateMatchDraft: teamB XI too large and innings with foreign batting team", () => {
    const r = validateMatchDraft(
      {
        tournamentId: "t",
        teamAId: "A",
        teamBId: "B",
        oversPerInnings: 20,
        playersPerSide: 4,
        teamAPlayers: [{ playerId: "p1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        teamBPlayers: Array.from({ length: 5 }, (_, i) => ({ playerId: `q${i + 1}`, isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false })),
        innings: [{ battingTeamId: "Z", bowlingTeamId: "B", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 }],
        dataCompleteness: "FULL",
      },
      { ballsPerOver: 6, wideRuns: 1, noBallRuns: 1, maxOversPerBowler: null, playersPerSide: 4, oversPerInnings: 20 },
    );
    const codes = r.errors.map((e) => e.code);
    expect(codes).toContain("XI_TOO_LARGE");
    expect(codes).toContain("BATTING_TEAM_NOT_IN_MATCH");
  });

  it("playoffs: ranks teams with identical stats by groupName", async () => {
    const { selectQualifiers } = await import("../playoffs");
    const res = selectQualifiers(
      [
        {
          groupId: "g2",
          groupName: "Group B",
          teams: [
            {
              teamId: "t1",
              teamName: "Warriors",
              points: 2,
              wins: 1,
              nrr: 1.5,
            },
          ],
        },
        {
          groupId: "g1",
          groupName: "Group A",
          teams: [
            {
              teamId: "t2",
              teamName: "Warriors",
              points: 2,
              wins: 1,
              nrr: 1.5,
            },
          ],
        },
      ],
      2,
    );
    expect(res[0].groupName).toBe("Group A");
    expect(res[1].groupName).toBe("Group B");
  });
});
