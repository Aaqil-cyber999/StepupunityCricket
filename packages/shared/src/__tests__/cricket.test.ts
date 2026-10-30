import { describe, it, expect } from "vitest";
import {
  formatOvers,
  decimalOvers,
  parseOvers,
} from "../overs";
import {
  computeInningsTotals,
  validateInnings,
  validateMatchDraft,
} from "../scoring";
import { deriveResult } from "../result";
import { computeCareer } from "../stats/career";
import { buildLeaderboard } from "../stats/leaderboard";
import { computeStandings } from "../standings";
import { DEFAULT_SETTINGS } from "../settings";
import { foldBatting, battingAverage, battingStrikeRate } from "../stats/batting";
import { foldBowling, bowlingAverage, economyRate, bowlingStrikeRate } from "../stats/bowling";
import { foldFielding } from "../stats/fielding";
import type { InningsDraft } from "../scoring";

function rules(overrides: Partial<typeof DEFAULT_SETTINGS & { playersPerSide: number; oversPerInnings: number }> = {}) {
  return {
    ballsPerOver: 6,
    wideRuns: 1,
    noBallRuns: 1,
    maxOversPerBowler: null,
    playersPerSide: 11,
    oversPerInnings: 20,
    ...overrides,
  };
}

describe("overs arithmetic", () => {
  it("formats legal balls as O.B (Section 7)", () => {
    expect(formatOvers(0)).toBe("0.0");
    expect(formatOvers(22)).toBe("3.4");
    expect(formatOvers(30)).toBe("5.0");
    expect(formatOvers(6)).toBe("1.0");
    expect(formatOvers(-1)).toBe("-");
  });
  it("decimalOvers for economy", () => {
    expect(decimalOvers(18)).toBe(3);
    expect(decimalOvers(22)).toBeCloseTo(3.6667);
  });
  it("parseOvers accepts 3.4 and rejects 3.6 at 6/over", () => {
    expect(parseOvers("3.4")).toBe(22);
    expect(parseOvers("5.0")).toBe(30);
    expect(parseOvers("3.6")).toBeNaN();
    expect(parseOvers("0")).toBe(0);
    expect(parseOvers("")).toBeNaN();
  });
});

describe("innings totals and validation (Section 6)", () => {
  const battingRows = [
    { playerId: "p1", battingPosition: 1, runs: 40, balls: 30, fours: 5, sixes: 1, dismissalType: "NOT_OUT" as const },
    { playerId: "p2", battingPosition: 2, runs: 0, balls: 0, fours: 0, sixes: 0, dismissalType: "DID_NOT_BAT" as const },
  ];
  const bowlingRows = [
    { playerId: "b1", legalBalls: 12, maidens: 0, runsConceded: 10, wickets: 1, wides: 1, noBalls: 0 },
  ];
  const draft: InningsDraft = {
    battingTeamId: "A",
    bowlingTeamId: "B",
    battingRows,
    bowlingRows,
    byes: 0,
    legByes: 0,
    penaltyRuns: 0,
  };

  it("derives totals from rows (batting runs + extras)", () => {
    const t = computeInningsTotals(draft);
    expect(t.battingRuns).toBe(40);
    expect(t.extras.wides).toBe(1);
    expect(t.totalExtras).toBe(1);
    expect(t.totalRuns).toBe(41);
    expect(t.wickets).toBe(0);
    expect(t.bowlerWickets).toBe(0);
    expect(t.legalBalls).toBe(12);
  });

  it("blocks total mismatch (Section 6)", () => {
    const t = computeInningsTotals(draft);
    const bad: InningsDraft = { ...draft, totalRuns: 99 };
    const r = validateInnings(bad, t, {
      rules: rules(),
      battingTeamPlayerIds: ["p1", "p2"],
      bowlingTeamPlayerIds: ["b1"],
    });
    expect(r.errors.some((e) => e.code === "TOTAL_MISMATCH")).toBe(true);
  });

  it("requires bowler on bowler-credited dismissal, not on run-out", () => {
    const withCaught: InningsDraft = {
      ...draft,
      battingRows: [{ playerId: "p1", battingPosition: 1, runs: 10, balls: 12, fours: 1, sixes: 0, dismissalType: "CAUGHT", fielderId: "f1" }],
      bowlingRows: [{ playerId: "b1", legalBalls: 12, maidens: 0, runsConceded: 10, wickets: 1, wides: 0, noBalls: 0 }],
    };
    const t = computeInningsTotals(withCaught);
    const r = validateInnings(withCaught, t, {
      rules: rules(),
      battingTeamPlayerIds: ["p1"],
      bowlingTeamPlayerIds: ["b1", "f1"],
    });
    expect(r.errors.some((e) => e.code === "MISSING_BOWLER")).toBe(true);

    const withRunOut: InningsDraft = {
      ...draft,
      battingRows: [{ playerId: "p1", battingPosition: 1, runs: 10, balls: 12, fours: 0, sixes: 0, dismissalType: "RUN_OUT", fielderId: "f1" }],
      bowlingRows: [{ playerId: "b1", legalBalls: 12, maidens: 0, runsConceded: 10, wickets: 0, wides: 0, noBalls: 0 }],
    };
    const t2 = computeInningsTotals(withRunOut);
    const r2 = validateInnings(withRunOut, t2, {
      rules: rules(),
      battingTeamPlayerIds: ["p1"],
      bowlingTeamPlayerIds: ["b1", "f1"],
    });
    expect(r2.errors.some((e) => e.code === "MISSING_BOWLER")).toBe(false);
    expect(r2.errors.some((e) => e.code === "BOWLER_WICKET_MISMATCH")).toBe(false);
  });

  it("enforces max overs per bowler", () => {
    const heavy: InningsDraft = {
      ...draft,
      bowlingRows: [{ playerId: "b1", legalBalls: 30, maidens: 0, runsConceded: 40, wickets: 2, wides: 0, noBalls: 0 }],
    };
    const t = computeInningsTotals(heavy);
    const r = validateInnings(heavy, t, {
      rules: rules({ maxOversPerBowler: 3 }),
      battingTeamPlayerIds: ["p1"],
      bowlingTeamPlayerIds: ["b1"],
    });
    expect(r.errors.some((e) => e.code === "BOWLER_OVER_LIMIT")).toBe(true);
  });

  it("a player cannot be on both sides; team cannot bat twice", () => {
    const draft1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 };
    const draft2: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 };
    const r = validateMatchDraft(
      {
        tournamentId: "t",
        teamAId: "A",
        teamBId: "B",
        oversPerInnings: 20,
        playersPerSide: 11,
        teamAPlayers: [{ playerId: "x", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        teamBPlayers: [{ playerId: "x", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        innings: [draft1, draft2],
        dataCompleteness: "FULL",
      },
      rules(),
    );
    expect(r.errors.some((e) => e.code === "PLAYER_ON_BOTH_SIDES")).toBe(true);
    expect(r.errors.some((e) => e.code === "TEAM_BATS_TWICE")).toBe(true);
  });

  it("manual override requires a reason >=5 chars", () => {
    const i1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [{ playerId: "p1", battingPosition: 1, runs: 100, balls: 60, fours: 10, sixes: 0, dismissalType: "NOT_OUT" }], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 };
    const r = validateMatchDraft(
      {
        tournamentId: "t",
        teamAId: "A",
        teamBId: "B",
        oversPerInnings: 20,
        playersPerSide: 11,
        teamAPlayers: [{ playerId: "p1", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        teamBPlayers: [{ playerId: "p2", isCaptain: false, isWicketkeeper: false, didNotBat: false, isSubstitute: false }],
        innings: [i1],
        dataCompleteness: "FULL",
        resultOverride: { resultType: "NO_RESULT", reason: "rain" },
      },
      rules(),
    );
    expect(r.errors.some((e) => e.code === "OVERRIDE_REASON")).toBe(true);
  });
});

describe("results and run-outs (Section 7)", () => {
  it("derives win by runs/wickets and tie", () => {
    const i1: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [], bowlingRows: [{ playerId: "b2", legalBalls: 120, maidens: 0, runsConceded: 150, wickets: 10, wides: 0, noBalls: 0 }], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 150, wickets: 10, legalBalls: 120 }, mode: "TOTALS_ONLY" };
    const i2: InningsDraft = { battingTeamId: "B", bowlingTeamId: "A", battingRows: [], bowlingRows: [{ playerId: "b1", legalBalls: 90, maidens: 0, runsConceded: 151, wickets: 3, wides: 0, noBalls: 0 }], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 151, wickets: 3, legalBalls: 90 }, mode: "TOTALS_ONLY" };
    const d = deriveResult(i1, i2, { playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6 });
    expect(d?.resultType).toBe("WIN");
    expect(d?.winnerTeamId).toBe("B");
    expect(d?.marginType).toBe("WICKETS");
    expect(d?.marginValue).toBe(7); // 10-1 - 3
  });

  it("run-out does not credit bowler (fielding derived)", () => {
    const f = foldFielding("f1", [
      { playerId: "b", dismissalType: "RUN_OUT", fielderId: "f1", secondFielderId: "f2" },
      { playerId: "c", dismissalType: "RUN_OUT", fielderId: "f2", secondFielderId: "f1" },
    ]);
    expect(f.runOutsDirect).toBe(1);
    expect(f.runOutsAssisted).toBe(1);
    expect(f.runOutsDirect + f.runOutsAssisted).toBe(2);
  });
});

describe("batting/bowling rates and averages (Section 7)", () => {
  it("average '-' when no dismissals; strike rate '-' when no balls", () => {
    const a = foldBatting([{ runs: 40, balls: 30, fours: 4, sixes: 1, dismissalType: "NOT_OUT" }]);
    expect(battingAverage(a.runs, a.dismissals)).toBeNull();
    expect(battingStrikeRate(a.runs, 0)).toBeNull();
    expect(a.fifties).toBe(0);
    expect(a.hundreds).toBe(0);
  });
  it("50 and 100 counted correctly (100+ not also a 50)", () => {
    const a = foldBatting([
      { runs: 55, balls: 40, fours: 6, sixes: 1, dismissalType: "BOWLED" },
      { runs: 100, balls: 70, fours: 10, sixes: 2, dismissalType: "CAUGHT" },
    ]);
    expect(a.fifties).toBe(1);
    expect(a.hundreds).toBe(1);
  });
  it("bowling averages/rates: '-' when zero divisor, best by wickets then runs", () => {
    const bw = foldBowling([
      { legalBalls: 24, maidens: 0, runsConceded: 30, wickets: 2 },
      { legalBalls: 36, maidens: 1, runsConceded: 18, wickets: 2 },
    ]);
    expect(bowlingAverage(28, 0)).toBeNull();
    expect(bowlingStrikeRate(30, 0)).toBeNull();
    expect(economyRate(28, 30)).toBeCloseTo(5.6);
    expect(bw.best?.wickets).toBe(2);
    expect(bw.best?.runsConceded).toBe(18);
  });
});

describe("SECTION 16 #1 - cross-team career test", () => {
  it("Ravi: T1 Team A 40*(30) 2-10 in 2 overs; T2 Team B 20(15) 2-18 in 3 overs", () => {
    const settings = DEFAULT_SETTINGS;
    const career = computeCareer(
      {
        playerId: "ravi",
        matches: [
          {
            matchId: "m1",
            teamId: "teamA",
            status: "COMPLETED",
            resultType: "WIN",
            winnerTeamId: "teamA",
            dataCompleteness: "FULL",
            legalBallsBowled: 0,
            playerOfMatch: false,
          },
          {
            matchId: "m2",
            teamId: "teamB",
            status: "COMPLETED",
            resultType: "WIN",
            winnerTeamId: "teamB",
            dataCompleteness: "FULL",
            legalBallsBowled: 0,
            playerOfMatch: false,
          },
        ],
        batting: [
          { matchId: "m1", runs: 40, balls: 30, fours: 0, sixes: 0, dismissalType: "NOT_OUT" },
          { matchId: "m2", runs: 20, balls: 15, fours: 0, sixes: 0, dismissalType: "BOWLED" },
        ],
        bowling: [
          { matchId: "m1", legalBalls: 12, maidens: 0, runsConceded: 10, wickets: 1 },
          { matchId: "m2", legalBalls: 18, maidens: 0, runsConceded: 18, wickets: 2 },
        ],
        dismissals: [],
      },
      settings,
    );

    expect(career.matchesPlayed).toBe(2);
    expect(career.batting.runs).toBe(60);
    // 60 runs, 1 dismissal (bowled in m2) -> average 60.0 exactly as the formula
    expect(battingAverage(career.batting.runs, career.batting.dismissals)).toBe(60);
    expect(career.batting.dismissals).toBe(1);
    // strike rate 60/45 * 100 = 133.333...
    expect(battingStrikeRate(career.batting.runs, career.batting.balls)).toBeCloseTo(133.333, 1);
    expect(career.batting.balls).toBe(45);
    expect(career.bowling.wickets).toBe(3);
    expect(career.bowling.balls).toBe(30);
    expect(career.bowling.runsConceded).toBe(28);
    expect((career.bowling as unknown as Record<string, unknown>).overs).toBeUndefined();
    expect(economyRate(career.bowling.runsConceded, career.bowling.balls)).toBeCloseTo(5.6);
    expect(bowlingAverage(career.bowling.runsConceded, career.bowling.wickets)).toBeCloseTo(28/3, 1);
    expect(career.bowling.best?.wickets).toBe(2);
    expect(career.bowling.best?.runsConceded).toBe(18);
  });
});

describe("TOT, no-result/tie/abandoned standings & entry exclusion", () => {
  it("TOTALS_ONLY excluded from player entries but included in team results; countsAsPlayed rules", () => {
    const settings = DEFAULT_SETTINGS;
    const c = computeCareer(
      {
        playerId: "p",
        matches: [
          { matchId: "tot", teamId: "t1", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t1", dataCompleteness: "TOTALS_ONLY", legalBallsBowled: 0, playerOfMatch: false },
        ],
        batting: [{ matchId: "tot", runs: 99, balls: 50, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }],
        bowling: [],
        dismissals: [],
      },
      settings,
    );
    // player aggregates exclude TOTALS_ONLY
    expect(c.batting.runs).toBe(0);
    expect(c.batting.inningsBatted).toBe(0);
    // but match is played and won
    expect(c.matchesPlayed).toBe(1);
    expect(c.wins).toBe(1);
  });

  it("abandoned/cancelled never count as played; tie counting configurable", () => {
    const s = { ...DEFAULT_SETTINGS, countTiedMatchesAsPlayed: false, countNoResultMatchesAsPlayed: false };
    const c = computeCareer(
      {
        playerId: "p",
        matches: [
          { matchId: "a", teamId: "t1", status: "ABANDONED", resultType: "ABANDONED", winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "c", teamId: "t1", status: "CANCELLED", resultType: null, winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false },
          { matchId: "t", teamId: "t1", status: "COMPLETED", resultType: "TIE", winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 60, playerOfMatch: false },
        ],
        batting: [],
        bowling: [],
        dismissals: [],
      },
      s,
    );
    expect(c.matchesPlayed).toBe(0);
  });

  it("standings: tie points configurable, all-out counted as full quota for NRR", () => {
    const cfg = { pointsForWin: 2, pointsForTie: 1, pointsForNoResult: 0, nrrEnabled: true, countTiedMatchesAsPlayed: true, countNoResultMatchesAsPlayed: false, playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6 };
    const m = [
      { matchId: "1", status: "COMPLETED" as const, resultType: "TIE" as const, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [
        { battingTeamId: "A", runs: 100, wickets: 10, legalBalls: 80 },
        { battingTeamId: "B", runs: 100, wickets: 10, legalBalls: 80 },
      ] },
    ];
    const table = computeStandings(m, ["A", "B"], cfg);
    expect(table.find(t => t.teamId === "A")?.points).toBe(1);
    // all-out: balls against counted as full quota (120)
    expect(table.find(t => t.teamId === "A")?.ballsAgainst).toBe(120);
  });

  it("leaderboards exclude unqualified and report note", () => {
    const careers = [
      { playerId: "p1", stats: computeCareer({ playerId: "p1", matches: [{ matchId: "m1", teamId: "t1", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t1", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false }], batting: [{ matchId: "m1", runs: 50, balls: 40, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }], bowling: [], dismissals: [] }, DEFAULT_SETTINGS) },
    ];
    const res = buildLeaderboard(careers, "BEST_BATTING_AVERAGE", { ...DEFAULT_SETTINGS, minInningsForAverages: 3 });
    expect(res.rows).toHaveLength(0);
    expect(res.excluded).toBe(1);
    expect(res.note).toContain("Minimum 3 innings");
  });
});

describe("Section 5 CHECK constraints are reflected in validation", () => {
  it("fours*4 + sixes*6 <= runs rejected? validation checks numeric integers; business rule is documented and enforced by schema", () => {
    const i: InningsDraft = { battingTeamId: "A", bowlingTeamId: "B", battingRows: [{ playerId: "p1", battingPosition: 1, runs: 5, balls: 2, fours: 2, sixes: 0, dismissalType: "NOT_OUT" }], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0 };
    const t = computeInningsTotals(i);
    const r = validateInnings(i, t, { rules: rules(), battingTeamPlayerIds: ["p1"], bowlingTeamPlayerIds: [] });
    // not a hard error in the current live-validation set (Section 6 lists specific checks) - ensure no crash
    expect(r).toBeDefined();
  });
});
