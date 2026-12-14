import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Pencil,
  RotateCcw,
  Trash2,
  UserPlus,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  dismissalLabels,
  economy,
  inningsTotals,
  isDismissed,
  needsFielder,
  rosterFor,
  strikeRate,
  type BattingEntry,
  type DismissalKind,
  type Innings,
  type MatchSetup,
} from "@/data/scoring"
import {
  applyDelivery,
  batterSlotNeeded,
  bowlerSuggestions,
  canScore,
  canUndo,
  changeBatter,
  currentBowler,
  currentNonStriker,
  currentStriker,
  deleteBatter,
  ensureLiveState,
  nextBatterSuggestion,
  selectBatter,
  selectBowler,
  setStriker,
  undoLive,
  type BatterSlot,
  type DeliveryInput,
  type ExtraKind,
} from "@/data/liveScoring"

type Sheet =
  | "wide"
  | "noball"
  | "bye"
  | "legbye"
  | "wicket"
  | "batter"
  | "changeBatter"
  | "deleteBatter"
  | "bowler"
  | null

const WICKET_TYPES: DismissalKind[] = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "STUMPED",
  "HIT_WICKET",
  "RUN_OUT",
]

interface LiveScoringPanelProps {
  innings: Innings
  onChange: (innings: Innings) => void
  battingTeam: string
  bowlingTeam: string
  setup: MatchSetup
  inningsLabel: string
  target?: number
}

function batterReady(entry: BattingEntry | undefined) {
  return Boolean(
    entry &&
      entry.player.trim() &&
      !isDismissed(entry) &&
      entry.dismissal !== "RETIRED",
  )
}

function ballTone(label: string) {
  if (label === "W") return "bg-destructive text-destructive-foreground"
  if (label.startsWith("wd") || label.startsWith("nb")) {
    return "bg-amber-500/20 text-amber-300"
  }
  if (label.endsWith("b") || label.endsWith("lb")) {
    return "bg-sky-500/20 text-sky-300"
  }
  if (label === "4" || label === "6") {
    return "bg-primary text-primary-foreground"
  }
  return "bg-white/10 text-white/80"
}

function isLegalBall(label: string) {
  return label === "W" || label === "•" || /^[0-6]$/.test(label)
}

/** Deliveries bowled so far in the current over, including extras. */
function currentOverDeliveries(recentBalls: string[], ballsThisOver: number) {
  const deliveries: string[] = []
  let legal = 0
  let index = recentBalls.length - 1

  while (index >= 0 && legal < ballsThisOver) {
    const label = recentBalls[index]!
    deliveries.unshift(label)
    if (isLegalBall(label)) legal += 1
    index -= 1
  }

  // Include extras bowled before the first legal ball of this over.
  while (index >= 0 && !isLegalBall(recentBalls[index]!)) {
    deliveries.unshift(recentBalls[index]!)
    index -= 1
  }

  return deliveries
}

function SheetShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="live-sheet-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 id="live-sheet-title" className="text-base font-semibold">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function LiveScoringPanel({
  innings,
  onChange,
  battingTeam,
  bowlingTeam,
  setup,
  inningsLabel,
  target,
}: LiveScoringPanelProps) {
  const ensured = useMemo(
    () => ensureLiveState(innings, battingTeam, bowlingTeam, setup, target),
    [innings, battingTeam, bowlingTeam, setup, target],
  )

  useEffect(() => {
    if (ensured !== innings) onChange(ensured)
  }, [ensured, innings, onChange])

  const current = ensured
  const live = current.live
  const totals = inningsTotals(current)
  const striker = currentStriker(current)
  const nonStriker = currentNonStriker(current)
  const bowler = currentBowler(current)
  const slot = batterSlotNeeded(current)
  const ready = canScore(current)
  const complete = Boolean(live?.complete)
  const oversLeft = Math.max(0, setup.oversLimit * 6 - totals.balls)
  const crr = totals.balls > 0 ? ((totals.runs / totals.balls) * 6).toFixed(2) : "0.00"
  const runsNeeded = target !== undefined ? Math.max(0, target - totals.runs) : null
  const rrr =
    target !== undefined && oversLeft > 0 && runsNeeded !== null
      ? ((runsNeeded / oversLeft) * 6).toFixed(2)
      : null

  const [sheet, setSheet] = useState<Sheet>(null)
  const [wicketType, setWicketType] = useState<DismissalKind>("BOWLED")
  const [whoOut, setWhoOut] = useState<"STRIKER" | "NON_STRIKER">("STRIKER")
  const [fielder, setFielder] = useState("")
  const [batterName, setBatterName] = useState("")
  const [bowlerName, setBowlerName] = useState("")
  const [sheetError, setSheetError] = useState("")
  const [notice, setNotice] = useState("")
  const [changeSlot, setChangeSlot] = useState<BatterSlot | null>(null)
  const [deleteSlot, setDeleteSlot] = useState<BatterSlot | null>(null)

  const openBatterSheet = () => {
    setBatterName(nextBatterSuggestion(current, battingTeam))
    setSheetError("")
    setSheet("batter")
  }

  const openBowlerSheet = () => {
    setBowlerName("")
    setSheetError("")
    setSheet("bowler")
  }

  const openChangeBatter = (target: BatterSlot) => {
    const entry = target === "striker" ? striker : nonStriker
    setBatterName(entry?.player ?? "")
    setChangeSlot(target)
    setSheetError("")
    setSheet("changeBatter")
  }

  const openDeleteBatter = (target: BatterSlot) => {
    setDeleteSlot(target)
    setSheetError("")
    setSheet("deleteBatter")
  }

  // Prompt automatically only when nothing is already open. Closing a sheet
  // leaves the pad disabled until the scorer reopens it.
  useEffect(() => {
    setSheet((openSheet) => {
      if (openSheet || complete) return openSheet
      if (slot) {
        setBatterName(nextBatterSuggestion(current, battingTeam))
        setSheetError("")
        return "batter"
      }
      if (live?.needsBowler) {
        setBowlerName("")
        setSheetError("")
        return "bowler"
      }
      return openSheet
    })
    // Prompt only when the needs change, not every time a sheet closes.
  }, [slot, live?.needsBowler, complete, current, battingTeam])

  const commit = (input: DeliveryInput) => {
    const result = applyDelivery(current, input, setup, target)
    if (result.error) {
      setNotice(result.error)
      return false
    }
    onChange(result.innings)
    setNotice("")
    return true
  }

  const handleRun = (runs: number) => {
    commit({ batRuns: runs, extraKind: "NONE", extraRuns: 0 })
  }

  const openExtra = (kind: Exclude<ExtraKind, "NONE">) => {
    setSheet(
      kind === "WIDE"
        ? "wide"
        : kind === "NO_BALL"
          ? "noball"
          : kind === "BYE"
            ? "bye"
            : "legbye",
    )
    setSheetError("")
  }

  const handleExtra = (kind: ExtraKind, runs: number) => {
    const input: DeliveryInput =
      kind === "WIDE"
        ? { batRuns: 0, extraKind: "WIDE", extraRuns: runs }
        : kind === "NO_BALL"
          ? { batRuns: runs, extraKind: "NO_BALL", extraRuns: 1 }
          : { batRuns: 0, extraKind: kind, extraRuns: runs }
    if (commit(input)) setSheet(null)
  }

  const openWicketSheet = () => {
    setWicketType("BOWLED")
    setWhoOut("STRIKER")
    setFielder("")
    setSheetError("")
    setSheet("wicket")
  }

  const handleWicket = () => {
    if (needsFielder(wicketType) && !fielder.trim()) {
      setSheetError(
        wicketType === "STUMPED"
          ? "Enter the wicketkeeper's name."
          : "Enter the fielder's name.",
      )
      return
    }
    const ok = commit({
      batRuns: 0,
      extraKind: "NONE",
      extraRuns: 0,
      wicket: { type: wicketType, fielder, who: whoOut },
    })
    if (ok) setSheet(null)
  }

  const handleBatter = () => {
    const result = selectBatter(current, batterName)
    if (result.error) {
      setSheetError(result.error)
      return
    }
    onChange(result.innings)
    setSheet(null)
  }

  const handleChangeBatter = () => {
    if (!changeSlot) return
    const result = changeBatter(current, changeSlot, batterName)
    if (result.error) {
      setSheetError(result.error)
      return
    }
    onChange(result.innings)
    setChangeSlot(null)
    setSheet(null)
  }

  const handleDeleteBatter = () => {
    if (!deleteSlot) return
    const result = deleteBatter(current, deleteSlot)
    if (result.error) {
      setSheetError(result.error)
      return
    }
    onChange(result.innings)
    setDeleteSlot(null)
    setSheet(null)
  }

  const handleBowler = () => {
    const result = selectBowler(current, bowlerName)
    if (result.error) {
      setSheetError(result.error)
      return
    }
    onChange(result.innings)
    setSheet(null)
  }

  const handleUndo = () => {
    if (!canUndo(current)) return
    onChange(undoLive(current))
    setSheet(null)
    setSheetError("")
    setNotice("Last ball undone")
  }

  const handleStriker = (id: string) => {
    onChange(setStriker(current, id))
  }

  const extraSheet =
    sheet === "wide"
      ? { kind: "WIDE" as const, title: "Wide", options: [1, 2, 3, 4, 5] }
      : sheet === "noball"
        ? { kind: "NO_BALL" as const, title: "No-ball", options: [0, 1, 2, 3, 4, 6] }
        : sheet === "bye"
          ? { kind: "BYE" as const, title: "Byes", options: [1, 2, 3, 4] }
          : sheet === "legbye"
            ? { kind: "LEG_BYE" as const, title: "Leg byes", options: [1, 2, 3, 4] }
            : null

  const usedBatters = new Set(
    current.batting
      .map((entry) => entry.player.trim().toLowerCase())
      .filter(Boolean),
  )
  const batterOptions = rosterFor(battingTeam).filter(
    (name) => !usedBatters.has(name.toLowerCase()),
  )
  const bowlerOptions = bowlerSuggestions(current, bowlingTeam)

  // Every name in this match, used for free-text fields (fielder, etc.) so the
  // datalist only ever suggests real squads from the database.
  const playerSuggestions = [...new Set(
    [...rosterFor(battingTeam), ...rosterFor(bowlingTeam)]
      .map((name) => name.trim())
      .filter(Boolean),
  )]
  const changeEntry =
    changeSlot === "striker"
      ? striker
      : changeSlot === "nonStriker"
        ? nonStriker
        : undefined
  const deleteEntry =
    deleteSlot === "striker"
      ? striker
      : deleteSlot === "nonStriker"
        ? nonStriker
        : undefined

  const thisOverBalls = live
    ? currentOverDeliveries(live.recentBalls, live.ballsThisOver)
    : []

  return (
    <div className="space-y-3">
      <datalist id="live-player-suggestions">
        {playerSuggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="live-batter-suggestions">
        {batterOptions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="live-bowler-suggestions">
        {bowlerOptions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Scoreboard */}
      <div className="sticky top-16 z-20 overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 p-4 shadow-xl shadow-black/25">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wide text-emerald-100/70">
          <span className="truncate">{battingTeam}</span>
          <span className="shrink-0">{inningsLabel}</span>
        </div>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div
            aria-live="polite"
            aria-atomic="true"
            className="text-5xl font-bold leading-none tabular-nums text-white"
          >
            {totals.runs}
            <span className="text-2xl text-emerald-100/50">/{totals.wickets}</span>
          </div>
          <div className="text-right text-[11px] text-emerald-100/70">
            <div className="text-sm font-semibold text-white">
              {totals.overs}
              <span className="font-normal text-emerald-100/60"> / {setup.oversLimit} ov</span>
            </div>
            <div>CRR {crr}</div>
          </div>
        </div>

        {target !== undefined ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-emerald-50">
            <span className="font-semibold">
              {totals.runs >= target
                ? "Target reached"
                : `Need ${runsNeeded} from ${oversLeft} ball${oversLeft === 1 ? "" : "s"}`}
            </span>
            {totals.runs < target && rrr ? (
              <span className="text-emerald-100/60">RRR {rrr}</span>
            ) : null}
          </div>
        ) : (
          <div className="mt-2 text-[11px] text-emerald-100/60">
            Over {Math.min(setup.oversLimit, Math.floor(totals.balls / 6) + 1)} of{" "}
            {setup.oversLimit}
          </div>
        )}

        {live ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[10px] uppercase tracking-wide text-emerald-100/50">
              This over
            </span>
            {thisOverBalls.length > 0 ? (
              thisOverBalls.map((label, index) => (
                <span
                  key={`${label}-${index}`}
                  className={cn(
                    "flex h-6 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                    ballTone(label),
                  )}
                >
                  {label}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-emerald-100/40">
                {live.ballsThisOver > 0 ? "—" : "No balls yet"}
              </span>
            )}
            <span className="ml-auto shrink-0 text-[10px] tabular-nums text-emerald-100/50">
              {live.ballsThisOver}/6 balls
            </span>
          </div>
        ) : null}
      </div>

      {/* Batters */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            At the crease
          </span>
          <span className="text-[11px] text-muted-foreground">
            {totals.overs} overs
          </span>
        </div>
        <div className="grid grid-cols-[1fr_2.25rem_2.25rem_3.25rem] items-center gap-2 px-3 py-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
          <span>Batter</span>
          <span className="text-right">R</span>
          <span className="text-right">B</span>
          <span className="text-right">SR</span>
        </div>
        {[striker, nonStriker].map((entry, index) => {
          const out = !batterReady(entry)
          return (
            <div
              key={entry?.id ?? `empty-${index}`}
              className={cn(
                "grid grid-cols-[1fr_2.25rem_2.25rem_3.25rem] items-center gap-2 border-t border-border/60 px-3 py-2.5",
                index === 0 && "border-t-0",
                !out && live?.strikerId === entry?.id && "bg-primary/5",
              )}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {live?.strikerId === entry?.id ? (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  ) : null}
                  <span className="truncate font-medium">
                    {entry?.player.trim() || "New batter"}
                  </span>
                  {!out && live?.strikerId === entry?.id ? (
                    <span className="shrink-0 text-[10px] font-semibold uppercase text-primary">
                      strike
                    </span>
                  ) : null}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {out
                    ? entry
                      ? "Out — select next batter"
                      : "Select a batter"
                    : entry?.dismissal === "RETIRED"
                      ? "Retired"
                      : "Not out"}
                </div>
              </div>
              <div className="text-right text-lg font-bold tabular-nums">
                {entry?.runs ?? 0}
              </div>
              <div className="text-right text-sm tabular-nums text-muted-foreground">
                {entry?.balls ?? 0}
              </div>
              <div className="text-right text-xs tabular-nums text-muted-foreground">
                {entry ? strikeRate(entry.runs, entry.balls) : "—"}
              </div>
            </div>
          )
        })}
        {slot ? (
          <button
            type="button"
            onClick={openBatterSheet}
            className="flex w-full items-center justify-between border-t border-border/60 bg-warning/10 px-3 py-2.5 text-left text-sm font-medium text-warning-foreground"
          >
            <span className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Select next batter
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Strike selector */}
      <div className="rounded-xl border border-border bg-card p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            On strike
          </span>
          <span className="text-[10px] text-muted-foreground">
            Tap a name to swap
          </span>
        </div>
        <div className="space-y-1.5">
          {[striker, nonStriker].map((entry, index) => {
            const slotName: BatterSlot =
              index === 0 ? "striker" : "nonStriker"
            const active = Boolean(entry && live?.strikerId === entry.id)
            const available = batterReady(entry)
            const hasName = Boolean(entry?.player.trim())
            const status = !hasName
              ? "Empty"
              : !available
                ? entry?.dismissal === "RETIRED"
                  ? "Retired"
                  : "Out"
                : active
                  ? "On strike"
                  : "Non-striker"
            return (
              <div
                key={entry?.id ?? `slot-${index}`}
                className={cn(
                  "flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors",
                  active
                    ? "border-primary bg-primary/10"
                    : "border-border",
                  !available && "opacity-60",
                )}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  disabled={!available}
                  onClick={() => entry && handleStriker(entry.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left disabled:cursor-default"
                >
                  {active ? (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  ) : null}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {entry?.player.trim() || "New batter"}
                    </span>
                    <span
                      className={cn(
                        "block text-[10px] uppercase tracking-wide",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {status}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openChangeBatter(slotName)}
                  disabled={!available || complete}
                  title={`Change ${entry?.player.trim() || "batter"}`}
                  className="flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                >
                  <Pencil className="h-3 w-3" />
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => openDeleteBatter(slotName)}
                  disabled={!hasName || complete}
                  title={`Delete ${entry?.player.trim() || "batter"}`}
                  aria-label={`Delete ${entry?.player.trim() || "batter"}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
          {notice}
        </div>
      ) : null}

      {/* Scoring pad */}
      {complete ? (
        <div className="rounded-xl border border-success/30 bg-success/10 p-4 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
          <div className="mt-1 text-base font-semibold">
            {target !== undefined && totals.runs >= target
              ? "Target reached"
              : "Innings complete"}
          </div>
          <div className="text-sm text-muted-foreground">
            {battingTeam} {totals.runs}/{totals.wickets} ({totals.overs} ov)
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleUndo}
              disabled={!canUndo(current)}
              className="h-11 flex-1"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Undo last ball
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Use Continue below to score the other innings or review the result.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Score this ball
            </span>
            {!ready ? (
              <span className="text-[10px] text-warning-foreground">
                {slot
                  ? "Select next batter"
                  : live?.needsBowler
                    ? "Select next bowler"
                    : "Set players"}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {[0, 1, 2, 3, 4, 6].map((runs) => (
              <button
                key={runs}
                type="button"
                disabled={!ready}
                onClick={() => handleRun(runs)}
                className="h-14 rounded-xl border border-border bg-secondary text-lg font-bold tabular-nums transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary active:bg-primary/20 disabled:opacity-40"
              >
                {runs}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!ready}
              onClick={() => openExtra("WIDE")}
              className="h-12 rounded-xl border border-warning/30 bg-warning/10 text-sm font-semibold text-warning-foreground transition-colors hover:bg-warning/20 disabled:opacity-40"
            >
              Wide
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={() => openExtra("NO_BALL")}
              className="h-12 rounded-xl border border-warning/30 bg-warning/10 text-sm font-semibold text-warning-foreground transition-colors hover:bg-warning/20 disabled:opacity-40"
            >
              No-ball
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={() => openExtra("BYE")}
              className="h-12 rounded-xl border border-info/30 bg-info/10 text-sm font-semibold text-info-foreground transition-colors hover:bg-info/20 disabled:opacity-40"
            >
              Bye
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={() => openExtra("LEG_BYE")}
              className="h-12 rounded-xl border border-info/30 bg-info/10 text-sm font-semibold text-info-foreground transition-colors hover:bg-info/20 disabled:opacity-40"
            >
              Leg-bye
            </button>
            <button
              type="button"
              disabled={!ready}
              onClick={openWicketSheet}
              className="h-12 rounded-xl border border-destructive/40 bg-destructive/10 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-40"
            >
              Wicket
            </button>
            <button
              type="button"
              disabled={!canUndo(current)}
              onClick={handleUndo}
              className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              Undo
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Runs 0–6 are off the bat. Wide, no-ball, bye and leg-bye open a run
            selector.
          </p>
        </div>
      )}

      {/* Bowler */}
      <div className="rounded-xl border border-border bg-card p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Bowler
            </div>
            <div className="truncate font-medium">
              {bowler?.player.trim() || "Select bowler"}
            </div>
          </div>
          {live?.needsBowler || !bowler?.player.trim() ? (
            <Button
              type="button"
              size="sm"
              onClick={openBowlerSheet}
              className="h-9 shrink-0"
            >
              Select bowler
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openBowlerSheet}
              disabled={complete}
              className="h-9 shrink-0"
            >
              Change
            </Button>
          )}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1 text-center">
          {[
            { label: "O", value: bowler?.overs ?? "0.0" },
            { label: "M", value: bowler?.maidens ?? 0 },
            { label: "R", value: bowler?.runs ?? 0 },
            { label: "W", value: bowler?.wickets ?? 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-lg bg-secondary/60 py-1.5">
              <div className="text-[10px] uppercase text-muted-foreground">{item.label}</div>
              <div className="text-sm font-semibold tabular-nums">{item.value}</div>
            </div>
          ))}
        </div>
        <div className="mt-1 text-right text-[10px] text-muted-foreground">
          Econ {economy(bowler?.overs ?? "0.0", bowler?.runs ?? 0)}
        </div>
      </div>

      {/* Extras sheet */}
      {extraSheet ? (
        <SheetShell
          title={extraSheet.title}
          subtitle={
            extraSheet.kind === "NO_BALL"
              ? "Choose runs off the bat. One penalty run is added automatically."
              : extraSheet.kind === "WIDE"
                ? "Choose the total wide runs, including the penalty run."
                : "Choose how many runs were run."
          }
          onClose={() => setSheet(null)}
        >
          <div className="grid grid-cols-3 gap-2">
            {extraSheet.options.map((runs) => (
              <button
                key={runs}
                type="button"
                onClick={() => handleExtra(extraSheet.kind, runs)}
                className="h-14 rounded-xl border border-border bg-secondary text-base font-semibold tabular-nums transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary active:bg-primary/20"
              >
                {extraSheet.kind === "NO_BALL"
                  ? runs === 0
                    ? "0 off bat"
                    : `${runs} off bat`
                  : extraSheet.kind === "WIDE"
                    ? `${runs} wide${runs === 1 ? "" : "s"}`
                    : `${runs} run${runs === 1 ? "" : "s"}`}
              </button>
            ))}
          </div>
          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}
        </SheetShell>
      ) : null}

      {/* Wicket sheet */}
      {sheet === "wicket" ? (
        <SheetShell
          title="Wicket"
          subtitle={`${bowler?.player || "Bowler"} to ${striker?.player || "batter"}`}
          onClose={() => setSheet(null)}
        >
          <div className="grid grid-cols-2 gap-2">
            {WICKET_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setWicketType(type)
                  if (type !== "RUN_OUT") setWhoOut("STRIKER")
                  setSheetError("")
                }}
                className={cn(
                  "h-12 rounded-xl border text-sm font-medium transition-colors",
                  wicketType === type
                    ? "border-destructive bg-destructive/15 text-destructive"
                    : "border-border text-muted-foreground hover:border-destructive/40 hover:text-foreground",
                )}
              >
                {dismissalLabels[type]}
              </button>
            ))}
          </div>

          {wicketType === "RUN_OUT" ? (
            <div className="mt-3">
              <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                Who was run out?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { who: "STRIKER" as const, name: striker?.player || "Striker" },
                    { who: "NON_STRIKER" as const, name: nonStriker?.player || "Non-striker" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.who}
                    type="button"
                    onClick={() => setWhoOut(item.who)}
                    className={cn(
                      "h-11 truncate rounded-lg border px-2 text-sm",
                      whoOut === item.who
                        ? "border-destructive bg-destructive/10 text-destructive"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {needsFielder(wicketType) ? (
            <div className="mt-3">
              <label
                htmlFor="live-fielder"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                {wicketType === "STUMPED" ? "Wicketkeeper" : "Fielder"}
              </label>
              <input
                id="live-fielder"
                list="live-player-suggestions"
                value={fielder}
                onChange={(event) => setFielder(event.target.value)}
                autoComplete="off"
                placeholder="Type or select a name"
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              />
            </div>
          ) : null}

          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}

          <Button
            type="button"
            onClick={handleWicket}
            className="mt-4 h-12 w-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Confirm wicket
          </Button>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Run outs do not credit a wicket to the bowler.
          </p>
        </SheetShell>
      ) : null}

      {/* New batter sheet */}
      {sheet === "batter" ? (
        <SheetShell
          title="New batter"
          subtitle={
            slot === "striker"
              ? "Coming in at the striker's end"
              : "Coming in at the non-striker's end"
          }
          onClose={() => setSheet(null)}
        >
          {batterOptions.length > 0 ? (
            <div className="mb-3 grid grid-cols-2 gap-2">
              {batterOptions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setBatterName(name)}
                  className={cn(
                    "h-11 truncate rounded-lg border px-2 text-sm transition-colors",
                    batterName === name
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <label
            htmlFor="live-batter"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Batter
          </label>
          <input
            id="live-batter"
            list="live-player-suggestions"
            value={batterName}
            onChange={(event) => setBatterName(event.target.value)}
            autoComplete="off"
            placeholder="Type or select a name"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}
          <Button type="button" onClick={handleBatter} className="mt-4 h-12 w-full">
            Confirm batter
          </Button>
        </SheetShell>
      ) : null}

      {/* Change batter sheet */}
      {sheet === "changeBatter" ? (
        <SheetShell
          title="Change batter"
          subtitle={
            changeSlot === "striker"
              ? "Striker's end — figures stay in this slot"
              : "Non-striker's end — figures stay in this slot"
          }
          onClose={() => setSheet(null)}
        >
          {batterOptions.length > 0 ? (
            <div className="mb-3 grid grid-cols-2 gap-2">
              {batterOptions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setBatterName(name)}
                  className={cn(
                    "h-11 truncate rounded-lg border px-2 text-sm transition-colors",
                    batterName === name
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <label
            htmlFor="live-change-batter"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            New batter name
          </label>
          <input
            id="live-change-batter"
            list="live-player-suggestions"
            value={batterName}
            onChange={(event) => setBatterName(event.target.value)}
            autoComplete="off"
            placeholder="Type or select a name"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}
          <Button
            type="button"
            onClick={handleChangeBatter}
            className="mt-4 h-12 w-full"
          >
            Save batter
          </Button>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            {changeEntry?.player.trim() || "This batter"}&apos;s runs and balls
            stay with this slot.
          </p>
        </SheetShell>
      ) : null}

      {/* Delete batter sheet */}
      {sheet === "deleteBatter" ? (
        <SheetShell
          title="Delete batter"
          subtitle="Remove them from this innings"
          onClose={() => setSheet(null)}
        >
          <p className="text-sm leading-relaxed text-muted-foreground">
            Delete{" "}
            <span className="font-semibold text-foreground">
              {deleteEntry?.player.trim() || "this batter"}
            </span>{" "}
            from the batting card? Their runs, balls and dismissal will be
            removed from this innings.
          </p>
          {deleteEntry &&
          (deleteEntry.runs > 0 ||
            deleteEntry.balls > 0 ||
            deleteEntry.dismissal !== "NOT_OUT") ? (
            <p className="mt-2 rounded-lg border border-warning/30 bg-warning/10 p-2 text-xs text-warning-foreground">
              This batter already has figures recorded. Check the bowler and
              extras after deleting.
            </p>
          ) : null}
          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheet(null)}
              className="h-12"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteBatter}
              className="h-12"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        </SheetShell>
      ) : null}

      {/* Bowler sheet */}
      {sheet === "bowler" ? (
        <SheetShell
          title={live?.needsBowler ? "Select next bowler" : "Change bowler"}
          subtitle={
            live?.needsBowler
              ? "The bowler who just finished cannot bowl the next over."
              : `Bowling for ${bowlingTeam}`
          }
          onClose={() => setSheet(null)}
        >
          {bowlerOptions.length > 0 ? (
            <div className="mb-3 grid grid-cols-2 gap-2">
              {bowlerOptions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setBowlerName(name)}
                  className={cn(
                    "h-11 truncate rounded-lg border px-2 text-sm transition-colors",
                    bowlerName === name
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <label
            htmlFor="live-bowler"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Bowler
          </label>
          <input
            id="live-bowler"
            list="live-player-suggestions"
            value={bowlerName}
            onChange={(event) => setBowlerName(event.target.value)}
            autoComplete="off"
            placeholder="Type or select a name"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          {sheetError ? (
            <p className="mt-3 text-xs text-destructive">{sheetError}</p>
          ) : null}
          <Button type="button" onClick={handleBowler} className="mt-4 h-12 w-full">
            Confirm bowler
          </Button>
        </SheetShell>
      ) : null}

      {!complete && !ready && !slot && !live?.needsBowler ? (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Set the striker and bowler before scoring the next ball.
        </div>
      ) : null}

      {complete ? (
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <Badge variant="outline">Innings locked</Badge>
          <span>Undo is available if the last ball was wrong.</span>
        </div>
      ) : null}
    </div>
  )
}
