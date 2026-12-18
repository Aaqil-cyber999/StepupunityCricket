import { z } from 'zod';

declare const userRoles: readonly ["ADMIN", "SUPER_ADMIN"];
declare const userRoleSchema: z.ZodEnum<["ADMIN", "SUPER_ADMIN"]>;
type UserRole = (typeof userRoles)[number];
declare const playingRoles: readonly ["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"];
declare const playingRoleSchema: z.ZodEnum<["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]>;
type PlayingRole = (typeof playingRoles)[number];
declare const battingStyles: readonly ["RIGHT_HAND", "LEFT_HAND"];
declare const battingStyleSchema: z.ZodEnum<["RIGHT_HAND", "LEFT_HAND"]>;
type BattingStyle = (typeof battingStyles)[number];
declare const bowlingStyles: readonly ["NONE", "RIGHT_ARM_MEDIUM", "RIGHT_ARM_FAST", "RIGHT_ARM_OFF_BREAK", "RIGHT_ARM_LEG_BREAK", "LEFT_ARM_MEDIUM", "LEFT_ARM_FAST", "LEFT_ARM_ORTHODOX", "RIGHT_ARM", "LEFT_ARM"];
declare const bowlingStyleSchema: z.ZodEnum<["NONE", "RIGHT_ARM_MEDIUM", "RIGHT_ARM_FAST", "RIGHT_ARM_OFF_BREAK", "RIGHT_ARM_LEG_BREAK", "LEFT_ARM_MEDIUM", "LEFT_ARM_FAST", "LEFT_ARM_ORTHODOX", "RIGHT_ARM", "LEFT_ARM"]>;
type BowlingStyle = (typeof bowlingStyles)[number];
declare const tournamentStatuses: readonly ["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"];
declare const tournamentStatusSchema: z.ZodEnum<["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"]>;
type TournamentStatus = (typeof tournamentStatuses)[number];
/** Allowed status transitions for a tournament. */
declare const tournamentStatusTransitions: Record<TournamentStatus, TournamentStatus[]>;
declare function canTransitionTournament(from: TournamentStatus, to: TournamentStatus): boolean;
declare const registrationStatuses: readonly ["REGISTERED", "WITHDRAWN"];
declare const registrationStatusSchema: z.ZodEnum<["REGISTERED", "WITHDRAWN"]>;
type RegistrationStatus = (typeof registrationStatuses)[number];
declare const matchStages: readonly ["LEAGUE", "ROUND_OF_16", "QUARTER", "SEMI", "FINAL", "OTHER"];
declare const matchStageSchema: z.ZodEnum<["LEAGUE", "ROUND_OF_16", "QUARTER", "SEMI", "FINAL", "OTHER"]>;
type MatchStage = (typeof matchStages)[number];
declare const matchStatuses: readonly ["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"];
declare const matchStatusSchema: z.ZodEnum<["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]>;
type MatchStatus = (typeof matchStatuses)[number];
declare const resultTypes: readonly ["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"];
declare const resultTypeSchema: z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>;
type ResultType = (typeof resultTypes)[number];
declare const marginTypes: readonly ["RUNS", "WICKETS"];
declare const marginTypeSchema: z.ZodEnum<["RUNS", "WICKETS"]>;
type MarginType = (typeof marginTypes)[number];
declare const tossDecisions: readonly ["BAT", "BOWL"];
declare const tossDecisionSchema: z.ZodEnum<["BAT", "BOWL"]>;
type TossDecision = (typeof tossDecisions)[number];
declare const dataCompletenessValues: readonly ["FULL", "TOTALS_ONLY", "PARTIAL"];
declare const dataCompletenessSchema: z.ZodEnum<["FULL", "TOTALS_ONLY", "PARTIAL"]>;
type DataCompleteness = (typeof dataCompletenessValues)[number];
declare const dismissalTypes: readonly ["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"];
declare const dismissalTypeSchema: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
type DismissalType = (typeof dismissalTypes)[number];
declare const awardTypes: readonly ["PLAYER_OF_MATCH", "PLAYER_OF_TOURNAMENT", "BEST_BATTER", "BEST_BOWLER", "BEST_FIELDER", "CUSTOM"];
declare const awardTypeSchema: z.ZodEnum<["PLAYER_OF_MATCH", "PLAYER_OF_TOURNAMENT", "BEST_BATTER", "BEST_BOWLER", "BEST_FIELDER", "CUSTOM"]>;
type AwardType = (typeof awardTypes)[number];
declare const teamBalancingModes: readonly ["random", "balanced", "manual"];
declare const teamBalancingModeSchema: z.ZodEnum<["random", "balanced", "manual"]>;
type TeamBalancingMode = (typeof teamBalancingModes)[number];
/** Dismissals credited to the bowler (Section 7). */
declare const BOWLER_CREDITED_DISMISSALS: readonly DismissalType[];
declare function isBowlerCredited(dismissal: DismissalType): boolean;
/** Dismissals that count as a lost wicket for the batting side. */
declare function isInningsWicket(dismissal: DismissalType): boolean;
/** The player actually faced an innings (DID_NOT_BAT rows are not innings). */
declare function isBattingInnings(dismissal: DismissalType): boolean;

declare const systemSettingsSchema: z.ZodObject<{
    /** Runs penalised for a wide. */
    wideRuns: z.ZodDefault<z.ZodNumber>;
    /** Runs penalised for a no-ball. */
    noBallRuns: z.ZodDefault<z.ZodNumber>;
    /** Legal balls in one over. */
    ballsPerOver: z.ZodDefault<z.ZodNumber>;
    /** Max overs (in whole overs) a bowler may bowl per innings; null = unlimited. */
    maxOversPerBowler: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    /** Default points used when creating a tournament. */
    pointsForWin: z.ZodDefault<z.ZodNumber>;
    pointsForTie: z.ZodDefault<z.ZodNumber>;
    pointsForNoResult: z.ZodDefault<z.ZodNumber>;
    /** Include net run rate in standings tie-breaking. */
    nrrEnabled: z.ZodDefault<z.ZodBoolean>;
    /** Minimum innings before a batting/bowling average may rank on leaderboards. */
    minInningsForAverages: z.ZodDefault<z.ZodNumber>;
    /** Minimum legal balls before strike rate / economy may rank on leaderboards. */
    minBallsForRateRankings: z.ZodDefault<z.ZodNumber>;
    /** Do tied matches count as "played" in standings? */
    countTiedMatchesAsPlayed: z.ZodDefault<z.ZodBoolean>;
    /** Do no-results (with at least one legal ball bowled) count as played? */
    countNoResultMatchesAsPlayed: z.ZodDefault<z.ZodBoolean>;
    /** Are draft scores of LIVE matches visible to the public? */
    showLiveScoresPublicly: z.ZodDefault<z.ZodBoolean>;
    /** Default team-balancing mode offered by the team builder. */
    teamBalancingMode: z.ZodDefault<z.ZodEnum<["random", "balanced", "manual"]>>;
    /** Default max squad size when creating a tournament. */
    defaultMaxSquadSize: z.ZodDefault<z.ZodNumber>;
    /** Default overs per innings when creating a tournament. */
    defaultOversPerInnings: z.ZodDefault<z.ZodNumber>;
    /** Default players per side when creating a tournament. */
    defaultPlayersPerSide: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    wideRuns: number;
    noBallRuns: number;
    ballsPerOver: number;
    maxOversPerBowler: number | null;
    pointsForWin: number;
    pointsForTie: number;
    pointsForNoResult: number;
    nrrEnabled: boolean;
    minInningsForAverages: number;
    minBallsForRateRankings: number;
    countTiedMatchesAsPlayed: boolean;
    countNoResultMatchesAsPlayed: boolean;
    showLiveScoresPublicly: boolean;
    teamBalancingMode: "random" | "balanced" | "manual";
    defaultMaxSquadSize: number;
    defaultOversPerInnings: number;
    defaultPlayersPerSide: number;
}, {
    wideRuns?: number | undefined;
    noBallRuns?: number | undefined;
    ballsPerOver?: number | undefined;
    maxOversPerBowler?: number | null | undefined;
    pointsForWin?: number | undefined;
    pointsForTie?: number | undefined;
    pointsForNoResult?: number | undefined;
    nrrEnabled?: boolean | undefined;
    minInningsForAverages?: number | undefined;
    minBallsForRateRankings?: number | undefined;
    countTiedMatchesAsPlayed?: boolean | undefined;
    countNoResultMatchesAsPlayed?: boolean | undefined;
    showLiveScoresPublicly?: boolean | undefined;
    teamBalancingMode?: "random" | "balanced" | "manual" | undefined;
    defaultMaxSquadSize?: number | undefined;
    defaultOversPerInnings?: number | undefined;
    defaultPlayersPerSide?: number | undefined;
}>;
type SystemSettings = z.infer<typeof systemSettingsSchema>;
declare const DEFAULT_SETTINGS: SystemSettings;
/** The subset of settings that scoring validation needs. */
interface ScoringRules {
    ballsPerOver: number;
    wideRuns: number;
    noBallRuns: number;
    maxOversPerBowler: number | null;
    playersPerSide: number;
    oversPerInnings: number;
}
declare function scoringRulesFrom(settings: SystemSettings, tournament: {
    oversPerInnings: number;
    playersPerSide: number;
}): ScoringRules;

/** 22 balls at 6/over -> "3.4"; 30 balls -> "5.0". */
declare function formatOvers(balls: number, ballsPerOver?: number): string;
/** Decimal overs for economy calculations: 22 balls -> 3.6667. */
declare function decimalOvers(balls: number, ballsPerOver?: number): number;
/**
 * "3.4" + 6/over -> 22 legal balls. Fractional digit must be < ballsPerOver.
 * Returns NaN for malformed input so callers can report validation errors.
 */
declare function parseOvers(input: string | number, ballsPerOver?: number): number;
/** Round to one decimal place (display convention for rates/averages). */
declare function round1(value: number): number;
/** "-" when the metric cannot be computed (zero divisor), else one decimal. */
declare function formatMetric(value: number | null | undefined): string;

interface BattingRowInput {
    playerId: string;
    battingPosition: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    dismissalType: DismissalType;
    bowlerId?: string | null;
    fielderId?: string | null;
    secondFielderId?: string | null;
    dismissedAtWicket?: number | null;
}
interface BowlingRowInput {
    playerId: string;
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
    wides: number;
    noBalls: number;
}
/** Totals-only innings: historical imports without ball-by-ball or row data. */
interface TotalsOnlyInnings {
    runs: number;
    wickets: number;
    legalBalls: number;
}
interface InningsDraft {
    battingTeamId: string;
    bowlingTeamId: string;
    /** FULL = row-based scorecard, TOTALS_ONLY = historical summary (Section 7). */
    mode?: "FULL" | "TOTALS_ONLY";
    battingRows: BattingRowInput[];
    bowlingRows: BowlingRowInput[];
    byes: number;
    legByes: number;
    penaltyRuns: number;
    /**
     * Known innings total (e.g. from a paper scorecard). When set in FULL mode
     * it must equal batting runs + extras, otherwise validation fails with
     * TOTAL_MISMATCH (Section 6 live validation).
     */
    totalRuns?: number | null;
    totalsOnly?: TotalsOnlyInnings | null;
    isDeclared?: boolean;
    targetRuns?: number | null;
}
interface InningsTotals {
    battingRuns: number;
    extras: {
        wides: number;
        noBalls: number;
        byes: number;
        legByes: number;
        penaltyRuns: number;
    };
    totalExtras: number;
    totalRuns: number;
    /** Lost wickets: every dismissal except not-out / retired hurt / DNB. */
    wickets: number;
    /** Dismissals credited to bowlers (excludes run-outs, retirements...). */
    bowlerWickets: number;
    /** Legal balls bowled (sum of bowler rows). */
    legalBalls: number;
    /** Legal balls faced (sum of batter rows). */
    ballsFaced: number;
    battersIn: number;
}
interface ValidationIssue {
    code: string;
    message: string;
    field?: string;
}
interface ValidationResult {
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
}
/** Derive every innings total from its rows (Section 5/6). */
declare function computeInningsTotals(inn: InningsDraft): InningsTotals;
interface InningsValidationContext {
    rules: ScoringRules;
    /** Player ids that belong to the batting side for this innings. */
    battingTeamPlayerIds: string[];
    /** Player ids that belong to the bowling side for this innings. */
    bowlingTeamPlayerIds: string[];
    field?: string;
}
/** Live validations required by Section 6. */
declare function validateInnings(inn: InningsDraft, totals: InningsTotals, ctx: InningsValidationContext): ValidationResult;
interface TeamPlayerInput {
    playerId: string;
    isCaptain?: boolean;
    isWicketkeeper?: boolean;
    didNotBat?: boolean;
    isSubstitute?: boolean;
}
interface ResultOverride {
    resultType: ResultType;
    winnerTeamId?: string | null;
    marginType?: MarginType | null;
    marginValue?: number | null;
    resultNote?: string | null;
    /** Manual overrides always require a reason (Section 6). */
    reason: string;
}
interface MatchDraftInput {
    tournamentId: string;
    teamAId: string;
    teamBId: string;
    oversPerInnings: number;
    playersPerSide: number;
    tossWonByTeamId?: string | null;
    tossDecision?: TossDecision | null;
    teamAPlayers: TeamPlayerInput[];
    teamBPlayers: TeamPlayerInput[];
    innings: InningsDraft[];
    playerOfMatchId?: string | null;
    resultOverride?: ResultOverride | null;
    dataCompleteness: DataCompleteness;
}
declare function validateMatchDraft(draft: MatchDraftInput, rules: ScoringRules): ValidationResult;

interface DerivedResult {
    resultType: Extract<ResultType, "WIN" | "TIE">;
    winnerTeamId: string | null;
    marginType: MarginType | null;
    marginValue: number | null;
    resultNote: string;
}
interface ResultContext {
    playersPerSide: number;
    oversPerInnings: number;
    ballsPerOver: number;
    /** Optional display names so result notes read naturally. */
    teamNames?: Record<string, string>;
}
/**
 * Derive the result of a two-innings match.
 * - chasing side ahead -> won by wickets
 * - scores level and innings complete -> tie
 * - first side ahead and chase complete -> won by runs
 * - any other state (chase interrupted) -> null (manual override needed)
 */
declare function deriveResult(innings1: InningsDraft | {
    totals: InningsTotals;
    battingTeamId: string;
    bowlingTeamId: string;
}, innings2: InningsDraft | {
    totals: InningsTotals;
    battingTeamId: string;
    bowlingTeamId: string;
} | null, ctx: ResultContext): DerivedResult | null;
/**
 * Result facts consumed by standings: what to publish for a finalized
 * match when no manual override exists.
 */
declare function resolveResult(derived: DerivedResult | null, override: {
    resultType: ResultType;
    winnerTeamId?: string | null;
    marginType?: MarginType | null;
    marginValue?: number | null;
    resultNote?: string | null;
} | null): {
    resultType: ResultType;
    winnerTeamId: string | null;
    marginType: MarginType | null;
    marginValue: number | null;
    resultNote: string | null;
} | null;

interface StandingsInningsFact {
    battingTeamId: string;
    runs: number;
    wickets: number;
    legalBalls: number;
    /** True when ball counts are unknown (legacy totals-only rows) -> use quota. */
    ballsUnknown?: boolean;
}
interface StandingsMatchFact {
    matchId: string;
    status: MatchStatus;
    resultType: ResultType | null;
    winnerTeamId: string | null;
    teamAId: string;
    teamBId: string;
    innings: StandingsInningsFact[];
}
interface StandingsConfig {
    pointsForWin: number;
    pointsForTie: number;
    pointsForNoResult: number;
    nrrEnabled: boolean;
    countTiedMatchesAsPlayed: boolean;
    countNoResultMatchesAsPlayed: boolean;
    playersPerSide: number;
    oversPerInnings: number;
    ballsPerOver: number;
}
interface StandingRow {
    teamId: string;
    played: number;
    won: number;
    lost: number;
    tied: number;
    noResult: number;
    points: number;
    runsFor: number;
    ballsFor: number;
    runsAgainst: number;
    ballsAgainst: number;
    nrr: number | null;
}
/**
 * Compute the standings table for a set of teams and matches.
 * `teamNames` is only used to make the final head-to-head tie-break stable.
 */
declare function computeStandings(matches: StandingsMatchFact[], teamIds: string[], cfg: StandingsConfig, teamNames?: Record<string, string>): StandingRow[];

/** Bracket sizes offered when creating a tournament (0 = group stage only). */
declare const knockoutTeamOptions: readonly [0, 2, 4, 8, 16];
type KnockoutTeamCount = (typeof knockoutTeamOptions)[number];
declare const knockoutTeamCountSchema: z.ZodUnion<[z.ZodLiteral<0>, z.ZodLiteral<2>, z.ZodLiteral<4>, z.ZodLiteral<8>, z.ZodLiteral<16>]>;
/** The knockout rounds required for a bracket size, in playing order. */
declare function knockoutStages(size: number): MatchStage[];
/** Standard bracket seed order: 1 v 8, 4 v 5, 2 v 7, 3 v 6 for an 8-team draw. */
declare function knockoutSeedOrder(size: number): number[];
interface GroupStandingTeam {
    teamId: string;
    teamName: string;
    colorHex?: string;
    points: number;
    wins: number;
    nrr: number | null;
}
interface GroupStandingGroup {
    groupId: string;
    groupName: string;
    /** Already sorted best first by the group table. */
    teams: GroupStandingTeam[];
}
interface KnockoutQualifier extends GroupStandingTeam {
    groupId: string;
    groupName: string;
    /** 1 = group winner, 2 = runner-up, and so on. */
    position: number;
}
/**
 * Rank every team in the group tables and take the best `size` teams.
 *
 * All group winners rank first, then all runners-up, then third places and so
 * on. That keeps the top-two-per-group rule true for normal bracket sizes while
 * still letting a larger bracket be filled from lower positions when there are
 * not enough groups.
 */
declare function selectQualifiers(groups: GroupStandingGroup[], size: number): KnockoutQualifier[];
interface KnockoutPairing {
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
declare function buildFirstRound(qualifiers: KnockoutQualifier[], size: number): KnockoutPairing[];
interface CompletedKnockoutMatch {
    bracketSlot: number | null;
    winnerTeamId: string | null;
}
interface KnockoutNextPairing {
    slot: number;
    teamAId: string;
    teamBId: string;
}
/**
 * Pair the winners of one knockout round into the next round. Matches are
 * ordered by bracket slot so the bracket always progresses deterministically.
 * Returns an empty list until every previous match has a winner.
 */
declare function pairKnockoutWinners(previous: CompletedKnockoutMatch[]): KnockoutNextPairing[];

type CsvValue = string | number | boolean | null | undefined;
declare function toCsv(headers: string[], rows: CsvValue[][]): string;
interface ParsedCsv {
    headers: string[];
    rows: string[][];
}
/** Quote-aware parser; accepts CRLF/LF line endings and "" escapes. */
declare function parseCsv(text: string): ParsedCsv;
/** Turn parsed rows into objects keyed by header. */
declare function csvToObjects(parsed: ParsedCsv): Array<Record<string, string>>;

interface BattingFact {
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    dismissalType: DismissalType;
}
interface BattingAgg {
    /** Innings where the player actually batted (DID_NOT_BAT excluded). */
    inningsBatted: number;
    notOuts: number;
    /** Innings dismissed - the average denominator (not-out & retired hurt excluded). */
    dismissals: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    fifties: number;
    hundreds: number;
    highScore: number;
    highScoreNotOut: boolean;
}
declare const EMPTY_BATTING_AGG: BattingAgg;
declare function foldBatting(facts: BattingFact[]): BattingAgg;
/** runs / dismissals; null when never dismissed (renders "-"). */
declare function battingAverage(runs: number, dismissals: number): number | null;
/** runs / balls * 100; null when no balls recorded (renders "-"). */
declare function battingStrikeRate(runs: number, balls: number): number | null;
/** "40*" when not out, plain number otherwise. */
declare function formatHighScore(agg: {
    highScore: number;
    highScoreNotOut: boolean;
    inningsBatted?: number;
}): string;

interface BowlingFact {
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
}
interface BowlingFigures {
    wickets: number;
    runsConceded: number;
}
interface BowlingAgg {
    inningsBowled: number;
    balls: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
    /** Best single-innings figures: most wickets, then fewest runs. */
    best: BowlingFigures | null;
}
declare const EMPTY_BOWLING_AGG: BowlingAgg;
/** Best figures comparator: more wickets wins; fewer runs breaks ties. */
declare function compareFigures(a: BowlingFigures, b: BowlingFigures): number;
declare function foldBowling(facts: BowlingFact[]): BowlingAgg;
/** runs conceded / wickets; null when no wickets (renders "-"). */
declare function bowlingAverage(runsConceded: number, wickets: number): number | null;
/** runs conceded per over (decimal overs from legal balls). */
declare function economyRate(runsConceded: number, balls: number, ballsPerOver?: number): number | null;
/** legal balls / wickets; null when no wickets (renders "-"). */
declare function bowlingStrikeRate(balls: number, wickets: number): number | null;
/** "2/18" style display; "-" when the bowler never bowled. */
declare function formatFigures(figures: BowlingFigures | null, bowled: boolean): string;
declare function formatBowlingOvers(balls: number, ballsPerOver?: number): string;

interface DismissalFact {
    playerId: string;
    dismissalType: DismissalType;
    fielderId?: string | null;
    secondFielderId?: string | null;
}
interface FieldingAgg {
    catches: number;
    stumpings: number;
    runOutsDirect: number;
    runOutsAssisted: number;
}
declare const EMPTY_FIELDING_AGG: FieldingAgg;
declare function runOutsTotal(agg: FieldingAgg): number;
/** Derive one player's fielding stats from every dismissal they were involved in. */
declare function foldFielding(playerId: string, facts: DismissalFact[]): FieldingAgg;

interface CareerMatchInfo {
    matchId: string;
    /** The player's team in that match (teams change every tournament). */
    teamId: string;
    status: MatchStatus;
    resultType: ResultType | null;
    winnerTeamId: string | null;
    dataCompleteness: DataCompleteness;
    /** Legal balls bowled across both innings (NO_RESULT "was play possible" rule). */
    legalBallsBowled: number;
    playerOfMatch: boolean;
}
interface CareerInput {
    /** The player the cache belongs to (fielding credits are folded for them). */
    playerId: string;
    matches: CareerMatchInfo[];
    batting: (BattingFact & {
        matchId: string;
    })[];
    bowling: (BowlingFact & {
        matchId: string;
    })[];
    /** Dismissals from those matches; only rows crediting the player contribute. */
    dismissals: (DismissalFact & {
        matchId: string;
    })[];
}
interface PlayerCareerStats {
    matchesPlayed: number;
    wins: number;
    playerOfMatchCount: number;
    batting: BattingAgg;
    bowling: BowlingAgg;
    fielding: FieldingAgg;
}
declare const EMPTY_CAREER_STATS: PlayerCareerStats;
/** Does this match count towards "played" (Section 7)? */
declare function countsAsPlayed(m: CareerMatchInfo, settings: SystemSettings): boolean;
/** Do full-scorecard entries from this match feed batting/bowling aggregates? */
declare function countsForEntries(m: CareerMatchInfo): boolean;
declare function computeCareer(input: CareerInput, settings: SystemSettings): PlayerCareerStats;

declare const leaderboardMetrics: readonly ["MOST_RUNS", "MOST_WICKETS", "BEST_BATTING_AVERAGE", "BEST_BOWLING_AVERAGE", "BEST_STRIKE_RATE", "BEST_ECONOMY", "MOST_CATCHES", "MOST_STUMPINGS", "MOST_RUN_OUTS", "MOST_PLAYER_OF_MATCH", "MOST_FIFTIES", "MOST_HUNDREDS"];
type LeaderboardMetric = (typeof leaderboardMetrics)[number];
interface LeaderboardCareer {
    playerId: string;
    stats: PlayerCareerStats;
}
interface LeaderboardRow extends LeaderboardCareer {
    value: number;
    rank: number;
}
interface LeaderboardResult {
    rows: LeaderboardRow[];
    /** Players excluded because of qualification minimums or uncomputable value. */
    excluded: number;
    note: string | null;
}
declare function metricValue(stats: PlayerCareerStats, metric: LeaderboardMetric, ballsPerOver: number): number | null;
declare function buildLeaderboard(careers: LeaderboardCareer[], metric: LeaderboardMetric, settings: SystemSettings): LeaderboardResult;

declare const paginationQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
}, {
    page?: number | undefined;
    pageSize?: number | undefined;
}>;
type PaginationQuery = z.infer<typeof paginationQuerySchema>;
interface Paged<T> {
    items: T[];
    page: number;
    pageSize: number;
    total: number;
}
declare const orderSchema: z.ZodDefault<z.ZodEnum<["asc", "desc"]>>;
/** Slug generation target: lowercase, alphanumeric + hyphens. */
declare const slugSchema: z.ZodString;
declare function slugify(input: string): string;
declare const reasonSchema: z.ZodString;
/** Standard error envelope shape (Section 3). */
interface ApiErrorBody {
    error: {
        code: string;
        message: string;
        fieldErrors?: Record<string, string[]>;
    };
}

declare const loginInputSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
type LoginInput = z.infer<typeof loginInputSchema>;
declare const changePasswordInputSchema: z.ZodObject<{
    currentPassword: z.ZodString;
    newPassword: z.ZodString;
}, "strip", z.ZodTypeAny, {
    currentPassword: string;
    newPassword: string;
}, {
    currentPassword: string;
    newPassword: string;
}>;
type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
declare const createUserInputSchema: z.ZodObject<{
    email: z.ZodString;
    name: z.ZodString;
    password: z.ZodString;
    role: z.ZodDefault<z.ZodEnum<["ADMIN", "SUPER_ADMIN"]>>;
    mustChangePassword: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    name: string;
    email: string;
    password: string;
    role: "ADMIN" | "SUPER_ADMIN";
    mustChangePassword: boolean;
}, {
    name: string;
    email: string;
    password: string;
    role?: "ADMIN" | "SUPER_ADMIN" | undefined;
    mustChangePassword?: boolean | undefined;
}>;
type CreateUserInput = z.infer<typeof createUserInputSchema>;
declare const updateUserInputSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    role: z.ZodOptional<z.ZodEnum<["ADMIN", "SUPER_ADMIN"]>>;
    isActive: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    role?: "ADMIN" | "SUPER_ADMIN" | undefined;
    isActive?: boolean | undefined;
}, {
    name?: string | undefined;
    role?: "ADMIN" | "SUPER_ADMIN" | undefined;
    isActive?: boolean | undefined;
}>;
type UpdateUserInput = z.infer<typeof updateUserInputSchema>;
declare const adminResetPasswordInputSchema: z.ZodObject<{
    password: z.ZodString;
    mustChangePassword: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    password: string;
    mustChangePassword: boolean;
}, {
    password: string;
    mustChangePassword?: boolean | undefined;
}>;
type AdminResetPasswordInput = z.infer<typeof adminResetPasswordInputSchema>;
interface SessionUser {
    id: string;
    email: string;
    name: string;
    role: "ADMIN" | "SUPER_ADMIN";
    mustChangePassword: boolean;
}

/**
 * A profile photo is either a file managed by this API (`/uploads/...`), a
 * Supabase Storage public object, or another secure https URL. The database
 * only ever stores this reference - never the image bytes.
 */
declare const photoUrlSchema: z.ZodEffects<z.ZodString, string, string>;
declare const createPlayerInputSchema: z.ZodObject<{
    firstName: z.ZodString;
    lastName: z.ZodString;
    displayName: z.ZodOptional<z.ZodString>;
    playingRole: z.ZodEnum<["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]>;
    battingStyle: z.ZodEnum<["RIGHT_HAND", "LEFT_HAND"]>;
    bowlingStyle: z.ZodDefault<z.ZodEnum<["NONE", "RIGHT_ARM_MEDIUM", "RIGHT_ARM_FAST", "RIGHT_ARM_OFF_BREAK", "RIGHT_ARM_LEG_BREAK", "LEFT_ARM_MEDIUM", "LEFT_ARM_FAST", "LEFT_ARM_ORTHODOX", "RIGHT_ARM", "LEFT_ARM"]>>;
    bio: z.ZodOptional<z.ZodString>;
    dateOfBirth: z.ZodOptional<z.ZodDate>;
    photoUrl: z.ZodNullable<z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>>;
}, "strip", z.ZodTypeAny, {
    firstName: string;
    lastName: string;
    playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
    battingStyle: "RIGHT_HAND" | "LEFT_HAND";
    bowlingStyle: "NONE" | "RIGHT_ARM_MEDIUM" | "RIGHT_ARM_FAST" | "RIGHT_ARM_OFF_BREAK" | "RIGHT_ARM_LEG_BREAK" | "LEFT_ARM_MEDIUM" | "LEFT_ARM_FAST" | "LEFT_ARM_ORTHODOX" | "RIGHT_ARM" | "LEFT_ARM";
    displayName?: string | undefined;
    bio?: string | undefined;
    dateOfBirth?: Date | undefined;
    photoUrl?: string | null | undefined;
}, {
    firstName: string;
    lastName: string;
    playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
    battingStyle: "RIGHT_HAND" | "LEFT_HAND";
    displayName?: string | undefined;
    bowlingStyle?: "NONE" | "RIGHT_ARM_MEDIUM" | "RIGHT_ARM_FAST" | "RIGHT_ARM_OFF_BREAK" | "RIGHT_ARM_LEG_BREAK" | "LEFT_ARM_MEDIUM" | "LEFT_ARM_FAST" | "LEFT_ARM_ORTHODOX" | "RIGHT_ARM" | "LEFT_ARM" | undefined;
    bio?: string | undefined;
    dateOfBirth?: Date | undefined;
    photoUrl?: string | null | undefined;
}>;
type CreatePlayerInput = z.infer<typeof createPlayerInputSchema>;
declare const updatePlayerInputSchema: z.ZodObject<{
    firstName: z.ZodOptional<z.ZodString>;
    lastName: z.ZodOptional<z.ZodString>;
    displayName: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    playingRole: z.ZodOptional<z.ZodEnum<["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]>>;
    battingStyle: z.ZodOptional<z.ZodEnum<["RIGHT_HAND", "LEFT_HAND"]>>;
    bowlingStyle: z.ZodOptional<z.ZodDefault<z.ZodEnum<["NONE", "RIGHT_ARM_MEDIUM", "RIGHT_ARM_FAST", "RIGHT_ARM_OFF_BREAK", "RIGHT_ARM_LEG_BREAK", "LEFT_ARM_MEDIUM", "LEFT_ARM_FAST", "LEFT_ARM_ORTHODOX", "RIGHT_ARM", "LEFT_ARM"]>>>;
    bio: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    dateOfBirth: z.ZodOptional<z.ZodOptional<z.ZodDate>>;
    photoUrl: z.ZodOptional<z.ZodNullable<z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>>>;
} & {
    isActive: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    isActive?: boolean | undefined;
    firstName?: string | undefined;
    lastName?: string | undefined;
    displayName?: string | undefined;
    playingRole?: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER" | undefined;
    battingStyle?: "RIGHT_HAND" | "LEFT_HAND" | undefined;
    bowlingStyle?: "NONE" | "RIGHT_ARM_MEDIUM" | "RIGHT_ARM_FAST" | "RIGHT_ARM_OFF_BREAK" | "RIGHT_ARM_LEG_BREAK" | "LEFT_ARM_MEDIUM" | "LEFT_ARM_FAST" | "LEFT_ARM_ORTHODOX" | "RIGHT_ARM" | "LEFT_ARM" | undefined;
    bio?: string | undefined;
    dateOfBirth?: Date | undefined;
    photoUrl?: string | null | undefined;
}, {
    isActive?: boolean | undefined;
    firstName?: string | undefined;
    lastName?: string | undefined;
    displayName?: string | undefined;
    playingRole?: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER" | undefined;
    battingStyle?: "RIGHT_HAND" | "LEFT_HAND" | undefined;
    bowlingStyle?: "NONE" | "RIGHT_ARM_MEDIUM" | "RIGHT_ARM_FAST" | "RIGHT_ARM_OFF_BREAK" | "RIGHT_ARM_LEG_BREAK" | "LEFT_ARM_MEDIUM" | "LEFT_ARM_FAST" | "LEFT_ARM_ORTHODOX" | "RIGHT_ARM" | "LEFT_ARM" | undefined;
    bio?: string | undefined;
    dateOfBirth?: Date | undefined;
    photoUrl?: string | null | undefined;
}>;
type UpdatePlayerInput = z.infer<typeof updatePlayerInputSchema>;
declare const mergePlayersInputSchema: z.ZodEffects<z.ZodObject<{
    winnerId: z.ZodString;
    loserId: z.ZodString;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    winnerId: string;
    loserId: string;
    reason: string;
}, {
    winnerId: string;
    loserId: string;
    reason: string;
}>, {
    winnerId: string;
    loserId: string;
    reason: string;
}, {
    winnerId: string;
    loserId: string;
    reason: string;
}>;
type MergePlayersInput = z.infer<typeof mergePlayersInputSchema>;
declare const playerQuerySchema: z.ZodObject<{
    q: z.ZodOptional<z.ZodString>;
    role: z.ZodOptional<z.ZodEnum<["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]>>;
    active: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    sort: z.ZodDefault<z.ZodEnum<["name", "runs", "wickets", "catches", "newest"]>>;
    order: z.ZodOptional<z.ZodEnum<["asc", "desc"]>>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    sort: "name" | "wickets" | "runs" | "catches" | "newest";
    page: number;
    pageSize: number;
    role?: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER" | undefined;
    q?: string | undefined;
    active?: "true" | "false" | undefined;
    order?: "asc" | "desc" | undefined;
}, {
    sort?: "name" | "wickets" | "runs" | "catches" | "newest" | undefined;
    page?: number | undefined;
    pageSize?: number | undefined;
    role?: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER" | undefined;
    q?: string | undefined;
    active?: "true" | "false" | undefined;
    order?: "asc" | "desc" | undefined;
}>;
type PlayerQuery = z.infer<typeof playerQuerySchema>;
declare const duplicateSearchSchema: z.ZodObject<{
    name: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
}, {
    name: string;
}>;
declare const playerRegistrationInputSchema: z.ZodObject<{
    fullName: z.ZodString;
    contactNumber: z.ZodString;
    playingRole: z.ZodEnum<["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]>;
    photoUrl: z.ZodNullable<z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>>;
    bio: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
    fullName: string;
    contactNumber: string;
    bio?: string | null | undefined;
    photoUrl?: string | null | undefined;
}, {
    playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
    fullName: string;
    contactNumber: string;
    bio?: string | null | undefined;
    photoUrl?: string | null | undefined;
}>;
type PlayerRegistrationInput = z.infer<typeof playerRegistrationInputSchema>;
declare const registrationActionSchema: z.ZodObject<{
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reason?: string | undefined;
}, {
    reason?: string | undefined;
}>;
type RegistrationAction = z.infer<typeof registrationActionSchema>;

declare const createTournamentInputSchema: z.ZodObject<{
    name: z.ZodString;
    status: z.ZodDefault<z.ZodEnum<["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"]>>;
    startDate: z.ZodDate;
    endDate: z.ZodNullable<z.ZodOptional<z.ZodDate>>;
    venue: z.ZodString;
    oversPerInnings: z.ZodDefault<z.ZodNumber>;
    playersPerSide: z.ZodDefault<z.ZodNumber>;
    maxSquadSize: z.ZodDefault<z.ZodNumber>;
    maxTeams: z.ZodNullable<z.ZodOptional<z.ZodNumber>>;
    pointsForWin: z.ZodDefault<z.ZodNumber>;
    pointsForTie: z.ZodDefault<z.ZodNumber>;
    pointsForNoResult: z.ZodDefault<z.ZodNumber>;
    knockoutTeams: z.ZodDefault<z.ZodUnion<[z.ZodLiteral<0>, z.ZodLiteral<2>, z.ZodLiteral<4>, z.ZodLiteral<8>, z.ZodLiteral<16>]>>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    pointsForWin: number;
    pointsForTie: number;
    pointsForNoResult: number;
    status: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED";
    name: string;
    startDate: Date;
    venue: string;
    oversPerInnings: number;
    playersPerSide: number;
    maxSquadSize: number;
    knockoutTeams: 0 | 2 | 4 | 8 | 16;
    endDate?: Date | null | undefined;
    maxTeams?: number | null | undefined;
    notes?: string | undefined;
}, {
    name: string;
    startDate: Date;
    venue: string;
    pointsForWin?: number | undefined;
    pointsForTie?: number | undefined;
    pointsForNoResult?: number | undefined;
    status?: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED" | undefined;
    endDate?: Date | null | undefined;
    oversPerInnings?: number | undefined;
    playersPerSide?: number | undefined;
    maxSquadSize?: number | undefined;
    maxTeams?: number | null | undefined;
    knockoutTeams?: 0 | 2 | 4 | 8 | 16 | undefined;
    notes?: string | undefined;
}>;
type CreateTournamentInput = z.infer<typeof createTournamentInputSchema>;
declare const updateTournamentInputSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodDefault<z.ZodEnum<["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"]>>>;
    startDate: z.ZodOptional<z.ZodDate>;
    endDate: z.ZodOptional<z.ZodNullable<z.ZodOptional<z.ZodDate>>>;
    venue: z.ZodOptional<z.ZodString>;
    oversPerInnings: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    playersPerSide: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    maxSquadSize: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    maxTeams: z.ZodOptional<z.ZodNullable<z.ZodOptional<z.ZodNumber>>>;
    pointsForWin: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    pointsForTie: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    pointsForNoResult: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    knockoutTeams: z.ZodOptional<z.ZodDefault<z.ZodUnion<[z.ZodLiteral<0>, z.ZodLiteral<2>, z.ZodLiteral<4>, z.ZodLiteral<8>, z.ZodLiteral<16>]>>>;
    notes: z.ZodOptional<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    pointsForWin?: number | undefined;
    pointsForTie?: number | undefined;
    pointsForNoResult?: number | undefined;
    status?: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED" | undefined;
    name?: string | undefined;
    startDate?: Date | undefined;
    endDate?: Date | null | undefined;
    venue?: string | undefined;
    oversPerInnings?: number | undefined;
    playersPerSide?: number | undefined;
    maxSquadSize?: number | undefined;
    maxTeams?: number | null | undefined;
    knockoutTeams?: 0 | 2 | 4 | 8 | 16 | undefined;
    notes?: string | undefined;
}, {
    pointsForWin?: number | undefined;
    pointsForTie?: number | undefined;
    pointsForNoResult?: number | undefined;
    status?: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED" | undefined;
    name?: string | undefined;
    startDate?: Date | undefined;
    endDate?: Date | null | undefined;
    venue?: string | undefined;
    oversPerInnings?: number | undefined;
    playersPerSide?: number | undefined;
    maxSquadSize?: number | undefined;
    maxTeams?: number | null | undefined;
    knockoutTeams?: 0 | 2 | 4 | 8 | 16 | undefined;
    notes?: string | undefined;
}>;
type UpdateTournamentInput = z.infer<typeof updateTournamentInputSchema>;
declare const tournamentStatusChangeSchema: z.ZodObject<{
    status: z.ZodEnum<["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"]>;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED";
    reason?: string | undefined;
}, {
    status: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED";
    reason?: string | undefined;
}>;
type TournamentStatusChange = z.infer<typeof tournamentStatusChangeSchema>;
declare const tournamentQuerySchema: z.ZodObject<{
    status: z.ZodOptional<z.ZodEnum<["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "COMPLETED", "POSTPONED", "CANCELLED"]>>;
    year: z.ZodOptional<z.ZodNumber>;
    upcoming: z.ZodOptional<z.ZodEnum<["true", "false"]>>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
    status?: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED" | undefined;
    year?: number | undefined;
    upcoming?: "true" | "false" | undefined;
}, {
    status?: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED" | undefined;
    page?: number | undefined;
    pageSize?: number | undefined;
    year?: number | undefined;
    upcoming?: "true" | "false" | undefined;
}>;
type TournamentQuery = z.infer<typeof tournamentQuerySchema>;
declare const registerPlayerSchema: z.ZodObject<{
    playerId: z.ZodString;
    skillRating: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    playerId: string;
    skillRating?: number | undefined;
}, {
    playerId: string;
    skillRating?: number | undefined;
}>;
type RegisterPlayerInput = z.infer<typeof registerPlayerSchema>;
declare const registrationStatusInputSchema: z.ZodObject<{
    status: z.ZodEnum<["REGISTERED", "WITHDRAWN"]>;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "REGISTERED" | "WITHDRAWN";
    reason?: string | undefined;
}, {
    status: "REGISTERED" | "WITHDRAWN";
    reason?: string | undefined;
}>;
declare const teamPreviewSchema: z.ZodObject<{
    name: z.ZodString;
    colorHex: z.ZodString;
    captainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    viceCaptainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    playerIds: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    name: string;
    colorHex: string;
    playerIds: string[];
    captainPlayerId?: string | null | undefined;
    viceCaptainPlayerId?: string | null | undefined;
}, {
    name: string;
    colorHex: string;
    playerIds: string[];
    captainPlayerId?: string | null | undefined;
    viceCaptainPlayerId?: string | null | undefined;
}>;
type TeamPreview = z.infer<typeof teamPreviewSchema>;
declare const generateTeamsInputSchema: z.ZodObject<{
    mode: z.ZodEnum<["random", "balanced", "manual"]>;
    teamCount: z.ZodNumber;
    /** Visible seed for random mode so the shuffle is reproducible. */
    seed: z.ZodOptional<z.ZodString>;
    /** Optional custom names/colours; otherwise generated (Team 1, Team 2...). */
    teams: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        colorHex: z.ZodString;
        captainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        viceCaptainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        playerIds: z.ZodArray<z.ZodString, "many">;
    }, "strip", z.ZodTypeAny, {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }, {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    mode: "random" | "balanced" | "manual";
    teamCount: number;
    seed?: string | undefined;
    teams?: {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }[] | undefined;
}, {
    mode: "random" | "balanced" | "manual";
    teamCount: number;
    seed?: string | undefined;
    teams?: {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }[] | undefined;
}>;
type GenerateTeamsInput = z.infer<typeof generateTeamsInputSchema>;
declare const confirmTeamsInputSchema: z.ZodObject<{
    teams: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        colorHex: z.ZodString;
        captainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        viceCaptainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        playerIds: z.ZodArray<z.ZodString, "many">;
    }, "strip", z.ZodTypeAny, {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }, {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    teams: {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }[];
}, {
    teams: {
        name: string;
        colorHex: string;
        playerIds: string[];
        captainPlayerId?: string | null | undefined;
        viceCaptainPlayerId?: string | null | undefined;
    }[];
}>;
type ConfirmTeamsInput = z.infer<typeof confirmTeamsInputSchema>;
declare const squadChangeInputSchema: z.ZodObject<{
    playerId: z.ZodString;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
    playerId: string;
}, {
    reason: string;
    playerId: string;
}>;
type SquadChangeInput = z.infer<typeof squadChangeInputSchema>;
declare const assignCaptainInputSchema: z.ZodObject<{
    captainPlayerId: z.ZodNullable<z.ZodString>;
    viceCaptainPlayerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    captainPlayerId: string | null;
    reason?: string | undefined;
    viceCaptainPlayerId?: string | null | undefined;
}, {
    captainPlayerId: string | null;
    reason?: string | undefined;
    viceCaptainPlayerId?: string | null | undefined;
}>;
declare const createMatchInputSchema: z.ZodObject<{
    stage: z.ZodDefault<z.ZodEnum<["LEAGUE", "ROUND_OF_16", "QUARTER", "SEMI", "FINAL", "OTHER"]>>;
    teamAId: z.ZodString;
    teamBId: z.ZodString;
    scheduledAt: z.ZodDate;
    venue: z.ZodOptional<z.ZodString>;
    round: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    teamAId: string;
    stage: "LEAGUE" | "ROUND_OF_16" | "QUARTER" | "SEMI" | "FINAL" | "OTHER";
    teamBId: string;
    scheduledAt: Date;
    venue?: string | undefined;
    round?: number | undefined;
}, {
    teamAId: string;
    teamBId: string;
    scheduledAt: Date;
    venue?: string | undefined;
    stage?: "LEAGUE" | "ROUND_OF_16" | "QUARTER" | "SEMI" | "FINAL" | "OTHER" | undefined;
    round?: number | undefined;
}>;
type CreateMatchInput = z.infer<typeof createMatchInputSchema>;
declare const generateFixturesInputSchema: z.ZodEffects<z.ZodObject<{
    roundRobin: z.ZodDefault<z.ZodBoolean>;
    /** Ordered team ids for an optional single knockout round. */
    knockoutTeamIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    stage: z.ZodDefault<z.ZodEnum<["QUARTER", "SEMI", "FINAL", "OTHER"]>>;
    startDate: z.ZodDate;
    daysBetweenRounds: z.ZodDefault<z.ZodNumber>;
    venue: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    startDate: Date;
    stage: "QUARTER" | "SEMI" | "FINAL" | "OTHER";
    roundRobin: boolean;
    daysBetweenRounds: number;
    venue?: string | undefined;
    knockoutTeamIds?: string[] | undefined;
}, {
    startDate: Date;
    venue?: string | undefined;
    stage?: "QUARTER" | "SEMI" | "FINAL" | "OTHER" | undefined;
    roundRobin?: boolean | undefined;
    knockoutTeamIds?: string[] | undefined;
    daysBetweenRounds?: number | undefined;
}>, {
    startDate: Date;
    stage: "QUARTER" | "SEMI" | "FINAL" | "OTHER";
    roundRobin: boolean;
    daysBetweenRounds: number;
    venue?: string | undefined;
    knockoutTeamIds?: string[] | undefined;
}, {
    startDate: Date;
    venue?: string | undefined;
    stage?: "QUARTER" | "SEMI" | "FINAL" | "OTHER" | undefined;
    roundRobin?: boolean | undefined;
    knockoutTeamIds?: string[] | undefined;
    daysBetweenRounds?: number | undefined;
}>;
type GenerateFixturesInput = z.infer<typeof generateFixturesInputSchema>;
declare const matchStatusInputSchema: z.ZodObject<{
    status: z.ZodEnum<["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]>;
    reason: z.ZodOptional<z.ZodString>;
    scheduledAt: z.ZodOptional<z.ZodDate>;
    resultType: z.ZodOptional<z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>>;
    winnerTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    marginType: z.ZodOptional<z.ZodNullable<z.ZodEnum<["RUNS", "WICKETS"]>>>;
    marginValue: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    resultNote: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    status: "COMPLETED" | "CANCELLED" | "SCHEDULED" | "LIVE" | "ABANDONED" | "NO_RESULT";
    winnerTeamId?: string | null | undefined;
    resultType?: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER" | undefined;
    marginType?: "RUNS" | "WICKETS" | null | undefined;
    resultNote?: string | null | undefined;
    marginValue?: number | null | undefined;
    reason?: string | undefined;
    scheduledAt?: Date | undefined;
}, {
    status: "COMPLETED" | "CANCELLED" | "SCHEDULED" | "LIVE" | "ABANDONED" | "NO_RESULT";
    winnerTeamId?: string | null | undefined;
    resultType?: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER" | undefined;
    marginType?: "RUNS" | "WICKETS" | null | undefined;
    resultNote?: string | null | undefined;
    marginValue?: number | null | undefined;
    reason?: string | undefined;
    scheduledAt?: Date | undefined;
}>;
type MatchStatusInput = z.infer<typeof matchStatusInputSchema>;

declare const battingRowSchema: z.ZodObject<{
    playerId: z.ZodString;
    battingPosition: z.ZodNumber;
    runs: z.ZodNumber;
    balls: z.ZodNumber;
    fours: z.ZodNumber;
    sixes: z.ZodNumber;
    dismissalType: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
    bowlerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    fielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    secondFielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    dismissedAtWicket: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    runs: number;
    playerId: string;
    battingPosition: number;
    balls: number;
    fours: number;
    sixes: number;
    dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
    bowlerId?: string | null | undefined;
    fielderId?: string | null | undefined;
    secondFielderId?: string | null | undefined;
    dismissedAtWicket?: number | null | undefined;
}, {
    runs: number;
    playerId: string;
    battingPosition: number;
    balls: number;
    fours: number;
    sixes: number;
    dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
    bowlerId?: string | null | undefined;
    fielderId?: string | null | undefined;
    secondFielderId?: string | null | undefined;
    dismissedAtWicket?: number | null | undefined;
}>;
type BattingRowSchema = z.infer<typeof battingRowSchema>;
declare const bowlingRowSchema: z.ZodObject<{
    playerId: z.ZodString;
    legalBalls: z.ZodNumber;
    maidens: z.ZodNumber;
    runsConceded: z.ZodNumber;
    wickets: z.ZodNumber;
    wides: z.ZodNumber;
    noBalls: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    wickets: number;
    playerId: string;
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wides: number;
    noBalls: number;
}, {
    wickets: number;
    playerId: string;
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wides: number;
    noBalls: number;
}>;
type BowlingRowSchema = z.infer<typeof bowlingRowSchema>;
declare const totalsOnlyInningsSchema: z.ZodObject<{
    runs: z.ZodNumber;
    wickets: z.ZodNumber;
    legalBalls: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    wickets: number;
    runs: number;
    legalBalls: number;
}, {
    wickets: number;
    runs: number;
    legalBalls: number;
}>;
declare const inningsDraftSchema: z.ZodObject<{
    battingTeamId: z.ZodString;
    bowlingTeamId: z.ZodString;
    mode: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY"]>>;
    battingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
        playerId: z.ZodString;
        battingPosition: z.ZodNumber;
        runs: z.ZodNumber;
        balls: z.ZodNumber;
        fours: z.ZodNumber;
        sixes: z.ZodNumber;
        dismissalType: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
        bowlerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        fielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        secondFielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        dismissedAtWicket: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        runs: number;
        playerId: string;
        battingPosition: number;
        balls: number;
        fours: number;
        sixes: number;
        dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
        bowlerId?: string | null | undefined;
        fielderId?: string | null | undefined;
        secondFielderId?: string | null | undefined;
        dismissedAtWicket?: number | null | undefined;
    }, {
        runs: number;
        playerId: string;
        battingPosition: number;
        balls: number;
        fours: number;
        sixes: number;
        dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
        bowlerId?: string | null | undefined;
        fielderId?: string | null | undefined;
        secondFielderId?: string | null | undefined;
        dismissedAtWicket?: number | null | undefined;
    }>, "many">>;
    bowlingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
        playerId: z.ZodString;
        legalBalls: z.ZodNumber;
        maidens: z.ZodNumber;
        runsConceded: z.ZodNumber;
        wickets: z.ZodNumber;
        wides: z.ZodNumber;
        noBalls: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        wickets: number;
        playerId: string;
        legalBalls: number;
        maidens: number;
        runsConceded: number;
        wides: number;
        noBalls: number;
    }, {
        wickets: number;
        playerId: string;
        legalBalls: number;
        maidens: number;
        runsConceded: number;
        wides: number;
        noBalls: number;
    }>, "many">>;
    byes: z.ZodNumber;
    legByes: z.ZodNumber;
    penaltyRuns: z.ZodNumber;
    totalRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    totalsOnly: z.ZodOptional<z.ZodNullable<z.ZodObject<{
        runs: z.ZodNumber;
        wickets: z.ZodNumber;
        legalBalls: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        wickets: number;
        runs: number;
        legalBalls: number;
    }, {
        wickets: number;
        runs: number;
        legalBalls: number;
    }>>>;
    isDeclared: z.ZodOptional<z.ZodBoolean>;
    targetRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    battingRows: {
        runs: number;
        playerId: string;
        battingPosition: number;
        balls: number;
        fours: number;
        sixes: number;
        dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
        bowlerId?: string | null | undefined;
        fielderId?: string | null | undefined;
        secondFielderId?: string | null | undefined;
        dismissedAtWicket?: number | null | undefined;
    }[];
    byes: number;
    legByes: number;
    penaltyRuns: number;
    bowlingRows: {
        wickets: number;
        playerId: string;
        legalBalls: number;
        maidens: number;
        runsConceded: number;
        wides: number;
        noBalls: number;
    }[];
    mode: "FULL" | "TOTALS_ONLY";
    battingTeamId: string;
    bowlingTeamId: string;
    totalsOnly?: {
        wickets: number;
        runs: number;
        legalBalls: number;
    } | null | undefined;
    totalRuns?: number | null | undefined;
    isDeclared?: boolean | undefined;
    targetRuns?: number | null | undefined;
}, {
    byes: number;
    legByes: number;
    penaltyRuns: number;
    battingTeamId: string;
    bowlingTeamId: string;
    totalsOnly?: {
        wickets: number;
        runs: number;
        legalBalls: number;
    } | null | undefined;
    battingRows?: {
        runs: number;
        playerId: string;
        battingPosition: number;
        balls: number;
        fours: number;
        sixes: number;
        dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
        bowlerId?: string | null | undefined;
        fielderId?: string | null | undefined;
        secondFielderId?: string | null | undefined;
        dismissedAtWicket?: number | null | undefined;
    }[] | undefined;
    bowlingRows?: {
        wickets: number;
        playerId: string;
        legalBalls: number;
        maidens: number;
        runsConceded: number;
        wides: number;
        noBalls: number;
    }[] | undefined;
    totalRuns?: number | null | undefined;
    mode?: "FULL" | "TOTALS_ONLY" | undefined;
    isDeclared?: boolean | undefined;
    targetRuns?: number | null | undefined;
}>;
type InningsDraftSchema = z.infer<typeof inningsDraftSchema>;
declare const teamPlayerInputSchema: z.ZodObject<{
    playerId: z.ZodString;
    isCaptain: z.ZodDefault<z.ZodBoolean>;
    isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
    didNotBat: z.ZodDefault<z.ZodBoolean>;
    isSubstitute: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    playerId: string;
    isCaptain: boolean;
    isWicketkeeper: boolean;
    didNotBat: boolean;
    isSubstitute: boolean;
}, {
    playerId: string;
    isCaptain?: boolean | undefined;
    isWicketkeeper?: boolean | undefined;
    didNotBat?: boolean | undefined;
    isSubstitute?: boolean | undefined;
}>;
type TeamPlayerSchema = z.infer<typeof teamPlayerInputSchema>;
declare const resultOverrideSchema: z.ZodObject<{
    resultType: z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>;
    winnerTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    marginType: z.ZodOptional<z.ZodNullable<z.ZodEnum<["RUNS", "WICKETS"]>>>;
    marginValue: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    resultNote: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
    reason: string;
    winnerTeamId?: string | null | undefined;
    marginType?: "RUNS" | "WICKETS" | null | undefined;
    resultNote?: string | null | undefined;
    marginValue?: number | null | undefined;
}, {
    resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
    reason: string;
    winnerTeamId?: string | null | undefined;
    marginType?: "RUNS" | "WICKETS" | null | undefined;
    resultNote?: string | null | undefined;
    marginValue?: number | null | undefined;
}>;
type ResultOverrideInput = z.infer<typeof resultOverrideSchema>;
declare const scoringDraftSchema: z.ZodObject<{
    tossWonByTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    tossDecision: z.ZodOptional<z.ZodNullable<z.ZodEnum<["BAT", "BOWL"]>>>;
    teamAPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
        playerId: z.ZodString;
        isCaptain: z.ZodDefault<z.ZodBoolean>;
        isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
        didNotBat: z.ZodDefault<z.ZodBoolean>;
        isSubstitute: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        playerId: string;
        isCaptain: boolean;
        isWicketkeeper: boolean;
        didNotBat: boolean;
        isSubstitute: boolean;
    }, {
        playerId: string;
        isCaptain?: boolean | undefined;
        isWicketkeeper?: boolean | undefined;
        didNotBat?: boolean | undefined;
        isSubstitute?: boolean | undefined;
    }>, "many">>;
    teamBPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
        playerId: z.ZodString;
        isCaptain: z.ZodDefault<z.ZodBoolean>;
        isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
        didNotBat: z.ZodDefault<z.ZodBoolean>;
        isSubstitute: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        playerId: string;
        isCaptain: boolean;
        isWicketkeeper: boolean;
        didNotBat: boolean;
        isSubstitute: boolean;
    }, {
        playerId: string;
        isCaptain?: boolean | undefined;
        isWicketkeeper?: boolean | undefined;
        didNotBat?: boolean | undefined;
        isSubstitute?: boolean | undefined;
    }>, "many">>;
    innings: z.ZodDefault<z.ZodArray<z.ZodObject<{
        battingTeamId: z.ZodString;
        bowlingTeamId: z.ZodString;
        mode: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY"]>>;
        battingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            battingPosition: z.ZodNumber;
            runs: z.ZodNumber;
            balls: z.ZodNumber;
            fours: z.ZodNumber;
            sixes: z.ZodNumber;
            dismissalType: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
            bowlerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            fielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            secondFielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            dismissedAtWicket: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        }, "strip", z.ZodTypeAny, {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }, {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }>, "many">>;
        bowlingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            legalBalls: z.ZodNumber;
            maidens: z.ZodNumber;
            runsConceded: z.ZodNumber;
            wickets: z.ZodNumber;
            wides: z.ZodNumber;
            noBalls: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }, {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }>, "many">>;
        byes: z.ZodNumber;
        legByes: z.ZodNumber;
        penaltyRuns: z.ZodNumber;
        totalRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        totalsOnly: z.ZodOptional<z.ZodNullable<z.ZodObject<{
            runs: z.ZodNumber;
            wickets: z.ZodNumber;
            legalBalls: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            wickets: number;
            runs: number;
            legalBalls: number;
        }, {
            wickets: number;
            runs: number;
            legalBalls: number;
        }>>>;
        isDeclared: z.ZodOptional<z.ZodBoolean>;
        targetRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        battingRows: {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }[];
        byes: number;
        legByes: number;
        penaltyRuns: number;
        bowlingRows: {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }[];
        mode: "FULL" | "TOTALS_ONLY";
        battingTeamId: string;
        bowlingTeamId: string;
        totalsOnly?: {
            wickets: number;
            runs: number;
            legalBalls: number;
        } | null | undefined;
        totalRuns?: number | null | undefined;
        isDeclared?: boolean | undefined;
        targetRuns?: number | null | undefined;
    }, {
        byes: number;
        legByes: number;
        penaltyRuns: number;
        battingTeamId: string;
        bowlingTeamId: string;
        totalsOnly?: {
            wickets: number;
            runs: number;
            legalBalls: number;
        } | null | undefined;
        battingRows?: {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }[] | undefined;
        bowlingRows?: {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }[] | undefined;
        totalRuns?: number | null | undefined;
        mode?: "FULL" | "TOTALS_ONLY" | undefined;
        isDeclared?: boolean | undefined;
        targetRuns?: number | null | undefined;
    }>, "many">>;
    playerOfMatchId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    resultOverride: z.ZodOptional<z.ZodNullable<z.ZodObject<{
        resultType: z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>;
        winnerTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        marginType: z.ZodOptional<z.ZodNullable<z.ZodEnum<["RUNS", "WICKETS"]>>>;
        marginValue: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        resultNote: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        reason: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
        reason: string;
        winnerTeamId?: string | null | undefined;
        marginType?: "RUNS" | "WICKETS" | null | undefined;
        resultNote?: string | null | undefined;
        marginValue?: number | null | undefined;
    }, {
        resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
        reason: string;
        winnerTeamId?: string | null | undefined;
        marginType?: "RUNS" | "WICKETS" | null | undefined;
        resultNote?: string | null | undefined;
        marginValue?: number | null | undefined;
    }>>>;
    dataCompleteness: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY", "PARTIAL"]>>;
}, "strip", z.ZodTypeAny, {
    innings: {
        battingRows: {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }[];
        byes: number;
        legByes: number;
        penaltyRuns: number;
        bowlingRows: {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }[];
        mode: "FULL" | "TOTALS_ONLY";
        battingTeamId: string;
        bowlingTeamId: string;
        totalsOnly?: {
            wickets: number;
            runs: number;
            legalBalls: number;
        } | null | undefined;
        totalRuns?: number | null | undefined;
        isDeclared?: boolean | undefined;
        targetRuns?: number | null | undefined;
    }[];
    teamAPlayers: {
        playerId: string;
        isCaptain: boolean;
        isWicketkeeper: boolean;
        didNotBat: boolean;
        isSubstitute: boolean;
    }[];
    teamBPlayers: {
        playerId: string;
        isCaptain: boolean;
        isWicketkeeper: boolean;
        didNotBat: boolean;
        isSubstitute: boolean;
    }[];
    dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
    playerOfMatchId?: string | null | undefined;
    tossWonByTeamId?: string | null | undefined;
    tossDecision?: "BAT" | "BOWL" | null | undefined;
    resultOverride?: {
        resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
        reason: string;
        winnerTeamId?: string | null | undefined;
        marginType?: "RUNS" | "WICKETS" | null | undefined;
        resultNote?: string | null | undefined;
        marginValue?: number | null | undefined;
    } | null | undefined;
}, {
    innings?: {
        byes: number;
        legByes: number;
        penaltyRuns: number;
        battingTeamId: string;
        bowlingTeamId: string;
        totalsOnly?: {
            wickets: number;
            runs: number;
            legalBalls: number;
        } | null | undefined;
        battingRows?: {
            runs: number;
            playerId: string;
            battingPosition: number;
            balls: number;
            fours: number;
            sixes: number;
            dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
            bowlerId?: string | null | undefined;
            fielderId?: string | null | undefined;
            secondFielderId?: string | null | undefined;
            dismissedAtWicket?: number | null | undefined;
        }[] | undefined;
        bowlingRows?: {
            wickets: number;
            playerId: string;
            legalBalls: number;
            maidens: number;
            runsConceded: number;
            wides: number;
            noBalls: number;
        }[] | undefined;
        totalRuns?: number | null | undefined;
        mode?: "FULL" | "TOTALS_ONLY" | undefined;
        isDeclared?: boolean | undefined;
        targetRuns?: number | null | undefined;
    }[] | undefined;
    teamAPlayers?: {
        playerId: string;
        isCaptain?: boolean | undefined;
        isWicketkeeper?: boolean | undefined;
        didNotBat?: boolean | undefined;
        isSubstitute?: boolean | undefined;
    }[] | undefined;
    teamBPlayers?: {
        playerId: string;
        isCaptain?: boolean | undefined;
        isWicketkeeper?: boolean | undefined;
        didNotBat?: boolean | undefined;
        isSubstitute?: boolean | undefined;
    }[] | undefined;
    playerOfMatchId?: string | null | undefined;
    tossWonByTeamId?: string | null | undefined;
    tossDecision?: "BAT" | "BOWL" | null | undefined;
    resultOverride?: {
        resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
        reason: string;
        winnerTeamId?: string | null | undefined;
        marginType?: "RUNS" | "WICKETS" | null | undefined;
        resultNote?: string | null | undefined;
        marginValue?: number | null | undefined;
    } | null | undefined;
    dataCompleteness?: "FULL" | "TOTALS_ONLY" | "PARTIAL" | undefined;
}>;
type ScoringDraft = z.infer<typeof scoringDraftSchema>;
declare const saveDraftInputSchema: z.ZodObject<{
    /** Last version the client saw; mismatch = conflict (Section 13). */
    version: z.ZodNumber;
    data: z.ZodObject<{
        tossWonByTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        tossDecision: z.ZodOptional<z.ZodNullable<z.ZodEnum<["BAT", "BOWL"]>>>;
        teamAPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            isCaptain: z.ZodDefault<z.ZodBoolean>;
            isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
            didNotBat: z.ZodDefault<z.ZodBoolean>;
            isSubstitute: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }, {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }>, "many">>;
        teamBPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            isCaptain: z.ZodDefault<z.ZodBoolean>;
            isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
            didNotBat: z.ZodDefault<z.ZodBoolean>;
            isSubstitute: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }, {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }>, "many">>;
        innings: z.ZodDefault<z.ZodArray<z.ZodObject<{
            battingTeamId: z.ZodString;
            bowlingTeamId: z.ZodString;
            mode: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY"]>>;
            battingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
                playerId: z.ZodString;
                battingPosition: z.ZodNumber;
                runs: z.ZodNumber;
                balls: z.ZodNumber;
                fours: z.ZodNumber;
                sixes: z.ZodNumber;
                dismissalType: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
                bowlerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                fielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                secondFielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                dismissedAtWicket: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            }, "strip", z.ZodTypeAny, {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }, {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }>, "many">>;
            bowlingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
                playerId: z.ZodString;
                legalBalls: z.ZodNumber;
                maidens: z.ZodNumber;
                runsConceded: z.ZodNumber;
                wickets: z.ZodNumber;
                wides: z.ZodNumber;
                noBalls: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }, {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }>, "many">>;
            byes: z.ZodNumber;
            legByes: z.ZodNumber;
            penaltyRuns: z.ZodNumber;
            totalRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            totalsOnly: z.ZodOptional<z.ZodNullable<z.ZodObject<{
                runs: z.ZodNumber;
                wickets: z.ZodNumber;
                legalBalls: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                wickets: number;
                runs: number;
                legalBalls: number;
            }, {
                wickets: number;
                runs: number;
                legalBalls: number;
            }>>>;
            isDeclared: z.ZodOptional<z.ZodBoolean>;
            targetRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        }, "strip", z.ZodTypeAny, {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }, {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }>, "many">>;
        playerOfMatchId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        resultOverride: z.ZodOptional<z.ZodNullable<z.ZodObject<{
            resultType: z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>;
            winnerTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            marginType: z.ZodOptional<z.ZodNullable<z.ZodEnum<["RUNS", "WICKETS"]>>>;
            marginValue: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            resultNote: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            reason: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        }, {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        }>>>;
        dataCompleteness: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY", "PARTIAL"]>>;
    }, "strip", z.ZodTypeAny, {
        innings: {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[];
        teamAPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        teamBPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
    }, {
        innings?: {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[] | undefined;
        teamAPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        teamBPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
        dataCompleteness?: "FULL" | "TOTALS_ONLY" | "PARTIAL" | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    version: number;
    data: {
        innings: {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[];
        teamAPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        teamBPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
    };
}, {
    version: number;
    data: {
        innings?: {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[] | undefined;
        teamAPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        teamBPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
        dataCompleteness?: "FULL" | "TOTALS_ONLY" | "PARTIAL" | undefined;
    };
}>;
type SaveDraftInput = z.infer<typeof saveDraftInputSchema>;
declare const finalizeMatchInputSchema: z.ZodObject<{
    /** Optimistic concurrency token; omit for idempotent retries. */
    expectedVersion: z.ZodOptional<z.ZodNumber>;
    /** Optional idempotency key; repeated submissions never double-count. */
    idempotencyKey: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    expectedVersion?: number | undefined;
    idempotencyKey?: string | undefined;
}, {
    expectedVersion?: number | undefined;
    idempotencyKey?: string | undefined;
}>;
type FinalizeMatchInput = z.infer<typeof finalizeMatchInputSchema>;
declare const correctScorecardInputSchema: z.ZodObject<{
    data: z.ZodObject<{
        tossWonByTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        tossDecision: z.ZodOptional<z.ZodNullable<z.ZodEnum<["BAT", "BOWL"]>>>;
        teamAPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            isCaptain: z.ZodDefault<z.ZodBoolean>;
            isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
            didNotBat: z.ZodDefault<z.ZodBoolean>;
            isSubstitute: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }, {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }>, "many">>;
        teamBPlayers: z.ZodDefault<z.ZodArray<z.ZodObject<{
            playerId: z.ZodString;
            isCaptain: z.ZodDefault<z.ZodBoolean>;
            isWicketkeeper: z.ZodDefault<z.ZodBoolean>;
            didNotBat: z.ZodDefault<z.ZodBoolean>;
            isSubstitute: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }, {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }>, "many">>;
        innings: z.ZodDefault<z.ZodArray<z.ZodObject<{
            battingTeamId: z.ZodString;
            bowlingTeamId: z.ZodString;
            mode: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY"]>>;
            battingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
                playerId: z.ZodString;
                battingPosition: z.ZodNumber;
                runs: z.ZodNumber;
                balls: z.ZodNumber;
                fours: z.ZodNumber;
                sixes: z.ZodNumber;
                dismissalType: z.ZodEnum<["NOT_OUT", "BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT", "RETIRED_OUT", "OBSTRUCTING", "TIMED_OUT", "DID_NOT_BAT"]>;
                bowlerId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                fielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                secondFielderId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
                dismissedAtWicket: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            }, "strip", z.ZodTypeAny, {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }, {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }>, "many">>;
            bowlingRows: z.ZodDefault<z.ZodArray<z.ZodObject<{
                playerId: z.ZodString;
                legalBalls: z.ZodNumber;
                maidens: z.ZodNumber;
                runsConceded: z.ZodNumber;
                wickets: z.ZodNumber;
                wides: z.ZodNumber;
                noBalls: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }, {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }>, "many">>;
            byes: z.ZodNumber;
            legByes: z.ZodNumber;
            penaltyRuns: z.ZodNumber;
            totalRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            totalsOnly: z.ZodOptional<z.ZodNullable<z.ZodObject<{
                runs: z.ZodNumber;
                wickets: z.ZodNumber;
                legalBalls: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                wickets: number;
                runs: number;
                legalBalls: number;
            }, {
                wickets: number;
                runs: number;
                legalBalls: number;
            }>>>;
            isDeclared: z.ZodOptional<z.ZodBoolean>;
            targetRuns: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        }, "strip", z.ZodTypeAny, {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }, {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }>, "many">>;
        playerOfMatchId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        resultOverride: z.ZodOptional<z.ZodNullable<z.ZodObject<{
            resultType: z.ZodEnum<["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]>;
            winnerTeamId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            marginType: z.ZodOptional<z.ZodNullable<z.ZodEnum<["RUNS", "WICKETS"]>>>;
            marginValue: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
            resultNote: z.ZodOptional<z.ZodNullable<z.ZodString>>;
            reason: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        }, {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        }>>>;
        dataCompleteness: z.ZodDefault<z.ZodEnum<["FULL", "TOTALS_ONLY", "PARTIAL"]>>;
    }, "strip", z.ZodTypeAny, {
        innings: {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[];
        teamAPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        teamBPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
    }, {
        innings?: {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[] | undefined;
        teamAPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        teamBPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
        dataCompleteness?: "FULL" | "TOTALS_ONLY" | "PARTIAL" | undefined;
    }>;
    reason: z.ZodString;
    expectedVersion: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    reason: string;
    data: {
        innings: {
            battingRows: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[];
            byes: number;
            legByes: number;
            penaltyRuns: number;
            bowlingRows: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[];
            mode: "FULL" | "TOTALS_ONLY";
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            totalRuns?: number | null | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[];
        teamAPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        teamBPlayers: {
            playerId: string;
            isCaptain: boolean;
            isWicketkeeper: boolean;
            didNotBat: boolean;
            isSubstitute: boolean;
        }[];
        dataCompleteness: "FULL" | "TOTALS_ONLY" | "PARTIAL";
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
    };
    expectedVersion?: number | undefined;
}, {
    reason: string;
    data: {
        innings?: {
            byes: number;
            legByes: number;
            penaltyRuns: number;
            battingTeamId: string;
            bowlingTeamId: string;
            totalsOnly?: {
                wickets: number;
                runs: number;
                legalBalls: number;
            } | null | undefined;
            battingRows?: {
                runs: number;
                playerId: string;
                battingPosition: number;
                balls: number;
                fours: number;
                sixes: number;
                dismissalType: "NOT_OUT" | "BOWLED" | "CAUGHT" | "LBW" | "RUN_OUT" | "STUMPED" | "HIT_WICKET" | "RETIRED_HURT" | "RETIRED_OUT" | "OBSTRUCTING" | "TIMED_OUT" | "DID_NOT_BAT";
                bowlerId?: string | null | undefined;
                fielderId?: string | null | undefined;
                secondFielderId?: string | null | undefined;
                dismissedAtWicket?: number | null | undefined;
            }[] | undefined;
            bowlingRows?: {
                wickets: number;
                playerId: string;
                legalBalls: number;
                maidens: number;
                runsConceded: number;
                wides: number;
                noBalls: number;
            }[] | undefined;
            totalRuns?: number | null | undefined;
            mode?: "FULL" | "TOTALS_ONLY" | undefined;
            isDeclared?: boolean | undefined;
            targetRuns?: number | null | undefined;
        }[] | undefined;
        teamAPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        teamBPlayers?: {
            playerId: string;
            isCaptain?: boolean | undefined;
            isWicketkeeper?: boolean | undefined;
            didNotBat?: boolean | undefined;
            isSubstitute?: boolean | undefined;
        }[] | undefined;
        playerOfMatchId?: string | null | undefined;
        tossWonByTeamId?: string | null | undefined;
        tossDecision?: "BAT" | "BOWL" | null | undefined;
        resultOverride?: {
            resultType: "ABANDONED" | "NO_RESULT" | "WIN" | "TIE" | "FORFEIT" | "SUPER_OVER";
            reason: string;
            winnerTeamId?: string | null | undefined;
            marginType?: "RUNS" | "WICKETS" | null | undefined;
            resultNote?: string | null | undefined;
            marginValue?: number | null | undefined;
        } | null | undefined;
        dataCompleteness?: "FULL" | "TOTALS_ONLY" | "PARTIAL" | undefined;
    };
    expectedVersion?: number | undefined;
}>;
type CorrectScorecardInput = z.infer<typeof correctScorecardInputSchema>;
declare const matchQuerySchema: z.ZodObject<{
    tournamentSlug: z.ZodOptional<z.ZodString>;
    tournamentId: z.ZodOptional<z.ZodString>;
    teamId: z.ZodOptional<z.ZodString>;
    playerId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]>>;
    stage: z.ZodOptional<z.ZodEnum<["LEAGUE", "QUARTER", "SEMI", "FINAL", "OTHER"]>>;
    from: z.ZodOptional<z.ZodDate>;
    to: z.ZodOptional<z.ZodDate>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
    status?: "COMPLETED" | "CANCELLED" | "SCHEDULED" | "LIVE" | "ABANDONED" | "NO_RESULT" | undefined;
    playerId?: string | undefined;
    stage?: "LEAGUE" | "QUARTER" | "SEMI" | "FINAL" | "OTHER" | undefined;
    tournamentSlug?: string | undefined;
    tournamentId?: string | undefined;
    teamId?: string | undefined;
    from?: Date | undefined;
    to?: Date | undefined;
}, {
    status?: "COMPLETED" | "CANCELLED" | "SCHEDULED" | "LIVE" | "ABANDONED" | "NO_RESULT" | undefined;
    page?: number | undefined;
    pageSize?: number | undefined;
    playerId?: string | undefined;
    stage?: "LEAGUE" | "QUARTER" | "SEMI" | "FINAL" | "OTHER" | undefined;
    tournamentSlug?: string | undefined;
    tournamentId?: string | undefined;
    teamId?: string | undefined;
    from?: Date | undefined;
    to?: Date | undefined;
}>;
type MatchQuery = z.infer<typeof matchQuerySchema>;
declare const awardInputSchema: z.ZodEffects<z.ZodEffects<z.ZodObject<{
    type: z.ZodEnum<["PLAYER_OF_MATCH", "PLAYER_OF_TOURNAMENT", "BEST_BATTER", "BEST_BOWLER", "BEST_FIELDER", "CUSTOM"]>;
    tournamentId: z.ZodOptional<z.ZodString>;
    matchId: z.ZodOptional<z.ZodString>;
    playerId: z.ZodString;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}>, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}>, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}, {
    type: "PLAYER_OF_MATCH" | "PLAYER_OF_TOURNAMENT" | "BEST_BATTER" | "BEST_BOWLER" | "BEST_FIELDER" | "CUSTOM";
    playerId: string;
    tournamentId?: string | undefined;
    matchId?: string | undefined;
    note?: string | undefined;
}>;
type AwardInput = z.infer<typeof awardInputSchema>;

declare const leaderboardQuerySchema: z.ZodObject<{
    scope: z.ZodDefault<z.ZodEnum<["all-time", "tournament"]>>;
    tournamentSlug: z.ZodOptional<z.ZodString>;
    metric: z.ZodDefault<z.ZodEnum<["MOST_RUNS", "MOST_WICKETS", "BEST_BATTING_AVERAGE", "BEST_BOWLING_AVERAGE", "BEST_STRIKE_RATE", "BEST_ECONOMY", "MOST_CATCHES", "MOST_STUMPINGS", "MOST_RUN_OUTS", "MOST_PLAYER_OF_MATCH", "MOST_FIFTIES", "MOST_HUNDREDS"]>>;
    search: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
    scope: "all-time" | "tournament";
    metric: "MOST_RUNS" | "MOST_WICKETS" | "BEST_BATTING_AVERAGE" | "BEST_BOWLING_AVERAGE" | "BEST_STRIKE_RATE" | "BEST_ECONOMY" | "MOST_CATCHES" | "MOST_STUMPINGS" | "MOST_RUN_OUTS" | "MOST_PLAYER_OF_MATCH" | "MOST_FIFTIES" | "MOST_HUNDREDS";
    tournamentSlug?: string | undefined;
    search?: string | undefined;
}, {
    page?: number | undefined;
    pageSize?: number | undefined;
    tournamentSlug?: string | undefined;
    scope?: "all-time" | "tournament" | undefined;
    metric?: "MOST_RUNS" | "MOST_WICKETS" | "BEST_BATTING_AVERAGE" | "BEST_BOWLING_AVERAGE" | "BEST_STRIKE_RATE" | "BEST_ECONOMY" | "MOST_CATCHES" | "MOST_STUMPINGS" | "MOST_RUN_OUTS" | "MOST_PLAYER_OF_MATCH" | "MOST_FIFTIES" | "MOST_HUNDREDS" | undefined;
    search?: string | undefined;
}>;
type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;
declare const settingsInputSchema: z.ZodObject<{
    wideRuns: z.ZodDefault<z.ZodNumber>;
    noBallRuns: z.ZodDefault<z.ZodNumber>;
    ballsPerOver: z.ZodDefault<z.ZodNumber>;
    maxOversPerBowler: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    pointsForWin: z.ZodDefault<z.ZodNumber>;
    pointsForTie: z.ZodDefault<z.ZodNumber>;
    pointsForNoResult: z.ZodDefault<z.ZodNumber>;
    nrrEnabled: z.ZodDefault<z.ZodBoolean>;
    minInningsForAverages: z.ZodDefault<z.ZodNumber>;
    minBallsForRateRankings: z.ZodDefault<z.ZodNumber>;
    countTiedMatchesAsPlayed: z.ZodDefault<z.ZodBoolean>;
    countNoResultMatchesAsPlayed: z.ZodDefault<z.ZodBoolean>;
    showLiveScoresPublicly: z.ZodDefault<z.ZodBoolean>;
    teamBalancingMode: z.ZodDefault<z.ZodEnum<["random", "balanced", "manual"]>>;
    defaultMaxSquadSize: z.ZodDefault<z.ZodNumber>;
    defaultOversPerInnings: z.ZodDefault<z.ZodNumber>;
    defaultPlayersPerSide: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    wideRuns: number;
    noBallRuns: number;
    ballsPerOver: number;
    maxOversPerBowler: number | null;
    pointsForWin: number;
    pointsForTie: number;
    pointsForNoResult: number;
    nrrEnabled: boolean;
    minInningsForAverages: number;
    minBallsForRateRankings: number;
    countTiedMatchesAsPlayed: boolean;
    countNoResultMatchesAsPlayed: boolean;
    showLiveScoresPublicly: boolean;
    teamBalancingMode: "random" | "balanced" | "manual";
    defaultMaxSquadSize: number;
    defaultOversPerInnings: number;
    defaultPlayersPerSide: number;
}, {
    wideRuns?: number | undefined;
    noBallRuns?: number | undefined;
    ballsPerOver?: number | undefined;
    maxOversPerBowler?: number | null | undefined;
    pointsForWin?: number | undefined;
    pointsForTie?: number | undefined;
    pointsForNoResult?: number | undefined;
    nrrEnabled?: boolean | undefined;
    minInningsForAverages?: number | undefined;
    minBallsForRateRankings?: number | undefined;
    countTiedMatchesAsPlayed?: boolean | undefined;
    countNoResultMatchesAsPlayed?: boolean | undefined;
    showLiveScoresPublicly?: boolean | undefined;
    teamBalancingMode?: "random" | "balanced" | "manual" | undefined;
    defaultMaxSquadSize?: number | undefined;
    defaultOversPerInnings?: number | undefined;
    defaultPlayersPerSide?: number | undefined;
}>;
type SettingsInput = z.infer<typeof settingsInputSchema>;
declare const auditQuerySchema: z.ZodObject<{
    actorId: z.ZodOptional<z.ZodString>;
    entityType: z.ZodOptional<z.ZodString>;
    entityId: z.ZodOptional<z.ZodString>;
    action: z.ZodOptional<z.ZodString>;
    from: z.ZodOptional<z.ZodDate>;
    to: z.ZodOptional<z.ZodDate>;
    page: z.ZodDefault<z.ZodNumber>;
    pageSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    pageSize: number;
    from?: Date | undefined;
    to?: Date | undefined;
    actorId?: string | undefined;
    entityType?: string | undefined;
    entityId?: string | undefined;
    action?: string | undefined;
}, {
    page?: number | undefined;
    pageSize?: number | undefined;
    from?: Date | undefined;
    to?: Date | undefined;
    actorId?: string | undefined;
    entityType?: string | undefined;
    entityId?: string | undefined;
    action?: string | undefined;
}>;
type AuditQuery = z.infer<typeof auditQuerySchema>;
declare const csvImportInputSchema: z.ZodObject<{
    kind: z.ZodEnum<["players", "matches"]>;
    content: z.ZodString;
    /** Dry-run reports errors without writing (Section 16 #12). */
    dryRun: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    kind: "players" | "matches";
    content: string;
    dryRun: boolean;
}, {
    kind: "players" | "matches";
    content: string;
    dryRun?: boolean | undefined;
}>;
type CsvImportInput = z.infer<typeof csvImportInputSchema>;
declare const csvExportKindSchema: z.ZodEnum<["players", "tournaments", "teams", "matches", "batting", "bowling", "standings", "awards"]>;
declare const dashboardSchema: z.ZodObject<{}, "strip", z.ZodTypeAny, {}, {}>;

export { type AdminResetPasswordInput, type ApiErrorBody, type AuditQuery, type AwardInput, type AwardType, BOWLER_CREDITED_DISMISSALS, type BattingAgg, type BattingFact, type BattingRowInput, type BattingRowSchema, type BattingStyle, type BowlingAgg, type BowlingFact, type BowlingFigures, type BowlingRowInput, type BowlingRowSchema, type BowlingStyle, type CareerInput, type CareerMatchInfo, type ChangePasswordInput, type CompletedKnockoutMatch, type ConfirmTeamsInput, type CorrectScorecardInput, type CreateMatchInput, type CreatePlayerInput, type CreateTournamentInput, type CreateUserInput, type CsvImportInput, type CsvValue, DEFAULT_SETTINGS, type DataCompleteness, type DerivedResult, type DismissalFact, type DismissalType, EMPTY_BATTING_AGG, EMPTY_BOWLING_AGG, EMPTY_CAREER_STATS, EMPTY_FIELDING_AGG, type FieldingAgg, type FinalizeMatchInput, type GenerateFixturesInput, type GenerateTeamsInput, type GroupStandingGroup, type GroupStandingTeam, type InningsDraft, type InningsDraftSchema, type InningsTotals, type InningsValidationContext, type KnockoutNextPairing, type KnockoutPairing, type KnockoutQualifier, type KnockoutTeamCount, type LeaderboardCareer, type LeaderboardMetric, type LeaderboardQuery, type LeaderboardResult, type LeaderboardRow, type LoginInput, type MarginType, type MatchDraftInput, type MatchQuery, type MatchStage, type MatchStatus, type MatchStatusInput, type MergePlayersInput, type Paged, type PaginationQuery, type ParsedCsv, type PlayerCareerStats, type PlayerQuery, type PlayerRegistrationInput, type PlayingRole, type RegisterPlayerInput, type RegistrationAction, type RegistrationStatus, type ResultContext, type ResultOverride, type ResultOverrideInput, type ResultType, type SaveDraftInput, type ScoringDraft, type ScoringRules, type SessionUser, type SettingsInput, type SquadChangeInput, type StandingRow, type StandingsConfig, type StandingsInningsFact, type StandingsMatchFact, type SystemSettings, type TeamBalancingMode, type TeamPlayerInput, type TeamPlayerSchema, type TeamPreview, type TossDecision, type TotalsOnlyInnings, type TournamentQuery, type TournamentStatus, type TournamentStatusChange, type UpdatePlayerInput, type UpdateTournamentInput, type UpdateUserInput, type UserRole, type ValidationIssue, type ValidationResult, adminResetPasswordInputSchema, assignCaptainInputSchema, auditQuerySchema, awardInputSchema, awardTypeSchema, awardTypes, battingAverage, battingRowSchema, battingStrikeRate, battingStyleSchema, battingStyles, bowlingAverage, bowlingRowSchema, bowlingStrikeRate, bowlingStyleSchema, bowlingStyles, buildFirstRound, buildLeaderboard, canTransitionTournament, changePasswordInputSchema, compareFigures, computeCareer, computeInningsTotals, computeStandings, confirmTeamsInputSchema, correctScorecardInputSchema, countsAsPlayed, countsForEntries, createMatchInputSchema, createPlayerInputSchema, createTournamentInputSchema, createUserInputSchema, csvExportKindSchema, csvImportInputSchema, csvToObjects, dashboardSchema, dataCompletenessSchema, dataCompletenessValues, decimalOvers, deriveResult, dismissalTypeSchema, dismissalTypes, duplicateSearchSchema, economyRate, finalizeMatchInputSchema, foldBatting, foldBowling, foldFielding, formatBowlingOvers, formatFigures, formatHighScore, formatMetric, formatOvers, generateFixturesInputSchema, generateTeamsInputSchema, inningsDraftSchema, isBattingInnings, isBowlerCredited, isInningsWicket, knockoutSeedOrder, knockoutStages, knockoutTeamCountSchema, knockoutTeamOptions, leaderboardMetrics, leaderboardQuerySchema, loginInputSchema, marginTypeSchema, marginTypes, matchQuerySchema, matchStageSchema, matchStages, matchStatusInputSchema, matchStatusSchema, matchStatuses, mergePlayersInputSchema, metricValue, orderSchema, paginationQuerySchema, pairKnockoutWinners, parseCsv, parseOvers, photoUrlSchema, playerQuerySchema, playerRegistrationInputSchema, playingRoleSchema, playingRoles, reasonSchema, registerPlayerSchema, registrationActionSchema, registrationStatusInputSchema, registrationStatusSchema, registrationStatuses, resolveResult, resultOverrideSchema, resultTypeSchema, resultTypes, round1, runOutsTotal, saveDraftInputSchema, scoringDraftSchema, scoringRulesFrom, selectQualifiers, settingsInputSchema, slugSchema, slugify, squadChangeInputSchema, systemSettingsSchema, teamBalancingModeSchema, teamBalancingModes, teamPlayerInputSchema, teamPreviewSchema, toCsv, tossDecisionSchema, tossDecisions, totalsOnlyInningsSchema, tournamentQuerySchema, tournamentStatusChangeSchema, tournamentStatusSchema, tournamentStatusTransitions, tournamentStatuses, updatePlayerInputSchema, updateTournamentInputSchema, updateUserInputSchema, userRoleSchema, userRoles, validateInnings, validateMatchDraft };
