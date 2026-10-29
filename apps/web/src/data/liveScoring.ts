// ---------------------------------------------------------------------------
// Ball-by-ball live scoring engine.
//
// It works on the same Innings rows that the rest of the scorecard uses, so
// the review/finalize screens, validation and saved drafts keep working. Each
// delivery updates the batting card, bowling figures and extras immediately.
// A bounded snapshot stack makes Undo reliable even across wickets and overs.
// ---------------------------------------------------------------------------

import {
  ballsToOvers,
  createBattingEntry,
  createBowlingEntry,
  inningsTotals,
  isDismissed,
  needsFielder,
  nextSquadName,
  oversToBalls,
  rosterFor,
  type BattingEntry,
  type DismissalKind,
  type Extras,
  type Innings,
  type LiveSnapshot,
  type LiveState,
  type MatchSetup,
} from "./scoring"

const MAX_HISTORY = 80

const BOWLER_CREDITED: DismissalKind[] = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "STUMPED",
  "HIT_WICKET",
]

export type ExtraKind = "NONE" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE"

export interface WicketInput {
  type: DismissalKind
  fielder: string
  who: "STRIKER" | "NON_STRIKER"
}

export interface DeliveryInput {
  batRuns: number
  extraKind: ExtraKind
  extraRuns: number
  wicket?: WicketInput
}

export interface LiveResult {
  innings: Innings
  error?: string
}

function findBatter(innings: Innings, id: string | undefined) {
  return innings.batting.find((entry) => entry.id === id)
}

function findBowler(innings: Innings, id: string | undefined) {
  return innings.bowling.find((entry) => entry.id === id)
}

/** A batter who can legally be at the crease right now. */
function isAvailable(entry: BattingEntry | undefined): entry is BattingEntry {
  return Boolean(
    entry &&
      entry.player.trim() !== "" &&
      !isDismissed(entry) &&
      entry.dismissal !== "RETIRED",
  )
}

export function currentStriker(innings: Innings) {
  return findBatter(innings, innings.live?.strikerId)
}

export function currentNonStriker(innings: Innings) {
  return findBatter(innings, innings.live?.nonStrikerId)
}

export function currentBowler(innings: Innings) {
  return findBowler(innings, innings.live?.bowlerId)
}

export type BatterSlot = "striker" | "nonStriker"

/** Which end is waiting for a new batter, if any. */
export function batterSlotNeeded(innings: Innings): BatterSlot | null {
  const live = innings.live
  if (!live || live.complete) return null
  if (!isAvailable(findBatter(innings, live.strikerId))) return "striker"
  if (!isAvailable(findBatter(innings, live.nonStrikerId))) return "nonStriker"
  return null
}

export function needsBatter(innings: Innings) {
  return batterSlotNeeded(innings) !== null
}

export function canScore(innings: Innings) {
  const live = innings.live
  if (!live || live.complete || live.needsBowler || needsBatter(innings)) {
    return false
  }
  const bowler = currentBowler(innings)
  return Boolean(bowler && bowler.player.trim())
}

export function canUndo(innings: Innings) {
  return Boolean(innings.live && innings.live.history.length > 0)
}

function totalBatterBalls(batting: BattingEntry[]) {
  return batting.reduce((sum, entry) => sum + entry.balls, 0)
}

function isComplete(
  innings: Innings,
  setup: MatchSetup,
  target: number | undefined,
) {
  const totals = inningsTotals(innings)
  return (
    totals.wickets >= setup.playersPerSide - 1 ||
    totals.balls >= setup.oversLimit * 6 ||
    (target !== undefined && totals.runs >= target)
  )
}

let fallbackId = 0
function newBlankBatter() {
  const entry = createBattingEntry()
  // createBattingEntry already gives a unique id; this branch only protects
  // against exotic environments without crypto.randomUUID.
  if (!entry.id) {
    fallbackId += 1
    entry.id = `live-batter-${fallbackId}`
  }
  return entry
}

/**
 * Makes sure an innings has enough batter/bowler rows and a usable live state.
 * Returns the exact same object when nothing needs changing, which keeps the
 * autosave effect from looping.
 */
export function ensureLiveState(
  innings: Innings,
  battingTeam: string,
  bowlingTeam: string,
  setup: MatchSetup,
  target?: number,
): Innings {
  if (innings.live) {
    const live = innings.live
    let batting = innings.batting
    let bowling = innings.bowling
    let changed =
      !Array.isArray(live.history) ||
      !Array.isArray(live.recentBalls) ||
      typeof live.ballsThisOver !== "number" ||
      typeof live.runsThisOver !== "number" ||
      typeof live.maidenEligible !== "boolean" ||
      typeof live.needsBowler !== "boolean" ||
      typeof live.complete !== "boolean"

    if (batting.length < 2) {
      batting = [
        ...batting,
        ...Array.from({ length: 2 - batting.length }, newBlankBatter),
      ]
      changed = true
    }

    let strikerId = live.strikerId
    let nonStrikerId = live.nonStrikerId
    if (!batting.some((entry) => entry.id === strikerId)) {
      strikerId = batting[0]?.id ?? ""
      changed = true
    }
    if (
      !batting.some((entry) => entry.id === nonStrikerId) ||
      nonStrikerId === strikerId
    ) {
      nonStrikerId = batting.find((entry) => entry.id !== strikerId)?.id ?? ""
      changed = true
    }

    if (bowling.length === 0) {
      bowling = [createBowlingEntry(nextSquadName(bowlingTeam, []))]
      changed = true
    }
    let bowlerId = live.bowlerId
    if (!bowling.some((entry) => entry.id === bowlerId)) {
      bowlerId = bowling.find((entry) => entry.player.trim())?.id ?? bowling[0]!.id
      changed = true
    }

    const snapshotForTotals = { ...innings, batting, bowling }
    const computedComplete = isComplete(snapshotForTotals, setup, target)
    if (live.complete !== computedComplete) changed = true

    const bowler = findBowler(snapshotForTotals, bowlerId)

    if (!changed) {
      if (live.complete === computedComplete) return innings
      return {
        ...innings,
        live: { ...live, complete: computedComplete },
      }
    }

    return {
      ...innings,
      batting,
      bowling,
      live: {
        ...live,
        strikerId,
        nonStrikerId,
        bowlerId,
        ballsThisOver:
          typeof live.ballsThisOver === "number"
            ? live.ballsThisOver
            : totalBatterBalls(batting) % 6,
        runsThisOver:
          typeof live.runsThisOver === "number" ? live.runsThisOver : 0,
        maidenEligible:
          typeof live.maidenEligible === "boolean" ? live.maidenEligible : true,
        needsBowler: computedComplete
          ? false
          : typeof live.needsBowler === "boolean"
            ? live.needsBowler
            : !bowler?.player.trim(),
        complete: computedComplete,
        recentBalls: Array.isArray(live.recentBalls) ? live.recentBalls : [],
        history: Array.isArray(live.history) ? live.history : [],
      },
    }
  }

  let batting = innings.batting
  if (batting.length < 2) {
    batting = [
      ...batting,
      ...Array.from({ length: 2 - batting.length }, newBlankBatter),
    ]
  }

  const available = batting.filter(isAvailable)
  const striker =
    available[0] ??
    batting.find((entry) => entry.dismissal !== "RETIRED") ??
    batting[0]!
  const nonStriker =
    available.find((entry) => entry.id !== striker.id) ??
    batting.find(
      (entry) => entry.id !== striker.id && entry.dismissal !== "RETIRED",
    ) ??
    batting.find((entry) => entry.id !== striker.id) ??
    newBlankBatter()

  let bowling = innings.bowling
  let bowler = bowling.find((entry) => entry.player.trim()) ?? bowling[0]
  if (!bowler) {
    bowler = createBowlingEntry(nextSquadName(bowlingTeam, []))
    bowling = [bowler]
  }

  const balls = totalBatterBalls(batting)
  const complete = isComplete({ ...innings, batting }, setup, target)
  const needsBowler =
    !complete && ((balls > 0 && balls % 6 === 0) || !bowler.player.trim())

  const live: LiveState = {
    strikerId: striker.id,
    nonStrikerId: nonStriker.id,
    bowlerId: bowler.id,
    ballsThisOver: balls % 6,
    runsThisOver: 0,
    maidenEligible: balls % 6 === 0,
    needsBowler,
    complete,
    recentBalls: [],
    history: [],
  }

  return { ...innings, batting, bowling, live }
}

function snapshotOf(innings: Innings, live: LiveState): LiveSnapshot {
  return {
    batting: innings.batting.map((entry) => ({ ...entry })),
    bowling: innings.bowling.map((entry) => ({ ...entry })),
    extras: { ...innings.extras },
    strikerId: live.strikerId,
    nonStrikerId: live.nonStrikerId,
    bowlerId: live.bowlerId,
    ballsThisOver: live.ballsThisOver,
    runsThisOver: live.runsThisOver,
    maidenEligible: live.maidenEligible,
    needsBowler: live.needsBowler,
    complete: live.complete,
    recentBalls: [...live.recentBalls],
  }
}

export function describeDelivery(input: DeliveryInput): string {
  if (input.wicket) return "W"
  switch (input.extraKind) {
    case "WIDE":
      return input.extraRuns > 1 ? `${input.extraRuns}wd` : "wd"
    case "NO_BALL":
      return input.batRuns > 0 ? `nb${input.batRuns}` : "nb"
    case "BYE":
      return `${input.extraRuns}b`
    case "LEG_BYE":
      return `${input.extraRuns}lb`
    default:
      return input.batRuns === 0 ? "•" : String(input.batRuns)
  }
}

/**
 * Applies one delivery. Legal-ball counting, strike rotation, over changes,
 * extras, wicket credit and innings completion are handled here.
 */
export function applyDelivery(
  innings: Innings,
  input: DeliveryInput,
  setup: MatchSetup,
  target?: number,
): LiveResult {
  const live = innings.live
  if (!live) return { innings, error: "Live scoring is not set up." }
  if (live.complete) return { innings, error: "This innings is already complete." }
  if (needsBatter(innings)) {
    return { innings, error: "Select the next batter before scoring." }
  }
  if (live.needsBowler) {
    return { innings, error: "Select the next bowler before scoring." }
  }

  const striker = currentStriker(innings)
  const nonStriker = currentNonStriker(innings)
  const bowler = currentBowler(innings)
  if (!isAvailable(striker) || !isAvailable(nonStriker) || !bowler) {
    return { innings, error: "The batters or bowler are not set." }
  }

  const { batRuns, extraKind, extraRuns, wicket } = input
  if (!Number.isInteger(batRuns) || batRuns < 0 || batRuns > 6) {
    return { innings, error: "Runs off the bat must be between 0 and 6." }
  }
  if (!Number.isInteger(extraRuns) || extraRuns < 0) {
    return { innings, error: "Extra runs must be a whole number." }
  }
  if (extraKind === "NONE" && extraRuns !== 0) {
    return { innings, error: "A normal delivery cannot carry extra runs." }
  }
  if (extraKind === "WIDE" && (extraRuns < 1 || batRuns !== 0)) {
    return { innings, error: "A wide carries at least one run and no bat runs." }
  }
  if (extraKind === "NO_BALL" && (extraRuns !== 1 || batRuns < 0)) {
    return { innings, error: "A no-ball carries a one-run penalty." }
  }
  if (
    (extraKind === "BYE" || extraKind === "LEG_BYE") &&
    (extraRuns < 1 || batRuns !== 0)
  ) {
    return { innings, error: "Byes and leg byes carry at least one run." }
  }
  if (wicket) {
    if (extraKind !== "NONE") {
      return { innings, error: "Record the wicket on a normal delivery." }
    }
    if (batRuns !== 0) {
      return { innings, error: "Wicket deliveries here cannot include runs." }
    }
    if (wicket.type === "NOT_OUT" || wicket.type === "RETIRED") {
      return { innings, error: "Choose how the batter was dismissed." }
    }
    if (wicket.who === "NON_STRIKER" && wicket.type !== "RUN_OUT") {
      return { innings, error: "Only a run out can dismiss the non-striker." }
    }
  }

  const legal = extraKind !== "WIDE" && extraKind !== "NO_BALL"
  const bowlerRuns =
    batRuns + (extraKind === "WIDE" ? extraRuns : extraKind === "NO_BALL" ? 1 : 0)
  const hist = [...live.history, snapshotOf(innings, live)].slice(-MAX_HISTORY)

  const batting = innings.batting.map((entry) => ({ ...entry }))
  const bowling = innings.bowling.map((entry) => ({ ...entry }))
  const extras: Extras = { ...innings.extras }

  const strikerRow = batting.find((entry) => entry.id === live.strikerId)!
  const nonStrikerRow = batting.find((entry) => entry.id === live.nonStrikerId)!
  const bowlerRow = bowling.find((entry) => entry.id === live.bowlerId)!

  // Batter figures
  strikerRow.runs += batRuns
  if (extraKind !== "BYE" && extraKind !== "LEG_BYE" && extraKind !== "WIDE") {
    if (batRuns === 4) strikerRow.fours += 1
    if (batRuns === 6) strikerRow.sixes += 1
  }
  if (legal) strikerRow.balls += 1

  // Extras
  if (extraKind === "WIDE") extras.wides += extraRuns
  if (extraKind === "NO_BALL") extras.noBalls += 1
  if (extraKind === "BYE") extras.byes += extraRuns
  if (extraKind === "LEG_BYE") extras.legByes += extraRuns

  // Bowling figures
  if (legal) {
    bowlerRow.overs = ballsToOvers(oversToBalls(bowlerRow.overs) + 1)
  }
  bowlerRow.runs += bowlerRuns

  // Wicket
  if (wicket) {
    const outRow = wicket.who === "STRIKER" ? strikerRow : nonStrikerRow
    const credited = BOWLER_CREDITED.includes(wicket.type)
    outRow.dismissal = wicket.type
    outRow.bowler = credited ? bowlerRow.player : ""
    outRow.fielder = needsFielder(wicket.type) ? wicket.fielder.trim() : ""
    if (credited) bowlerRow.wickets += 1
  }

  // Strike rotation from runs run (the wide penalty itself is not a run).
  const crossingRuns =
    extraKind === "NONE"
      ? batRuns
      : extraKind === "NO_BALL"
        ? batRuns
        : extraKind === "WIDE"
          ? Math.max(0, extraRuns - 1)
          : extraRuns
  let strikerId = live.strikerId
  let nonStrikerId = live.nonStrikerId
  if (!wicket && crossingRuns % 2 === 1) {
    ;[strikerId, nonStrikerId] = [nonStrikerId, strikerId]
  }

  // Over accounting
  const overRuns = live.runsThisOver + bowlerRuns
  let ballsThisOver = live.ballsThisOver + (legal ? 1 : 0)
  let runsThisOver = overRuns
  let maidenEligible = live.maidenEligible
  let needsBowler = false
  if (ballsThisOver >= 6) {
    if (maidenEligible && overRuns === 0) bowlerRow.maidens += 1
    ballsThisOver = 0
    runsThisOver = 0
    maidenEligible = true
    ;[strikerId, nonStrikerId] = [nonStrikerId, strikerId]
    needsBowler = true
  }

  const nextInnings: Innings = {
    ...innings,
    batting,
    bowling,
    extras,
  }
  const complete = isComplete(nextInnings, setup, target)
  if (complete) needsBowler = false

  const nextLive: LiveState = {
    ...live,
    strikerId,
    nonStrikerId,
    ballsThisOver,
    runsThisOver,
    maidenEligible,
    needsBowler,
    complete,
    recentBalls: [...live.recentBalls, describeDelivery(input)].slice(-12),
    history: hist,
  }

  return { innings: { ...nextInnings, live: nextLive } }
}

/** Replaces the out batter (or an empty slot) with the chosen player. */
export function selectBatter(innings: Innings, name: string): LiveResult {
  const live = innings.live
  if (!live) return { innings, error: "Live scoring is not set up." }
  const slot = batterSlotNeeded(innings)
  if (!slot) return { innings, error: "No new batter is needed." }

  const trimmed = name.trim()
  if (!trimmed) return { innings, error: "Enter the batter's name." }

  const duplicate = innings.batting.find(
    (entry) => entry.player.trim().toLowerCase() === trimmed.toLowerCase(),
  )
  if (duplicate) {
    return { innings, error: `${trimmed} has already batted in this innings.` }
  }

  const slotId = slot === "striker" ? live.strikerId : live.nonStrikerId
  const slotRow = findBatter(innings, slotId)
  let batting: BattingEntry[]
  let nextId: string

  if (
    slotRow &&
    slotRow.player.trim() === "" &&
    slotRow.runs === 0 &&
    slotRow.balls === 0
  ) {
    batting = innings.batting.map((entry) =>
      entry.id === slotRow.id ? { ...entry, player: trimmed } : entry,
    )
    nextId = slotRow.id
  } else {
    const created = createBattingEntry(trimmed)
    batting = [...innings.batting, created]
    nextId = created.id
  }

  return {
    innings: {
      ...innings,
      batting,
      live: {
        ...live,
        strikerId: slot === "striker" ? nextId : live.strikerId,
        nonStrikerId: slot === "nonStriker" ? nextId : live.nonStrikerId,
      },
    },
  }
}

/**
 * Renames the batter at one end without touching their figures. Useful when
 * the scorer picked the wrong player but the balls already faced belong to the
 * slot.
 */
export function changeBatter(
  innings: Innings,
  slot: BatterSlot,
  name: string,
): LiveResult {
  const live = innings.live
  if (!live) return { innings, error: "Live scoring is not set up." }

  const trimmed = name.trim()
  if (!trimmed) return { innings, error: "Enter the batter's name." }

  const slotId = slot === "striker" ? live.strikerId : live.nonStrikerId
  const slotRow = findBatter(innings, slotId)
  if (!slotRow) return { innings, error: "That batter is not at the crease." }
  if (slotRow.player === trimmed) return { innings }

  const duplicate = innings.batting.find(
    (entry) =>
      entry.id !== slotRow.id &&
      entry.player.trim().toLowerCase() === trimmed.toLowerCase(),
  )
  if (duplicate) {
    return { innings, error: `${trimmed} has already batted in this innings.` }
  }

  return {
    innings: {
      ...innings,
      batting: innings.batting.map((entry) =>
        entry.id === slotRow.id ? { ...entry, player: trimmed } : entry,
      ),
    },
  }
}

/**
 * Removes a batter from the crease and leaves their end open for a replacement.
 * The batting row itself is kept (blank) so the live striker/non-striker slots
 * stay stable while the scorer picks the replacement.
 */
export function deleteBatter(
  innings: Innings,
  slot: BatterSlot,
): LiveResult {
  const live = innings.live
  if (!live) return { innings, error: "Live scoring is not set up." }

  const slotId = slot === "striker" ? live.strikerId : live.nonStrikerId
  const slotRow = findBatter(innings, slotId)
  if (!slotRow) return { innings, error: "That batter is not at the crease." }

  const blank = createBattingEntry()
  const batting = innings.batting.map((entry) =>
    entry.id === slotRow.id ? { ...blank, id: slotRow.id } : entry,
  )
  const balls = totalBatterBalls(batting)

  return {
    innings: {
      ...innings,
      batting,
      live: {
        ...live,
        // Removing a batter can remove balls from the current over. Rebuild
        // the over count from the remaining batting card so the next delivery
        // is counted at the right point.
        ballsThisOver: balls % 6,
      },
    },
  }
}

/** Selects a bowler, at the end of an over or as a manual correction. */
export function selectBowler(innings: Innings, name: string): LiveResult {
  const live = innings.live
  if (!live) return { innings, error: "Live scoring is not set up." }
  const trimmed = name.trim()
  if (!trimmed) return { innings, error: "Enter the bowler's name." }

  const current = currentBowler(innings)
  if (
    live.needsBowler &&
    current &&
    current.player.trim().toLowerCase() === trimmed.toLowerCase()
  ) {
    return {
      innings,
      error: "A bowler cannot bowl two consecutive overs.",
    }
  }

  let bowling = innings.bowling
  const existing = bowling.find(
    (entry) => entry.player.trim().toLowerCase() === trimmed.toLowerCase(),
  )
  let bowlerId: string
  if (existing) {
    bowlerId = existing.id
  } else {
    const created = createBowlingEntry(trimmed)
    bowling = [...bowling, created]
    bowlerId = created.id
  }

  return {
    innings: {
      ...innings,
      bowling,
      live: {
        ...live,
        bowlerId,
        needsBowler: false,
        ballsThisOver: live.needsBowler ? 0 : live.ballsThisOver,
        runsThisOver: live.needsBowler ? 0 : live.runsThisOver,
        maidenEligible: live.needsBowler ? true : live.maidenEligible,
      },
    },
  }
}

/** Swaps the strike when the scorer taps the other batter. */
export function setStriker(innings: Innings, id: string): Innings {
  const live = innings.live
  if (!live || id === live.strikerId) return innings
  if (id !== live.nonStrikerId) return innings
  return {
    ...innings,
    live: {
      ...live,
      strikerId: live.nonStrikerId,
      nonStrikerId: live.strikerId,
    },
  }
}

/** Restores the state before the last delivery (including a wicket/batter). */
export function undoLive(innings: Innings): Innings {
  const live = innings.live
  if (!live || live.history.length === 0) return innings
  const history = [...live.history]
  const snapshot = history.pop()!
  return {
    ...innings,
    batting: snapshot.batting,
    bowling: snapshot.bowling,
    extras: snapshot.extras,
    live: {
      ...live,
      strikerId: snapshot.strikerId,
      nonStrikerId: snapshot.nonStrikerId,
      bowlerId: snapshot.bowlerId,
      ballsThisOver: snapshot.ballsThisOver,
      runsThisOver: snapshot.runsThisOver,
      maidenEligible: snapshot.maidenEligible,
      needsBowler: snapshot.needsBowler,
      complete: snapshot.complete,
      recentBalls: snapshot.recentBalls,
      history,
    },
  }
}

/** Used by the UI to show who is due in next. */
export function nextBatterSuggestion(innings: Innings, battingTeam: string) {
  return nextSquadName(
    battingTeam,
    innings.batting.map((entry) => entry.player),
  )
}

/** Names that can be offered as the next bowler. */
export function bowlerSuggestions(
  innings: Innings,
  bowlingTeam: string,
): string[] {
  const names = new Set<string>()
  for (const name of rosterFor(bowlingTeam)) names.add(name)
  for (const entry of innings.bowling) {
    if (entry.player.trim()) names.add(entry.player.trim())
  }
  if (innings.live?.needsBowler) {
    const previous = currentBowler(innings)?.player.trim().toLowerCase()
    if (previous) {
      for (const name of names) {
        if (name.toLowerCase() === previous) names.delete(name)
      }
    }
  }
  return [...names]
}
