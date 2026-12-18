import { useMemo, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, Eye, Loader2, Pencil, Plus, Radio, Trophy, Users } from "lucide-react"
import { tournamentStatusTransitions } from "@stepup/shared"
import type { TournamentStatus } from "@stepup/shared"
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
  AdminTextarea,
} from "@/components/admin/AdminUI"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { DatePicker } from "@/components/admin/DatePicker"
import { apiFetch } from "@/lib/api"
import {
  errorMessage,
  formatDate,
  toDateInput,
  useAdminQuery,
} from "@/lib/adminApi"
import {
  knockoutTeamLabel,
  statusVariant,
  tournamentStatusLabels,
} from "@/lib/adminLabels"
import {
  getTournamentAccessMode,
  setTournamentAccessMode,
  type TournamentAccessMode,
} from "@/lib/tournamentMode"

interface TournamentRow {
  id: string
  name: string
  slug: string
  status: TournamentStatus
  startDate: string
  endDate: string | null
  venue: string
  oversPerInnings: number
  playersPerSide: number
  maxSquadSize: number
  maxTeams?: number | null
  pointsForWin: number
  pointsForTie: number
  pointsForNoResult: number
  knockoutTeams: number
  notes: string | null
  statusReason: string | null
  _count: { teams: number; matches: number; registrations: number }
}

interface TournamentsResponse {
  items: TournamentRow[]
  total: number
}

interface TournamentForm {
  name: string
  venue: string
  startDate: string
  endDate: string
  oversPerInnings: string
  playersPerSide: string
  maxSquadSize: string
  maxTeams: string
  pointsForWin: string
  pointsForTie: string
  pointsForNoResult: string
  status: "REGISTRATION_OPEN" | "DRAFT"
  notes: string
}

function emptyForm(): TournamentForm {
  return {
    name: "",
    venue: "",
    startDate: toDateInput(new Date().toISOString()),
    endDate: "",
    oversPerInnings: "20",
    playersPerSide: "11",
    maxSquadSize: "15",
    maxTeams: "",
    pointsForWin: "2",
    pointsForTie: "1",
    pointsForNoResult: "0",
    status: "REGISTRATION_OPEN",
    notes: "",
  }
}

function tournamentToForm(tournament: TournamentRow): TournamentForm {
  return {
    name: tournament.name,
    venue: tournament.venue,
    startDate: toDateInput(tournament.startDate),
    endDate: tournament.endDate ? toDateInput(tournament.endDate) : "",
    oversPerInnings: String(tournament.oversPerInnings),
    playersPerSide: String(tournament.playersPerSide),
    maxSquadSize: String(tournament.maxSquadSize),
    maxTeams: tournament.maxTeams ? String(tournament.maxTeams) : "",
    pointsForWin: String(tournament.pointsForWin),
    pointsForTie: String(tournament.pointsForTie),
    pointsForNoResult: String(tournament.pointsForNoResult),
    status: tournament.status === "DRAFT" ? "DRAFT" : "REGISTRATION_OPEN",
    notes: tournament.notes ?? "",
  }
}

function buildTournamentPayload(form: TournamentForm) {
  return {
    name: form.name.trim(),
    venue: form.venue.trim(),
    startDate: new Date(`${form.startDate}T00:00:00`).toISOString(),
    endDate: form.endDate
      ? new Date(`${form.endDate}T23:59:59`).toISOString()
      : null,
    oversPerInnings: Number(form.oversPerInnings),
    playersPerSide: Number(form.playersPerSide),
    maxSquadSize: Number(form.maxSquadSize),
    maxTeams: form.maxTeams.trim() ? Number(form.maxTeams) : null,
    pointsForWin: Number(form.pointsForWin),
    pointsForTie: Number(form.pointsForTie),
    pointsForNoResult: Number(form.pointsForNoResult),
    notes: form.notes.trim() || undefined,
  }
}

function TournamentPreferenceFields({
  form,
  onChange,
  idPrefix,
}: {
  form: TournamentForm
  onChange: <K extends keyof TournamentForm>(key: K, value: TournamentForm[K]) => void
  idPrefix: string
}) {
  return (
    <>
      <AdminField label="Name" htmlFor={`${idPrefix}-name`}>
        <Input
          id={`${idPrefix}-name`}
          value={form.name}
          onChange={(event) => onChange("name", event.target.value)}
          placeholder="Summer League 2026"
          maxLength={120}
          required
        />
      </AdminField>

      <AdminField label="Venue" htmlFor={`${idPrefix}-venue`}>
        <Input
          id={`${idPrefix}-venue`}
          value={form.venue}
          onChange={(event) => onChange("venue", event.target.value)}
          placeholder="Unity Ground A"
          maxLength={160}
          required
        />
      </AdminField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <AdminField label="Start date" htmlFor={`${idPrefix}-start`}>
          <DatePicker
            id={`${idPrefix}-start`}
            value={form.startDate}
            onChange={(event) => onChange("startDate", event.target.value)}
            required
          />
        </AdminField>
        <AdminField label="End date" htmlFor={`${idPrefix}-end`} hint="Optional">
          <DatePicker
            id={`${idPrefix}-end`}
            value={form.endDate}
            onChange={(event) => onChange("endDate", event.target.value)}
          />
        </AdminField>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminField label="Teams" htmlFor={`${idPrefix}-max-teams`}>
          <Input
            id={`${idPrefix}-max-teams`}
            type="number"
            min={2}
            max={64}
            placeholder="e.g. 8"
            value={form.maxTeams}
            onChange={(event) => onChange("maxTeams", event.target.value)}
          />
        </AdminField>
        <AdminField label="Overs" htmlFor={`${idPrefix}-overs`}>
          <Input
            id={`${idPrefix}-overs`}
            type="number"
            min={1}
            max={90}
            value={form.oversPerInnings}
            onChange={(event) => onChange("oversPerInnings", event.target.value)}
          />
        </AdminField>
        <AdminField label="XI" htmlFor={`${idPrefix}-players`}>
          <Input
            id={`${idPrefix}-players`}
            type="number"
            min={2}
            max={15}
            value={form.playersPerSide}
            onChange={(event) => onChange("playersPerSide", event.target.value)}
          />
        </AdminField>
        <AdminField label="Squad" htmlFor={`${idPrefix}-squad`}>
          <Input
            id={`${idPrefix}-squad`}
            type="number"
            min={2}
            max={30}
            value={form.maxSquadSize}
            onChange={(event) => onChange("maxSquadSize", event.target.value)}
          />
        </AdminField>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <AdminField label="Win" htmlFor={`${idPrefix}-win`}>
          <Input
            id={`${idPrefix}-win`}
            type="number"
            min={0}
            max={10}
            value={form.pointsForWin}
            onChange={(event) => onChange("pointsForWin", event.target.value)}
          />
        </AdminField>
        <AdminField label="Tie" htmlFor={`${idPrefix}-tie`}>
          <Input
            id={`${idPrefix}-tie`}
            type="number"
            min={0}
            max={10}
            value={form.pointsForTie}
            onChange={(event) => onChange("pointsForTie", event.target.value)}
          />
        </AdminField>
        <AdminField label="No result" htmlFor={`${idPrefix}-nr`}>
          <Input
            id={`${idPrefix}-nr`}
            type="number"
            min={0}
            max={10}
            value={form.pointsForNoResult}
            onChange={(event) => onChange("pointsForNoResult", event.target.value)}
          />
        </AdminField>
      </div>

      <AdminField label="Notes" htmlFor={`${idPrefix}-notes`} hint="Optional, max 4000 chars">
        <AdminTextarea
          id={`${idPrefix}-notes`}
          value={form.notes}
          onChange={(event) => onChange("notes", event.target.value)}
          maxLength={4000}
          rows={3}
        />
      </AdminField>
    </>
  )
}

function StatusControl({
  tournament,
  onUpdated,
}: {
  tournament: TournamentRow
  onUpdated: () => void
}) {
  const options = tournamentStatusTransitions[tournament.status] ?? []
  const [next, setNext] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (options.length === 0) {
    return <span className="text-xs text-muted-foreground">Final state</span>
  }

  const needsReason = next === "POSTPONED" || next === "CANCELLED"

  const submit = async (targetStatus = next) => {
    if (!targetStatus) return
    setBusy(true)
    setError(null)
    try {
      await apiFetch(`/admin/tournaments/${tournament.id}/status`, {
        method: "PATCH",
        body: {
          status: targetStatus,
          reason:
            targetStatus === "POSTPONED" || targetStatus === "CANCELLED"
              ? reason.trim()
              : undefined,
        },
      })
      setNext("")
      setReason("")
      onUpdated()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {tournament.status === "REGISTRATION_OPEN" ? (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => submit("TEAMS_PENDING")}
            disabled={busy}
          >
            {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
            Close Registration
          </Button>
        ) : null}
        {options.includes("COMPLETED") ? (
          <Button
            size="sm"
            onClick={() => submit("COMPLETED")}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
            )}
            Finish Tournament
          </Button>
        ) : null}
        <AdminSelect
          value={next}
          onChange={(event) => setNext(event.target.value)}
          className="h-9 w-40"
          aria-label={`Change status for ${tournament.name}`}
        >
          <option value="">Change status…</option>
          {options.map((status) => (
            <option key={status} value={status}>
              {tournamentStatusLabels[status]}
            </option>
          ))}
        </AdminSelect>
        <Button size="sm" variant="outline" onClick={() => submit()} disabled={!next || busy}>
          {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
          Apply
        </Button>
      </div>
      {needsReason ? (
        <Input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Reason (required)"
          className="h-9"
        />
      ) : null}
      {error ? <AdminAlert>{error}</AdminAlert> : null}
    </div>
  )
}

export function AdminTournamentsPage() {
  const [statusFilter, setStatusFilter] = useState("")
  const [form, setForm] = useState<TournamentForm>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [, setModeTick] = useState(0)
  const [editingTournament, setEditingTournament] = useState<TournamentRow | null>(null)
  const [editForm, setEditForm] = useState<TournamentForm>(emptyForm)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  const changeAccessMode = (tournamentId: string, mode: TournamentAccessMode) => {
    setTournamentAccessMode(tournamentId, mode)
    setModeTick((t) => t + 1)
    setNotice(
      mode === "LIVE"
        ? "Tournament set to Live. If it is the only Live tournament, admin pages select it automatically."
        : "Tournament set to Read-only.",
    )
  }

  const path = useMemo(
    () =>
      `/admin/tournaments?pageSize=100${
        statusFilter ? `&status=${statusFilter}` : ""
      }`,
    [statusFilter],
  )
  const { data, error, loading, reload } = useAdminQuery<TournamentsResponse>(path)

  const set = <K extends keyof TournamentForm>(key: K, value: TournamentForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const setEdit = <K extends keyof TournamentForm>(key: K, value: TournamentForm[K]) =>
    setEditForm((prev) => ({ ...prev, [key]: value }))

  const openEditModal = (tournament: TournamentRow) => {
    setEditError(null)
    setEditForm(tournamentToForm(tournament))
    setEditingTournament(tournament)
  }

  const handleEditSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingTournament) return
    setEditError(null)

    if (!editForm.name.trim() || !editForm.venue.trim() || !editForm.startDate) {
      setEditError("Name, venue and start date are required.")
      return
    }

    setEditSaving(true)
    try {
      await apiFetch(`/admin/tournaments/${editingTournament.id}`, {
        method: "PATCH",
        body: buildTournamentPayload(editForm),
      })
      setNotice(`Updated preferences for ${editForm.name.trim()}.`)
      setEditingTournament(null)
      reload()
    } catch (caught) {
      setEditError(errorMessage(caught))
    } finally {
      setEditSaving(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!form.name.trim() || !form.venue.trim() || !form.startDate) {
      setFormError("Name, venue and start date are required.")
      return
    }

    setSubmitting(true)
    try {
      await apiFetch("/admin/tournaments", {
        method: "POST",
        body: {
          ...buildTournamentPayload(form),
          status: form.status,
        },
      })
      setForm(emptyForm())
      setNotice("Tournament created.")
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  const tournaments = data?.items ?? []
  const [confirmDelete, setConfirmDelete] = useState<TournamentRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const deleteTournament = (tournament: TournamentRow) => {
    setConfirmDelete(tournament)
  }

  const performDeleteTournament = async () => {
    if (!confirmDelete) return
    setDeleting(true)
    try {
      await apiFetch(`/admin/tournaments/${confirmDelete.id}`, { method: "DELETE" })
      setConfirmDelete(null)
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Tournaments"
        description="Create tournaments and update their status as they progress."
      >
        <AdminSelect
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="w-44"
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {(Object.keys(tournamentStatusLabels) as TournamentStatus[]).map((status) => (
            <option key={status} value={status}>
              {tournamentStatusLabels[status]}
            </option>
          ))}
        </AdminSelect>
      </AdminPageHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          {error ? <AdminAlert>{error}</AdminAlert> : null}
          {loading ? <AdminLoading label="Loading tournaments…" /> : null}

          {!loading && tournaments.length === 0 ? (
            <AdminEmpty
              title="No tournaments yet"
              description="Use the form on the right to create the first tournament."
            />
          ) : null}

          {tournaments.map((tournament) => (
            <Card key={tournament.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="truncate text-lg">
                        {tournament.name}
                      </CardTitle>
                      <Badge variant={statusVariant(tournament.status)}>
                        {tournamentStatusLabels[tournament.status]}
                      </Badge>
                      {getTournamentAccessMode(tournament) === "LIVE" ? (
                        <Badge variant="success" className="gap-1">
                          <Radio className="h-3 w-3" />
                          Live
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-muted-foreground">
                          <Eye className="h-3 w-3" />
                          Read-only
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {tournament.venue} · {formatDate(tournament.startDate)}
                      {tournament.endDate
                        ? ` – ${formatDate(tournament.endDate)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-4 text-center text-xs text-muted-foreground">
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {tournament._count.teams}
                        {tournament.maxTeams ? ` / ${tournament.maxTeams}` : ""}
                      </div>
                      Teams
                    </div>
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {tournament._count.matches}
                      </div>
                      Matches
                    </div>
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {tournament._count.registrations}
                      </div>
                      Registered
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>{tournament.oversPerInnings} overs</span>
                  <span>{tournament.playersPerSide} players a side</span>
                  <span>Squad max {tournament.maxSquadSize}</span>
                  <span>
                    Points {`W${tournament.pointsForWin} / T${tournament.pointsForTie} / NR${tournament.pointsForNoResult}`}
                  </span>
                  <span>Knockout: {knockoutTeamLabel(tournament.knockoutTeams)}</span>
                </div>
                {tournament.statusReason ? (
                  <p className="text-xs text-warning-foreground/90">
                    Status note: {tournament.statusReason}
                  </p>
                ) : null}
                <StatusControl tournament={tournament} onUpdated={reload} />
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-secondary/20 px-3 py-2">
                  <div className="text-xs text-muted-foreground">
                    Admin mode: when only one tournament is <strong className="text-foreground">Live</strong>, scoring &amp; team pages select it automatically.
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                    <button
                      type="button"
                      onClick={() => changeAccessMode(tournament.id, "LIVE")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        getTournamentAccessMode(tournament) === "LIVE"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Radio className="h-3 w-3" />
                      Live
                    </button>
                    <button
                      type="button"
                      onClick={() => changeAccessMode(tournament.id, "READ_ONLY")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        getTournamentAccessMode(tournament) === "READ_ONLY"
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Read-only
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/admin/teams?tournamentId=${tournament.id}`}>
                      <Users className="mr-1.5 h-3.5 w-3.5" />
                      Manage Teams ({tournament._count.teams})
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(tournament)}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteTournament(tournament)}
                  >
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="h-fit xl:sticky xl:top-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Trophy className="h-4 w-4 text-primary" />
              New tournament
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={handleSubmit} noValidate>
              {formError ? <AdminAlert>{formError}</AdminAlert> : null}
              {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}

              <AdminField label="Name" htmlFor="t-name">
                <Input
                  id="t-name"
                  value={form.name}
                  onChange={(event) => set("name", event.target.value)}
                  placeholder="Summer League 2026"
                  maxLength={120}
                  required
                />
              </AdminField>

              <AdminField label="Venue" htmlFor="t-venue">
                <Input
                  id="t-venue"
                  value={form.venue}
                  onChange={(event) => set("venue", event.target.value)}
                  placeholder="Unity Ground A"
                  maxLength={160}
                  required
                />
              </AdminField>

              <div className="grid grid-cols-2 gap-3">
                <AdminField label="Start date" htmlFor="t-start">
                  <DatePicker
                    id="t-start"
                    value={form.startDate}
                    onChange={(event) => set("startDate", event.target.value)}
                    required
                  />
                </AdminField>
                <AdminField label="End date" htmlFor="t-end" hint="Optional">
                  <DatePicker
                    id="t-end"
                    value={form.endDate}
                    onChange={(event) => set("endDate", event.target.value)}
                  />
                </AdminField>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <AdminField label="Teams" htmlFor="t-max-teams">
                  <Input
                    id="t-max-teams"
                    type="number"
                    min={2}
                    max={64}
                    placeholder="e.g. 8"
                    value={form.maxTeams}
                    onChange={(event) => set("maxTeams", event.target.value)}
                  />
                </AdminField>
                <AdminField label="Overs" htmlFor="t-overs">
                  <Input
                    id="t-overs"
                    type="number"
                    min={1}
                    max={90}
                    value={form.oversPerInnings}
                    onChange={(event) => set("oversPerInnings", event.target.value)}
                  />
                </AdminField>
                <AdminField label="XI" htmlFor="t-players">
                  <Input
                    id="t-players"
                    type="number"
                    min={2}
                    max={15}
                    value={form.playersPerSide}
                    onChange={(event) => set("playersPerSide", event.target.value)}
                  />
                </AdminField>
                <AdminField label="Squad" htmlFor="t-squad">
                  <Input
                    id="t-squad"
                    type="number"
                    min={2}
                    max={30}
                    value={form.maxSquadSize}
                    onChange={(event) => set("maxSquadSize", event.target.value)}
                  />
                </AdminField>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <AdminField label="Win" htmlFor="t-win">
                  <Input
                    id="t-win"
                    type="number"
                    min={0}
                    max={10}
                    value={form.pointsForWin}
                    onChange={(event) => set("pointsForWin", event.target.value)}
                  />
                </AdminField>
                <AdminField label="Tie" htmlFor="t-tie">
                  <Input
                    id="t-tie"
                    type="number"
                    min={0}
                    max={10}
                    value={form.pointsForTie}
                    onChange={(event) => set("pointsForTie", event.target.value)}
                  />
                </AdminField>
                <AdminField label="No result" htmlFor="t-nr">
                  <Input
                    id="t-nr"
                    type="number"
                    min={0}
                    max={10}
                    value={form.pointsForNoResult}
                    onChange={(event) => set("pointsForNoResult", event.target.value)}
                  />
                </AdminField>
              </div>

              <AdminField label="Initial status" htmlFor="t-status">
                <AdminSelect
                  id="t-status"
                  value={form.status}
                  onChange={(event) =>
                    set("status", event.target.value as "REGISTRATION_OPEN" | "DRAFT")
                  }
                >
                  <option value="REGISTRATION_OPEN">Registration open</option>
                  <option value="DRAFT">Draft</option>
                </AdminSelect>
              </AdminField>

              <AdminField label="Notes" htmlFor="t-notes" hint="Optional, max 4000 chars">
                <AdminTextarea
                  id="t-notes"
                  value={form.notes}
                  onChange={(event) => set("notes", event.target.value)}
                  maxLength={4000}
                  rows={3}
                />
              </AdminField>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Create tournament
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <ResponsiveModal
        open={Boolean(editingTournament)}
        onClose={() => setEditingTournament(null)}
        labelledBy="edit-tournament-title"
      >
        <ResponsiveModalHeader
          onClose={() => setEditingTournament(null)}
          closeLabel="Close edit tournament dialog"
        >
          <h2 id="edit-tournament-title" className="text-lg font-bold">
            Edit tournament preferences
          </h2>
          <p className="text-xs text-muted-foreground">
            Changes to overs or players per side update scheduled and live matches automatically.
          </p>
        </ResponsiveModalHeader>

        <form onSubmit={handleEditSubmit} className="flex min-h-0 flex-1 flex-col">
          <ResponsiveModalBody className="space-y-4">
            {editError ? <AdminAlert>{editError}</AdminAlert> : null}
            <TournamentPreferenceFields form={editForm} onChange={setEdit} idPrefix="edit-t" />
          </ResponsiveModalBody>

          <ResponsiveModalFooter>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTournament(null)}
                disabled={editSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editSaving}>
                {editSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save changes
              </Button>
            </div>
          </ResponsiveModalFooter>
        </form>
      </ResponsiveModal>
      <ConfirmDeleteDialog
        open={Boolean(confirmDelete)}
        title="Delete tournament?"
        description={
          confirmDelete
            ? `Delete ${confirmDelete.name}? This cannot be undone. Tournaments with teams, matches or registrations cannot be deleted.`
            : ""
        }
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void performDeleteTournament()}
      />
    </div>
  )
}
