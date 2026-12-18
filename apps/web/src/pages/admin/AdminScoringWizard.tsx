import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Loader2,
  Pause,
  Plus,
  Save,
  Trophy,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { Skeleton, SkeletonText } from "@/components/ui/skeleton"
import { NumberField } from "@/components/admin/NumberField"
import { InningsEditor } from "@/pages/admin/scoring/InningsEditor"
import { LiveScoringPanel } from "@/pages/admin/scoring/LiveScoringPanel"
import { CompletedView, ReviewStep } from "@/pages/admin/scoring/ReviewStep"
import { cn } from "@/lib/utils"
import { ApiError, apiFetch } from "@/lib/api"
import { errorMessage } from "@/lib/adminApi"
import {
  battingTeams,
  clearCompleted,
  clearDraft,
  createDraft,
  createInnings,
  deriveResult,
  draftFromScorecard,
  emptyFixture,
  getFixture,
  inningsTotals,
  isInningsStarted,
  loadCompleted,
  loadDraft,
  needsBowler,
  needsFielder,
  oversToBalls,
  playerOfMatchOptions,
  rememberFixture,
  saveCompleted,
  saveDraft,
  setLiveRosters,
  validateInnings,
  validateSetup,
  type CompletedMatch,
  type Draft,
  type Fixture,
  type Issue,
  type MatchSetup,
} from "@/data/scoring"

type Step = 0 | 1 | 2 | 3

const steps: Array<{ id: Step; label: string; short: string; icon: typeof Trophy }> = [
  { id: 0, label: "Match", short: "Match", icon: Trophy },
  { id: 1, label: "1st innings", short: "1st inns", icon: ClipboardList },
  { id: 2, label: "2nd innings", short: "2nd inns", icon: ClipboardList },
  { id: 3, label: "Review", short: "Review", icon: Check },
]

/**
 * The JSON payload shared by the live autosave and the final submission.
 * Keeping one builder means the public live view and the finalised scorecard
 * always receive the same shape.
 */
function buildScorecardPayload(
  fixture: Fixture,
  draft: Draft,
  playerOfMatch = draft.playerOfMatch,
) {
  return {
    innings: draft.innings.map((inning, index) => {
      const [firstTeam, secondTeam] = battingTeams(fixture, draft.setup)
      const team = index === 0 ? firstTeam : secondTeam
      const totals = inningsTotals(inning)
      return {
        team,
        runs: totals.runs,
        wickets: totals.wickets,
        overs: totals.overs,
        batting: inning.batting
          .filter((entry) => entry.player.trim() || entry.runs > 0 || entry.balls > 0 || entry.dismissal !== "NOT_OUT")
          .map((entry) => ({
            name: entry.player.trim() || "Unnamed",
            dismissal: entry.dismissal,
            runs: entry.runs,
            balls: entry.balls,
            fours: entry.fours,
            sixes: entry.sixes,
            strikeRate: entry.balls > 0 ? Number(((entry.runs / entry.balls) * 100).toFixed(2)) : 0,
            bowler: needsBowler(entry.dismissal) ? entry.bowler.trim() : "",
            fielder: needsFielder(entry.dismissal) ? entry.fielder.trim() : "",
          })),
        bowling: inning.bowling
          .filter((entry) => entry.player.trim() || oversToBalls(entry.overs) > 0 || entry.runs > 0 || entry.wickets > 0)
          .map((entry) => ({
            name: entry.player.trim() || "Unnamed",
            overs: entry.overs,
            maidens: entry.maidens,
            runs: entry.runs,
            wickets: entry.wickets,
            economy: oversToBalls(entry.overs) > 0 ? Number(((entry.runs / oversToBalls(entry.overs)) * 6).toFixed(2)) : 0,
          })),
      }
    }),
    playerOfMatch,
    tossWinner: draft.setup.tossWinner,
    tossDecision: draft.setup.tossDecision,
    ballsPerOver: draft.setup.ballsPerOver ?? 6,
  }
}

function StepIndicator({
  step,
  onSelect,
}: {
  step: Step
  onSelect: (step: Step) => void
}) {
  return (
    <div className="mb-5 flex items-center gap-1 overflow-x-auto pb-1">
      {steps.map((item, index) => {
        const Icon = item.icon
        const active = step === item.id
        const done = step > item.id
        return (
          <div key={item.id} className="flex flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "step" : undefined}
              className="flex min-w-16 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 transition-colors hover:bg-accent/40"
            >
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border text-sm transition-colors",
                  active && "border-primary bg-primary text-primary-foreground",
                  done && "border-primary/40 bg-primary/10 text-primary",
                  !active && !done && "border-border bg-secondary text-muted-foreground",
                )}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <span
                className={cn(
                  "hidden text-xs sm:block",
                  active ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
              <span
                className={cn(
                  "text-[10px] sm:hidden",
                  active ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {item.short}
              </span>
            </button>
            {index < steps.length - 1 ? (
              <span
                className={cn(
                  "h-px w-2 shrink-0 sm:w-5",
                  step > item.id ? "bg-primary/40" : "bg-border",
                )}
              />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

/** Skeleton that mirrors the scoring shell while the match loads from the API. */
function ScoringPageSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading scorecard…"
      className="min-h-screen bg-background"
    >
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-8 w-16 rounded-md" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-36 pt-5 sm:px-6">
        <div className="mb-5 flex items-center gap-1 overflow-hidden">
          {steps.map((step, index) => (
            <div key={step.id} className="flex flex-1 items-center gap-1">
              <Skeleton className="h-9 flex-1 rounded-lg" />
              {index < steps.length - 1 ? <Skeleton className="h-px w-2 sm:w-5" /> : null}
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>

          <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-5 w-48" />
            <Skeleton className="mt-2 h-3 w-56 max-w-full" />
            <div className="mt-5 flex gap-2">
              {[10, 20, 40, 50].map((overs) => (
                <Skeleton key={overs} className="h-9 w-16 rounded-full" />
              ))}
            </div>
            <Skeleton className="mt-4 h-12 w-full rounded-lg" />
          </div>

          <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
            <Skeleton className="h-4 w-24" />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
            <SkeletonText className="mt-4" lines={2} />
          </div>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3 sm:px-6">
          <Skeleton className="h-12 flex-[2] rounded-lg" />
        </div>
      </div>
      <span className="sr-only">Loading scorecard…</span>
    </div>
  )
}

export function AdminScoringWizard() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [holdingMatch, setHoldingMatch] = useState(false)
  const [fixture, setFixture] = useState<Fixture>(
    () => getFixture(id) ?? emptyFixture(id ?? ""),
  )
  const [loadingMatch, setLoadingMatch] = useState(Boolean(id))
  const [matchError, setMatchError] = useState<string | null>(null)
  const [matchTeams, setMatchTeams] = useState<{ teamAId: string; teamBId: string } | null>(null)
  const [matchStatus, setMatchStatus] = useState<string | null>(null)
  const [matchNumber, setMatchNumber] = useState<string | null>(null)
  // The squad names come from the API. Until they arrive, createDraft() only
  // has the fixture skeleton, so autosaving it would persist an empty draft
  // and stop the real roster draft from replacing it.
  const [rostersReady, setRostersReady] = useState(false)
  const [savingLive, setSavingLive] = useState(false)
  const [liveSavedAt, setLiveSavedAt] = useState<string | null>(null)
  const [liveSaveError, setLiveSaveError] = useState<string | null>(null)
  const [conflictDetected, setConflictDetected] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const [finalizeError, setFinalizeError] = useState<string | null>(null)
  const liveFlagRef = useRef(false)
  const finalizingRef = useRef(false)
  const livePayloadRef = useRef<string | null>(null)
  const liveSavedRef = useRef<string | null>(null)
  const liveSavingRef = useRef<Promise<void> | null>(null)
  const liveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const serverUpdatedAtRef = useRef<string | null>(null)
  const conflictRef = useRef(false)

  useEffect(() => {
    setLoadingMatch(Boolean(id))
    setMatchError(null)
    setMatchStatus(null)
    setMatchNumber(null)
    setRostersReady(false)
    // Drop the previous fixture's squad until this match's roster arrives so
    // the reset draft cannot pick up players from the wrong teams.
    setLiveRosters([])
    setLiveSavedAt(null)
    setLiveSaveError(null)
    setConflictDetected(false)
    conflictRef.current = false
    serverUpdatedAtRef.current = null
    liveFlagRef.current = false
    finalizingRef.current = false
    livePayloadRef.current = null
    liveSavedRef.current = null
    if (liveTimerRef.current) {
      clearTimeout(liveTimerRef.current)
      liveTimerRef.current = null
    }
    if (!id) {
      setMatchError("No match was selected. Open a scorecard from Matches & Scoring.")
      return
    }

    let active = true

    async function loadMatch() {
      try {
        const response = await apiFetch<{
          id: string
          matchNumber?: string
          status: string
          tournament: { name: string }
          teamA: { id: string; name: string }
          teamB: { id: string; name: string }
          venue: string | null
          scheduledAt: string | null
          oversPerInnings: number
          playersPerSide: number
          tossWonByTeamId: string | null
          tossDecision: "BAT" | "BOWL" | null
          updatedAt?: string
          draftData?: unknown
        }>(`/admin/matches/${id}`)

        if (!active || !response) return

        serverUpdatedAtRef.current = response.updatedAt ?? null
        setMatchStatus(response.status)
        setMatchNumber(response.matchNumber ?? null)

        const nextFixture: Fixture = {
          id: response.id,
          teamA: response.teamA.name,
          teamB: response.teamB.name,
          tournament: response.tournament.name,
          date: response.scheduledAt ? new Date(response.scheduledAt).toLocaleDateString() : "TBC",
          venue: response.venue ?? "Venue to be confirmed",
        }

        // Remember the database match so the dashboard's draft list and a
        // reload of this URL can label it without any static fixtures.
        rememberFixture(nextFixture)
        setFixture(nextFixture)
        setMatchTeams({ teamAId: response.teamA.id, teamBId: response.teamB.id })

        // Pull the real squads so the scorecard uses database players instead
        // of a demo roster. Unknown names are still auto-provisioned server
        // side, but the pickers should show who is actually registered.
        try {
          const squads = await apiFetch<{
            teamA: { name: string; players: Array<{ name: string }> }
            teamB: { name: string; players: Array<{ name: string }> }
          }>(`/admin/matches/${id}/squads`)
          if (!active || !squads) return
          setLiveRosters([squads.teamA, squads.teamB])
          setRostersReady(true)
          const localDraft = loadDraft(response.id)
          const matchDefaults = {
            oversLimit: response.oversPerInnings,
            playersPerSide: response.playersPerSide,
            tossWinner:
              response.tossWonByTeamId === response.teamB.id
                ? nextFixture.teamB
                : nextFixture.teamA,
            tossDecision: (response.tossDecision === "BOWL" ? "BOWL" : "BAT") as
              | "BAT"
              | "BOWL",
          }
          const serverDraft = draftFromScorecard(
            nextFixture,
            response.draftData,
            matchDefaults,
          )
          const serverUpdatedMs = response.updatedAt ? new Date(response.updatedAt).getTime() : 0
          const localUpdatedMs = localDraft?.updatedAt ? new Date(localDraft.updatedAt).getTime() : 0
          const serverIsNewer = Boolean(serverDraft) && serverUpdatedMs > localUpdatedMs + 2000

          let activeDraft: Draft | null = null
          if ((!localDraft || serverIsNewer) && !loadCompleted(response.id)) {
            const chosen = serverDraft ?? createDraft(nextFixture, matchDefaults)
            saveDraft(chosen)
            setDraft(chosen)
            activeDraft = chosen
          } else if (localDraft) {
            const synced: Draft = {
              ...localDraft,
              setup: {
                ...localDraft.setup,
                oversLimit: response.oversPerInnings,
                playersPerSide: response.playersPerSide,
              },
            }
            saveDraft(synced)
            setDraft(synced)
            activeDraft = synced
          }

          if (activeDraft && response.status === "LIVE" && !loadCompleted(response.id)) {
            const resumeStep: Step | null = isInningsStarted(activeDraft.innings[1])
              ? 2
              : isInningsStarted(activeDraft.innings[0])
                ? 1
                : null
            if (resumeStep !== null) {
              setStep((current) => (current === 0 ? resumeStep : current))
            }
          }
        } catch (error) {
          console.warn("Failed to load match squads.", error)
          // Allow manual name entry when the roster lookup fails, but do not
          // leave the autosave permanently disabled.
          if (active) setRostersReady(true)
        }

        if (
          !liveFlagRef.current &&
          response.status !== "COMPLETED" &&
          response.status !== "CANCELLED" &&
          response.status !== "ABANDONED" &&
          response.status !== "NO_RESULT"
        ) {
          liveFlagRef.current = true
          void apiFetch<{ updatedAt?: string }>(`/admin/matches/${id}`, {
            method: "PATCH",
            body: { status: "LIVE" },
          })
            .then((updated) => {
              if (active && updated?.updatedAt) {
                serverUpdatedAtRef.current = updated.updatedAt
              }
            })
            .catch((error: unknown) => {
              console.warn("Failed to mark match as live.", error)
            })
        }
      } catch (error) {
        if (!active) return
        console.warn("Failed to load match from database.", error)
        setMatchError(
          errorMessage(
            error,
            "This match could not be loaded from the database. Scoring is disabled until it is available.",
          ),
        )
      } finally {
        if (active) setLoadingMatch(false)
      }
    }

    void loadMatch()
    return () => {
      active = false
    }
  }, [id])

  const fixtureRef = useMemo(() => fixture, [fixture])

  const [draft, setDraft] = useState<Draft>(() => loadDraft(fixture.id) ?? createDraft(fixtureRef))
  const [completed, setCompleted] = useState<CompletedMatch | null>(() =>
    loadCompleted(fixture.id),
  )
  const [step, setStep] = useState<Step>(0)
  const [showIssues, setShowIssues] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [entryMode, setEntryMode] = useState<"live" | "scorecard">("live")
  const firstRender = useRef(true)

  // Switching fixture in the picker is a route change; load that fixture's draft.
  // Keep a draft that was just hydrated from the API for the same fixture.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    setDraft((current) =>
      current.setup.fixtureId === fixture.id
        ? current
        : loadDraft(fixture.id) ?? createDraft(fixture),
    )
    setCompleted(loadCompleted(fixture.id))
    setStep(0)
    setShowIssues(false)
  }, [fixture])

  // Autosave on every change so a phone can lock or lose signal without data loss.
  // Wait for the API fixture and its squads: persisting the skeleton draft first
  // would make the "there is already a saved draft" check skip the real roster.
  useEffect(() => {
    if (!rostersReady) return
    if (!fixture.id || !fixture.teamA || !fixture.teamB) return
    saveDraft(draft)
    setSavedAt(
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    )
  }, [draft, fixture.id, fixture.teamA, fixture.teamB, rostersReady])

  const flushLiveDraft = useCallback(async (forceOverwrite = false) => {
    if (!id || finalizingRef.current) return
    if (conflictRef.current && !forceOverwrite) return
    if (liveSavingRef.current) {
      await liveSavingRef.current
      return
    }

    const run = (async () => {
      let failed = false
      while (
        !failed &&
        !finalizingRef.current &&
        livePayloadRef.current !== null &&
        (livePayloadRef.current !== liveSavedRef.current || forceOverwrite)
      ) {
        const serialized = livePayloadRef.current
        setSavingLive(true)
        try {
          const updated = await apiFetch<{ updatedAt?: string }>(`/admin/matches/${id}`, {
            method: "PATCH",
            body: {
              draftData: JSON.parse(serialized) as unknown,
              ...(!forceOverwrite && serverUpdatedAtRef.current
                ? { expectedUpdatedAt: serverUpdatedAtRef.current }
                : {}),
            },
          })
          if (updated?.updatedAt) {
            serverUpdatedAtRef.current = updated.updatedAt
          }
          liveSavedRef.current = serialized
          conflictRef.current = false
          setConflictDetected(false)
          setLiveSaveError(null)
          setLiveSavedAt(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          )
          if (forceOverwrite) break
        } catch (error) {
          failed = true
          if (error instanceof ApiError && error.status === 409) {
            conflictRef.current = true
            setConflictDetected(true)
            setLiveSaveError(
              "Another admin updated this match on another device. Load the latest score or overwrite with yours.",
            )
          } else {
            setLiveSaveError(
              errorMessage(
                error,
                "Live scores could not be saved to the server. They are still saved in this browser.",
              ),
            )
          }
        } finally {
          setSavingLive(false)
        }
      }
    })()

    liveSavingRef.current = run
    try {
      await run
    } finally {
      if (liveSavingRef.current === run) liveSavingRef.current = null
    }
  }, [id])

  const loadLatestFromServer = useCallback(async () => {
    if (!id) return
    try {
      const latest = await apiFetch<{
        updatedAt?: string
        oversPerInnings: number
        playersPerSide: number
        tossWonByTeamId: string | null
        tossDecision: "BAT" | "BOWL" | null
        teamA: { id: string; name: string }
        teamB: { id: string; name: string }
        draftData?: unknown
      }>(`/admin/matches/${id}`)
      serverUpdatedAtRef.current = latest.updatedAt ?? null
      const matchDefaults = {
        oversLimit: latest.oversPerInnings,
        playersPerSide: latest.playersPerSide,
        tossWinner:
          latest.tossWonByTeamId === latest.teamB.id
            ? latest.teamB.name
            : latest.teamA.name,
        tossDecision: (latest.tossDecision === "BOWL" ? "BOWL" : "BAT") as "BAT" | "BOWL",
      }
      const serverDraft = draftFromScorecard(fixture, latest.draftData, matchDefaults)
      const nextDraft = serverDraft ?? createDraft(fixture, matchDefaults)
      saveDraft(nextDraft)
      setDraft(nextDraft)
      liveSavedRef.current = JSON.stringify(buildScorecardPayload(fixture, nextDraft))
      conflictRef.current = false
      setConflictDetected(false)
      setLiveSaveError(null)
    } catch (error) {
      setLiveSaveError(errorMessage(error, "Could not load the latest score from the server."))
    }
  }, [fixture, id])

  // Push the in-progress scorecard to the database so the public live page
  // updates without the scorer having to finalise the match. Debounced to keep
  // typing smooth; the final submission is still the authoritative write.
  useEffect(() => {
    if (!id || !rostersReady || !fixture.teamA || !fixture.teamB) return
    if (completed || matchStatus === "COMPLETED" || finalizingRef.current) return
    if (!draft.innings.some(isInningsStarted)) return

    const serialized = JSON.stringify(buildScorecardPayload(fixture, draft))
    if (serialized === liveSavedRef.current) return

    livePayloadRef.current = serialized
    if (liveTimerRef.current) clearTimeout(liveTimerRef.current)
    liveTimerRef.current = setTimeout(() => {
      liveTimerRef.current = null
      void flushLiveDraft()
    }, 900)

    return () => {
      if (liveTimerRef.current) {
        clearTimeout(liveTimerRef.current)
        liveTimerRef.current = null
      }
    }
  }, [draft, fixture, id, completed, matchStatus, rostersReady, flushLiveDraft])

  const draftSnapshotRef = useRef(draft)
  draftSnapshotRef.current = draft
  const rostersReadyRef = useRef(rostersReady)
  rostersReadyRef.current = rostersReady
  const matchStatusRef = useRef(matchStatus)
  matchStatusRef.current = matchStatus
  const completedRef = useRef(completed)
  completedRef.current = completed

  // If the scorer closes the tab, switches apps, or navigates away before the
  // 900ms debounce fires, immediately persist the draft locally and flush to the server.
  useEffect(() => {
    const flushNow = (useKeepalive: boolean) => {
      if (!rostersReadyRef.current || finalizingRef.current) return
      if (completedRef.current || matchStatusRef.current === "COMPLETED") return
      const currentDraft = draftSnapshotRef.current
      if (!currentDraft.setup.fixtureId || !currentDraft.innings.some(isInningsStarted)) return

      saveDraft(currentDraft)

      if (
        !id ||
        conflictRef.current ||
        livePayloadRef.current === null ||
        livePayloadRef.current === liveSavedRef.current
      ) {
        return
      }

      if (liveTimerRef.current) {
        clearTimeout(liveTimerRef.current)
        liveTimerRef.current = null
      }

      if (useKeepalive) {
        const serialized = livePayloadRef.current
        void apiFetch(`/admin/matches/${id}`, {
          method: "PATCH",
          keepalive: true,
          body: {
            draftData: JSON.parse(serialized) as unknown,
            ...(serverUpdatedAtRef.current
              ? { expectedUpdatedAt: serverUpdatedAtRef.current }
              : {}),
          },
        }).catch(() => {
          // Local draft is already saved in localStorage as fallback.
        })
      } else {
        void flushLiveDraft()
      }
    }

    const handlePageHide = () => flushNow(true)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushNow(true)
    }

    window.addEventListener("pagehide", handlePageHide)
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      window.removeEventListener("pagehide", handlePageHide)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      flushNow(false)
    }
  }, [id, flushLiveDraft])

  const [firstTeam, secondTeam] = battingTeams(fixture, draft.setup)
  const targetForSecondInnings =
    isInningsStarted(draft.innings[0])
      ? inningsTotals(draft.innings[0]).runs + 1
      : undefined

  const updateSetup = (patch: Partial<MatchSetup>, resetInnings = false) => {
    setDraft((prev) => {
      const nextSetup = { ...prev.setup, ...patch }
      if (!resetInnings) return { ...prev, setup: nextSetup }
      const [first, second] = battingTeams(fixture, nextSetup)
      return {
        ...prev,
        setup: nextSetup,
        innings: [createInnings(first, second), createInnings(second, first)],
        playerOfMatch: "",
      }
    })
  }

  const changeToss = (patch: Partial<MatchSetup>) => {
    if (isInningsStarted(draft.innings[0]) || isInningsStarted(draft.innings[1])) {
      const confirmed = window.confirm(
        "Changing the toss will reset both innings. Continue?",
      )
      if (!confirmed) return
    }
    updateSetup(patch, true)
  }

  const [confirmClearDraft, setConfirmClearDraft] = useState(false)
  const [clearingDraft, setClearingDraft] = useState(false)

  const resetDraft = () => {
    setConfirmClearDraft(true)
  }

  const performResetDraft = async () => {
    // The draft may also exist on the server: clearing only localStorage would
    // leave synced innings totals on the public scorecard. The API ignores this
    // for finalised matches, so completed scorecards are never touched.
    setClearingDraft(true)
    if (fixture.id) {
      try {
        await apiFetch(`/admin/matches/${fixture.id}`, {
          method: "PATCH",
          body: { draftData: null },
        })
      } catch (error) {
        setClearingDraft(false)
        window.alert(
          errorMessage(error, "The saved draft could not be cleared. Please try again."),
        )
        return
      }
    }

    const fresh = createDraft(fixture)
    clearDraft(fixture.id)
    clearCompleted(fixture.id)
    livePayloadRef.current = null
    liveSavedRef.current = null
    setLiveSavedAt(null)
    setLiveSaveError(null)
    setDraft(fresh)
    setCompleted(null)
    setStep(0)
    setShowIssues(false)
    setClearingDraft(false)
    setConfirmClearDraft(false)
  }

  const issuesForStep = (target: Step): Issue[] => {
    if (target === 0) return validateSetup(fixture, draft.setup)
    if (target === 1) {
      const issues = validateInnings(draft.innings[0], draft.setup)
      if (!isInningsStarted(draft.innings[0])) {
        issues.push({ id: "innings", message: "Enter at least one ball in the 1st innings." })
      }
      return issues
    }
    if (target === 2) {
      const issues = validateInnings(draft.innings[1], draft.setup)
      if (!isInningsStarted(draft.innings[0])) {
        issues.push({ id: "innings", message: "Complete the 1st innings first." })
      }
      if (!isInningsStarted(draft.innings[1])) {
        issues.push({ id: "innings", message: "Enter at least one ball in the 2nd innings." })
      }
      return issues
    }
    const issues = [
      ...validateInnings(draft.innings[0], draft.setup),
      ...validateInnings(draft.innings[1], draft.setup),
    ]
    if (!isInningsStarted(draft.innings[0]) || !isInningsStarted(draft.innings[1])) {
      issues.unshift({ id: "innings", message: "Both innings need at least one ball." })
    }
    return issues
  }

  const goNext = () => {
    const issues = issuesForStep(step)
    if (issues.length > 0) {
      setShowIssues(true)
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    setShowIssues(false)
    if (step < 3) setStep((step + 1) as Step)
  }

  const goBack = () => {
    setShowIssues(false)
    setFinalizeError(null)
    if (step > 0) setStep((step - 1) as Step)
  }

  const finalize = async () => {
    if (finalizingRef.current) return
    setFinalizeError(null)
    const issues = issuesForStep(3)
    if (issues.length > 0) {
      setShowIssues(true)
      setFinalizeError(
        `Fix ${issues.length} scorecard issue${issues.length === 1 ? "" : "s"} before finalizing: ${issues[0].message}`,
      )
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    // Stop the live autosave and let any in-flight write land before the
    // authoritative final submission so a late autosave cannot overwrite it.
    finalizingRef.current = true
    setFinalizing(true)
    if (liveTimerRef.current) {
      clearTimeout(liveTimerRef.current)
      liveTimerRef.current = null
    }
    try {
      await liveSavingRef.current
    } catch {
      // The live autosave already surfaced its error; finalize remains authoritative.
    }

    const result = deriveResult(fixture, draft.setup, draft.innings)
    const match: CompletedMatch = {
      setup: draft.setup,
      innings: draft.innings,
      playerOfMatch: draft.playerOfMatch || playerOfMatchOptions(draft.innings)[0] || "",
      updatedAt: new Date().toISOString(),
      status: "COMPLETED",
      result: result.text,
      completedAt: new Date().toISOString(),
    }

    const scorecardData = buildScorecardPayload(fixture, draft, match.playerOfMatch)

    try {
      if (id) {
        const winnerTeamId = matchTeams
          ? result.winner === fixture.teamA
            ? matchTeams.teamAId
            : result.winner === fixture.teamB
              ? matchTeams.teamBId
              : null
          : null

        await apiFetch(`/admin/matches/${id}`, {
          method: "PATCH",
          body: {
            status: "COMPLETED",
            resultType: result.winner ? "WIN" : "TIE",
            winnerTeamId,
            resultNote: result.text,
            draftData: scorecardData,
          },
        })
        setMatchStatus("COMPLETED")
      }
    } catch (error) {
      finalizingRef.current = false
      setFinalizing(false)
      console.warn("Failed to mark match as completed.", error)
      setFinalizeError(
        errorMessage(
          error,
          "The match could not be finalized in the database. Please try again.",
        ),
      )
      return
    }

    saveCompleted(match)
    clearDraft(fixture.id)
    setCompleted(match)
    setStep(3)
    setShowIssues(false)
    setFinalizeError(null)
    setFinalizing(false)
    finalizingRef.current = false

    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const reopen = () => {
    if (!completed) return
    const reopened: Draft = {
      setup: completed.setup,
      innings: completed.innings,
      playerOfMatch: completed.playerOfMatch,
      updatedAt: new Date().toISOString(),
      status: "DRAFT",
    }
    saveDraft(reopened)
    clearCompleted(fixture.id)
    setDraft(reopened)
    setCompleted(null)
    setStep(3)
  }

  const startNew = () => {
    const fresh = createDraft(fixture)
    clearDraft(fixture.id)
    clearCompleted(fixture.id)
    livePayloadRef.current = null
    liveSavedRef.current = null
    setLiveSavedAt(null)
    setLiveSaveError(null)
    setDraft(fresh)
    setCompleted(null)
    setStep(0)
    setShowIssues(false)
  }

  const reviewIssues = issuesForStep(3)
  const reviewResult = deriveResult(fixture, draft.setup, draft.innings)
  const reviewReady = reviewIssues.length === 0
  const blockingIssues = showIssues && step < 3 ? issuesForStep(step) : []

  if (loadingMatch) {
    return <ScoringPageSkeleton />
  }

  if (matchError || !fixture.teamA || !fixture.teamB) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <ClipboardList className="h-4 w-4 text-primary" />
            </div>
            <div className="text-sm font-semibold">Scorecard entry</div>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Match unavailable
            </div>
            <p className="mt-2 text-sm text-destructive/90">
              {matchError ??
                "This match could not be loaded from the database. Scoring is disabled until it is available."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/admin/matches">Back to matches</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <ClipboardList className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">Scorecard entry</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {fixture.teamA} vs {fixture.teamB}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              {completed
                ? "Completed"
                : liveSaveError
                  ? "Live sync failed"
                  : savingLive
                    ? "Syncing live…"
                    : liveSavedAt
                      ? `Live synced ${liveSavedAt}`
                      : savedAt
                        ? `Draft ${savedAt}`
                        : "Draft"}
            </span>
            {!completed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={holdingMatch}
                onClick={async () => {
                  if (!id) return
                  setHoldingMatch(true)
                  try {
                    await flushLiveDraft()
                    await apiFetch(`/admin/matches/${id}`, {
                      method: "PATCH",
                      body: { status: "SCHEDULED", resultNote: "On Hold" },
                    })
                    navigate("/admin/matches")
                  } catch (caught) {
                    setLiveSaveError(errorMessage(caught))
                  } finally {
                    setHoldingMatch(false)
                  }
                }}
              >
                <Pause className="mr-1.5 h-3.5 w-3.5" />
                {holdingMatch ? "Holding…" : "Hold match"}
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" asChild>
              <Link to="/admin/matches#new-fixture-card">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                New match
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const idx = (window.history.state as { idx?: number } | null)?.idx
                if (typeof idx === "number" && idx > 0) {
                  navigate(-1)
                } else {
                  navigate("/admin/matches")
                }
              }}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-36 pt-5 sm:px-6">
        {liveSaveError ? (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-foreground"
          >
            <span>{liveSaveError}</span>
            <div className="flex flex-wrap items-center gap-2">
              {conflictDetected ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7"
                    onClick={() => void loadLatestFromServer()}
                  >
                    Load latest score
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-warning-foreground hover:bg-warning/10 hover:text-warning-foreground"
                    onClick={() => void flushLiveDraft(true)}
                  >
                    Keep my changes
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-warning-foreground hover:bg-warning/10 hover:text-warning-foreground"
                  onClick={() => void flushLiveDraft()}
                >
                  Retry sync
                </Button>
              )}
            </div>
          </div>
        ) : null}
        {completed ? (
          <CompletedView
            fixture={fixture}
            match={completed}
            onReopen={reopen}
            onStartNew={startNew}
            publicMatchId={id}
          />
        ) : (
          <>
            <StepIndicator
              step={step}
              onSelect={(next) => {
                setShowIssues(false)
                setStep(next)
              }}
            />

            {blockingIssues.length > 0 ? (
              <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                  <AlertTriangle className="h-4 w-4" />
                  Fix {blockingIssues.length} issue{blockingIssues.length === 1 ? "" : "s"} to
                  continue
                </div>
                <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-destructive">
                  {[...new Set(blockingIssues.map((issue) => issue.message))]
                    .slice(0, 5)
                    .map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                </ul>
              </div>
            ) : null}

            {step === 0 ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold">Match setup</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Confirm the playing conditions for this database fixture.
                  </p>
                </div>

                <Card>
                  <CardContent className="space-y-4 p-4 sm:p-6">
                    <div className="rounded-xl border border-border bg-accent/20 p-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          Fixture
                        </span>
                        {matchNumber ? (
                          <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                            {matchNumber}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 text-base font-semibold">
                        {fixture.teamA} vs {fixture.teamB}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {fixture.tournament} · {fixture.date} · {fixture.venue}
                      </p>
                    </div>

                    <div className="rounded-xl border border-primary/25 bg-primary/5 p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                        Tournament rules applied
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-lg border border-border/60 bg-background/80 px-3 py-2">
                          <div className="text-[11px] text-muted-foreground">
                            Overs per innings
                          </div>
                          <div className="text-base font-bold">
                            {draft.setup.oversLimit} overs
                          </div>
                        </div>
                        <div className="rounded-lg border border-border/60 bg-background/80 px-3 py-2">
                          <div className="text-[11px] text-muted-foreground">
                            Players per side
                          </div>
                          <div className="text-base font-bold">
                            {draft.setup.playersPerSide} players
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        Inherited automatically from {fixture.tournament}. Update in Tournament settings if needed.
                      </p>
                    </div>

                    <div>
                      <div className="mb-2 flex flex-wrap gap-2">
                        {[4, 5, 6].map((balls) => (
                          <button
                            key={balls}
                            type="button"
                            onClick={() => updateSetup({ ballsPerOver: balls })}
                            className={cn(
                              "h-9 rounded-full border px-3 text-sm font-medium transition-colors",
                              (draft.setup.ballsPerOver ?? 6) === balls
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                            )}
                          >
                            {balls} balls
                          </button>
                        ))}
                      </div>
                      <NumberField
                        label="Balls per over"
                        value={draft.setup.ballsPerOver ?? 6}
                        onChange={(ballsPerOver) => updateSetup({ ballsPerOver })}
                        min={0}
                        max={6}
                        hint="0–6"
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="space-y-4 p-4 sm:p-6">
                    <div>
                      <div className="mb-2 text-sm font-medium">Toss winner</div>
                      <div className="grid grid-cols-2 gap-2">
                        {[fixture.teamA, fixture.teamB].map((team) => (
                          <button
                            key={team}
                            type="button"
                            aria-pressed={draft.setup.tossWinner === team}
                            onClick={() => changeToss({ tossWinner: team })}
                            className={cn(
                              "min-h-14 rounded-xl border px-3 text-sm font-semibold transition-colors",
                              draft.setup.tossWinner === team
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                            )}
                          >
                            {team}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-sm font-medium">Elected to</div>
                      <div className="grid grid-cols-2 gap-2">
                        {(["BAT", "BOWL"] as const).map((decision) => (
                          <button
                            key={decision}
                            type="button"
                            aria-pressed={draft.setup.tossDecision === decision}
                            onClick={() => changeToss({ tossDecision: decision })}
                            className={cn(
                              "h-12 rounded-xl border text-sm font-semibold transition-colors",
                              draft.setup.tossDecision === decision
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                            )}
                          >
                            {decision === "BAT" ? "Bat first" : "Bowl first"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/60 bg-accent/20 p-3 text-xs text-muted-foreground">
                      {firstTeam} bat first. {secondTeam} bowl the first innings.
                    </div>
                  </CardContent>
                </Card>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetDraft}
                  className="w-full text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear saved draft
                </Button>
              </div>
            ) : null}

            {step === 1 || step === 2 ? (
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setEntryMode("live")}
                  aria-pressed={entryMode === "live"}
                  className={cn(
                    "h-10 rounded-lg text-sm font-medium transition-colors",
                    entryMode === "live"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Live scoring
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode("scorecard")}
                  aria-pressed={entryMode === "scorecard"}
                  className={cn(
                    "h-10 rounded-lg text-sm font-medium transition-colors",
                    entryMode === "scorecard"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Scorecard
                </button>
              </div>
            ) : null}

            {step === 1 ? (
              entryMode === "live" ? (
                <LiveScoringPanel
                  innings={draft.innings[0]}
                  onChange={(innings) =>
                    setDraft((prev) => ({
                      ...prev,
                      innings: [innings, prev.innings[1]],
                    }))
                  }
                  battingTeam={firstTeam}
                  bowlingTeam={secondTeam}
                  setup={draft.setup}
                  inningsLabel="1st innings"
                />
              ) : (
                <InningsEditor
                  innings={draft.innings[0]}
                  onChange={(innings) =>
                    setDraft((prev) => ({
                      ...prev,
                      innings: [innings, prev.innings[1]],
                    }))
                  }
                  battingTeam={firstTeam}
                  bowlingTeam={secondTeam}
                  setup={draft.setup}
                  issues={validateInnings(draft.innings[0], draft.setup)}
                  showIssues={showIssues}
                  title={`${firstTeam} innings`}
                  subtitle={`1st innings · ${secondTeam} bowling`}
                />
              )
            ) : null}

            {step === 2 ? (
              entryMode === "live" ? (
                <LiveScoringPanel
                  innings={draft.innings[1]}
                  onChange={(innings) =>
                    setDraft((prev) => ({
                      ...prev,
                      innings: [prev.innings[0], innings],
                    }))
                  }
                  battingTeam={secondTeam}
                  bowlingTeam={firstTeam}
                  setup={draft.setup}
                  inningsLabel="2nd innings"
                  target={targetForSecondInnings}
                />
              ) : (
                <InningsEditor
                  innings={draft.innings[1]}
                  onChange={(innings) =>
                    setDraft((prev) => ({
                      ...prev,
                      innings: [prev.innings[0], innings],
                    }))
                  }
                  battingTeam={secondTeam}
                  bowlingTeam={firstTeam}
                  setup={draft.setup}
                  issues={validateInnings(draft.innings[1], draft.setup)}
                  showIssues={showIssues}
                  title={`${secondTeam} innings`}
                  subtitle={`2nd innings · ${firstTeam} bowling`}
                />
              )
            ) : null}

            {step === 3 ? (
              <ReviewStep
                fixture={fixture}
                draft={draft}
                result={reviewResult}
                issues={reviewIssues}
                ready={reviewReady}
                onPlayerOfMatchChange={(playerOfMatch) =>
                  setDraft((prev) => ({ ...prev, playerOfMatch }))
                }
              />
            ) : null}
          </>
        )}
      </main>

      {!completed ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          {finalizeError ? (
            <div
              role="alert"
              className="mx-auto flex max-w-3xl items-center gap-2 border-b border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive sm:px-6"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{finalizeError}</span>
            </div>
          ) : null}
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3 sm:px-6">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                disabled={finalizing}
                onClick={goBack}
                className="h-12 flex-1"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back
              </Button>
            ) : null}
            <Button
              type="button"
              disabled={finalizing}
              onClick={step === 3 ? finalize : goNext}
              className="h-12 flex-[2]"
            >
              {step === 3 ? (
                finalizing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Finalizing…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Finalize match
                  </>
                )
              ) : (
                <>
                  {step === 2 ? "Review scorecard" : "Continue"}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
          <p className="pb-2 text-center text-[11px] text-muted-foreground sm:hidden">
            {savedAt ? `Draft saved ${savedAt}` : "Draft saves automatically"}
          </p>
        </div>
      ) : null}

      <ConfirmDeleteDialog
        open={confirmClearDraft}
        title="Clear saved draft?"
        description="Clear the saved draft for this fixture? All unsaved balls in this draft will be removed."
        confirmLabel="Clear draft"
        busy={clearingDraft}
        onCancel={() => setConfirmClearDraft(false)}
        onConfirm={() => void performResetDraft()}
      />
    </div>
  )
}
