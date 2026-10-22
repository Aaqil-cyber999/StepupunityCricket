import { describe, it, expect } from "vitest";
import {
  DEFAULT_SETTINGS,
  scoringRulesFrom,
  systemSettingsSchema,
} from "../settings";
import {
  canTransitionTournament,
  tournamentStatusTransitions,
  slugify,
} from "../index";
import { slugSchema, paginationQuerySchema } from "../schemas/common";
import { createPlayerInputSchema, updatePlayerInputSchema, mergePlayersInputSchema, playerQuerySchema } from "../schemas/player";
import { generateFixturesInputSchema, assignCaptainInputSchema, registrationStatusInputSchema, tournamentQuerySchema } from "../schemas/tournament";
import { battingRowSchema, bowlingRowSchema, inningsDraftSchema, teamPlayerInputSchema, resultOverrideSchema } from "../schemas/match";
import { leaderboardQuerySchema, auditQuerySchema, csvImportInputSchema, csvExportKindSchema } from "../schemas/admin";
import { matchQuerySchema, awardInputSchema } from "../schemas/match";
import { formatMetric, decimalOvers, parseOvers } from "../overs";
import { parseCsv } from "../csv";
import { deriveResult } from "../result";
import { foldFielding } from "../stats/fielding";
import { computeCareer } from "../stats/career";
import { computeStandings } from "../standings";
import { buildLeaderboard } from "../stats/leaderboard";

describe("settings helpers and transitions", () => {
  it("scoringRulesFrom merges settings with tournament format", () => {
    const rules = scoringRulesFrom(DEFAULT_SETTINGS, { oversPerInnings: 10, playersPerSide: 8 });
    expect(rules.ballsPerOver).toBe(6);
    expect(rules.playersPerSide).toBe(8);
    expect(rules.oversPerInnings).toBe(10);
    expect(rules.maxOversPerBowler).toBeNull();
    const tight = systemSettingsSchema.parse({ maxOversPerBowler: 4, wideRuns: 2, noBallRuns: 2, nrrEnabled: false, countTiedMatchesAsPlayed: false });
    expect(tight.maxOversPerBowler).toBe(4);
    expect(tight.wideRuns).toBe(2);
    expect(tight.nrrEnabled).toBe(false);
  });

  it("tournament status transitions", () => {
    expect(canTransitionTournament("DRAFT", "REGISTRATION_OPEN")).toBe(true);
    expect(canTransitionTournament("DRAFT", "COMPLETED")).toBe(false);
    expect(canTransitionTournament("COMPLETED", "DRAFT")).toBe(false);
    expect(canTransitionTournament("POSTPONED", "IN_PROGRESS")).toBe(true);
    expect(canTransitionTournament("CANCELLED", "DRAFT")).toBe(true);
    expect(Object.keys(tournamentStatusTransitions).length).toBe(8);
  });

  it("slugify and slug validation", () => {
    expect(slugify("Step Up Unity Cup 2026!")).toBe("step-up-unity-cup-2026");
    expect(slugify("---")).toBe("item");
    expect(slugSchema.safeParse("valid-slug-9").success).toBe(true);
    expect(slugSchema.safeParse("Bad Slug").success).toBe(false);
    expect(slugSchema.safeParse("").success).toBe(false);
  });
});

describe("schema defaults and refinements", () => {
  it("player schemas", () => {
    const p = createPlayerInputSchema.parse({
      firstName: "Ravi",
      lastName: "Kumar",
      playingRole: "BATTER",
      battingStyle: "RIGHT_HAND",
      dateOfBirth: "1990-05-04",
    });
    expect(p.bowlingStyle).toBe("NONE");
    expect(p.dateOfBirth).toBeInstanceOf(Date);
    const u = updatePlayerInputSchema.parse({ bio: "hello", isActive: false });
    expect(u.isActive).toBe(false);
    expect(mergePlayersInputSchema.safeParse({ winnerId: "a", loserId: "a", reason: "because" }).success).toBe(false);
    expect(mergePlayersInputSchema.safeParse({ winnerId: "a", loserId: "b", reason: "because" }).success).toBe(true);
    const q = playerQuerySchema.parse({});
    expect(q.sort).toBe("name");
    expect(q.page).toBe(1);
  });

  it("match schemas: rows, drafts, queries", () => {
    const bat = battingRowSchema.parse({
      playerId: "p1",
      battingPosition: 3,
      runs: 25,
      balls: 18,
      fours: 2,
      sixes: 1,
      dismissalType: "CAUGHT",
      bowlerId: "b1",
      fielderId: "f1",
      dismissedAtWicket: 2,
    });
    expect(bat.bowlerId).toBe("b1");
    const bowl = bowlingRowSchema.parse({ playerId: "b1", legalBalls: 24, maidens: 1, runsConceded: 20, wickets: 3, wides: 1, noBalls: 0 });
    expect(bowl.maidens).toBe(1);
    const inn = inningsDraftSchema.parse({ battingTeamId: "A", bowlingTeamId: "B", byes: 1, legByes: 2, penaltyRuns: 0 });
    expect(inn.mode).toBe("FULL");
    expect(inn.totalRuns).toBeUndefined();
    expect(teamPlayerInputSchema.parse({ playerId: "p1" }).isCaptain).toBe(false);
    expect(resultOverrideSchema.parse({ resultType: "TIE", reason: "scores level after rain" }).resultType).toBe("TIE");
    const mq = matchQuerySchema.parse({ status: "LIVE", pageSize: "5" });
    expect(mq.status).toBe("LIVE");
    expect(mq.pageSize).toBe(5);
  });

  it("fixtures / registration / captain schemas with refinements", () => {
    const ok = generateFixturesInputSchema.parse({ roundRobin: false, knockoutTeamIds: ["a", "b"], startDate: "2026-02-01" });
    expect(ok.stage).toBe("SEMI");
    expect(generateFixturesInputSchema.safeParse({ roundRobin: false, startDate: "2026-02-01" }).success).toBe(false);
    expect(registrationStatusInputSchema.parse({ status: "WITHDRAWN" }).status).toBe("WITHDRAWN");
    expect(assignCaptainInputSchema.parse({ captainPlayerId: null }).captainPlayerId).toBeNull();
    const tq = tournamentQuerySchema.parse({ status: "IN_PROGRESS", year: "2026" });
    expect(tq.status).toBe("IN_PROGRESS");
    expect(tq.year).toBe(2026);
  });

  it("admin schemas: leaderboards, audit, csv, awards", () => {
    const lb = leaderboardQuerySchema.parse({ scope: "tournament", tournamentSlug: "cup-2026", metric: "MOST_WICKETS" });
    expect(lb.scope).toBe("tournament");
    expect(lb.metric).toBe("MOST_WICKETS");
    const aq = auditQuerySchema.parse({ from: "2026-01-01", to: "2026-12-31" });
    expect(aq.from).toBeInstanceOf(Date);
    const ci = csvImportInputSchema.parse({ kind: "players", content: "a,b\n1,2" });
    expect(ci.dryRun).toBe(true);
    expect(csvExportKindSchema.parse("batting")).toBe("batting");
    expect(csvExportKindSchema.safeParse("nope").success).toBe(false);
    expect(awardInputSchema.safeParse({ type: "PLAYER_OF_MATCH", playerId: "p", tournamentId: "t" }).success).toBe(false);
    expect(awardInputSchema.safeParse({ type: "BEST_BOWLER", playerId: "p" }).success).toBe(false);
    expect(awardInputSchema.parse({ type: "BEST_BOWLER", playerId: "p", tournamentId: "t" }).type).toBe("BEST_BOWLER");
  });

  it("pagination schema coerces strings", () => {
    const p = paginationQuerySchema.parse({ page: "3", pageSize: "50" });
    expect(p.page).toBe(3);
    expect(p.pageSize).toBe(50);
  });
});

describe("remaining branch coverage", () => {
  it("formatMetric / decimalOvers / parseOvers variants", () => {
    expect(formatMetric(null)).toBe("-");
    expect(formatMetric(undefined)).toBe("-");
    expect(formatMetric(NaN)).toBe("-");
    expect(formatMetric(133.3333)).toBe("133.3");
    expect(formatMetric(0)).toBe("0.0");
    expect(decimalOvers(0)).toBe(0);
    expect(decimalOvers(60, 6)).toBe(10);
    expect(parseOvers(2.5)).toBe(15);
    expect(parseOvers("abc")).toBeNaN();
  });

  it("csv quoted quotes and embedded newline", () => {
    const csv = 'name,note\n"He said ""hi""","line1\nline2"\n';
    const parsed = parseCsv(csv);
    expect(parsed.rows[0][0]).toBe('He said "hi"');
    expect(parsed.rows[0][1]).toBe("line1\nline2");
    expect(parseCsv("a,b\n\n1,2\n").rows.length).toBe(1);
  });

  it("deriveResult falls back to generic team name without names map", () => {
    const i1 = { battingTeamId: "A", bowlingTeamId: "B", mode: "TOTALS_ONLY" as const, battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 100, wickets: 10, legalBalls: 120 } };
    const i2 = { battingTeamId: "B", bowlingTeamId: "A", mode: "TOTALS_ONLY" as const, battingRows: [], bowlingRows: [], byes: 0, legByes: 0, penaltyRuns: 0, totalsOnly: { runs: 50, wickets: 10, legalBalls: 120 } };
    const d = deriveResult(i1, i2, { playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6 });
    expect(d?.resultNote).toContain("The team won by 50 runs");
  });

  it("fielding ignores non-crediting dismissals", () => {
    const f = foldFielding("p", [
      { playerId: "b1", dismissalType: "BOWLED", fielderId: "p" },
      { playerId: "b2", dismissalType: "LBW", fielderId: "p" },
      { playerId: "b3", dismissalType: "HIT_WICKET", fielderId: "p" },
      { playerId: "b4", dismissalType: "NOT_OUT", fielderId: "p" },
      { playerId: "b5", dismissalType: "RETIRED_HURT", fielderId: "p" },
    ]);
    expect(f.catches).toBe(0);
    expect(f.stumpings).toBe(0);
    expect(f.runOutsDirect).toBe(0);
    expect(f.runOutsAssisted).toBe(0);
  });

  it("career: null resultType completed match counts as played", () => {
    const c = computeCareer(
      {
        playerId: "p",
        matches: [{ matchId: "m", teamId: "t", status: "COMPLETED", resultType: null, winnerTeamId: null, dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false }],
        batting: [],
        bowling: [],
        dismissals: [],
      },
      DEFAULT_SETTINGS,
    );
    expect(c.matchesPlayed).toBe(0);
  });

  it("leaderboard: unqualified strike rate excluded", () => {
    const career = computeCareer(
      {
        playerId: "p",
        matches: [{ matchId: "m1", teamId: "t", status: "COMPLETED", resultType: "WIN", winnerTeamId: "t", dataCompleteness: "FULL", legalBallsBowled: 0, playerOfMatch: false }],
        batting: [{ matchId: "m1", runs: 60, balls: 10, fours: 0, sixes: 0, dismissalType: "NOT_OUT" }],
        bowling: [],
        dismissals: [],
      },
      DEFAULT_SETTINGS,
    );
    const r = buildLeaderboard([{ playerId: "p", stats: career }], "BEST_STRIKE_RATE", DEFAULT_SETTINGS);
    expect(r.rows.length).toBe(0);
    expect(r.excluded).toBe(1);
    expect(r.note).toContain("30 balls");
  });

  it("standings: completed with null resultType is ignored", () => {
    const m = [
      { matchId: "1", status: "COMPLETED" as const, resultType: null, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [] },
      { matchId: "2", status: "COMPLETED" as const, resultType: "ABANDONED" as const, winnerTeamId: null, teamAId: "A", teamBId: "B", innings: [] },
    ];
    const table = computeStandings(m, ["A", "B"], {
      pointsForWin: 2, pointsForTie: 1, pointsForNoResult: 0, nrrEnabled: true,
      countTiedMatchesAsPlayed: true, countNoResultMatchesAsPlayed: true,
      playersPerSide: 11, oversPerInnings: 20, ballsPerOver: 6,
    });
    expect(table[0].played).toBe(0);
  });
});
