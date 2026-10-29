import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Save,
  Trophy,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { NumberField } from "@/components/admin/NumberField"
import { InningsEditor } from "@/pages/admin/scoring/InningsEditor"
import { LiveScoringPanel } from "@/pages/admin/scoring/LiveScoringPanel"
import { CompletedView, ReviewStep } from "@/pages/admin/scoring/ReviewStep"
import { cn } from "@/lib/utils"
import {
  battingTeams,
  clearCompleted,
  clearDraft,
  createDraft,
  createInnings,
  deriveResult,
  fixtures,
  getFixture,
  inningsTotals,
  isInningsStarted,
  loadCompleted,
  loadDraft,
  playerOfMatchOptions,
  saveCompleted,
  saveDraft,
  validateInnings,
  validateSetup,
  type CompletedMatch,
  type Draft,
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

export function AdminScoringWizard() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fixture = useMemo(() => getFixture(id), [id])

  const [draft, setDraft] = useState<Draft>(() => loadDraft(fixture.id) ?? createDraft(fixture))
  const [completed, setCompleted] = useState<CompletedMatch | null>(() =>
    loadCompleted(fixture.id),
  )
  const [step, setStep] = useState<Step>(0)
  const [showIssues, setShowIssues] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [entryMode, setEntryMode] = useState<"live" | "scorecard">("live")
  const firstRender = useRef(true)

  // Switching fixture in the picker is a route change; load that fixture's draft.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    setDraft(loadDraft(fixture.id) ?? createDraft(fixture))
    setCompleted(loadCompleted(fixture.id))
    setStep(0)
    setShowIssues(false)
  }, [fixture])

  // Autosave on every change so a phone can lock or lose signal without data loss.
  useEffect(() => {
    saveDraft(draft)
    setSavedAt(
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    )
  }, [draft])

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

  const resetDraft = () => {
    const confirmed = window.confirm("Clear the saved draft for this fixture?")
    if (!confirmed) return
    const fresh = createDraft(fixture)
    clearDraft(fixture.id)
    clearCompleted(fixture.id)
    setDraft(fresh)
    setCompleted(null)
    setStep(0)
    setShowIssues(false)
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
    if (step > 0) setStep((step - 1) as Step)
  }

  const finalize = () => {
    const issues = issuesForStep(3)
    if (issues.length > 0) {
      setShowIssues(true)
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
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
    saveCompleted(match)
    clearDraft(fixture.id)
    setCompleted(match)
    setStep(3)
    setShowIssues(false)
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
    setDraft(fresh)
    setCompleted(null)
    setStep(0)
    setShowIssues(false)
  }

  const reviewIssues = issuesForStep(3)
  const reviewResult = deriveResult(fixture, draft.setup, draft.innings)
  const reviewReady = reviewIssues.length === 0
  const blockingIssues = showIssues && step < 3 ? issuesForStep(step) : []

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
              {completed ? "Completed" : savedAt ? `Saved ${savedAt}` : "Draft"}
            </span>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/dashboard">Exit</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-36 pt-5 sm:px-6">
        {completed ? (
          <CompletedView
            fixture={fixture}
            match={completed}
            onReopen={reopen}
            onStartNew={startNew}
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
                    Pick the fixture and confirm the playing conditions.
                  </p>
                </div>

                <Card>
                  <CardContent className="space-y-4 p-4 sm:p-6">
                    <div>
                      <label
                        htmlFor="fixture"
                        className="mb-1.5 block text-sm font-medium"
                      >
                        Fixture
                      </label>
                      <select
                        id="fixture"
                        value={fixture.id}
                        onChange={(event) =>
                          navigate(`/admin/matches/${event.target.value}/score`, {
                            replace: true,
                          })
                        }
                        className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        {fixtures.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.teamA} vs {item.teamB}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {fixture.tournament} · {fixture.date} · {fixture.venue}
                      </p>
                    </div>

                    <div>
                      <div className="mb-2 flex flex-wrap gap-2">
                        {[10, 20, 40, 50].map((overs) => (
                          <button
                            key={overs}
                            type="button"
                            onClick={() => updateSetup({ oversLimit: overs })}
                            className={cn(
                              "h-9 rounded-full border px-3 text-sm font-medium transition-colors",
                              draft.setup.oversLimit === overs
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                            )}
                          >
                            {overs} overs
                          </button>
                        ))}
                      </div>
                      <NumberField
                        label="Overs per innings"
                        value={draft.setup.oversLimit}
                        onChange={(oversLimit) => updateSetup({ oversLimit })}
                        min={1}
                        max={50}
                        hint="1–50"
                      />
                    </div>

                    <NumberField
                      label="Players per side"
                      value={draft.setup.playersPerSide}
                      onChange={(playersPerSide) => updateSetup({ playersPerSide })}
                      min={2}
                      max={15}
                      hint="2–15"
                    />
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
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3 sm:px-6">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={goBack}
                className="h-12 flex-1"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back
              </Button>
            ) : null}
            <Button type="button" onClick={step === 3 ? finalize : goNext} className="h-12 flex-[2]">
              {step === 3 ? (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Finalize match
                </>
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
    </div>
  )
}
