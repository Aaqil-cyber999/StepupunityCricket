import { Fragment, useEffect, useMemo, useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  ArrowRight,
  CalendarPlus,
  ClipboardList,
  FileDown,
  FolderPlus,
  Loader2,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  Trophy,
} from "lucide-react"
import {
  matchStages,
  matchStatuses,
} from "@stepup/shared"
import type { MatchStage, MatchStatus } from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  AdminAlert,
  AdminEmpty,
  AdminField,
  AdminLoading,
  AdminPageHeader,
  AdminSelect,
} from "@/components/admin/AdminUI"
import { DatePicker } from "@/components/admin/DatePicker"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiFetch } from "@/lib/api"
import {
  errorMessage,
  formatDate,
  toDateTimeInput,
  toIso,
  useAdminQuery,
} from "@/lib/adminApi"
import {
  knockoutStageAction,
  knockoutTeamLabel,
  matchStageLabels,
  matchStatusLabels,
  statusVariant,
} from "@/lib/adminLabels"
import { partitionTournamentsByMode } from "@/lib/tournamentMode"
import {
  downloadTournamentReport,
  type CustomKnockoutPair,
} from "@/lib/tournamentReport"
import { rememberFixture } from "@/data/scoring"
import { MyOwnFixturePanel, type CustomFixtureState } from "@/components/MyOwnFixturePanel"
import { SuperOverCard } from "@/components/SuperOverCard"
import { EditMatchTeamsModal } from "@/components/EditMatchTeamsModal"

interface TournamentOption {
  id: string
  name: string
  slug: string
  status: string
  oversPerInnings: number
  playersPerSide: number
  knockoutTeams: number
}

interface TeamOption {
  id: string
  name: string
  shortName: string | null
  colorHex: string
}

interface MatchRow {
  id: string
  matchNumber?: string
  status: MatchStatus
  stage: MatchStage
  round: number | null
  scheduledAt: string
  venue: string | null
  resultNote?: string | null
  group: { id: string; name: string } | null
  tournament: { id: string; name: string; slug: string }
  teamA: TeamOption
  teamB: TeamOption
}

interface MatchesResponse {
  items: MatchRow[]
  total: number
}

interface TournamentsResponse {
  items: TournamentOption[]
}

interface TeamsResponse {
  items: TeamOption[]
}

interface GroupMatchRow {
  id: string
  status: MatchStatus
  round: number | null
  scheduledAt: string
  venue: string | null
  teamA: { id: string; name: string; colorHex: string }
  teamB: { id: string; name: string; colorHex: string }
}

interface GroupRow {
  id: string
  name: string
  sortOrder: number
  matchCount: number
  teams: TeamOption[]
  matches: GroupMatchRow[]
}

interface GroupsResponse {
  items: GroupRow[]
}

interface KnockoutTeamRow {
  teamId: string
  teamName: string
  colorHex?: string
  groupId: string
  groupName: string
  position: number
  points: number
  wins: number
  nrr: number | null
}

interface KnockoutMatchRow {
  id: string
  stage: MatchStage
  bracketSlot: number | null
  status: MatchStatus
  scheduledAt: string
  venue: string | null
  teamA: TeamOption
  teamB: TeamOption
  winner: { id: string; name: string } | null
}

interface KnockoutRoundRow {
  stage: MatchStage
  matches: KnockoutMatchRow[]
}

interface KnockoutPreviewRow {
  slot: number
  teamA: {
    id: string
    name: string
    colorHex?: string
    groupName: string
    position: number
  }
  teamB: {
    id: string
    name: string
    colorHex?: string
    groupName: string
    position: number
  }
}

interface KnockoutResponse {
  enabled: boolean
  size: number
  stages: MatchStage[]
  groupStage: { total: number; finished: number; ready: boolean }
  groups: Array<{
    groupId: string
    groupName: string
    teams: KnockoutTeamRow[]
  }>
  qualifiers: KnockoutTeamRow[]
  rounds: KnockoutRoundRow[]
  nextStage: MatchStage | null
  canCreate: boolean
  message: string | null
  firstRound: KnockoutPreviewRow[]
}

interface MatchForm {
  stage: MatchStage
  round: string
  teamAId: string
  teamBId: string
  scheduledAt: string
  venue: string
}

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#a855f7", "#14b8a6"]

function emptyForm(): MatchForm {
  return {
    stage: "LEAGUE",
    round: "",
    teamAId: "",
    teamBId: "",
    scheduledAt: toDateTimeInput(new Date().toISOString()),
    venue: "",
  }
}

const editableStatuses: MatchStatus[] = [
  "SCHEDULED",
  "LIVE",
  "COMPLETED",
  "ABANDONED",
  "CANCELLED",
  "NO_RESULT",
]

function MatchStatusControl({
  match,
  onUpdated,
  onStartScorecard,
  setError,
}: {
  match: MatchRow
  onUpdated: () => void
  onStartScorecard: (match: MatchRow) => void
  setError: (value: string | null) => void
}) {
  const [busy, setBusy] = useState(false)

  if (match.status === "COMPLETED") {
    return <span className="text-xs text-muted-foreground">Final</span>
  }

  const change = async (status: string, resultNote?: string | null) => {
    if (!status) return
    setBusy(true)
    setError(null)
    try {
      await apiFetch(`/admin/matches/${match.id}`, {
        method: "PATCH",
        body: {
          status,
          ...(resultNote !== undefined ? { resultNote } : {}),
        },
      })
      onUpdated()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const startOrResume = async () => {
    setBusy(true)
    setError(null)
    try {
      await apiFetch(`/admin/matches/${match.id}`, {
        method: "PATCH",
        body: { status: "LIVE", resultNote: null },
      })
      onStartScorecard(match)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <AdminSelect
        value={match.status}
        onChange={(event) => {
          if (event.target.value !== match.status) {
            void change(event.target.value)
          }
        }}
        disabled={busy}
        className="h-8 w-28 text-xs"
        aria-label={`Change status for ${match.teamA.name} versus ${match.teamB.name}`}
      >
        {editableStatuses.map((status) => (
          <option key={status} value={status}>
            {matchStatusLabels[status]}
          </option>
        ))}
      </AdminSelect>
      {match.status === "LIVE" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 gap-1 px-2 text-xs"
          disabled={busy}
          onClick={() => void change("SCHEDULED", "On Hold")}
          title="Put this live match on hold without losing the scorecard"
        >
          <Pause className="h-3 w-3" />
          Hold
        </Button>
      ) : null}
      {match.status === "SCHEDULED" ? (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-8 gap-1 px-2 text-xs"
          disabled={busy}
          onClick={() => void startOrResume()}
          title={match.resultNote === "On Hold" ? "Resume held match" : "Start match now"}
        >
          <Play className="h-3 w-3" />
          {match.resultNote === "On Hold" ? "Resume" : "Start"}
        </Button>
      ) : null}
    </div>
  )
}

function GroupCard({
  group,
  allGroups,
  tournamentId,
  onChanged,
  onDelete,
  setError,
  setNotice,
}: {
  group: GroupRow
  allGroups: GroupRow[]
  tournamentId: string
  onChanged: () => void
  onDelete: () => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [nameDraft, setNameDraft] = useState(group.name)
  const editable = allGroups.every((item) => item.matchCount === 0)

  const saveName = async () => {
    const name = nameDraft.trim()
    if (!name || name === group.name) {
      setRenaming(false)
      setNameDraft(group.name)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await apiFetch(`/admin/groups/${group.id}`, { method: "PATCH", body: { name } })
      setNotice(`${group.name} renamed to ${name}.`)
      setRenaming(false)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const moveTeam = async (team: TeamOption, targetGroupId: string) => {
    if (!targetGroupId || targetGroupId === group.id) return
    const target = allGroups.find((item) => item.id === targetGroupId)
    setBusy(true)
    setError(null)
    try {
      await apiFetch("/admin/groups/move-team", {
        method: "POST",
        body: { teamId: team.id, groupId: targetGroupId },
      })
      setNotice(`${team.name} moved to ${target?.name ?? "another group"}.`)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }
  const [form, setForm] = useState({
    teamAId: "",
    teamBId: "",
    round: "",
    scheduledAt: toDateTimeInput(new Date().toISOString()),
    venue: "",
  })

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)

    if (!form.teamAId || !form.teamBId) {
      setError("Pick both teams for this group match.")
      return
    }
    if (form.teamAId === form.teamBId) {
      setError("A match needs two different teams.")
      return
    }
    const scheduledAt = toIso(form.scheduledAt)
    if (!scheduledAt) {
      setError("Choose the scheduled date and time.")
      return
    }

    setBusy(true)
    try {
      await apiFetch("/admin/matches", {
        method: "POST",
        body: {
          tournamentId,
          groupId: group.id,
          stage: "LEAGUE",
          round: form.round ? Number(form.round) : undefined,
          teamAId: form.teamAId,
          teamBId: form.teamBId,
          scheduledAt,
          venue: form.venue.trim() || undefined,
        },
      })
      setForm((prev) => ({ ...prev, teamAId: "", teamBId: "" }))
      setOpen(false)
      setNotice(`Match scheduled in ${group.name}.`)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg border border-border/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {renaming ? (
            <Input
              value={nameDraft}
              autoFocus
              maxLength={60}
              disabled={busy}
              onChange={(event) => setNameDraft(event.target.value)}
              onBlur={() => void saveName()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  void saveName()
                }
                if (event.key === "Escape") {
                  setRenaming(false)
                  setNameDraft(group.name)
                }
              }}
              className="h-7 w-36 text-sm"
              aria-label={`Rename ${group.name}`}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameDraft(group.name)
                setRenaming(true)
              }}
              className="inline-flex items-center gap-1 rounded text-sm font-medium hover:text-primary"
              title="Rename group"
            >
              {group.name}
              <Pencil className="h-3 w-3 text-muted-foreground" />
            </button>
          )}
          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
            {group.teams.length} teams
          </Badge>
          {group.matchCount > 0 ? (
            <span className="text-[11px] text-muted-foreground">
              {group.matchCount} fixture{group.matchCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDelete}
          disabled={group.matchCount > 0}
          title={
            group.matchCount > 0
              ? "Delete the group fixtures first"
              : `Delete ${group.name}`
          }
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
          aria-label={`Delete ${group.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1">
        {group.teams.map((team) => (
          <span
            key={team.id}
            className="inline-flex items-center gap-1 rounded-full border border-border/60 py-0.5 pl-2 pr-1 text-[11px]"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: team.colorHex }}
            />
            {team.name}
            {editable && allGroups.length > 1 ? (
              <select
                value=""
                disabled={busy}
                onChange={(event) => void moveTeam(team, event.target.value)}
                className="ml-0.5 h-5 max-w-[5.5rem] cursor-pointer rounded-full border border-border/60 bg-background px-1 text-[10px] text-muted-foreground"
                aria-label={`Move ${team.name} to another group`}
                title="Move to another group"
              >
                <option value="">Move…</option>
                {allGroups
                  .filter((item) => item.id !== group.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            ) : null}
          </span>
        ))}
      </div>

      <div className="mt-2 space-y-1">
        {group.matches.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No matches scheduled in this group yet.
          </p>
        ) : (
          group.matches.map((match) => (
            <div
              key={match.id}
              className="flex items-start justify-between gap-2 rounded border border-border/40 px-2 py-1 text-[11px]"
            >
              <span className="min-w-0 truncate">
                {match.teamA.name} vs {match.teamB.name}
                {match.round ? (
                  <span className="text-muted-foreground"> · Round {match.round}</span>
                ) : null}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {formatDate(match.scheduledAt, true)}
              </span>
            </div>
          ))
        )}
      </div>

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-2 w-full"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          "Cancel"
        ) : (
          <>
            <CalendarPlus className="mr-2 h-3.5 w-3.5" />
            Schedule match in {group.name}
          </>
        )}
      </Button>

      {open ? (
        <form
          className="mt-2 space-y-2 rounded-lg border border-border/60 p-2.5"
          onSubmit={submit}
          noValidate
        >
          <AdminField label="Team A" htmlFor={`group-a-${group.id}`}>
            <AdminSelect
              id={`group-a-${group.id}`}
              value={form.teamAId}
              onChange={(event) => set("teamAId", event.target.value)}
              className="h-9"
            >
              <option value="">Select team…</option>
              {group.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </AdminSelect>
          </AdminField>

          <AdminField label="Team B" htmlFor={`group-b-${group.id}`}>
            <AdminSelect
              id={`group-b-${group.id}`}
              value={form.teamBId}
              onChange={(event) => set("teamBId", event.target.value)}
              className="h-9"
            >
              <option value="">Select team…</option>
              {group.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </AdminSelect>
          </AdminField>

          <AdminField label="Scheduled at" htmlFor={`group-when-${group.id}`}>
            <DatePicker
              id={`group-when-${group.id}`}
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(event) => set("scheduledAt", event.target.value)}
            />
          </AdminField>

          <div className="grid grid-cols-2 gap-2">
            <AdminField label="Round" htmlFor={`group-round-${group.id}`} hint="Optional">
              <Input
                id={`group-round-${group.id}`}
                type="number"
                min={1}
                max={100}
                value={form.round}
                onChange={(event) => set("round", event.target.value)}
              />
            </AdminField>
            <AdminField label="Venue" htmlFor={`group-venue-${group.id}`} hint="Optional">
              <Input
                id={`group-venue-${group.id}`}
                value={form.venue}
                onChange={(event) => set("venue", event.target.value)}
                maxLength={160}
              />
            </AdminField>
          </div>

          <Button
            type="submit"
            size="sm"
            className="w-full"
            disabled={busy || group.teams.length < 2}
          >
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CalendarPlus className="mr-2 h-4 w-4" />
            )}
            Schedule group match
          </Button>
        </form>
      ) : null}
    </div>
  )
}

function positionLabel(position: number): string {
  if (position === 1) return "Winner"
  if (position === 2) return "Runner-up"
  const suffix =
    position % 10 === 1 && position !== 11
      ? "st"
      : position % 10 === 2 && position !== 12
        ? "nd"
        : position % 10 === 3 && position !== 13
          ? "rd"
          : "th"
  return `${position}${suffix}`
}

const KNOCKOUT_FLOW_OPTIONS: Array<{
  size: number
  title: string
  flow: string[]
}> = [
  { size: 0, title: "Group Stage Only", flow: ["Groups"] },
  { size: 2, title: "Final Only", flow: ["Final"] },
  { size: 4, title: "Semi-Finals & Final", flow: ["Semi-Final", "Final"] },
  { size: 8, title: "Quarter-Finals +", flow: ["QF", "SF", "Final"] },
  { size: 16, title: "Round of 16 +", flow: ["R16", "QF", "SF", "Final"] },
]

function buildDefaultKnockoutPairs(
  groupNames: string[],
  size: number,
): CustomKnockoutPair[] {
  const matchCount = Math.floor(size / 2)
  if (matchCount <= 0) return []
  if (groupNames.length === 0) {
    return Array.from({ length: matchCount }, (_, i) => ({
      labelA: `Seed #${i + 1}`,
      labelB: `Seed #${size - i}`,
    }))
  }
  if (groupNames.length === 1) {
    const g = groupNames[0]!
    return Array.from({ length: matchCount }, (_, i) => ({
      labelA: `${g} ${positionLabel(i + 1)}`,
      labelB: `${g} ${positionLabel(size - i)}`,
    }))
  }
  if (size === 2 && groupNames.length >= 2) {
    return [
      { labelA: `${groupNames[0]} Winner`, labelB: `${groupNames[1]} Winner` },
    ]
  }
  const perGroup = Math.max(1, Math.ceil(size / groupNames.length))
  if (perGroup === 2 && groupNames.length === matchCount) {
    return groupNames.map((name, i) => ({
      labelA: `${name} Winner`,
      labelB: `${groupNames[(i + 1) % groupNames.length]} Runner-up`,
    }))
  }
  const slots: string[] = []
  for (let pos = 1; pos <= perGroup; pos += 1) {
    for (const g of groupNames) {
      if (slots.length < size) slots.push(`${g} ${positionLabel(pos)}`)
    }
  }
  while (slots.length < size) slots.push(`Qualifier #${slots.length + 1}`)
  return Array.from({ length: matchCount }, (_, i) => ({
    labelA: slots[i]!,
    labelB: slots[size - 1 - i]!,
  }))
}

function buildQualifierSlotOptions(
  groupNames: string[],
  teamNames: string[],
  size: number,
): string[] {
  const options: string[] = []
  const maxRank = Math.max(2, Math.min(4, Math.ceil(size / Math.max(1, groupNames.length)) + 1))
  for (const g of groupNames) {
    for (let pos = 1; pos <= maxRank; pos += 1) {
      options.push(`${g} ${positionLabel(pos)}`)
    }
  }
  if (groupNames.length === 0) {
    for (let i = 1; i <= size; i += 1) options.push(`Seed #${i}`)
  }
  for (const name of teamNames) {
    if (!options.includes(name)) options.push(name)
  }
  return options
}

function firstKnockoutStageForSize(size: number): MatchStage {
  if (size === 2) return "FINAL"
  if (size === 4) return "SEMI"
  if (size === 8) return "QUARTER"
  return "ROUND_OF_16"
}

function knockoutSlotHeading(stage: MatchStage | string, round?: number | null): string | null {
  if (stage === "FINAL") return "Final"
  if (stage === "SEMI" || stage === "SEMI_FINAL") {
    return round ? `Semi-Final ${round}` : "Semi-Final"
  }
  if (stage === "QUARTER" || stage === "QUARTER_FINAL") {
    return round ? `Quarter-Final ${round}` : "Quarter-Final"
  }
  if (stage === "ROUND_OF_16") return round ? `Round of 16 · ${round}` : "Round of 16"
  return null
}

const FIXTURE_STAGE_SECTIONS: Array<{ stage: MatchStage; label: string }> = [
  { stage: "LEAGUE", label: "Group / League Stage" },
  { stage: "ROUND_OF_16", label: "Round of 16" },
  { stage: "QUARTER", label: "Quarter-Finals" },
  { stage: "SEMI", label: "Semi-Finals" },
  { stage: "FINAL", label: "Final" },
  { stage: "OTHER", label: "Other Matches" },
]

function groupMatchesByStage(items: MatchRow[]) {
  return FIXTURE_STAGE_SECTIONS.map((section) => ({
    ...section,
    items: items
      .filter((m) => m.stage === section.stage)
      .sort((a, b) => (a.round ?? 0) - (b.round ?? 0)),
  })).filter((section) => section.items.length > 0)
}

function KnockoutCard({
  tournamentId,
  knockoutTeams,
  groups,
  teams,
  matches,
  customPairs,
  onCustomPairsChange,
  knockout,
  loading,
  error,
  onChanged,
  setError,
  setNotice,
}: {
  tournamentId: string
  knockoutTeams: number
  groups: GroupRow[]
  teams: TeamOption[]
  matches: MatchRow[]
  customPairs: CustomKnockoutPair[]
  onCustomPairsChange: (pairs: CustomKnockoutPair[]) => void
  knockout: KnockoutResponse | null
  loading: boolean
  error: string | null
  onChanged: () => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
}) {
  const [busy, setBusy] = useState(false)
  const [creatingSlotIndex, setCreatingSlotIndex] = useState<number | null>(null)
  const [savingFormat, setSavingFormat] = useState(false)
  const [startAt, setStartAt] = useState(
    toDateTimeInput(new Date().toISOString()),
  )
  const [intervalMinutes, setIntervalMinutes] = useState("30")
  const [venue, setVenue] = useState("")

  const hasKnockoutRounds = (knockout?.rounds.length ?? 0) > 0
  const currentSize = knockout?.size ?? knockoutTeams
  const groupNames = useMemo(() => groups.map((g) => g.name), [groups])
  const teamNames = useMemo(() => teams.map((t) => t.name), [teams])
  const defaultPairs = useMemo(
    () => buildDefaultKnockoutPairs(groupNames, currentSize),
    [groupNames, currentSize],
  )
  const effectivePairs =
    customPairs.length === defaultPairs.length ? customPairs : defaultPairs
  const slotOptions = useMemo(
    () => buildQualifierSlotOptions(groupNames, teamNames, currentSize),
    [groupNames, teamNames, currentSize],
  )
  const firstStage = firstKnockoutStageForSize(currentSize)
  const firstStageShort =
    currentSize === 2
      ? "Final"
      : currentSize === 4
        ? "SF"
        : currentSize === 8
          ? "QF"
          : "R16"

  const createSlotMatch = async (index: number, pair: CustomKnockoutPair) => {
    const slotLabel =
      effectivePairs.length === 1 ? "Final" : `${firstStageShort} ${index + 1}`
    const teamA = teams.find(
      (t) => t.name.trim().toLowerCase() === pair.labelA.trim().toLowerCase(),
    )
    const teamB = teams.find(
      (t) => t.name.trim().toLowerCase() === pair.labelB.trim().toLowerCase(),
    )

    if (!teamA || !teamB) {
      setError(
        `Select two registered teams for ${slotLabel} before creating the match.`,
      )
      return
    }
    if (teamA.id === teamB.id) {
      setError(`${slotLabel} needs two different teams.`)
      return
    }

    const scheduledAt = toIso(startAt) ?? new Date().toISOString()
    setCreatingSlotIndex(index)
    setError(null)
    setNotice(null)
    try {
      await apiFetch("/admin/matches", {
        method: "POST",
        body: {
          tournamentId,
          teamAId: teamA.id,
          teamBId: teamB.id,
          stage: firstStage,
          ...(effectivePairs.length === 1 ? {} : { round: index + 1 }),
          scheduledAt,
          ...(venue.trim() ? { venue: venue.trim() } : {}),
        },
      })
      const heading =
        knockoutSlotHeading(
          firstStage,
          effectivePairs.length === 1 ? null : index + 1,
        ) ?? slotLabel
      setNotice(`Created ${heading}: ${teamA.name} vs ${teamB.name}.`)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setCreatingSlotIndex(null)
    }
  }

  const updatePair = (
    index: number,
    side: "labelA" | "labelB",
    value: string,
  ) => {
    const next = effectivePairs.map((pair, idx) =>
      idx === index ? { ...pair, [side]: value } : pair,
    )
    onCustomPairsChange(next)
  }

  const handleFormatChange = async (nextValue: string) => {
    const nextSize = Number(nextValue)
    if (!Number.isFinite(nextSize) || nextSize === currentSize) return
    setSavingFormat(true)
    setError(null)
    setNotice(null)
    try {
      await apiFetch(`/admin/tournaments/${tournamentId}`, {
        method: "PATCH",
        body: { knockoutTeams: nextSize },
      })
      setNotice(`Knockout stage updated to: ${knockoutTeamLabel(nextSize)}.`)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSavingFormat(false)
    }
  }

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!knockout?.nextStage) return

    const start = toIso(startAt)
    if (!start) {
      setError("Choose when the first knockout match should start.")
      return
    }
    const gap = Number(intervalMinutes)
    if (!Number.isFinite(gap) || gap < 15) {
      setError("The gap between matches must be at least 15 minutes.")
      return
    }

    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const response = await apiFetch<{ stage: MatchStage; matchCount: number }>(
        "/admin/groups/knockout",
        {
          method: "POST",
          body: {
            tournamentId,
            startAt: start,
            intervalMinutes: gap,
            venue: venue.trim() || null,
          },
        },
      )
      setNotice(
        `${response.matchCount} ${response.matchCount === 1 ? "match" : "matches"} added for the ${matchStageLabels[response.stage].toLowerCase()}.`,
      )
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Trophy className="h-4 w-4 text-primary" />
          Knockout stage
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <AdminAlert>{error}</AdminAlert> : null}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Choose Knockout Flow
            </label>
            {hasKnockoutRounds ? (
              <span className="text-[11px] text-muted-foreground">
                Delete knockout fixtures first to change format
              </span>
            ) : null}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {KNOCKOUT_FLOW_OPTIONS.map((opt) => {
              const active = currentSize === opt.size
              return (
                <button
                  key={opt.size}
                  type="button"
                  disabled={savingFormat || hasKnockoutRounds}
                  onClick={() => void handleFormatChange(String(opt.size))}
                  className={`flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-all ${
                    active
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border/70 bg-background hover:border-primary/40 hover:bg-accent/40"
                  } disabled:opacity-50`}
                >
                  <span className="text-xs font-semibold text-foreground">
                    {opt.title}
                  </span>
                  <span className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    {opt.flow.map((step, idx) => (
                      <span key={step} className="inline-flex items-center gap-1">
                        {idx > 0 ? <ArrowRight className="h-3 w-3 text-primary" /> : null}
                        <span>{step}</span>
                      </span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {currentSize > 0 ? (
          <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Edit Knockout Chart &amp; Matchups
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Pick teams for each knockout slot and click Create Match to add it directly to Fixtures.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => onCustomPairsChange(defaultPairs)}
              >
                <RotateCcw className="mr-1 h-3 w-3" />
                Reset
              </Button>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="flex-1 space-y-2">
                {effectivePairs.map((pair, idx) => {
                  const slotRound = effectivePairs.length === 1 ? null : idx + 1
                  const slotLabel =
                    effectivePairs.length === 1
                      ? "Final"
                      : `${firstStageShort} ${idx + 1}`
                  const existingSlotMatch = matches.find(
                    (m) =>
                      m.stage === firstStage &&
                      (slotRound === null ? true : m.round === slotRound),
                  )
                  const isCreating = creatingSlotIndex === idx

                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-border bg-card p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
                          {slotLabel}
                        </div>
                        {existingSlotMatch ? (
                          <Badge variant="secondary" className="h-6 px-2 text-[10px]">
                            Created{existingSlotMatch.matchNumber ? ` · ${existingSlotMatch.matchNumber}` : ""}
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={creatingSlotIndex !== null}
                            onClick={() => void createSlotMatch(idx, pair)}
                            className="h-6 px-2 text-[11px] font-semibold"
                          >
                            <Plus className="mr-1 h-3 w-3" />
                            {isCreating ? "Creating…" : "Create Match"}
                          </Button>
                        )}
                      </div>
                      <div className="grid items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                        <AdminSelect
                          value={pair.labelA}
                          onChange={(e) => updatePair(idx, "labelA", e.target.value)}
                          className="h-8 text-xs"
                          aria-label={`${slotLabel} Team A`}
                        >
                          {!slotOptions.includes(pair.labelA) ? (
                            <option value={pair.labelA}>{pair.labelA}</option>
                          ) : null}
                          {slotOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </AdminSelect>
                        <span className="text-center text-[10px] font-bold uppercase text-muted-foreground">
                          vs
                        </span>
                        <AdminSelect
                          value={pair.labelB}
                          onChange={(e) => updatePair(idx, "labelB", e.target.value)}
                          className="h-8 text-xs"
                          aria-label={`${slotLabel} Team B`}
                        >
                          {!slotOptions.includes(pair.labelB) ? (
                            <option value={pair.labelB}>{pair.labelB}</option>
                          ) : null}
                          {slotOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </AdminSelect>
                      </div>
                    </div>
                  )
                })}
              </div>

              {currentSize >= 4 ? (
                <>
                  <div className="flex justify-center text-primary">
                    <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
                  </div>
                  <div className="rounded-lg border border-dashed border-primary/40 bg-card/80 p-3 text-xs space-y-1 lg:w-44">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      {currentSize === 4 ? "Final" : "Next Rounds"}
                    </div>
                    <div className="font-medium text-foreground">
                      {currentSize === 4
                        ? "Winner of SF 1 vs Winner of SF 2"
                        : currentSize === 8
                          ? "QF Winners → Semi-Finals → Final"
                          : "R16 → QF → SF → Final"}
                    </div>
                    <div className="flex items-center gap-1 pt-1 text-[11px] font-semibold text-primary">
                      <ArrowRight className="h-3 w-3" />
                      Champion
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {loading ? <AdminLoading label="Loading knockout stage…" /> : null}

        {!loading && !knockout?.enabled ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
            Group-stage only. Pick a knockout format above to enable semi-finals,
            quarter-finals, or a final.
          </p>
        ) : null}

        {knockout?.enabled ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{knockoutTeamLabel(knockout.size)}</Badge>
              <span className="text-xs text-muted-foreground">
                Group matches: {knockout.groupStage.finished} of{" "}
                {knockout.groupStage.total} finished
              </span>
            </div>

            {knockout.message ? (
              <p className="rounded-lg bg-secondary/40 p-2.5 text-xs text-muted-foreground">
                {knockout.message}
              </p>
            ) : null}

            <div className="rounded-lg border border-border/60 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Qualifying places
                </p>
                <span className="text-[11px] text-muted-foreground">
                  {knockout.qualifiers.length} of {knockout.size}
                </span>
              </div>
              {knockout.qualifiers.length === 0 ? (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Teams appear here as group results come in.
                </p>
              ) : (
                <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                  {knockout.qualifiers.map((team) => (
                    <li
                      key={team.teamId}
                      className="flex items-center gap-2 rounded border border-border/40 px-2 py-1 text-[11px]"
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: team.colorHex ?? "#22c55e" }}
                      />
                      <span className="min-w-0 truncate font-medium">
                        {team.teamName}
                      </span>
                      <span className="ml-auto shrink-0 text-muted-foreground">
                        {positionLabel(team.position)} · {team.groupName}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {knockout.rounds.length === 0 && knockout.firstRound.length > 0 ? (
              <div className="rounded-lg border border-border/60 p-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  First-round draw
                </p>
                <div className="mt-1.5 space-y-1">
                  {knockout.firstRound.map((pair) => (
                    <div
                      key={pair.slot}
                      className="rounded border border-border/40 px-2 py-1 text-[11px]"
                    >
                      <div className="truncate font-medium">
                        {pair.teamA.name} vs {pair.teamB.name}
                      </div>
                      <div className="mt-0.5 text-muted-foreground">
                        {positionLabel(pair.teamA.position)} {pair.teamA.groupName}{" "}
                        vs {positionLabel(pair.teamB.position)}{" "}
                        {pair.teamB.groupName}
                      </div>
                    </div>
                  ))}
                </div>
                {!knockout.groupStage.ready ? (
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Provisional draw based on the current group tables.
                  </p>
                ) : null}
              </div>
            ) : null}

            {knockout.rounds.map((round) => (
              <div
                key={round.stage}
                className="rounded-lg border border-border/60 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {matchStageLabels[round.stage]}
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    {round.matches.length}{" "}
                    {round.matches.length === 1 ? "match" : "matches"}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1">
                  {round.matches.map((match) => (
                    <div
                      key={match.id}
                      className="rounded border border-border/40 px-2 py-1 text-[11px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0 truncate font-medium">
                          {match.teamA.name} vs {match.teamB.name}
                        </span>
                        <Badge variant={statusVariant(match.status)}>
                          {matchStatusLabels[match.status]}
                        </Badge>
                      </div>
                      <div className="mt-0.5 flex flex-wrap justify-between gap-1 text-muted-foreground">
                        <span>{formatDate(match.scheduledAt, true)}</span>
                        <span>
                          {match.winner
                            ? `${match.winner.name} won`
                            : match.venue || "Venue to be confirmed"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {knockout.canCreate && knockout.nextStage ? (
              <form
                className="space-y-3 rounded-lg border border-border/60 p-3"
                onSubmit={create}
                noValidate
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {knockoutStageAction(knockout.nextStage)}
                </p>
                <AdminField label="First match" htmlFor="ko-start">
                  <DatePicker
                    id="ko-start"
                    type="datetime-local"
                    value={startAt}
                    onChange={(event) => setStartAt(event.target.value)}
                  />
                </AdminField>
                <div className="grid grid-cols-2 gap-2">
                  <AdminField label="Gap" htmlFor="ko-gap" hint="Minutes">
                    <Input
                      id="ko-gap"
                      type="number"
                      min={15}
                      max={10080}
                      value={intervalMinutes}
                      onChange={(event) => setIntervalMinutes(event.target.value)}
                    />
                  </AdminField>
                  <AdminField label="Venue" htmlFor="ko-venue" hint="Optional">
                    <Input
                      id="ko-venue"
                      value={venue}
                      onChange={(event) => setVenue(event.target.value)}
                      maxLength={160}
                    />
                  </AdminField>
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Trophy className="mr-2 h-4 w-4" />
                  )}
                  {knockoutStageAction(knockout.nextStage)}
                </Button>
              </form>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

const MATCHES_PREFS_KEY = "stepup:admin:matches:prefs"
const CUSTOM_KNOCKOUT_KEY = "stepup:admin:matches:customKnockout"

interface MatchesPrefs {
  tournamentId?: string
  statusFilter?: string
  groupCount?: string
  shuffleGroups?: boolean
  autoFixtures?: boolean
  intervalMinutes?: string
  groupVenue?: string
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function AdminMatchesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialPrefs = useMemo(
    () => loadJsonStorage<MatchesPrefs>(MATCHES_PREFS_KEY, {}),
    [],
  )

  const [selectedTournamentId, setSelectedTournamentId] = useState(
    () => searchParams.get("tournamentId") ?? initialPrefs.tournamentId ?? "",
  )
  const [statusFilter, setStatusFilter] = useState(
    () => searchParams.get("status") ?? initialPrefs.statusFilter ?? "",
  )
  const [form, setForm] = useState<MatchForm>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Inline team creation
  const [teamForm, setTeamForm] = useState({
    name: "",
    shortName: "",
    colorHex: COLORS[0]!,
  })
  const [teamSubmitting, setTeamSubmitting] = useState(false)

  // Group generation
  const [groupCount, setGroupCount] = useState(
    () => initialPrefs.groupCount ?? "2",
  )
  const [shuffleGroups, setShuffleGroups] = useState(
    () => initialPrefs.shuffleGroups ?? true,
  )
  const [autoFixtures, setAutoFixtures] = useState(
    () => initialPrefs.autoFixtures ?? false,
  )
  const [groupStartAt, setGroupStartAt] = useState(
    toDateTimeInput(new Date().toISOString()),
  )
  const [intervalMinutes, setIntervalMinutes] = useState(
    () => initialPrefs.intervalMinutes ?? "30",
  )
  const [groupVenue, setGroupVenue] = useState(
    () => initialPrefs.groupVenue ?? "",
  )
  const [groupBusy, setGroupBusy] = useState(false)
  const [reportBusy, setReportBusy] = useState(false)
  const [customKnockoutMap, setCustomKnockoutMap] = useState<
    Record<string, CustomKnockoutPair[]>
  >(() =>
    loadJsonStorage<Record<string, CustomKnockoutPair[]>>(
      CUSTOM_KNOCKOUT_KEY,
      {},
    ),
  )

  useEffect(() => {
    try {
      const prefs: MatchesPrefs = {
        tournamentId: selectedTournamentId,
        statusFilter,
        groupCount,
        shuffleGroups,
        autoFixtures,
        intervalMinutes,
        groupVenue,
      }
      window.localStorage.setItem(MATCHES_PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // ignore storage quota / private mode errors
    }
  }, [
    selectedTournamentId,
    statusFilter,
    groupCount,
    shuffleGroups,
    autoFixtures,
    intervalMinutes,
    groupVenue,
  ])

  useEffect(() => {
    const nextParams = new URLSearchParams()
    if (selectedTournamentId) nextParams.set("tournamentId", selectedTournamentId)
    if (statusFilter) nextParams.set("status", statusFilter)
    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true })
    }
  }, [selectedTournamentId, statusFilter, searchParams, setSearchParams])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOM_KNOCKOUT_KEY,
        JSON.stringify(customKnockoutMap),
      )
    } catch {
      // ignore storage errors
    }
  }, [customKnockoutMap])

  const tournamentsQuery = useAdminQuery<TournamentsResponse>(
    "/admin/tournaments?pageSize=100",
  )
  const tournaments = tournamentsQuery.data?.items ?? []
  const { liveTournaments, readOnlyTournaments, singleLiveTournament } = useMemo(
    () => partitionTournamentsByMode(tournaments),
    [tournaments],
  )
  const tournamentId = singleLiveTournament
    ? singleLiveTournament.id
    : selectedTournamentId || liveTournaments[0]?.id || tournaments[0]?.id || ""
  const selectedTournament = tournaments.find((item) => item.id === tournamentId)

  const teamsQuery = useAdminQuery<TeamsResponse>(
    tournamentId ? `/admin/teams?tournamentId=${tournamentId}` : null,
  )
  const teams = teamsQuery.data?.items ?? []

  const groupsQuery = useAdminQuery<GroupsResponse>(
    tournamentId ? `/admin/groups?tournamentId=${tournamentId}` : null,
  )
  const groups = groupsQuery.data?.items ?? []
  const groupMatchCount = groups.reduce(
    (total, group) => total + group.matchCount,
    0,
  )

  const knockoutQuery = useAdminQuery<KnockoutResponse>(
    tournamentId ? `/admin/groups/knockout?tournamentId=${tournamentId}` : null,
  )

  const customFixtureQuery = useAdminQuery<CustomFixtureState>(
    tournamentId ? `/admin/custom-fixture/${tournamentId}` : null,
  )
  const [fixtureModeOverride, setFixtureModeOverride] = useState<"KNOCKOUT" | "CUSTOM" | null>(null)
  const [editingTeamsMatch, setEditingTeamsMatch] = useState<MatchRow | null>(null)
  const effectiveFixtureMode =
    fixtureModeOverride ?? customFixtureQuery.data?.fixtureMode ?? "KNOCKOUT"

  const handleSwitchFixtureMode = async (nextMode: "KNOCKOUT" | "CUSTOM") => {
    setFixtureModeOverride(nextMode)
    if (!tournamentId) return
    try {
      await apiFetch(`/admin/custom-fixture/${tournamentId}/mode`, {
        method: "PATCH",
        body: { fixtureMode: nextMode },
      })
      customFixtureQuery.reload()
    } catch {
      // Keep UI responsive; mode will sync on next reload.
    }
  }

  const matchesPath = useMemo(() => {
    const params = new URLSearchParams({ pageSize: "100" })
    if (tournamentId) params.set("tournamentId", tournamentId)
    if (statusFilter) params.set("status", statusFilter)
    return `/admin/matches?${params.toString()}`
  }, [tournamentId, statusFilter])

  const matchesQuery = useAdminQuery<MatchesResponse>(matchesPath)
  const matches = matchesQuery.data?.items ?? []

  const refreshAll = () => {
    tournamentsQuery.reload()
    matchesQuery.reload()
    groupsQuery.reload()
    knockoutQuery.reload()
    customFixtureQuery.reload()
  }

  const knockoutSize =
    selectedTournament?.knockoutTeams ?? knockoutQuery.data?.size ?? 0
  const knockoutMapKey = `${tournamentId}:${knockoutSize}`
  const customKnockoutPairs = customKnockoutMap[knockoutMapKey] ?? []
  const setCustomKnockoutPairs = (pairs: CustomKnockoutPair[]) => {
    setCustomKnockoutMap((prev) => ({ ...prev, [knockoutMapKey]: pairs }))
  }

  const handleDownloadReport = async () => {
    if (!selectedTournament) return
    setFormError(null)
    setNotice(null)
    setReportBusy(true)
    try {
      await downloadTournamentReport(
        selectedTournament.slug,
        knockoutQuery.data,
        customKnockoutPairs.length > 0 ? customKnockoutPairs : undefined,
      )
      setNotice(`Downloaded full tournament report for ${selectedTournament.name}.`)
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setReportBusy(false)
    }
  }

  const set = <K extends keyof MatchForm>(key: K, value: MatchForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const maxGroups = Math.min(16, Math.max(1, Math.floor(teams.length / 2)))
  const showGroupSchedule =
    autoFixtures || (groups.length > 0 && groupMatchCount === 0)

  const schedule = () => {
    const startAt = toIso(groupStartAt)
    if (!startAt) {
      setFormError("Choose when the first group fixture should start.")
      return null
    }
    const interval = Number(intervalMinutes)
    if (!Number.isFinite(interval) || interval < 15) {
      setFormError("The gap between fixtures must be at least 15 minutes.")
      return null
    }
    return {
      startAt,
      intervalMinutes: interval,
      venue: groupVenue.trim() || null,
    }
  }

  const handleAddTeam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!tournamentId) {
      setFormError("Create a tournament before adding teams.")
      return
    }
    if (!teamForm.name.trim()) {
      setFormError("A team name is required.")
      return
    }

    setTeamSubmitting(true)
    try {
      await apiFetch("/admin/teams", {
        method: "POST",
        body: {
          tournamentId,
          name: teamForm.name.trim(),
          shortName: teamForm.shortName.trim() || null,
          colorHex: teamForm.colorHex,
        },
      })
      setTeamForm({ name: "", shortName: "", colorHex: COLORS[0]! })
      setNotice("Team added. Regenerate groups to include it.")
      teamsQuery.reload()
      groupsQuery.reload()
      knockoutQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setTeamSubmitting(false)
    }
  }

  const handleGenerateGroups = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!tournamentId) {
      setFormError("Create a tournament before creating groups.")
      return
    }
    const count = Number(groupCount)
    if (!Number.isInteger(count) || count < 1 || count > 16) {
      setFormError("Choose between 1 and 16 groups.")
      return
    }

    const fixtureSchedule = autoFixtures ? schedule() : null
    if (autoFixtures && !fixtureSchedule) return

    setGroupBusy(true)
    try {
      const response = await apiFetch<GroupsResponse & { matchCount: number }>(
        "/admin/groups/generate",
        {
          method: "POST",
          body: {
            tournamentId,
            groupCount: count,
            createFixtures: autoFixtures,
            shuffle: shuffleGroups,
            ...(fixtureSchedule ?? {}),
          },
        },
      )
      setNotice(
        autoFixtures
          ? `${count} groups created with ${response.matchCount} round-robin fixtures.`
          : `${count} groups created. Review the split below.`,
      )
      groupsQuery.reload()
      teamsQuery.reload()
      knockoutQuery.reload()
      if (autoFixtures) matchesQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setGroupBusy(false)
    }
  }

  const handleGenerateFixtures = async () => {
    setFormError(null)
    setNotice(null)

    const fixtureSchedule = schedule()
    if (!fixtureSchedule) return

    setGroupBusy(true)
    try {
      const response = await apiFetch<{ matchCount: number }>(
        "/admin/groups/fixtures",
        {
          method: "POST",
          body: { tournamentId, ...fixtureSchedule },
        },
      )
      setNotice(`${response.matchCount} round-robin group fixtures created.`)
      groupsQuery.reload()
      matchesQuery.reload()
      knockoutQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setGroupBusy(false)
    }
  }

  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<GroupRow | null>(null)
  const [confirmDeleteMatch, setConfirmDeleteMatch] = useState<MatchRow | null>(null)

  const handleDeleteGroup = (group: GroupRow) => {
    setConfirmDeleteGroup(group)
  }

  const performDeleteGroup = async () => {
    if (!confirmDeleteGroup) return
    const group = confirmDeleteGroup
    setFormError(null)
    setNotice(null)
    setGroupBusy(true)
    try {
      await apiFetch(`/admin/groups/${group.id}`, { method: "DELETE" })
      setNotice(`${group.name} deleted.`)
      setConfirmDeleteGroup(null)
      groupsQuery.reload()
      knockoutQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setGroupBusy(false)
    }
  }

  const createMatch = async (startImmediately: boolean) => {
    setFormError(null)
    setNotice(null)

    if (!tournamentId) {
      setFormError("Create a tournament before scheduling matches.")
      return
    }
    if (!form.teamAId || !form.teamBId) {
      setFormError("Pick both teams.")
      return
    }
    if (form.teamAId === form.teamBId) {
      setFormError("A match needs two different teams.")
      return
    }
    const scheduledAt = toIso(form.scheduledAt)
    if (!scheduledAt) {
      setFormError("Choose the scheduled date and time.")
      return
    }

    setSubmitting(true)
    try {
      const created = await apiFetch<MatchRow>("/admin/matches", {
        method: "POST",
        body: {
          tournamentId,
          stage: form.stage,
          round: form.round ? Number(form.round) : undefined,
          teamAId: form.teamAId,
          teamBId: form.teamBId,
          scheduledAt,
          venue: form.venue.trim() || undefined,
        },
      })
      if (startImmediately) {
        await apiFetch(`/admin/matches/${created.id}`, {
          method: "PATCH",
          body: { status: "LIVE", resultNote: null },
        })
        openScorecard(created)
        navigate(`/admin/matches/${created.id}/score`)
        return
      }
      setForm((prev) => ({
        ...emptyForm(),
        stage: prev.stage,
        teamAId: "",
        teamBId: "",
      }))
      setNotice("Match added to the fixture list.")
      matchesQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await createMatch(false)
  }

  const deleteMatch = (match: MatchRow) => {
    setConfirmDeleteMatch(match)
  }

  const performDeleteMatch = async () => {
    if (!confirmDeleteMatch) return
    const match = confirmDeleteMatch
    setFormError(null)
    setNotice(null)
    setDeletingId(match.id)
    try {
      await apiFetch(`/admin/matches/${match.id}`, { method: "DELETE" })
      setNotice("Fixture deleted.")
      setConfirmDeleteMatch(null)
      matchesQuery.reload()
      groupsQuery.reload()
      knockoutQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setDeletingId(null)
    }
  }

  const openScorecard = (match: MatchRow) => {
    rememberFixture({
      id: match.id,
      teamA: match.teamA.name,
      teamB: match.teamB.name,
      tournament: match.tournament.name,
      date: formatDate(match.scheduledAt),
      venue: match.venue || "Venue to be confirmed",
    })
  }

  return (
    <div>
      <AdminPageHeader
        title="Matches & Scoring"
        description="Add teams, split them into groups, create fixtures and open the scorecard entry screen."
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void handleDownloadReport()}
          disabled={!selectedTournament || reportBusy}
        >
          {reportBusy ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileDown className="mr-1.5 h-3.5 w-3.5" />
          )}
          Download Report
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() =>
            document
              .getElementById("new-fixture-card")
              ?.scrollIntoView({ behavior: "smooth", block: "center" })
          }
          disabled={!tournamentId}
        >
          <Play className="mr-1.5 h-3.5 w-3.5" />
          Start New Match
        </Button>
        {singleLiveTournament ? (
          <Badge variant="success" className="h-8 gap-1.5 px-3 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            Live: {singleLiveTournament.name}
          </Badge>
        ) : (
          <AdminSelect
            value={tournamentId}
            onChange={(event) => setSelectedTournamentId(event.target.value)}
            className="w-56"
            aria-label="Filter by tournament"
            disabled={tournaments.length === 0}
          >
            {tournaments.length === 0 ? <option value="">No tournaments</option> : null}
            {liveTournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
            {readOnlyTournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name} (Read-only)
              </option>
            ))}
          </AdminSelect>
        )}
        <AdminSelect
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="w-40"
          aria-label="Filter by match status"
        >
          <option value="">All statuses</option>
          {matchStatuses.map((status) => (
            <option key={status} value={status}>
              {matchStatusLabels[status]}
            </option>
          ))}
        </AdminSelect>
      </AdminPageHeader>

      {tournamentsQuery.error ? <AdminAlert>{tournamentsQuery.error}</AdminAlert> : null}
      {formError ? <AdminAlert>{formError}</AdminAlert> : null}
      {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}

      {!tournamentsQuery.loading && tournaments.length === 0 ? (
        <AdminEmpty
          title="No tournaments yet"
          description="Create a tournament first, then add teams and groups here."
        />
      ) : null}

      {tournamentId ? (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <Card id="new-fixture-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardList className="h-4 w-4 text-primary" />
                  Fixtures
                </CardTitle>
              </CardHeader>
              <CardContent>
                {matchesQuery.error ? <AdminAlert>{matchesQuery.error}</AdminAlert> : null}
                {matchesQuery.loading ? (
                  <AdminLoading label="Loading fixtures…" />
                ) : null}

                {!matchesQuery.loading && matches.length === 0 ? (
                  <AdminEmpty
                    title="No fixtures yet"
                    description="Add teams and create groups to generate fixtures, or schedule a match manually."
                  />
                ) : null}

                {matches.length > 0 ? (
                  <Table className="mt-2">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Match</TableHead>
                        <TableHead>Stage</TableHead>
                        <TableHead>When</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Scorecard</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groupMatchesByStage(matches).map((section) => (
                        <Fragment key={section.stage}>
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableCell
                              colSpan={5}
                              className="py-2 text-xs font-bold uppercase tracking-wider text-primary"
                            >
                              {section.label}
                            </TableCell>
                          </TableRow>
                          {section.items.map((match, idx) => {
                            const slotHeading = knockoutSlotHeading(match.stage, match.round)
                            const prevMatch = idx > 0 ? section.items[idx - 1] : null
                            const showRoundSubheader =
                              section.stage === "LEAGUE" &&
                              (match.round ?? 0) > 0 &&
                              match.round !== prevMatch?.round
                            return (
                              <Fragment key={match.id}>
                                {showRoundSubheader ? (
                                  <TableRow className="bg-muted/20 hover:bg-muted/20">
                                    <TableCell
                                      colSpan={5}
                                      className="py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                                    >
                                      Round {match.round}
                                    </TableCell>
                                  </TableRow>
                                ) : null}
                              <TableRow>
                                <TableCell>
                                  {slotHeading ? (
                                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                                      {slotHeading}
                                    </div>
                                  ) : null}
                                  <div className="flex items-center gap-2 font-medium">
                                    {match.matchNumber ? (
                                      <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                                        {match.matchNumber}
                                      </Badge>
                                    ) : null}
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: match.teamA.colorHex }}
                                    />
                                    <span className="truncate">
                                      {match.teamA.name} vs {match.teamB.name}
                                    </span>
                                  </div>
                                  {match.venue ? (
                                    <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                                      <MapPin className="h-3 w-3" />
                                      {match.venue}
                                    </div>
                                  ) : null}
                                </TableCell>
                                <TableCell className="text-xs">
                                  <div className="font-medium">
                                    {knockoutSlotHeading(match.stage, match.round) ??
                                      matchStageLabels[match.stage]}
                                  </div>
                                  {match.group ? (
                                    <div className="text-muted-foreground">{match.group.name}</div>
                                  ) : null}
                                  {match.round &&
                                  !knockoutSlotHeading(match.stage, match.round) ? (
                                    <div className="text-muted-foreground">
                                      Round {match.round}
                                    </div>
                                  ) : null}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {formatDate(match.scheduledAt, true)}
                                </TableCell>
                                <TableCell>
                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <Badge variant={statusVariant(match.status)}>
                                        {matchStatusLabels[match.status]}
                                      </Badge>
                                      {match.status === "SCHEDULED" && match.resultNote === "On Hold" ? (
                                        <Badge variant="warning">On Hold</Badge>
                                      ) : null}
                                    </div>
                                    <MatchStatusControl
                                      match={match}
                                      onUpdated={refreshAll}
                                      onStartScorecard={(target) => {
                                        openScorecard(target)
                                        navigate(`/admin/matches/${target.id}/score`)
                                      }}
                                      setError={setFormError}
                                    />
                                  </div>
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex justify-end gap-1">
                                    {match.status === "SCHEDULED" ? (
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => setEditingTeamsMatch(match)}
                                        aria-label={`Edit teams for ${match.teamA.name} versus ${match.teamB.name}`}
                                        title="Edit teams"
                                      >
                                        <Pencil className="h-4 w-4" />
                                      </Button>
                                    ) : null}
                                    <Button size="sm" variant="outline" asChild>
                                      <Link
                                        to={`/admin/matches/${match.id}/score`}
                                        onClick={() => openScorecard(match)}
                                      >
                                        Enter
                                      </Link>
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => void deleteMatch(match)}
                                      disabled={deletingId === match.id}
                                      aria-label={`Delete ${match.teamA.name} versus ${match.teamB.name}`}
                                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    >
                                      {deletingId === match.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                              </Fragment>
                            )
                          })}
                        </Fragment>
                      ))}
                    </TableBody>
                  </Table>
                ) : null}

                <p className="mt-4 rounded-lg bg-secondary/40 p-3 text-xs text-muted-foreground">
                  Scorecard drafts save automatically. Match status, groups and
                  fixtures are kept up to date here.
                </p>
              </CardContent>
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">Fixture Mode</div>
                <p className="text-xs text-muted-foreground">
                  {effectiveFixtureMode === "CUSTOM"
                    ? "My Own Fixture is ON (3-round manual groups)."
                    : "Knockout Stage is ON (standard groups & knockout bracket)."}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className={`text-xs font-semibold ${
                    effectiveFixtureMode === "KNOCKOUT"
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  Knockout Stage
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={effectiveFixtureMode === "CUSTOM"}
                  aria-label="Toggle between Knockout Stage and My Own Fixture"
                  onClick={() =>
                    void handleSwitchFixtureMode(
                      effectiveFixtureMode === "CUSTOM" ? "KNOCKOUT" : "CUSTOM",
                    )
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    effectiveFixtureMode === "CUSTOM"
                      ? "bg-primary"
                      : "bg-secondary"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow-sm transition-transform ${
                      effectiveFixtureMode === "CUSTOM"
                        ? "translate-x-5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
                <span
                  className={`text-xs font-semibold ${
                    effectiveFixtureMode === "CUSTOM"
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  My Own Fixture
                </span>
              </div>
            </div>

            {effectiveFixtureMode === "CUSTOM" ? (
              <MyOwnFixturePanel
                mode="admin"
                state={customFixtureQuery.data ?? null}
                loading={customFixtureQuery.loading}
                error={customFixtureQuery.error}
                onReload={customFixtureQuery.reload}
                onChanged={refreshAll}
              />
            ) : (
              <>
            <Card id="new-fixture-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FolderPlus className="h-4 w-4 text-primary" />
                  Groups
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {groupsQuery.error ? <AdminAlert>{groupsQuery.error}</AdminAlert> : null}

                <form className="space-y-3" onSubmit={handleGenerateGroups} noValidate>
                  <p className="rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                    {teams.length} team{teams.length === 1 ? "" : "s"} ·{" "}
                    {groups.length} group{groups.length === 1 ? "" : "s"} ·{" "}
                    {groupMatchCount} group fixture
                    {groupMatchCount === 1 ? "" : "s"}
                  </p>

                  <AdminField
                    label="Number of groups"
                    htmlFor="group-count"
                    hint={
                      teams.length < 2
                        ? "Add at least two teams first"
                        : `Up to ${maxGroups} group${maxGroups === 1 ? "" : "s"} for ${teams.length} teams`
                    }
                  >
                    <Input
                      id="group-count"
                      type="number"
                      min={1}
                      max={maxGroups}
                      value={groupCount}
                      onChange={(event) => setGroupCount(event.target.value)}
                    />
                  </AdminField>

                  <label
                    htmlFor="group-auto-shuffle"
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-3"
                  >
                    <input
                      id="group-auto-shuffle"
                      type="checkbox"
                      checked={shuffleGroups}
                      onChange={(event) => setShuffleGroups(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-input accent-[var(--primary)]"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        <Shuffle className="h-3.5 w-3.5 text-primary" />
                        Auto-shuffle teams into groups
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Randomly shuffles teams before splitting them evenly across groups.
                      </span>
                    </span>
                  </label>

                  <label
                    htmlFor="group-auto-fixtures"
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-3"
                  >
                    <input
                      id="group-auto-fixtures"
                      type="checkbox"
                      checked={autoFixtures}
                      onChange={(event) => setAutoFixtures(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-input accent-[var(--primary)]"
                    />
                    <span>
                      <span className="block text-sm font-medium">
                        Auto-create round-robin fixtures
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Every team plays every other team in its group once.
                      </span>
                    </span>
                  </label>

                  {showGroupSchedule ? (
                    <div className="space-y-3 rounded-lg border border-border/60 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Fixture schedule
                      </p>
                      <AdminField label="First match" htmlFor="group-start">
                        <DatePicker
                          id="group-start"
                          type="datetime-local"
                          value={groupStartAt}
                          onChange={(event) => setGroupStartAt(event.target.value)}
                        />
                      </AdminField>
                      <div className="grid grid-cols-2 gap-2">
                        <AdminField
                          label="Gap"
                          htmlFor="group-gap"
                          hint="Minutes"
                        >
                          <Input
                            id="group-gap"
                            type="number"
                            min={15}
                            max={10080}
                            value={intervalMinutes}
                            onChange={(event) => setIntervalMinutes(event.target.value)}
                          />
                        </AdminField>
                        <AdminField label="Venue" htmlFor="group-venue" hint="Optional">
                          <Input
                            id="group-venue"
                            value={groupVenue}
                            onChange={(event) => setGroupVenue(event.target.value)}
                            maxLength={160}
                          />
                        </AdminField>
                      </div>
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={groupBusy || groupMatchCount > 0 || teams.length < 2}
                  >
                    {groupBusy ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <FolderPlus className="mr-2 h-4 w-4" />
                    )}
                    Create / regenerate groups
                  </Button>

                  {groupMatchCount > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Delete the group fixtures first to regenerate the split.
                    </p>
                  ) : null}
                </form>

                {groups.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Current groups
                    </p>
                    {groups.map((group) => (
                      <GroupCard
                        key={group.id}
                        group={group}
                        allGroups={groups}
                        tournamentId={tournamentId}
                        onChanged={() => {
                          refreshAll()
                        }}
                        onDelete={() => void handleDeleteGroup(group)}
                        setError={setFormError}
                        setNotice={setNotice}
                      />
                    ))}

                    {groupMatchCount === 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => void handleGenerateFixtures()}
                        disabled={groupBusy}
                      >
                        {groupBusy ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <CalendarPlus className="mr-2 h-4 w-4" />
                        )}
                        Auto-create group fixtures
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                    No groups yet. Choose how many groups and create them.
                  </p>
                )}
              </CardContent>
            </Card>

            <KnockoutCard
              tournamentId={tournamentId}
              knockoutTeams={knockoutSize}
              groups={groups}
              teams={teams}
              matches={matches}
              customPairs={customKnockoutPairs}
              onCustomPairsChange={setCustomKnockoutPairs}
              knockout={knockoutQuery.data}
              loading={knockoutQuery.loading}
              error={knockoutQuery.error}
              onChanged={refreshAll}
              setError={setFormError}
              setNotice={setNotice}
            />
              </>
            )}

            {tournamentId ? (
              <SuperOverCard
                tournamentId={tournamentId}
                teams={teams}
                defaultVenue={groupVenue || ""}
                onCreated={refreshAll}
              />
            ) : null}
          </div>

          <div className="space-y-6">
            <Card id="new-fixture-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Plus className="h-4 w-4 text-primary" />
                  Add team
                </CardTitle>
              </CardHeader>
              <CardContent>
                {teamsQuery.error ? <AdminAlert>{teamsQuery.error}</AdminAlert> : null}
                <form className="space-y-3" onSubmit={handleAddTeam} noValidate>
                  <p className="rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                    {teams.length} team{teams.length === 1 ? "" : "s"} in this
                    tournament. Teams are created without players; open Teams to fill
                    the squads.
                  </p>

                  <AdminField label="Team name" htmlFor="quick-team-name">
                    <Input
                      id="quick-team-name"
                      value={teamForm.name}
                      onChange={(event) =>
                        setTeamForm((prev) => ({ ...prev, name: event.target.value }))
                      }
                      placeholder="Warriors CC"
                      maxLength={60}
                    />
                  </AdminField>

                  <div className="grid grid-cols-[1fr_auto] gap-3">
                    <AdminField
                      label="Short name"
                      htmlFor="quick-team-short"
                      hint="Up to 6 characters"
                    >
                      <Input
                        id="quick-team-short"
                        value={teamForm.shortName}
                        onChange={(event) =>
                          setTeamForm((prev) => ({
                            ...prev,
                            shortName: event.target.value,
                          }))
                        }
                        placeholder="WAR"
                        maxLength={6}
                      />
                    </AdminField>
                    <AdminField label="Colour" htmlFor="quick-team-color">
                      <input
                        id="quick-team-color"
                        type="color"
                        value={teamForm.colorHex}
                        onChange={(event) =>
                          setTeamForm((prev) => ({
                            ...prev,
                            colorHex: event.target.value,
                          }))
                        }
                        className="h-10 w-14 cursor-pointer rounded-lg border border-input bg-background p-1"
                      />
                    </AdminField>
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={teamSubmitting || !tournamentId}
                  >
                    {teamSubmitting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    Add team
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card id="new-fixture-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarPlus className="h-4 w-4 text-primary" />
                  New fixture
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={handleSubmit} noValidate>
                  {selectedTournament ? (
                    <p className="rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                      {selectedTournament.name} · {selectedTournament.oversPerInnings} overs ·{" "}
                      {selectedTournament.playersPerSide} a side
                    </p>
                  ) : null}

                  <div className="grid grid-cols-2 gap-3">
                    <AdminField label="Stage" htmlFor="m-stage">
                      <AdminSelect
                        id="m-stage"
                        value={form.stage}
                        onChange={(event) =>
                          set("stage", event.target.value as MatchStage)
                        }
                      >
                        {matchStages.map((stage) => (
                          <option key={stage} value={stage}>
                            {matchStageLabels[stage]}
                          </option>
                        ))}
                      </AdminSelect>
                    </AdminField>
                    <AdminField label="Round" htmlFor="m-round" hint="Optional">
                      <Input
                        id="m-round"
                        type="number"
                        min={1}
                        max={100}
                        value={form.round}
                        onChange={(event) => set("round", event.target.value)}
                      />
                    </AdminField>
                  </div>

                  <AdminField label="Team A" htmlFor="m-team-a">
                    <AdminSelect
                      id="m-team-a"
                      value={form.teamAId}
                      onChange={(event) => set("teamAId", event.target.value)}
                      disabled={teams.length < 2}
                    >
                      <option value="">
                        {teams.length < 2 ? "Need at least two teams" : "Select team…"}
                      </option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminField>

                  <AdminField label="Team B" htmlFor="m-team-b">
                    <AdminSelect
                      id="m-team-b"
                      value={form.teamBId}
                      onChange={(event) => set("teamBId", event.target.value)}
                      disabled={teams.length < 2}
                    >
                      <option value="">
                        {teams.length < 2 ? "Need at least two teams" : "Select team…"}
                      </option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminField>

                  <AdminField label="Scheduled at" htmlFor="m-when">
                    <DatePicker
                      id="m-when"
                      type="datetime-local"
                      value={form.scheduledAt}
                      onChange={(event) => set("scheduledAt", event.target.value)}
                    />
                  </AdminField>

                  <AdminField label="Venue" htmlFor="m-venue" hint="Optional">
                    <Input
                      id="m-venue"
                      value={form.venue}
                      onChange={(event) => set("venue", event.target.value)}
                      maxLength={160}
                    />
                  </AdminField>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="submit"
                      variant="outline"
                      className="w-full"
                      disabled={submitting || teams.length < 2}
                    >
                      {submitting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CalendarPlus className="mr-2 h-4 w-4" />
                      )}
                      Schedule
                    </Button>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={submitting || teams.length < 2}
                      onClick={() => void createMatch(true)}
                    >
                      {submitting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="mr-2 h-4 w-4" />
                      )}
                      Start New Match
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteDialog
        open={Boolean(confirmDeleteGroup)}
        title="Delete group?"
        description={
          confirmDeleteGroup
            ? `Delete ${confirmDeleteGroup.name}? Its teams stay in the tournament, but the group split is removed.`
            : ""
        }
        busy={groupBusy}
        onCancel={() => setConfirmDeleteGroup(null)}
        onConfirm={() => void performDeleteGroup()}
      />
      <ConfirmDeleteDialog
        open={Boolean(confirmDeleteMatch)}
        title="Delete match?"
        description={
          confirmDeleteMatch
            ? `Delete ${confirmDeleteMatch.teamA.name} vs ${confirmDeleteMatch.teamB.name}? Matches with a scorecard cannot be deleted.`
            : ""
        }
        busy={Boolean(deletingId)}
        onCancel={() => setConfirmDeleteMatch(null)}
        onConfirm={() => void performDeleteMatch()}
      />

      <EditMatchTeamsModal
        open={Boolean(editingTeamsMatch)}
        matchId={editingTeamsMatch?.id ?? null}
        matchLabel={
          editingTeamsMatch
            ? `${editingTeamsMatch.matchNumber ?? ""} · ${editingTeamsMatch.teamA.name} vs ${editingTeamsMatch.teamB.name}`
            : ""
        }
        initialTeamAId={editingTeamsMatch?.teamA.id ?? ""}
        initialTeamBId={editingTeamsMatch?.teamB.id ?? ""}
        teams={teams}
        onClose={() => setEditingTeamsMatch(null)}
        onSaved={refreshAll}
      />
    </div>
  )
}
