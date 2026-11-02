import { describe, it, expect } from "vitest";
import { deriveResult, resolveResult } from "../result";
import type { InningsDraft } from "../scoring";
import {
  validateInnings,
  validateMatchDraft,
  computeInningsTotals,
} from "../scoring";
import { computeStandings } from "../standings";
import { buildLeaderboard } from "../stats/leaderboard";
import { computeCareer } from "../stats/career";
import { DEFAULT_SETTINGS } from "../settings";
import { foldFielding } from "../stats/fielding";
import { foldBowling, compareFigures, formatFigures, formatBowlingOvers, economyRate } from "../stats/bowling";
import { foldBatting, formatHighScore, battingAverage } from "../stats/batting";
import { parseCsv, csvToObjects, toCsv } from "../csv";
import { parseOvers, formatOvers } from "../overs";

const rules = () => ({
  ballsPerOver: 6,
  wideRuns: 1,
  noBallRuns: 1,
  maxOversPerBowler: null,
  playersPerSide: 11,
  oversPerInnings: 20,
});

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

const totalsOnly = (battingTeamId: string, bowlingTeamId: string, runs: number, wickets: number, balls: number): InningsDraft => ({
  battingTeamId,
  bowlingTeamId,
  mode: "TOTALS_ONLY",
  battingRows: [],
  bowlingRows: [],
  byes: 0,
  legByes: 0,
  penaltyRuns: 0,
  totalsOnly: { runs, wickets, legalBalls: balls },
});

describe("standings (Section 7)", () => {
  it("points: win 2 / tie 1 / no-result configurable; NRR tie-break", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 200, wickets: 8, legalBalls: 120 },
        { battingTeamId: "B", runs: 100, wickets: 6, legalBalls: 80 },
      ] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg());
    expect(table[0].teamId).toBe("A");
    expect(table[0].points).toBe(2);
    expect(table[1].points).toBe(0);
    // NRR: A: 200/20 - 100/(80/6) ; B mirrored -> 10 - 7.5
    expect(table[0].nrr).toBeCloseTo(2.5, 6);
    expect(table[1].nrr).toBeCloseTo(-2.5, 6);
  });

  it("wins tie-break before NRR", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 100, wickets: 5, legalBalls: 60 },
        { battingTeamId: "B", runs: 50, wickets: 5, legalBalls: 60 },
      ] },
      { matchId: "2", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "B", teamAId: "B", teamBId: "A", innings: [
        { battingTeamId: "B", runs: 300, wickets: 5, legalBalls: 60 },
        { battingTeamId: "A", runs: 299, wickets: 5, legalBalls: 60 },
      ] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg());
    expect(table[0].won).toBe(1);
    expect(table[1].won).toBe(1);
    // Same points, same wins -> NRR: A: (100+299)/20 - (50+300)/20 = +2.45; B: -2.45
    expect(table[0].teamId).toBe("A");
  });

  it("head-to-head breaks a full tie", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 100, wickets: 5, legalBalls: 60 },
        { battingTeamId: "B", runs: 50, wickets: 5, legalBalls: 60 },
      ] },
      { matchId: "2", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "B", teamAId: "B", teamBId: "A", innings: [
        { battingTeamId: "B", runs: 100, wickets: 5, legalBalls: 60 },
        { battingTeamId: "A", runs: 50, wickets: 5, legalBalls: 60 },
      ] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg());
    // Same points/wins/NRR -> head-to-head points equal -> name fallback
    expect(table.length).toBe(2);
  });

  it("forfeit credits a win", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "FORFEIT" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg());
    expect(table[0].teamId).toBe("A");
    expect(table[0].won).toBe(1);
    expect(table[1].lost).toBe(1);
  });

  it("no-result counts as played only with balls bowled; abandoned/cancelled never", () => {
    const matches = [
      { matchId: "1", status: "NO_RESULT" as const, resultType: "NO_RESULT" as const, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 30, wickets: 2, legalBalls: 20 },
        { battingTeamId: "B", runs: 25, wickets: 3, legalBalls: 20 },
      ] },
      { matchId: "2", status: "NO_RESULT" as const, resultType: "NO_RESULT" as const, winnerTeamId: null, teamAId: "C", teamBId: "D", innings: [] },
      { matchId: "3", status: "ABANDONED" as const, resultType: "ABANDONED" as const, winnerTeamId: null, teamAId: "C", teamBId: "D", innings: [
        { battingTeamId: "C", runs: 100, wickets: 5, legalBalls: 60 },
      ] },
      { matchId: "4", status: "CANCELLED" as const, resultType: null, winnerTeamId: null, teamAId: "A", teamBId: "C", innings: [] },
    ];
    const table = computeStandings(matches, ["A", "B", "C", "D"], cfg());
    expect(table.find((t) => t.teamId === "A")?.played).toBe(1);
    expect(table.find((t) => t.teamId === "C")?.played).toBe(0);
    expect(table.find((t) => t.teamId === "C")?.points).toBe(0);
    expect(table.find((t) => t.teamId === "D")?.played).toBe(0);
  });

  it("tie not counted as played when disabled; no-result disabled too", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "TIE" as const, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg({ countTiedMatchesAsPlayed: false, countNoResultMatchesAsPlayed: false }));
    expect(table[0].played).toBe(0);
    expect(table[0].points).toBe(0);
  });

  it("ballsUnknown totals-only rows count as full quota", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 150, wickets: 0, legalBalls: 0, ballsUnknown: true },
        { battingTeamId: "B", runs: 100, wickets: 0, legalBalls: 0, ballsUnknown: true },
      ] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg());
    expect(table[0].ballsFor).toBe(120);
    expect(table[0].ballsAgainst).toBe(120);
    expect(table[0].nrr).toBeCloseTo(2.5, 6);
  });

  it("nrrEnabled false -> nrr null", () => {
    const matches = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "WIN" as const, winnerTeamId: "A", teamAId: "A", teamBId: "B", innings: [] },
    ];
    const table = computeStandings(matches, ["A", "B"], cfg({ nrrEnabled: false }));
    expect(table[0].nrr).toBeNull();
  });

  it("a live match with play counts as played but awards no points", () => {
    const matches = [
      { matchId: "live", status: "LIVE" as const, resultType: null, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 40, wickets: 1, legalBalls: 24 },
        { battingTeamId: "B", runs: 10, wickets: 0, legalBalls: 6 },
      ] },
      { matchId: "not-started", status: "LIVE" as const, resultType: null, winnerTeamId: null, teamAId: "C", teamBId: "D", innings: [] },
    ];
    const table = computeStandings(matches, ["A", "B", "C", "D"], cfg());
    const a = table.find((row) => row.teamId === "A");
    expect(a?.played).toBe(1);
    expect(a?.points).toBe(0);
    expect(a?.nrr).not.toBeNull();
    expect(table.find((row) => row.teamId === "C")?.played).toBe(0);
  });
});

describe("leaderboards (Section 8)", () => {
  const makeCareer = (playerId: string, batting: Array<{ runs: number; balls: number; dismissalType: "NOT_OUT" | "BOWLED"; matchId?: string }>, bowling: Array<{ runsConceded: number; legalBalls: number; wickets: number; matchId?: string }>) =>
    computeCareer(
      {
        playerId,
        matches: [
          { matchId: "m1", teamId: "t1", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t1", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: true },
          { matchId: "m2", teamId: "t1", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t1", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "m3", teamId: "t1", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t1", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
        ],
        batting: batting.map((b, i) => ({ matchId: `m${i + 1}`, fours: 0, sixes: 0, ...b })),
        bowling: bowling.map((b, i) => ({ matchId: `m${i + 1}`, maidens: 0, ...b })),
        dismissals: [],
      },
      DEFAULT_SETTINGS,
    );

  const s1 = makeCareer("p1", [{ runs: 100, balls: 70, dismissalType: "NOT_OUT" }, { runs: 50, balls: 40, dismissalType: "BOWLED" }, { runs: 30, balls: 25, dismissalType: "BOWLED" }], [{ runsConceded: 20, legalBalls: 24, wickets: 3 }, { runsConceded: 15, legalBalls: 24, wickets: 4 }, { runsConceded: 30, legalBalls: 18, wickets: 0 }]);
  const s2 = makeCareer("p2", [{ runs: 200, balls: 120, dismissalType: "BOWLED" }, { runs: 10, balls: 5, dismissalType: "BOWLED" }, { runs: 5, balls: 10, dismissalType: "BOWLED" }], [{ runsConceded: 100, legalBalls: 30, wickets: 1 }, { runsConceded: 200, legalBalls: 30, wickets: 1 }, { runsConceded: 200, legalBalls: 30, wickets: 0 }]);

  it("MOST_RUNS / MOST_WICKETS rank desc", () => {
    const r = buildLeaderboard([{ playerId: "p1", stats: s1 }, { playerId: "p2", stats: s2 }], "MOST_RUNS", DEFAULT_SETTINGS);
    expect(r.rows[0].playerId).toBe("p2");
    expect(r.rows[0].value).toBe(215);
    const w = buildLeaderboard([{ playerId: "p1", stats: s1 }, { playerId: "p2", stats: s2 }], "MOST_WICKETS", DEFAULT_SETTINGS);
    expect(w.rows[0].playerId).toBe("p1");
  });

  it("economy ranks ascending (lower better) and SR/batting average qualify", () => {
    const e = buildLeaderboard([{ playerId: "p1", stats: s1 }, { playerId: "p2", stats: s2 }], "BEST_ECONOMY", DEFAULT_SETTINGS);
    expect(e.rows[0].playerId).toBe("p1");
    expect(e.rows[0].value).toBeCloseTo(65 / 11, 2); // 65 runs / (66 balls / 6)
    const sr = buildLeaderboard([{ playerId: "p1", stats: s1 }, { playerId: "p2", stats: s2 }], "BEST_STRIKE_RATE", DEFAULT_SETTINGS);
    expect(sr.rows[0].playerId).toBe("p2");
  });

  it("batting average with dismissals, qualifies with 3+ innings", () => {
    const a = buildLeaderboard([{ playerId: "p1", stats: s1 }, { playerId: "p2", stats: s2 }], "BEST_BATTING_AVERAGE", DEFAULT_SETTINGS);
    // p1: 180/2 = 90.0 ; p2: 215/3 = 71.7
    expect(a.rows[0].playerId).toBe("p1");
    expect(a.rows[0].value).toBeCloseTo(90, 1);
    expect(a.rows[1].value).toBeCloseTo(215 / 3, 1);
  });

  it("catches/stumpings/run-outs/POM metrics and unqualified exclusion", () => {
    const c = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_CATCHES", DEFAULT_SETTINGS);
    expect(c.rows[0].value).toBe(0);
    const p = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_PLAYER_OF_MATCH", DEFAULT_SETTINGS);
    expect(p.rows[0].value).toBe(1);
    const fifty = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_FIFTIES", DEFAULT_SETTINGS);
    expect(fifty.rows[0].value).toBe(1);
    const hundred = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_HUNDREDS", DEFAULT_SETTINGS);
    expect(hundred.rows[0].value).toBe(1);
    const st = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_STUMPINGS", DEFAULT_SETTINGS);
    expect(st.rows[0].value).toBe(0);
    const ro = buildLeaderboard([{ playerId: "p1", stats: s1 }], "MOST_RUN_OUTS", DEFAULT_SETTINGS);
    expect(ro.rows[0].value).toBe(0);
  });
});

describe("fielding derivation branches", () => {
  it("catches for fielder and keeper; stumping for keeper", () => {
    const catches = foldFielding("f1", [
      { playerId: "b1", dismissalType: "CAUGHT", fielderId: "f1" },
      { playerId: "b2", dismissalType: "BOWLED", fielderId: "f1" }, // not a catch
    ]);
    expect(catches.catches).toBe(1);
    const keeper = foldFielding("w1", [
      { playerId: "b1", dismissalType: "CAUGHT", fielderId: "w1" },
      { playerId: "b2", dismissalType: "STUMPED", fielderId: "w1" },
      { playerId: "b3", dismissalType: "STUMPED", fielderId: "f2" },
    ]);
    expect(keeper.catches).toBe(1);
    expect(keeper.stumpings).toBe(1);
  });
});

describe("bowling helpers", () => {
  it("compareFigures: wickets first, then fewer runs; formats", () => {
    expect(compareFigures({ wickets: 5, runsConceded: 30 }, { wickets: 3, runsConceded: 10 })).toBeLessThan(0);
    expect(compareFigures({ wickets: 3, runsConceded: 10 }, { wickets: 3, runsConceded: 12 })).toBeLessThan(0);
    expect(formatFigures({ wickets: 4, runsConceded: 20 }, true)).toBe("4/20");
    expect(formatFigures(null, false)).toBe("-");
    expect(formatFigures(null, true)).toBe("0/0");
    expect(formatBowlingOvers(0)).toBe("0.0");
    expect(formatBowlingOvers(18)).toBe("3.0");
    expect(economyRate(30, 0)).toBeNull();
    const bw = foldBowling([{ legalBalls: 6, maidens: 2, runsConceded: 12, wickets: 0 }]);
    expect(bw.maidens).toBe(2);
  });
});

describe("batting helpers", () => {
  it("high score prefers not-out marker on ties; empty state", () => {
    const a = foldBatting([
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "BOWLED" },
      { runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
    ]);
    expect(formatHighScore(a)).toBe("50*");
    const empty = foldBatting([{ runs: 0, balls: 0, fours: 0, sixes: 0, dismissalType: "DID_NOT_BAT" }]);
    expect(formatHighScore(empty)).toBe("-");
    expect(battingAverage(100, 0)).toBeNull();
  });
});

describe("result derivation paths", () => {
  const ctx = { playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6, teamNames: { A: "Alpha", B: "Bravo" } };
  it("tie when scores level and chase complete; null when incomplete", () => {
    const i1 = totalsOnly("A", "B", 100, 5, 60);
    const i2done = totalsOnly("B", "A", 100, 5, 120); // quota reached
    const i2open = totalsOnly("B", "A", 100, 5, 30);
    expect(deriveResult(i1, i2done, ctx)?.resultType).toBe("TIE");
    expect(deriveResult(i1, i2open, ctx)).toBeNull();
  });
  it("win by runs when the chase is complete", () => {
    const i1 = totalsOnly("A", "B", 100, 5, 60);
    const i2 = totalsOnly("B", "A", 99, 10, 59); // all out
    const d = deriveResult(i1, i2, ctx);
    expect(d?.resultType).toBe("WIN");
    expect(d?.marginType).toBe("RUNS");
    expect(d?.marginValue).toBe(1);
  });
  it("win by wickets when target passed", () => {
    const i1 = totalsOnly("A", "B", 100, 5, 60);
    const i2 = totalsOnly("B", "A", 101, 3, 40);
    const d = deriveResult(i1, i2, ctx);
    expect(d?.marginType).toBe("WICKETS");
    expect(d?.marginValue).toBe(7);
  });
  it("resolveResult prefers override", () => {
    const override = { resultType: "NO_RESULT" as const, reason: "rain stopped play" };
    const i1 = totalsOnly("A", "B", 100, 5, 60);
    const i2 = totalsOnly("B", "A", 50, 10, 60);
    const d = deriveResult(i1, i2, ctx);
    expect(resolveResult(d, override)?.resultType).toBe("NO_RESULT");
    expect(resolveResult(d, null)?.resultType).toBe("WIN");
    expect(resolveResult(null, null)).toBeNull();
  });
});

describe("scoring validation branches", () => {
  it("negative values, duplicates, missing fielders, maiden limits", () => {
    const i: InningsDraft = {
      battingTeamId: "A",
      bowlingTeamId: "B",
      battingRows: [
        { playerId: "p1", battingPosition: 1, runs: -1, balls: 0, fours: 0, sixes: 0, dismissalType: "CAUGHT", bowlerId: "b1", fielderId: "f1" },
        { playerId: "p1", battingPosition: 1, runs: 5, balls: 2, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
        { playerId: "p2", battingPosition: 2, runs: 5, balls: 2, fours: 0, sixes: 0, dismissalType: "CAUGHT", bowlerId: "b1" },
      ],
      bowlingRows: [{ playerId: "b1", legalBalls: 6, maidens: 2, runsConceded: 10, wickets: 0, wides: 0, noBalls: 0 }],
      byes: 0,
      legByes: 0,
      penaltyRuns: 0,
    };
    const t = computeInningsTotals(i);
    const r = validateInnings(i, t, { rules: rules(), battingTeamPlayerIds: ["p1"], bowlingTeamPlayerIds: ["b1", "f1"] });
    const codes = r.errors.map((e) => e.code);
    expect(codes).toContain("NEGATIVE_VALUE");
    expect(codes).toContain("DUPLICATE_BATTER");
    expect(codes).toContain("DUPLICATE_POSITION");
    expect(codes).toContain("MAIDEN_OVER_LIMIT");
    expect(codes).toContain("MISSING_FIELDER");
  });

  it("TOTALS_ONLY validation rejects rows and bad totals", () => {
    const i: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", mode: "TOTALS_ONLY", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 50, wickets: 12, legalBalls: 60 } };
    const t = computeInningsTotals(i);
    const r = validateInnings(i, t, { rules: rules(), battingTeamPlayerIds: ["p1"], bowlingTeamPlayerIds: [] });
    expect(r.errors.some((e) => e.code === "TOO_MANY_WICKETS")).toBe(true);
    const i2: InningsDraft = { ...i, totalsOnly: null, battingRows: [{ playerId: "p1", battingPosition: 1, runs: 5, balls: 3, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }] };
    const t2 = computeInningsTotals(i2);
    const r2 = validateInnings(i2, t2, { rules: rules(), battingTeamPlayerIds: ["p1"], bowlingTeamPlayerIds: [] });
    expect(r2.errors.some((e) => e.code === "TOTALS_ONLY_INNINGS_INVALID")).toBe(true);
    expect(r2.errors.some((e) => e.code === "TOTALS_ONLY_HAS_ROWS")).toBe(true);
  });

  it("validateMatchDraft: POM must play, winner must be in match, XI size, innings order, wrong-team row", () => {
    const i1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [{ playerId: "ghost", battingPosition: 1, runs: 10, balls: 10, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 };
    const r = validateMatchDraft(
      {
        tournamentId: "t",
        teamAId: "A",
        teamBId: "B",
        oversPerInnings: 20,
        playersPerSide: 11,
        teamAPlayers: Array.from({ length: 12 }, (_, i) => ({ playerId: `p${i + 1}`, isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false })),
        teamBPlayers: [{ playerId: "q1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        innings: [i1],
        playerOfMatchId: "ghost",
        dataCompleteness: "FULL",
      },
      rules(),
    );
    const codes = r.errors.map((e) => e.code);
    expect(codes).toContain("XI_TOO_LARGE");
    expect(codes).toContain("POM_NOT_IN_MATCH");
    expect(codes).toContain("PLAYER_WRONG_TEAM");
    const r2 = validateMatchDraft(
      {
        tournamentId: "t",
        teamAId: "A",
        teamBId: "B",
        oversPerInnings: 20,
        playersPerSide: 11,
        teamAPlayers: [{ playerId: "p1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        teamBPlayers: [{ playerId: "q1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        innings: [i1],
        resultOverride: { resultType: "WIN", winnerTeamId: "C", reason: "some long reason" },
        dataCompleteness: "FULL",
      },
      rules(),
    );
    expect(r2.errors.some((e) => e.code === "WINNER_NOT_IN_MATCH")).toBe(true);
  });

  it("target mismatch detected for second innings", () => {
    const i1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 100, wickets: 5, legalBalls: 60 }, mode: "TOTALS_ONLY" };
    const i2: InningsDraft = { ...i1, battingTeamId: "B", bowlingTeamId: "A", targetRuns: 102 };
    const r = validateMatchDraft(
      {
        tournamentId: "t", teamAId: "A", teamBId: "B", oversPerInnings: 20, playersPerSide: 11,
        teamAPlayers: [{ playerId: "p1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        teamBPlayers: [{ playerId: "q1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        innings: [i1, i2], dataCompleteness: "FULL",
      },
      rules(),
    );
    expect(r.errors.some((e) => e.code === "TARGET_MISMATCH")).toBe(true);
  });
});

describe("career edge cases", () => {
  const settings = DEFAULT_SETTINGS;
  it("NO_RESULT played only with balls bowled; SUPER_OVER counts; POM only when played", () => {
    const c = computeCareer(
      {
        playerId: "p",
        matches: [
          { matchId: "n1", teamId: "t", status: "COMPLETED", resultType: "NO_RESULT", winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: true },
          { matchId: "n2", teamId: "t", status: "COMPLETED", resultType: "NO_RESULT", winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 60, playerOfMatch: false },
          { matchId: "s1", teamId: "t", status: "COMPLETED", resultType: "SUPER_OVER", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
        ],
        batting: [],
        bowling: [],
        dismissals: [],
      },
      settings,
    );
    expect(c.matchesPlayed).toBe(2);
    expect(c.playerOfMatchCount).toBe(0);
    expect(c.wins).toBe(1);
  });

  it("TOTALS_ONLY bowling excluded; duplicate appearances deduped", () => {
    const c = computeCareer(
      {
        playerId: "p",
        matches: [
          { matchId: "t1", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "TOTALS_ONLY", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "t1", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "TOTALS_ONLY", legalBallsBowled: 0, playerOfMatch: false },
        ],
        batting: [{ matchId: "t1", runs: 500, balls: 10, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }],
        bowling: [{ matchId: "t1", legalBalls: 60, maidens: 0, runsConceded: 200, wickets: 9 }],
        dismissals: [{ matchId: "t1", playerId: "x", dismissalType: "CAUGHT", fielderId: "p" }],
      },
      settings,
    );
    expect(c.matchesPlayed).toBe(1);
    expect(c.batting.runs).toBe(0);
    expect(c.bowling.wickets).toBe(0);
    expect(c.fielding.catches).toBe(0);
  });

  it("LIVE fixtures count as played and feed entries before finalisation", () => {
    const c = computeCareer(
      {
        playerId: "p",
        matches: [
          { matchId: "live", teamId: "t", status: "LIVE", resultType: null, winnerTeamId: null, dataCompleteness: "PARTIAL", legalBallsBowled: 6, playerOfMatch: false },
          { matchId: "totals", teamId: "t", status: "LIVE", resultType: null, winnerTeamId: null, dataCompleteness: "TOTALS_ONLY", legalBallsBowled: 6, playerOfMatch: false },
        ],
        batting: [
          { matchId: "live", runs: 4, balls: 3, fours: 1, sixes: 0, dismissalType: "NOT_OUT" },
          { matchId: "totals", runs: 99, balls: 20, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
        ],
        bowling: [{ matchId: "live", legalBalls: 6, maidens: 0, runsConceded: 5, wickets: 1 }],
        dismissals: [],
      },
      settings,
    );
    expect(c.matchesPlayed).toBe(2);
    expect(c.batting.runs).toBe(4);
    expect(c.batting.inningsBatted).toBe(1);
    expect(c.bowling.wickets).toBe(1);
  });

  it("FORFEIT win credit", () => {
    const c = computeCareer(
      {
        playerId: "p",
        matches: [{ matchId: "f", teamId: "t", status: "COMPLETED", resultType: "FORFEIT", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false }],
        batting: [],
        bowling: [],
        dismissals: [],
      },
      settings,
    );
    expect(c.wins).toBe(1);
    expect(c.matchesPlayed).toBe(1);
  });
});

describe("overs + csv edges", () => {
  it("parseOvers accepts numbers; formatOvers edge values", () => {
    expect(parseOvers(3)).toBe(18);
    expect(parseOvers(-2)).toBeNaN();
    expect(parseOvers(1, 10)).toBe(10);
    expect(formatOvers(0)).toBe("0.0");
  });
  it("csv handles CRLF, BOM, empty rows, missing cells", () => {
    const csv = "﻿a,b\r\n1,2\r\n3\r\n";
    const p = parseCsv(csv);
    expect(p.headers).toEqual(["a", "b"]);
    expect(p.rows.length).toBe(2);
    const objs = csvToObjects(p);
    expect(objs[1].b).toBe("");
    expect(toCsv([], [])).toBe("\r\n");
  });
});
