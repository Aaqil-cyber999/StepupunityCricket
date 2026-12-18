import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  Award,
  CheckCircle2,
  ClipboardEdit,
  Crown,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  Trophy,
  Users,
} from "lucide-react"
import type { MatchStage, MatchStatus } from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EditMatchTeamsModal } from "@/components/EditMatchTeamsModal"
import { ApiError, apiFetch } from "@/lib/api"

interface TeamMini {
  id: string
  name: string
  shortName: string | null
  colorHex: string
  logoUrl: string | null
}

interface CustomStandingRow {
  position: number
  teamId: string
  teamName: string
  played: number
  won: number
  lost: number
  tied: number
  noResult: number
  points: number
  nrr: string
  status: "QUALIFIED" | "ELIMINATED" | "ACTIVE"
}

interface CustomMatchSummary {
  id: string
  matchId: string
  matchNumber: string
  roundNumber: number
  groupCode: string | null
  matchCode: string
  title: string
  status: MatchStatus
  stage: MatchStage
  scheduledAt: string
  venue: string
  teamA: TeamMini
  teamB: TeamMini
  winnerTeamId: string | null
  resultText: string | null
  scoreA: string | null
  scoreB: string | null
}

interface CustomGroupData {
  groupCode: "A" | "B" | "C"
  slots: Array<TeamMini | null>
  completed: boolean
  matches: CustomMatchSummary[]
  standings: CustomStandingRow[]
}

export interface CustomFixtureState {
  tournamentId: string
  fixtureMode: "KNOCKOUT" | "CUSTOM"
  round2Unlocked: boolean
  round3Confirmed: boolean
  teams: TeamMini[]
  round1: {
    groups: CustomGroupData[]
    matches: CustomMatchSummary[]
    completed: boolean
    hasStartedMatches: boolean
  }
  round2: {
    unlocked: boolean
    groups: CustomGroupData[]
    matches: CustomMatchSummary[]
    completed: boolean
    hasStartedMatches: boolean
  }
  round3: {
    confirmed: boolean
    readyToConfirm: boolean
    match1: CustomMatchSummary | null
    match2: CustomMatchSummary | null
    match3: CustomMatchSummary | null
    match4: CustomMatchSummary | null
    champion: TeamMini | null
    runnerUp: TeamMini | null
  }
}

function MatchCardRow({
  match,
  isAdmin,
  slotA,
  slotB,
  onEditTeams,
}: {
  match: CustomMatchSummary
  isAdmin: boolean
  slotA?: string | null
  slotB?: string | null
  onEditTeams?: (match: CustomMatchSummary) => void
}) {
  const isCompleted = match.status === "COMPLETED"
  const isLive = match.status === "LIVE"
  const groupA = slotA?.[0]
  const groupB = slotB?.[0]
  const derivedTitle =
    slotA && slotB && groupA && groupA === groupB
      ? `${match.roundNumber === 2 ? "Round 2 · " : ""}Group ${groupA} · ${slotA} vs ${slotB}`
      : match.title

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-accent/15 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="font-mono text-[10px]">
            {match.matchNumber}
          </Badge>
          <span className="text-xs font-medium text-muted-foreground">{derivedTitle}</span>
          <Badge
            variant={isLive ? "success" : isCompleted ? "secondary" : "outline"}
            className="text-[10px]"
          >
            {match.status}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className={`inline-flex items-center gap-1.5 ${match.winnerTeamId === match.teamA.id ? "text-primary" : ""}`}>
            {slotA ? (
              <Badge variant="outline" className="px-1.5 py-0 font-mono text-[10px]">
                {slotA}
              </Badge>
            ) : null}
            <span>{match.teamA.name}</span>
            {match.scoreA ? (
              <span className="text-xs font-normal text-muted-foreground">
                {match.scoreA}
              </span>
            ) : null}
          </span>
          <span className="text-xs font-normal text-muted-foreground">vs</span>
          <span className={`inline-flex items-center gap-1.5 ${match.winnerTeamId === match.teamB.id ? "text-primary" : ""}`}>
            {slotB ? (
              <Badge variant="outline" className="px-1.5 py-0 font-mono text-[10px]">
                {slotB}
              </Badge>
            ) : null}
            <span>{match.teamB.name}</span>
            {match.scoreB ? (
              <span className="text-xs font-normal text-muted-foreground">
                {match.scoreB}
              </span>
            ) : null}
          </span>
        </div>
        {match.resultText ? (
          <p className="text-xs text-muted-foreground">{match.resultText}</p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        {isAdmin && match.status === "SCHEDULED" && onEditTeams ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onEditTeams(match)}
            className="h-8 gap-1.5 text-xs"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Teams
          </Button>
        ) : null}
        {isAdmin ? (
          <Button size="sm" variant={isLive ? "default" : "outline"} asChild className="h-8 gap-1.5 text-xs">
            <Link to={`/admin/matches/${match.matchId}/score`}>
              <ClipboardEdit className="h-3.5 w-3.5" />
              {isCompleted ? "View / Edit Score" : isLive ? "Continue Scoring" : "Score Match"}
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="outline" asChild className="h-8 text-xs">
            <Link to={`/matches/${match.matchId}`}>
              {isCompleted ? "Scorecard" : isLive ? "Watch Live" : "Match Info"}
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}

function GroupStandingsTable({ group }: { group: CustomGroupData }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border/70">
      <table className="w-full text-left text-xs">
        <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2">Team</th>
            <th className="px-2 py-2 text-center">M</th>
            <th className="px-2 py-2 text-center">W</th>
            <th className="px-2 py-2 text-center">L</th>
            <th className="px-2 py-2 text-center">Pts</th>
            <th className="px-2 py-2 text-right">NRR</th>
            <th className="px-3 py-2 text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50">
          {group.standings.map((row) => (
            <tr
              key={row.teamId}
              className={row.status === "ELIMINATED" ? "bg-destructive/5 opacity-75" : ""}
            >
              <td className="px-3 py-2 font-mono">{row.position}</td>
              <td className="px-3 py-2 font-semibold">{row.teamName}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.played}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.won}</td>
              <td className="px-2 py-2 text-center tabular-nums">{row.lost}</td>
              <td className="px-2 py-2 text-center font-bold tabular-nums">{row.points}</td>
              <td className="px-2 py-2 text-right font-mono tabular-nums">{row.nrr}</td>
              <td className="px-3 py-2 text-right">
                {row.status === "QUALIFIED" ? (
                  <Badge variant="success" className="text-[10px]">
                    Top 2
                  </Badge>
                ) : row.status === "ELIMINATED" ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Eliminated
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">
                    Playing
                  </Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function PendingMatchBox({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}) {
  return (
    <div className="rounded-xl border border-dashed border-border/80 bg-secondary/20 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{title}</span>
        <Badge variant="outline" className="text-[10px]">
          Pending Confirmation
        </Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
    </div>
  )
}

type GroupSlots = Record<"A" | "B" | "C", [string, string, string]>

function extractSlots(groups: CustomGroupData[]): GroupSlots {
  const result: GroupSlots = {
    A: ["", "", ""],
    B: ["", "", ""],
    C: ["", "", ""],
  }
  for (const g of groups) {
    result[g.groupCode] = [
      g.slots[0]?.id ?? "",
      g.slots[1]?.id ?? "",
      g.slots[2]?.id ?? "",
    ]
  }
  return result
}

export function MyOwnFixturePanel({
  mode,
  state,
  loading,
  error,
  onReload,
  onChanged,
}: {
  mode: "admin" | "public"
  state: CustomFixtureState | null
  loading: boolean
  error: string | null
  onReload: () => void
  onChanged?: () => void
}) {
  const isAdmin = mode === "admin"

  const [r1Slots, setR1Slots] = useState<GroupSlots>({
    A: ["", "", ""],
    B: ["", "", ""],
    C: ["", "", ""],
  })
  const [r2Slots, setR2Slots] = useState<GroupSlots>({
    A: ["", "", ""],
    B: ["", "", ""],
    C: ["", "", ""],
  })
  const [busy, setBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const [editingTeamsMatch, setEditingTeamsMatch] = useState<CustomMatchSummary | null>(null)

  useEffect(() => {
    if (!state) return
    if (state.round1.groups.length > 0) {
      setR1Slots(extractSlots(state.round1.groups))
    }
    if (state.round2.groups.length > 0) {
      setR2Slots(extractSlots(state.round2.groups))
    }
  }, [state])

  const r1UsedIds = useMemo(
    () => new Set([...r1Slots.A, ...r1Slots.B, ...r1Slots.C].filter(Boolean)),
    [r1Slots],
  )
  const r2UsedIds = useMemo(
    () => new Set([...r2Slots.A, ...r2Slots.B].filter(Boolean)),
    [r2Slots],
  )

  if (loading && !state) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading custom fixture…
        </CardContent>
      </Card>
    )
  }

  if (error && !state) {
    return (
      <Card>
        <CardContent className="space-y-3 py-8 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" onClick={onReload}>
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!state) return null

  const saveRound1 = async () => {
    const all = [...r1Slots.A, ...r1Slots.B, ...r1Slots.C]
    if (all.some((id) => !id)) {
      setFeedback({ type: "err", text: "Select all 9 team positions across Groups A, B, and C." })
      return
    }
    if (new Set(all).size !== 9) {
      setFeedback({ type: "err", text: "Each team can only appear once in Round 1." })
      return
    }
    setBusy("r1")
    setFeedback(null)
    try {
      await apiFetch(`/admin/custom-fixture/${state.tournamentId}/round1`, {
        method: "POST",
        body: {
          groups: [
            { groupCode: "A", slots: r1Slots.A },
            { groupCode: "B", slots: r1Slots.B },
            { groupCode: "C", slots: r1Slots.C },
          ],
        },
      })
      setFeedback({ type: "ok", text: "Round 1 groups saved and 9 matches generated." })
      onReload()
      onChanged?.()
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not save Round 1 groups.",
      })
    } finally {
      setBusy(null)
    }
  }

  const toggleRound2Unlock = async (unlocked: boolean) => {
    setBusy("unlock")
    setFeedback(null)
    try {
      await apiFetch(`/admin/custom-fixture/${state.tournamentId}/round2/unlock`, {
        method: "PATCH",
        body: { unlocked },
      })
      onReload()
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not update Round 2 status.",
      })
    } finally {
      setBusy(null)
    }
  }

  const saveRound2 = async () => {
    const all = [...r2Slots.A, ...r2Slots.B]
    if (all.some((id) => !id)) {
      setFeedback({ type: "err", text: "Select all 6 team positions across Round 2 Groups A and B." })
      return
    }
    if (new Set(all).size !== 6) {
      setFeedback({ type: "err", text: "Each team can only appear once in Round 2." })
      return
    }
    setBusy("r2")
    setFeedback(null)
    try {
      await apiFetch(`/admin/custom-fixture/${state.tournamentId}/round2`, {
        method: "POST",
        body: {
          groups: [
            { groupCode: "A", slots: r2Slots.A },
            { groupCode: "B", slots: r2Slots.B },
          ],
        },
      })
      setFeedback({ type: "ok", text: "Round 2 groups saved and 6 matches generated." })
      onReload()
      onChanged?.()
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not save Round 2 groups.",
      })
    } finally {
      setBusy(null)
    }
  }

  const confirmRound3 = async () => {
    setBusy("r3")
    setFeedback(null)
    try {
      await apiFetch(`/admin/custom-fixture/${state.tournamentId}/round3/confirm`, {
        method: "POST",
      })
      setFeedback({ type: "ok", text: "Round 3 standings confirmed and Match 1 & Match 2 generated." })
      onReload()
      onChanged?.()
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not confirm Round 3.",
      })
    } finally {
      setBusy(null)
    }
  }

  const renderSlotSelects = (
    codes: Array<"A" | "B" | "C">,
    slots: GroupSlots,
    setSlots: (next: GroupSlots) => void,
    usedIds: Set<string>,
    disabled: boolean,
  ) => (
    <div className={`grid gap-4 ${codes.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {codes.map((code) => (
        <div key={code} className="space-y-2 rounded-xl border border-border/70 bg-secondary/20 p-3">
          <div className="text-xs font-bold uppercase tracking-wide text-primary">
            Group {code}
          </div>
          {[0, 1, 2].map((idx) => {
            const currentVal = slots[code][idx] ?? ""
            return (
              <div key={idx} className="space-y-1">
                <label className="text-[11px] text-muted-foreground">
                  {code}
                  {idx + 1}
                </label>
                <select
                  value={currentVal}
                  disabled={disabled}
                  onChange={(e) => {
                    const nextGroup = [...slots[code]] as [string, string, string]
                    nextGroup[idx] = e.target.value
                    setSlots({ ...slots, [code]: nextGroup })
                  }}
                  className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs disabled:opacity-60"
                >
                  <option value="">Select team…</option>
                  {state.teams.map((t) => {
                    const takenElsewhere = usedIds.has(t.id) && t.id !== currentVal
                    return (
                      <option key={t.id} value={t.id} disabled={takenElsewhere}>
                        {t.name}
                        {takenElsewhere ? " (Assigned)" : ""}
                      </option>
                    )
                  })}
                </select>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* ROUND 1 */}
      <Card className="border-primary/30">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-4 w-4 text-primary" />
              Round 1 – Initial Group Stage
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              3 Groups (A, B, C) · 9 matches · 3rd place in each group is eliminated
            </p>
          </div>
          {state.round1.completed ? (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completed
            </Badge>
          ) : (
            <Badge variant="outline">
              {state.round1.matches.filter((m) => m.status === "COMPLETED").length} / 9 completed
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-5">
          {isAdmin ? (
            <div className="space-y-3">
              {renderSlotSelects(
                ["A", "B", "C"],
                r1Slots,
                setR1Slots,
                r1UsedIds,
                state.round1.hasStartedMatches,
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {state.round1.hasStartedMatches ? (
                  <span className="text-xs text-muted-foreground">
                    Round 1 matches have started; group assignments are locked to protect results.
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Generates: A1 vs A2, A3 vs A1, A2 vs A3 (same for B and C).
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={busy === "r1" || state.round1.hasStartedMatches}
                  onClick={() => void saveRound1()}
                >
                  {busy === "r1" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                  {state.round1.groups.length > 0 ? "Update & Regenerate 9 Matches" : "Save & Generate 9 Matches"}
                </Button>
              </div>
            </div>
          ) : null}

          {state.round1.groups.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Round 1 groups have not been configured yet.
            </p>
          ) : (
            (() => {
              const r1SlotMap = new Map<string, string>()
              for (const group of state.round1.groups) {
                group.slots.forEach((slotTeam, idx) => {
                  if (slotTeam) r1SlotMap.set(slotTeam.id, `${group.groupCode}${idx + 1}`)
                })
              }
              return (
                <div className="space-y-5">
                  {isAdmin
                    ? state.round1.groups.map((group) => (
                        <div key={group.groupCode} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-bold">Group {group.groupCode}</h4>
                            {group.completed ? (
                              <Badge variant="secondary" className="text-[10px]">
                                Group Complete
                              </Badge>
                            ) : null}
                          </div>
                          <GroupStandingsTable group={group} />
                        </div>
                      ))
                    : null}
                  <div className="grid gap-2">
                    {state.round1.matches.map((m) => (
                      <MatchCardRow
                        key={m.id}
                        match={m}
                        isAdmin={isAdmin}
                        slotA={r1SlotMap.get(m.teamA.id)}
                        slotB={r1SlotMap.get(m.teamB.id)}
                        onEditTeams={setEditingTeamsMatch}
                      />
                    ))}
                  </div>
                </div>
              )
            })()
          )}
        </CardContent>
      </Card>

      {/* ROUND 2 */}
      <Card className="border-primary/30">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-4 w-4 text-primary" />
              Round 2 – Manual Group Reassignment
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              2 Groups (A, B) · 6 matches · Manually select teams · 3rd place is eliminated
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy === "unlock"}
                onClick={() => void toggleRound2Unlock(!state.round2.unlocked)}
                className="h-8 gap-1.5 text-xs"
              >
                {state.round2.unlocked ? (
                  <>
                    <LockOpen className="h-3.5 w-3.5 text-primary" />
                    Unlocked
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Unlock Round 2
                  </>
                )}
              </Button>
            ) : null}
            <Badge variant={state.round2.completed ? "success" : "outline"}>
              {state.round2.matches.filter((m) => m.status === "COMPLETED").length} / 6 completed
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {!state.round2.unlocked && state.round2.groups.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              {isAdmin
                ? "Click 'Unlock Round 2' above when you are ready to manually assign teams to Round 2 Groups A and B."
                : "Round 2 groups will appear once the administrator opens Round 2."}
            </p>
          ) : (
            <>
              {isAdmin && state.round2.unlocked ? (
                <div className="space-y-3">
                  {renderSlotSelects(
                    ["A", "B"],
                    r2Slots,
                    setR2Slots,
                    r2UsedIds,
                    state.round2.hasStartedMatches,
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {state.round2.hasStartedMatches ? (
                      <span className="text-xs text-muted-foreground">
                        Round 2 matches have started; group assignments are locked.
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Select any 6 distinct teams manually. Round 1 results stay preserved.
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === "r2" || state.round2.hasStartedMatches}
                      onClick={() => void saveRound2()}
                    >
                      {busy === "r2" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                      {state.round2.groups.length > 0 ? "Update & Regenerate 6 Matches" : "Save & Generate 6 Matches"}
                    </Button>
                  </div>
                </div>
              ) : null}

              {state.round2.groups.length > 0
                ? (() => {
                    const r2SlotMap = new Map<string, string>()
                    for (const group of state.round2.groups) {
                      group.slots.forEach((slotTeam, idx) => {
                        if (slotTeam) r2SlotMap.set(slotTeam.id, `${group.groupCode}${idx + 1}`)
                      })
                    }
                    return (
                      <div className="space-y-5">
                        {isAdmin
                          ? state.round2.groups.map((group) => (
                              <div key={group.groupCode} className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-sm font-bold">Round 2 · Group {group.groupCode}</h4>
                                  {group.completed ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Group Complete
                                    </Badge>
                                  ) : null}
                                </div>
                                <GroupStandingsTable group={group} />
                              </div>
                            ))
                          : null}
                        <div className="grid gap-2">
                          {state.round2.matches.map((m) => (
                            <MatchCardRow
                              key={m.id}
                              match={m}
                              isAdmin={isAdmin}
                              slotA={r2SlotMap.get(m.teamA.id)}
                              slotB={r2SlotMap.get(m.teamB.id)}
                              onEditTeams={setEditingTeamsMatch}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  })()
                : null}
            </>
          )}
        </CardContent>
      </Card>

      {/* ROUND 3 */}
      <Card className="border-primary/30">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Trophy className="h-4 w-4 text-primary" />
              Round 3 – Final Stage
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              4-match qualifier ladder from Round 2 Group A &amp; Group B standings
            </p>
          </div>
          {isAdmin && !state.round3.confirmed ? (
            <Button
              type="button"
              size="sm"
              disabled={!state.round3.readyToConfirm || busy === "r3"}
              onClick={() => void confirmRound3()}
            >
              {busy === "r3" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
              Confirm Round 2 Standings &amp; Start Round 3
            </Button>
          ) : state.round3.confirmed ? (
            <Badge variant="success">Confirmed</Badge>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          {state.round3.champion ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 p-5 text-center">
              <Crown className="h-7 w-7 text-primary" />
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Tournament Champion
              </div>
              <div className="text-xl font-bold">{state.round3.champion.name}</div>
              {state.round3.runnerUp ? (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Award className="h-3.5 w-3.5" />
                  Runner-up: <span className="font-semibold text-foreground">{state.round3.runnerUp.name}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {!state.round3.confirmed ? (
            <div className="space-y-3">
              <PendingMatchBox
                title="Match 1 – Round 2 Group Winners"
                subtitle="Group A 1st place vs Group B 1st place · Winner goes to Grand Final, Loser goes to Match 3."
              />
              <PendingMatchBox
                title="Match 2 – Round 2 Runners-Up"
                subtitle="Group A 2nd place vs Group B 2nd place · Winner advances to Match 3, Loser eliminated."
              />
              <PendingMatchBox
                title="Match 3 – Final Qualifier"
                subtitle="Loser of Match 1 vs Winner of Match 2 · Winner qualifies for Grand Final."
              />
              <PendingMatchBox
                title="Match 4 – Grand Final"
                subtitle="Winner of Match 1 vs Winner of Match 3 · Tournament Champion."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {state.round3.match1 ? (
                <MatchCardRow match={state.round3.match1} isAdmin={isAdmin} onEditTeams={setEditingTeamsMatch} />
              ) : null}
              {state.round3.match2 ? (
                <MatchCardRow match={state.round3.match2} isAdmin={isAdmin} onEditTeams={setEditingTeamsMatch} />
              ) : null}
              {state.round3.match3 ? (
                <MatchCardRow match={state.round3.match3} isAdmin={isAdmin} onEditTeams={setEditingTeamsMatch} />
              ) : (
                <PendingMatchBox
                  title="Match 3 – Final Qualifier"
                  subtitle="Automatically populated once Match 1 and Match 2 are completed (Loser of Match 1 vs Winner of Match 2)."
                />
              )}
              {state.round3.match4 ? (
                <MatchCardRow match={state.round3.match4} isAdmin={isAdmin} onEditTeams={setEditingTeamsMatch} />
              ) : (
                <PendingMatchBox
                  title="Match 4 – Grand Final"
                  subtitle="Automatically populated once Match 1 and Match 3 are completed (Winner of Match 1 vs Winner of Match 3)."
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <EditMatchTeamsModal
        open={Boolean(editingTeamsMatch)}
        matchId={editingTeamsMatch?.matchId ?? null}
        matchLabel={
          editingTeamsMatch
            ? `${editingTeamsMatch.matchNumber} · ${editingTeamsMatch.title}`
            : ""
        }
        initialTeamAId={editingTeamsMatch?.teamA.id ?? ""}
        initialTeamBId={editingTeamsMatch?.teamB.id ?? ""}
        teams={state.teams}
        onClose={() => setEditingTeamsMatch(null)}
        onSaved={() => {
          onReload()
          onChanged?.()
        }}
      />
    </div>
  )
}
