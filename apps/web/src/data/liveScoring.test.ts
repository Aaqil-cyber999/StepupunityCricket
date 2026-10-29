import { describe, expect, it } from "vitest"
import {
  createBattingEntry,
  createBowlingEntry,
  inningsTotals,
  type Innings,
  type MatchSetup,
} from "./scoring"
import {
  applyDelivery,
  batterSlotNeeded,
  canScore,
  changeBatter,
  deleteBatter,
  ensureLiveState,
  needsBatter,
  selectBatter,
  selectBowler,
  setStriker,
  undoLive,
} from "./liveScoring"

const setup: MatchSetup = {
  fixtureId: "1",
  oversLimit: 20,
  playersPerSide: 11,
  tossWinner: "Alpha",
  tossDecision: "BAT",
}

function makeInnings(): Innings {
  const a = createBattingEntry("A Batter")
  const b = createBattingEntry("B Batter")
  const bowler = createBowlingEntry("X Bowler")
  return {
    batting: [a, b],
    bowling: [bowler],
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    live: {
      strikerId: a.id,
      nonStrikerId: b.id,
      bowlerId: bowler.id,
      ballsThisOver: 0,
      runsThisOver: 0,
      maidenEligible: true,
      needsBowler: false,
      complete: false,
      recentBalls: [],
      history: [],
    },
  }
}

function score(
  innings: Innings,
  input: Parameters<typeof applyDelivery>[1],
  target?: number,
  matchSetup: MatchSetup = setup,
) {
  const result = applyDelivery(innings, input, matchSetup, target)
  expect(result.error).toBeUndefined()
  return result.innings
}

describe("live scoring engine", () => {
  it("moves the score and rotates strike on a single", () => {
    const innings = score(makeInnings(), { batRuns: 1, extraKind: "NONE", extraRuns: 0 })
    const totals = inningsTotals(innings)
    expect(totals.runs).toBe(1)
    expect(totals.balls).toBe(1)
    expect(innings.batting[0]!.runs).toBe(1)
    expect(innings.batting[0]!.balls).toBe(1)
    expect(innings.bowling[0]!.runs).toBe(1)
    expect(innings.bowling[0]!.overs).toBe("0.1")
    expect(innings.live!.strikerId).toBe(innings.batting[1]!.id)
    expect(innings.live!.recentBalls).toEqual(["1"])
  })

  it("completes an over, credits a maiden and asks for a new bowler", () => {
    let innings = makeInnings()
    for (let i = 0; i < 6; i += 1) {
      innings = score(innings, { batRuns: 0, extraKind: "NONE", extraRuns: 0 })
    }
    expect(innings.bowling[0]!.overs).toBe("1.0")
    expect(innings.bowling[0]!.maidens).toBe(1)
    expect(innings.live!.ballsThisOver).toBe(0)
    expect(innings.live!.needsBowler).toBe(true)
    expect(innings.live!.strikerId).toBe(innings.batting[1]!.id)
    expect(canScore(innings)).toBe(false)
  })

  it("counts a wide as a run but not a legal ball", () => {
    let innings = score(makeInnings(), { batRuns: 0, extraKind: "WIDE", extraRuns: 1 })
    expect(inningsTotals(innings).runs).toBe(1)
    expect(inningsTotals(innings).balls).toBe(0)
    expect(innings.extras.wides).toBe(1)
    expect(innings.batting[0]!.balls).toBe(0)
    expect(innings.bowling[0]!.overs).toBe("0.0")
    expect(innings.bowling[0]!.runs).toBe(1)
    expect(innings.live!.strikerId).toBe(innings.batting[0]!.id)

    innings = score(innings, { batRuns: 0, extraKind: "WIDE", extraRuns: 2 })
    expect(innings.extras.wides).toBe(3)
    expect(innings.live!.strikerId).toBe(innings.batting[1]!.id)
    expect(inningsTotals(innings).balls).toBe(0)
  })

  it("adds no-ball penalty plus runs off the bat without a ball faced", () => {
    const innings = score(makeInnings(), {
      batRuns: 4,
      extraKind: "NO_BALL",
      extraRuns: 1,
    })
    expect(inningsTotals(innings).runs).toBe(5)
    expect(inningsTotals(innings).balls).toBe(0)
    expect(innings.extras.noBalls).toBe(1)
    expect(innings.batting[0]!.runs).toBe(4)
    expect(innings.batting[0]!.fours).toBe(1)
    expect(innings.batting[0]!.balls).toBe(0)
    expect(innings.bowling[0]!.runs).toBe(5)
    expect(innings.bowling[0]!.overs).toBe("0.0")
  })

  it("counts a bye as a legal ball but not a bowler run", () => {
    const innings = score(makeInnings(), {
      batRuns: 0,
      extraKind: "BYE",
      extraRuns: 1,
    })
    expect(inningsTotals(innings).balls).toBe(1)
    expect(innings.extras.byes).toBe(1)
    expect(innings.bowling[0]!.runs).toBe(0)
    expect(innings.batting[0]!.balls).toBe(1)
    expect(innings.live!.strikerId).toBe(innings.batting[1]!.id)
  })

  it("handles a wicket, the next batter and undo", () => {
    const before = makeInnings()
    const wicket = score(before, {
      batRuns: 0,
      extraKind: "NONE",
      extraRuns: 0,
      wicket: { type: "CAUGHT", fielder: "F", who: "STRIKER" },
    })
    expect(needsBatter(wicket)).toBe(true)
    expect(wicket.batting[0]!.dismissal).toBe("CAUGHT")
    expect(wicket.batting[0]!.fielder).toBe("F")
    expect(wicket.bowling[0]!.wickets).toBe(1)
    expect(canScore(wicket)).toBe(false)

    const next = selectBatter(wicket, "C Batter")
    expect(next.error).toBeUndefined()
    expect(needsBatter(next.innings)).toBe(false)
    expect(next.innings.batting).toHaveLength(3)
    expect(next.innings.live!.strikerId).toBe(next.innings.batting[2]!.id)

    const undone = undoLive(next.innings)
    expect(undone.batting).toHaveLength(2)
    expect(undone.batting[0]!.dismissal).toBe("NOT_OUT")
    expect(undone.bowling[0]!.wickets).toBe(0)
    expect(undone.live!.strikerId).toBe(before.live!.strikerId)
    expect(undone.live!.history).toHaveLength(0)
  })

  it("puts a new batter at the correct end after a wicket on the last ball", () => {
    const base = makeInnings()
    base.live!.ballsThisOver = 5
    const wicket = score(base, {
      batRuns: 0,
      extraKind: "NONE",
      extraRuns: 0,
      wicket: { type: "BOWLED", fielder: "", who: "STRIKER" },
    })
    expect(wicket.live!.needsBowler).toBe(true)
    expect(wicket.live!.strikerId).toBe(wicket.batting[1]!.id)
    expect(wicket.live!.nonStrikerId).toBe(wicket.batting[0]!.id)

    const next = selectBatter(wicket, "C Batter")
    expect(next.innings.live!.strikerId).toBe(next.innings.batting[1]!.id)
    expect(next.innings.live!.nonStrikerId).toBe(next.innings.batting[2]!.id)

    const bowler = selectBowler(next.innings, "Y Bowler")
    expect(bowler.error).toBeUndefined()
    expect(bowler.innings.live!.needsBowler).toBe(false)
    expect(canScore(bowler.innings)).toBe(true)
  })

  it("refuses consecutive overs by the same bowler", () => {
    let innings = makeInnings()
    for (let i = 0; i < 6; i += 1) {
      innings = score(innings, { batRuns: 0, extraKind: "NONE", extraRuns: 0 })
    }
    const result = selectBowler(innings, "X Bowler")
    expect(result.error).toMatch(/consecutive/)
    const next = selectBowler(innings, "Y Bowler")
    expect(next.innings.bowling).toHaveLength(2)
    expect(next.innings.bowling[1]!.player).toBe("Y Bowler")
  })

  it("ends an innings at the target or the over limit", () => {
    const chase = score(
      makeInnings(),
      { batRuns: 1, extraKind: "NONE", extraRuns: 0 },
      1,
    )
    expect(chase.live!.complete).toBe(true)
    expect(chase.live!.needsBowler).toBe(false)

    let limited = makeInnings()
    for (let i = 0; i < 6; i += 1) {
      limited = score(
        limited,
        { batRuns: 0, extraKind: "NONE", extraRuns: 0 },
        undefined,
        { ...setup, oversLimit: 1 },
      )
    }
    expect(limited.live!.complete).toBe(true)
    expect(limited.live!.needsBowler).toBe(false)
  })

  it("ends the innings when the last wicket falls", () => {
    const base = makeInnings()
    const result = score(
      base,
      {
        batRuns: 0,
        extraKind: "NONE",
        extraRuns: 0,
        wicket: { type: "LBW", fielder: "", who: "STRIKER" },
      },
      undefined,
      { ...setup, playersPerSide: 2 },
    )
    expect(result.live!.complete).toBe(true)
    expect(needsBatter(result)).toBe(false)
  })

  it("swaps strike on demand", () => {
    const innings = makeInnings()
    const swapped = setStriker(innings, innings.batting[1]!.id)
    expect(swapped.live!.strikerId).toBe(innings.batting[1]!.id)
    expect(swapped.live!.nonStrikerId).toBe(innings.batting[0]!.id)
  })

  it("changes the batter at the crease without touching their figures", () => {
    const innings = score(makeInnings(), {
      batRuns: 2,
      extraKind: "NONE",
      extraRuns: 0,
    })
    const result = changeBatter(innings, "striker", "C Batter")
    expect(result.error).toBeUndefined()
    expect(result.innings.batting[0]!.player).toBe("C Batter")
    expect(result.innings.batting[0]!.runs).toBe(2)
    expect(result.innings.batting[0]!.balls).toBe(1)
    expect(result.innings.live!.strikerId).toBe(innings.batting[0]!.id)
    expect(inningsTotals(result.innings).runs).toBe(2)
  })

  it("refuses to change a batter to someone already in the innings", () => {
    const result = changeBatter(makeInnings(), "striker", "B Batter")
    expect(result.error).toMatch(/already batted/)
  })

  it("deletes a batter and leaves their end open for a replacement", () => {
    const innings = score(makeInnings(), {
      batRuns: 2,
      extraKind: "NONE",
      extraRuns: 0,
    })
    const result = deleteBatter(innings, "striker")
    expect(result.error).toBeUndefined()

    const deleted = result.innings
    expect(deleted.batting[0]!.player).toBe("")
    expect(deleted.batting[0]!.runs).toBe(0)
    expect(deleted.batting[0]!.balls).toBe(0)
    expect(deleted.live!.strikerId).toBe(innings.batting[0]!.id)
    expect(batterSlotNeeded(deleted)).toBe("striker")
    expect(inningsTotals(deleted).runs).toBe(0)
    expect(inningsTotals(deleted).balls).toBe(0)

    const next = selectBatter(deleted, "C Batter")
    expect(next.error).toBeUndefined()
    expect(next.innings.batting[0]!.player).toBe("C Batter")
    expect(batterSlotNeeded(next.innings)).toBeNull()
    expect(next.innings.live!.strikerId).toBe(next.innings.batting[0]!.id)
  })

  it("deletes the non-striker without disturbing the striker", () => {
    const innings = makeInnings()
    const result = deleteBatter(innings, "nonStriker")
    expect(result.error).toBeUndefined()
    expect(batterSlotNeeded(result.innings)).toBe("nonStriker")
    expect(result.innings.live!.strikerId).toBe(innings.batting[0]!.id)
    expect(result.innings.batting[1]!.player).toBe("")
  })

  it("initialises live state for a manual scorecard", () => {
    const innings = makeInnings()
    delete innings.live
    const ensured = ensureLiveState(innings, "Alpha", "Beta", setup)
    expect(ensured.live).toBeDefined()
    expect(ensured.live!.strikerId).toBe(innings.batting[0]!.id)
    expect(ensured.live!.nonStrikerId).toBe(innings.batting[1]!.id)
    expect(ensured.live!.bowlerId).toBe(innings.bowling[0]!.id)
    expect(ensureLiveState(ensured, "Alpha", "Beta", setup)).toBe(ensured)
  })
})
