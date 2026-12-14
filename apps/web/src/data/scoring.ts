// ---------------------------------------------------------------------------
// Client-side scoring model for the admin scorecard editor.
//
// The rules here are deliberately framework-free so the same logic can move to
// the API service layer unchanged. A draft is persisted in localStorage so a
// scorer can close the tab mid-innings on a phone and come back to it; the
// match itself always comes from the database, never from a hard-coded fixture.
// ---------------------------------------------------------------------------

export type DismissalKind =
  | "NOT_OUT"
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED"

export const dismissalLabels: Record<DismissalKind, string> = {
  NOT_OUT: "Not out",
  BOWLED: "Bowled",
  CAUGHT: "Caught",
  LBW: "LBW",
  RUN_OUT: "Run out",
  STUMPED: "Stumped",
  HIT_WICKET: "Hit wicket",
  RETIRED: "Retired",
}

export const dismissalOptions = Object.keys(dismissalLabels) as DismissalKind[]

export function needsBowler(kind: DismissalKind) {
  return ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"].includes(kind)
}

export function needsFielder(kind: DismissalKind) {
  return ["CAUGHT", "RUN_OUT", "STUMPED"].includes(kind)
}

export interface Fixture {
  id: string
  teamA: string
  teamB: string
  tournament: string
  date: string
  venue: string
}

/**
 * Placeholder used while a real match is loading from the API. It is never
 * rendered as a scorable fixture: the scoring wizard shows a skeleton or an
 * error until the database match arrives.
 */
export function emptyFixture(id = ""): Fixture {
  return {
    id,
    teamA: "",
    teamB: "",
    tournament: "",
    date: "",
    venue: "",
  }
}

const fixtureStoragePrefix = "su:fixture:v1:"

/**
 * Remembers the metadata of a database match so the scorecard editor (which is
 * still device-local) and the dashboard draft list can label it without any
 * hard-coded fixtures.
 */
export function rememberFixture(fixture: Fixture) {
  if (!fixture.id) return
  try {
    window.localStorage.setItem(
      `${fixtureStoragePrefix}${fixture.id}`,
      JSON.stringify(fixture),
    )
  } catch {
    // Private browsing / quota - the match still scores in memory.
  }
}

/** Looks up a previously opened database match. */
export function getFixture(id: string | undefined): Fixture | null {
  if (!id) return null
  const stored = readJson<Fixture>(`${fixtureStoragePrefix}${id}`)
  if (stored?.id === id && stored.teamA && stored.teamB) return stored
  return null
}

export interface BattingEntry {
  id: string
  player: string
  runs: number
  balls: number
  fours: number
  sixes: number
  dismissal: DismissalKind
  bowler: string
  fielder: string
}

export interface BowlingEntry {
  id: string
  player: string
  /** Cricket notation, e.g. "4" or "4.2" (4 overs 2 balls). */
  overs: string
  maidens: number
  runs: number
  wickets: number
}

export interface Extras {
  wides: number
  noBalls: number
  byes: number
  legByes: number
}

export interface Innings {
  batting: BattingEntry[]
  bowling: BowlingEntry[]
  extras: Extras
  live?: LiveState
}

export interface LiveSnapshot {
  batting: BattingEntry[]
  bowling: BowlingEntry[]
  extras: Extras
  strikerId: string
  nonStrikerId: string
  bowlerId: string
  ballsThisOver: number
  runsThisOver: number
  maidenEligible: boolean
  needsBowler: boolean
  complete: boolean
  recentBalls: string[]
}

export interface LiveState {
  strikerId: string
  nonStrikerId: string
  bowlerId: string
  /** Legal balls bowled in the current over (0–5). */
  ballsThisOver: number
  /** Runs charged to the bowler in the current over. */
  runsThisOver: number
  /** False when play started mid-over, so a maiden cannot be credited for it. */
  maidenEligible: boolean
  needsBowler: boolean
  complete: boolean
  recentBalls: string[]
  history: LiveSnapshot[]
}

export interface MatchSetup {
  fixtureId: string
  oversLimit: number
  ballsPerOver?: number
  playersPerSide: number
  tossWinner: string
  tossDecision: "BAT" | "BOWL"
}

export interface Draft {
  setup: MatchSetup
  innings: [Innings, Innings]
  playerOfMatch: string
  updatedAt: string
  status: "DRAFT"
}

export interface CompletedMatch extends Omit<Draft, "status"> {
  status: "COMPLETED"
  result: string
  completedAt: string
}

export interface Issue {
  id: string
  message: string
}

// ---------------------------------------------------------------------------
// IDs, defaults, team helpers
// ---------------------------------------------------------------------------

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function otherTeam(fixture: Fixture, team: string) {
  return fixture.teamA === team ? fixture.teamB : fixture.teamA
}

const liveRosters = new Map<string, string[]>()

/**
 * Roster names fetched from the database for the match being scored. A team
 * that is not registered resolves to an empty list - the editor never invents
 * demo players, and unknown names are auto-provisioned by the API on save.
 */
export function setLiveRosters(
  teams: Array<{ name: string; players: Array<{ name: string }> }>,
) {
  liveRosters.clear()
  for (const team of teams) {
    liveRosters.set(
      team.name,
      team.players.map((player) => player.name.trim()).filter(Boolean),
    )
  }
}

export function rosterFor(team: string): string[] {
  return liveRosters.get(team) ?? []
}

export function nextSquadName(team: string, used: string[]): string {
  const taken = new Set(used.map((name) => name.trim().toLowerCase()))
  return rosterFor(team).find((name) => !taken.has(name.toLowerCase())) ?? ""
}

export function createBattingEntry(player = ""): BattingEntry {
  return {
    id: newId(),
    player,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    dismissal: "NOT_OUT",
    bowler: "",
    fielder: "",
  }
}

export function createBowlingEntry(player = ""): BowlingEntry {
  return { id: newId(), player, overs: "0.0", maidens: 0, runs: 0, wickets: 0 }
}

function emptyExtras(): Extras {
  return { wides: 0, noBalls: 0, byes: 0, legByes: 0 }
}

export function createInnings(battingTeam: string, bowlingTeam: string): Innings {
  const batters = rosterFor(battingTeam)
  const bowlers = rosterFor(bowlingTeam)
  return {
    batting: (batters.length > 0 ? batters.slice(0, 2) : ["", ""]).map((name) =>
      createBattingEntry(name),
    ),
    bowling: [createBowlingEntry(bowlers[0] ?? "")],
    extras: emptyExtras(),
  }
}

export function battingTeams(fixture: Fixture, setup: MatchSetup): [string, string] {
  const tossWinner = setup.tossWinner === fixture.teamB ? fixture.teamB : fixture.teamA
  const tossBats = setup.tossDecision === "BAT"
  const first = tossBats ? tossWinner : otherTeam(fixture, tossWinner)
  return [first, otherTeam(fixture, first)]
}

export function createDraft(fixture: Fixture, overrides: Partial<MatchSetup> = {}): Draft {
  const setup: MatchSetup = {
    fixtureId: fixture.id,
    oversLimit: 20,
    ballsPerOver: 6,
    playersPerSide: 11,
    tossWinner: fixture.teamA,
    tossDecision: "BAT",
    ...overrides,
  }
  const [first, second] = battingTeams(fixture, setup)
  return {
    setup,
    innings: [createInnings(first, second), createInnings(second, first)],
    playerOfMatch: "",
    updatedAt: new Date().toISOString(),
    status: "DRAFT",
  }
}

type ServerScorecard = {
  innings?: Array<{
    team?: unknown
    runs?: unknown
    wickets?: unknown
    overs?: unknown
    batting?: Array<Record<string, unknown>>
    bowling?: Array<Record<string, unknown>>
  }>
  playerOfMatch?: unknown
  tossWinner?: unknown
  tossDecision?: unknown
  ballsPerOver?: unknown
}

function normalizeDismissal(value: unknown): DismissalKind {
  const key = String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_")
  return (dismissalOptions as string[]).includes(key) ? (key as DismissalKind) : "NOT_OUT"
}

function serverName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : ""
  return name && name.toLowerCase() !== "unnamed" ? name : ""
}

/**
 * Rebuild the editor draft from the scorecard the API stores on the match.
 * localStorage is the fast path for the scorer's own device, but the server
 * copy is what another device (or a cleared browser) must fall back to.
 * Returns null when the match has no innings to restore.
 */
export function draftFromScorecard(
  fixture: Fixture,
  raw: unknown,
  overrides: Partial<Pick<MatchSetup, "oversLimit" | "playersPerSide" | "tossWinner" | "tossDecision">> = {},
): Draft | null {
  if (!raw || typeof raw !== "object") return null
  const data = raw as ServerScorecard
  const serverInnings = Array.isArray(data.innings) ? data.innings.slice(0, 2) : []
  if (serverInnings.length === 0) return null

  const serverTossWinner =
    data.tossWinner === fixture.teamA || data.tossWinner === fixture.teamB
      ? data.tossWinner
      : null
  const setup: MatchSetup = {
    fixtureId: fixture.id,
    oversLimit: overrides.oversLimit ?? 20,
    ballsPerOver:
      typeof data.ballsPerOver === "number" && Number.isInteger(data.ballsPerOver)
        ? data.ballsPerOver
        : 6,
    playersPerSide: overrides.playersPerSide ?? 11,
    tossWinner: serverTossWinner ?? overrides.tossWinner ?? fixture.teamA,
    tossDecision:
      data.tossDecision === "BOWL"
        ? "BOWL"
        : data.tossDecision === "BAT"
          ? "BAT"
          : overrides.tossDecision ?? "BAT",
  }

  // The innings array order is authoritative. If the stored toss fields are
  // missing, align the setup so the editor does not swap the two innings on the
  // next autosave.
  const serverFirstTeam = serverInnings[0]?.team
  if (
    (serverFirstTeam === fixture.teamA || serverFirstTeam === fixture.teamB) &&
    battingTeams(fixture, setup)[0] !== serverFirstTeam
  ) {
    setup.tossWinner = serverFirstTeam
    setup.tossDecision = "BAT"
  }

  const [firstTeam, secondTeam] = battingTeams(fixture, setup)
  const battingTeamsInOrder = [firstTeam, secondTeam]

  const innings = battingTeamsInOrder.map((battingTeam, index) => {
    const serverInning = serverInnings[index]
    const bowlingTeam = otherTeam(fixture, battingTeam)
    if (!serverInning) return createInnings(battingTeam, bowlingTeam)

    const batting = (serverInning.batting ?? []).map((row) => {
      const entry = createBattingEntry(serverName(row.name))
      entry.runs = Math.max(0, Number(row.runs) || 0)
      entry.balls = Math.max(0, Number(row.balls) || 0)
      entry.fours = Math.max(0, Number(row.fours) || 0)
      entry.sixes = Math.max(0, Number(row.sixes) || 0)
      entry.dismissal = normalizeDismissal(row.dismissal)
      entry.bowler = typeof row.bowler === "string" ? row.bowler : ""
      entry.fielder = typeof row.fielder === "string" ? row.fielder : ""
      return entry
    })

    const bowling = (serverInning.bowling ?? []).map((row) => {
      const entry = createBowlingEntry(serverName(row.name))
      entry.overs =
        typeof row.overs === "string" ? row.overs : ballsToOvers(Number(row.overs) || 0)
      entry.maidens = Math.max(0, Number(row.maidens) || 0)
      entry.runs = Math.max(0, Number(row.runs) || 0)
      entry.wickets = Math.max(0, Number(row.wickets) || 0)
      return entry
    })

    // The server payload keeps team totals but not an extras breakdown. Put any
    // difference into wides so reopening the draft preserves the team total
    // instead of silently losing extras.
    const extras = emptyExtras()
    const battingRuns = batting.reduce((sum, entry) => sum + entry.runs, 0)
    const serverRuns = Math.max(0, Number(serverInning.runs) || 0)
    if (serverRuns > battingRuns) extras.wides = serverRuns - battingRuns

    const fallback = createInnings(battingTeam, bowlingTeam)
    return {
      batting: batting.length > 0 ? batting : fallback.batting,
      bowling: bowling.length > 0 ? bowling : fallback.bowling,
      extras,
    }
  }) as [Innings, Innings]

  return {
    setup,
    innings,
    playerOfMatch: typeof data.playerOfMatch === "string" ? data.playerOfMatch : "",
    updatedAt: new Date().toISOString(),
    status: "DRAFT",
  }
}

// ---------------------------------------------------------------------------
// Maths
// ---------------------------------------------------------------------------

export function oversToBalls(overs: string): number {
  const [whole = "0", part = "0"] = overs.split(".")
  return Math.max(0, Number(whole) || 0) * 6 + Math.max(0, Math.min(5, Number(part) || 0))
}

export function ballsToOvers(balls: number): string {
  const safe = Math.max(0, Math.floor(balls))
  return `${Math.floor(safe / 6)}.${safe % 6}`
}

export function adjustOvers(overs: string, deltaBalls: number): string {
  return ballsToOvers(Math.max(0, oversToBalls(overs) + deltaBalls))
}

export function isValidOvers(overs: string): boolean {
  return /^\d{1,3}(\.[0-5])?$/.test(overs.trim())
}

export function extrasTotal(extras: Extras): number {
  return extras.wides + extras.noBalls + extras.byes + extras.legByes
}

export function isDismissed(entry: BattingEntry): boolean {
  return entry.dismissal !== "NOT_OUT" && entry.dismissal !== "RETIRED"
}

export function activeBatters(innings: Innings): BattingEntry[] {
  return innings.batting.filter(
    (entry) =>
      entry.player.trim() !== "" ||
      entry.runs > 0 ||
      entry.balls > 0 ||
      entry.fours > 0 ||
      entry.sixes > 0 ||
      entry.dismissal !== "NOT_OUT",
  )
}

export function activeBowlers(innings: Innings): BowlingEntry[] {
  return innings.bowling.filter(
    (entry) =>
      oversToBalls(entry.overs) > 0 ||
      entry.runs > 0 ||
      entry.wickets > 0 ||
      entry.maidens > 0,
  )
}

export interface InningsTotals {
  runs: number
  wickets: number
  balls: number
  overs: string
  extras: number
  batters: number
  bowlers: number
}

export function inningsTotals(innings: Innings): InningsTotals {
  const batters = activeBatters(innings)
  const bowlers = activeBowlers(innings)
  const extras = extrasTotal(innings.extras)
  const runs = batters.reduce((sum, entry) => sum + entry.runs, 0) + extras
  const wickets = batters.filter(isDismissed).length
  // Every legal delivery is faced by the striker, so batter balls are the
  // only source of team balls. Wides and no-balls must not be added here.
  const balls = batters.reduce((sum, entry) => sum + entry.balls, 0)
  return {
    runs,
    wickets,
    balls,
    overs: ballsToOvers(balls),
    extras,
    batters: batters.length,
    bowlers: bowlers.length,
  }
}

export function strikeRate(runs: number, balls: number): string {
  if (!balls) return "—"
  return ((runs / balls) * 100).toFixed(1)
}

export function economy(overs: string, runs: number): string {
  const balls = oversToBalls(overs)
  if (!balls) return "—"
  return ((runs / balls) * 6).toFixed(2)
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isNonNegativeInteger(value: number) {
  return Number.isInteger(value) && value >= 0
}

export function validateSetup(fixture: Fixture, setup: MatchSetup): Issue[] {
  const issues: Issue[] = []
  if (!Number.isInteger(setup.oversLimit) || setup.oversLimit < 1 || setup.oversLimit > 50) {
    issues.push({ id: "setup", message: "Overs per innings must be between 1 and 50." })
  }
  const ballsPerOver = setup.ballsPerOver ?? 6
  if (!Number.isInteger(ballsPerOver) || ballsPerOver < 0 || ballsPerOver > 6) {
    issues.push({ id: "setup", message: "Balls per over must be between 0 and 6." })
  }
  if (
    !Number.isInteger(setup.playersPerSide) ||
    setup.playersPerSide < 2 ||
    setup.playersPerSide > 15
  ) {
    issues.push({ id: "setup", message: "Players per side must be between 2 and 15." })
  }
  if (setup.tossWinner !== fixture.teamA && setup.tossWinner !== fixture.teamB) {
    issues.push({ id: "setup", message: "Choose a toss winner from the two teams." })
  }
  return issues
}

export function validateInnings(innings: Innings, setup: MatchSetup): Issue[] {
  const issues: Issue[] = []
  const batters = activeBatters(innings)
  const maxWickets = setup.playersPerSide - 1

  if (batters.length === 0) {
    issues.push({ id: "innings", message: "Add at least one batter to the scorecard." })
  }

  const seenBatters = new Set<string>()
  for (const entry of innings.batting) {
    const active =
      entry.player.trim() !== "" ||
      entry.runs > 0 ||
      entry.balls > 0 ||
      entry.dismissal !== "NOT_OUT"
    if (!active) continue

    if (!entry.player.trim()) {
      issues.push({ id: entry.id, message: "Enter the batter's name." })
    } else {
      const key = entry.player.trim().toLowerCase()
      if (seenBatters.has(key)) {
        issues.push({ id: entry.id, message: `${entry.player} appears twice in the batting card.` })
      }
      seenBatters.add(key)
    }

    if (
      !isNonNegativeInteger(entry.runs) ||
      !isNonNegativeInteger(entry.balls) ||
      !isNonNegativeInteger(entry.fours) ||
      !isNonNegativeInteger(entry.sixes)
    ) {
      issues.push({ id: entry.id, message: "Runs, balls, fours and sixes must be whole numbers." })
    }
    if (entry.fours * 4 + entry.sixes * 6 > entry.runs) {
      issues.push({ id: entry.id, message: "Boundary runs cannot be more than total runs." })
    }
    if (entry.runs > 0 && entry.balls === 0) {
      issues.push({ id: entry.id, message: "A batter with runs must have faced at least one ball." })
    }
  }

  const wickets = batters.filter(isDismissed).length
  if (wickets > maxWickets) {
    issues.push({
      id: "innings",
      message: `A maximum of ${maxWickets} wickets can fall in an innings.`,
    })
  }

  const seenBowlers = new Set<string>()
  for (const entry of innings.bowling) {
    const active =
      entry.player.trim() !== "" || oversToBalls(entry.overs) > 0 || entry.runs > 0 || entry.wickets > 0
    if (!active) continue

    if (!entry.player.trim()) {
      issues.push({ id: entry.id, message: "Enter the bowler's name." })
    } else {
      const key = entry.player.trim().toLowerCase()
      if (seenBowlers.has(key)) {
        issues.push({ id: entry.id, message: `${entry.player} appears twice in the bowling card.` })
      }
      seenBowlers.add(key)
    }

    if (!isValidOvers(entry.overs)) {
      issues.push({ id: entry.id, message: "Overs must look like 4 or 4.2 (balls 0–5)." })
      continue
    }
    const balls = oversToBalls(entry.overs)
    if (balls > setup.oversLimit * 6) {
      issues.push({ id: entry.id, message: `A bowler cannot bowl more than ${setup.oversLimit} overs.` })
    }
    if (entry.maidens > Math.floor(balls / 6)) {
      issues.push({ id: entry.id, message: "Maidens cannot exceed completed overs." })
    }
    if (!isNonNegativeInteger(entry.runs) || !isNonNegativeInteger(entry.wickets)) {
      issues.push({ id: entry.id, message: "Bowler runs and wickets must be whole numbers." })
    }
  }

  if (
    !isNonNegativeInteger(innings.extras.wides) ||
    !isNonNegativeInteger(innings.extras.noBalls) ||
    !isNonNegativeInteger(innings.extras.byes) ||
    !isNonNegativeInteger(innings.extras.legByes)
  ) {
    issues.push({ id: "extras", message: "Extras must be whole numbers." })
  }

  return issues
}

export function isInningsStarted(innings: Innings): boolean {
  return (
    inningsTotals(innings).balls > 0 ||
    inningsTotals(innings).runs > 0 ||
    inningsTotals(innings).wickets > 0
  )
}

export function hasAnyScores(draft: Draft): boolean {
  return draft.innings.some(isInningsStarted)
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

export interface MatchResult {
  text: string
  winner: string | null
  margin: string
}

export function deriveResult(fixture: Fixture, setup: MatchSetup, innings: [Innings, Innings]): MatchResult {
  const [firstTeam, secondTeam] = battingTeams(fixture, setup)
  const first = inningsTotals(innings[0])
  const second = inningsTotals(innings[1])
  const maxWickets = setup.playersPerSide - 1

  if (second.runs > first.runs) {
    const wicketsInHand = Math.max(0, maxWickets - second.wickets)
    return {
      text: `${secondTeam} won by ${wicketsInHand} wicket${wicketsInHand === 1 ? "" : "s"}`,
      winner: secondTeam,
      margin: `${wicketsInHand} wicket${wicketsInHand === 1 ? "" : "s"}`,
    }
  }
  if (first.runs > second.runs) {
    const runs = first.runs - second.runs
    return {
      text: `${firstTeam} won by ${runs} run${runs === 1 ? "" : "s"}`,
      winner: firstTeam,
      margin: `${runs} run${runs === 1 ? "" : "s"}`,
    }
  }
  return { text: "Match tied", winner: null, margin: "tie" }
}

export function playerOfMatchOptions(innings: [Innings, Innings]): string[] {
  const names = new Set<string>()
  for (const entry of [...innings[0].batting, ...innings[1].batting]) {
    if (entry.player.trim()) names.add(entry.player.trim())
  }
  for (const entry of [...innings[0].bowling, ...innings[1].bowling]) {
    if (entry.player.trim()) names.add(entry.player.trim())
  }
  return [...names]
}

export function topScorer(innings: Innings): string {
  const best = [...activeBatters(innings)].sort((a, b) => b.runs - a.runs)[0]
  return best?.player ?? ""
}

// ---------------------------------------------------------------------------
// Persistence (device-local until the API is connected)
// ---------------------------------------------------------------------------

const DRAFT_PREFIX = "stepup.scoring.draft.v1."
const COMPLETED_PREFIX = "stepup.scoring.completed.v1."

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function listStored<T>(prefix: string, isValid: (value: T) => boolean): T[] {
  const items: T[] = []
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (!key || !key.startsWith(prefix)) continue
      const value = readJson<T>(key)
      if (value && isValid(value)) items.push(value)
    }
  } catch {
    // Storage can be blocked (private mode); an empty list is safest.
  }
  return items
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be full or blocked (private mode); scoring still works in memory.
  }
}

export function loadDraft(fixtureId: string): Draft | null {
  const draft = readJson<Draft>(`${DRAFT_PREFIX}${fixtureId}`)
  if (!draft || draft.status !== "DRAFT" || !Array.isArray(draft.innings)) return null
  if (!draft.setup || draft.setup.fixtureId !== fixtureId) return null
  return draft
}

export function saveDraft(draft: Draft): Draft {
  const next = { ...draft, updatedAt: new Date().toISOString() }
  writeJson(`${DRAFT_PREFIX}${draft.setup.fixtureId}`, next)
  return next
}

export function clearDraft(fixtureId: string) {
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${fixtureId}`)
  } catch {
    // ignore
  }
}

export function saveCompleted(match: CompletedMatch) {
  writeJson(`${COMPLETED_PREFIX}${match.setup.fixtureId}`, match)
}

export function loadCompleted(fixtureId: string): CompletedMatch | null {
  const match = readJson<CompletedMatch>(`${COMPLETED_PREFIX}${fixtureId}`)
  if (!match || match.status !== "COMPLETED") return null
  return match
}

export function clearCompleted(fixtureId: string) {
  try {
    window.localStorage.removeItem(`${COMPLETED_PREFIX}${fixtureId}`)
  } catch {
    // ignore
  }
}

export function listCompleted(): CompletedMatch[] {
  return listStored<CompletedMatch>(
    COMPLETED_PREFIX,
    (match) => match.status === "COMPLETED" && Boolean(match.setup?.fixtureId),
  )
    .filter((match) => Boolean(getFixture(match.setup.fixtureId)))
    .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
}

export function listDrafts(): Array<{ fixture: Fixture; draft: Draft }> {
  return listStored<Draft>(
    DRAFT_PREFIX,
    (draft) => draft.status === "DRAFT" && Boolean(draft.setup?.fixtureId),
  )
    .flatMap((draft) => {
      const fixture = getFixture(draft.setup.fixtureId)
      return fixture ? [{ fixture, draft }] : []
    })
    .sort((a, b) => (a.draft.updatedAt < b.draft.updatedAt ? 1 : -1))
}
