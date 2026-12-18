import { useMemo, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Shield,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import type { PlayingRole } from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import {
  AdminAlert,
  AdminEmpty,
  AdminField,
  AdminLoading,
  AdminPageHeader,
  AdminSelect,
} from "@/components/admin/AdminUI"
import { apiFetch } from "@/lib/api"
import { errorMessage, useAdminQuery } from "@/lib/adminApi"
import { playerName, playingRoleLabels } from "@/lib/adminLabels"
import { partitionTournamentsByMode } from "@/lib/tournamentMode"

interface TournamentOption {
  id: string
  name: string
  status: string
  maxSquadSize: number
}

interface TeamPlayer {
  id: string
  firstName: string
  lastName: string
  displayName: string | null
  playingRole: PlayingRole
  isActive: boolean
}

interface TeamRow {
  id: string
  name: string
  shortName: string | null
  colorHex: string
  logoUrl?: string | null
  tournament: { id: string; name: string; maxSquadSize: number }
  captain: TeamPlayer | null
  viceCaptain: TeamPlayer | null
  memberships: Array<{ id: string; player: TeamPlayer }>
  _count: { matchesAsTeamA: number; matchesAsTeamB: number }
}

interface PlayerRow {
  id: string
  firstName: string
  lastName: string
  displayName: string | null
  isActive: boolean
}

interface TeamsResponse {
  items: TeamRow[]
}

interface PlayersResponse {
  items: PlayerRow[]
}

interface TournamentsResponse {
  items: TournamentOption[]
}

interface TeamApplicationPlayer {
  fullName: string
  displayName?: string | null
  contactNumber?: string | null
  playingRole: PlayingRole
  photoUrl?: string | null
}

interface TeamApplicationRow {
  id: string
  tournamentId: string
  teamName: string
  shortName: string | null
  captainName: string
  captainDisplayName: string | null
  contactNumber: string
  captainRole: PlayingRole
  captainPhotoUrl: string | null
  playerCount: number
  playersJson: TeamApplicationPlayer[] | null
  status: "PENDING" | "APPROVED" | "REJECTED"
  submittedAt: string
  tournament: { id: string; name: string; slug: string }
}

interface TeamApplicationsResponse {
  items: TeamApplicationRow[]
}

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#a855f7", "#14b8a6"]

function TeamCard({
  team,
  players,
  onChanged,
  setError,
  setNotice,
}: {
  team: TeamRow
  players: PlayerRow[]
  onChanged: () => void
  setError: (value: string | null) => void
  setNotice: (value: string | null) => void
}) {
  const [playerToAdd, setPlayerToAdd] = useState("")
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(team.name)
  const [editShortName, setEditShortName] = useState(team.shortName ?? "")
  const [editColorHex, setEditColorHex] = useState(team.colorHex)
  const [busy, setBusy] = useState(false)
  const [confirmRemovePlayer, setConfirmRemovePlayer] = useState<TeamPlayer | null>(null)
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false)

  const memberIds = new Set(team.memberships.map((membership) => membership.player.id))
  const available = players.filter(
    (player) => player.isActive && !memberIds.has(player.id),
  )

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      if (success) setNotice(success)
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const addMember = async () => {
    if (!playerToAdd) return
    const player = players.find((item) => item.id === playerToAdd)
    await run(
      () =>
        apiFetch(`/admin/teams/${team.id}/members`, {
          method: "POST",
          body: { playerId: playerToAdd },
        }),
      player ? `${playerName(player)} added to ${team.name}.` : "Player added.",
    )
    setPlayerToAdd("")
  }

  const removeMember = (player: TeamPlayer) => {
    setConfirmRemovePlayer(player)
  }

  const performRemoveMember = () => {
    if (!confirmRemovePlayer) return
    const target = confirmRemovePlayer
    setConfirmRemovePlayer(null)
    void run(
      () =>
        apiFetch(`/admin/teams/${team.id}/members/${target.id}`, {
          method: "DELETE",
        }),
      `${playerName(target)} removed from ${team.name}.`,
    )
  }

  const assign = (
    field: "captainPlayerId" | "viceCaptainPlayerId",
    playerId: string,
  ) => {
    void run(
      () =>
        apiFetch(`/admin/teams/${team.id}`, {
          method: "PATCH",
          body: { [field]: playerId || null },
        }),
      "Squad leaders updated.",
    )
  }

  const saveTeamDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = editName.trim()
    if (!trimmedName) {
      setError("Team name is required.")
      return
    }
    const trimmedShort = editShortName.trim().toUpperCase()
    void run(async () => {
      await apiFetch(`/admin/teams/${team.id}`, {
        method: "PATCH",
        body: {
          name: trimmedName,
          shortName: trimmedShort || null,
          colorHex: editColorHex,
        },
      })
      setEditing(false)
    }, `${trimmedName} updated.`)
  }

  const deleteTeam = () => {
    setConfirmDeleteTeam(true)
  }

  const performDeleteTeam = () => {
    setConfirmDeleteTeam(false)
    void run(
      () => apiFetch(`/admin/teams/${team.id}`, { method: "DELETE" }),
      `${team.name} deleted.`,
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: team.colorHex }}
              aria-hidden="true"
            >
              {team.logoUrl ? (
                <img src={team.logoUrl} alt={`${team.name} logo`} className="h-full w-full object-cover" />
              ) : (
                team.shortName || team.name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-lg">
                {team.name}
                {team.shortName ? (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {team.shortName}
                  </span>
                ) : null}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {team.memberships.length}/{team.tournament.maxSquadSize} players ·{" "}
                {team._count.matchesAsTeamA + team._count.matchesAsTeamB} matches
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                setEditName(team.name)
                setEditShortName(team.shortName ?? "")
                setEditColorHex(team.colorHex)
                setEditing((prev) => !prev)
              }}
              disabled={busy}
              aria-label={`Edit ${team.name}`}
              className="text-muted-foreground hover:text-foreground"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={deleteTeam}
              disabled={busy}
              aria-label={`Delete ${team.name}`}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {editing ? (
          <form
            onSubmit={saveTeamDetails}
            className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <AdminField label="Team name" htmlFor={`edit-name-${team.id}`} className="sm:col-span-2">
                <Input
                  id={`edit-name-${team.id}`}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={60}
                  required
                />
              </AdminField>
              <AdminField label="Short code" htmlFor={`edit-short-${team.id}`}>
                <Input
                  id={`edit-short-${team.id}`}
                  value={editShortName}
                  onChange={(e) => setEditShortName(e.target.value.toUpperCase())}
                  maxLength={6}
                  placeholder="UST"
                />
              </AdminField>
            </div>
            <AdminField label="Team colour" htmlFor={`edit-color-${team.id}`}>
              <div className="flex items-center gap-2">
                <input
                  id={`edit-color-${team.id}`}
                  type="color"
                  value={editColorHex}
                  onChange={(e) => setEditColorHex(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-input bg-background p-1"
                />
                <Input
                  value={editColorHex}
                  onChange={(e) => setEditColorHex(e.target.value)}
                  pattern="^#[0-9a-fA-F]{6}$"
                  maxLength={7}
                  className="h-9 flex-1 font-mono text-xs"
                />
              </div>
            </AdminField>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={busy || !editName.trim()}>
                {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                Save
              </Button>
            </div>
          </form>
        ) : null}
        <AdminField label="Team picture" htmlFor={`logo-${team.id}`}>
          <PlayerPhotoUpload
            value={team.logoUrl || undefined}
            name={team.name}
            scope="admin"
            onChange={async (url) => {
              setError(null)
              setBusy(true)
              try {
                await apiFetch(`/admin/teams/${team.id}`, {
                  method: "PATCH",
                  body: { logoUrl: url ?? null },
                })
                onChanged()
              } catch (caught) {
                setError(errorMessage(caught))
              } finally {
                setBusy(false)
              }
            }}
          />
        </AdminField>
        <div className="grid grid-cols-2 gap-2">
          <AdminField label="Captain" htmlFor={`captain-${team.id}`}>
            <AdminSelect
              id={`captain-${team.id}`}
              value={team.captain?.id ?? ""}
              onChange={(event) => assign("captainPlayerId", event.target.value)}
              disabled={busy}
              className="h-9"
            >
              <option value="">Not set</option>
              {team.memberships.map(({ player }) => (
                <option key={player.id} value={player.id}>
                  {playerName(player)}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          <AdminField label="Vice-captain" htmlFor={`vice-${team.id}`}>
            <AdminSelect
              id={`vice-${team.id}`}
              value={team.viceCaptain?.id ?? ""}
              onChange={(event) => assign("viceCaptainPlayerId", event.target.value)}
              disabled={busy}
              className="h-9"
            >
              <option value="">Not set</option>
              {team.memberships.map(({ player }) => (
                <option key={player.id} value={player.id}>
                  {playerName(player)}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
        </div>

        <div className="space-y-1.5">
          {team.memberships.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
              No players in this squad yet.
            </p>
          ) : (
            team.memberships.map(({ player }) => (
              <div
                key={player.id}
                className="flex items-center gap-2 rounded-lg border border-border/60 px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">
                      {playerName(player)}
                    </span>
                    {team.captain?.id === player.id ? (
                      <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                        C
                      </Badge>
                    ) : null}
                    {team.viceCaptain?.id === player.id ? (
                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                        VC
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {playingRoleLabels[player.playingRole]}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeMember(player)}
                  disabled={busy}
                  className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  title={`Remove ${playerName(player)}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-end gap-2">
          <AdminField label="Add player" className="flex-1" htmlFor={`add-${team.id}`}>
            <AdminSelect
              id={`add-${team.id}`}
              value={playerToAdd}
              onChange={(event) => setPlayerToAdd(event.target.value)}
              disabled={busy || available.length === 0}
              className="h-9"
            >
              <option value="">
                {available.length === 0 ? "No eligible players" : "Select player…"}
              </option>
              {available.map((player) => (
                <option key={player.id} value={player.id}>
                  {playerName(player)}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          <Button
            size="sm"
            variant="outline"
            className="h-9"
            onClick={addMember}
            disabled={!playerToAdd || busy}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </CardContent>
      <ConfirmDeleteDialog
        open={Boolean(confirmRemovePlayer)}
        title="Remove player from team?"
        description={
          confirmRemovePlayer
            ? `Remove ${playerName(confirmRemovePlayer)} from ${team.name}?`
            : ""
        }
        confirmLabel="Remove"
        busy={busy}
        onCancel={() => setConfirmRemovePlayer(null)}
        onConfirm={performRemoveMember}
      />
      <ConfirmDeleteDialog
        open={confirmDeleteTeam}
        title="Delete team?"
        description={`Delete ${team.name}? This cannot be undone. Teams used by a match cannot be deleted.`}
        busy={busy}
        onCancel={() => setConfirmDeleteTeam(false)}
        onConfirm={performDeleteTeam}
      />
    </Card>
  )
}

export function AdminTeamsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTournamentId = searchParams.get("tournamentId") ?? ""

  const [selectedTournamentId, setSelectedTournamentId] = useState(initialTournamentId)
  const [form, setForm] = useState({ name: "", shortName: "", colorHex: COLORS[0]! })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const tournamentsQuery = useAdminQuery<TournamentsResponse>(
    "/admin/tournaments?pageSize=100",
  )
  const tournaments = tournamentsQuery.data?.items ?? []
  const { liveTournaments, readOnlyTournaments, singleLiveTournament } = useMemo(
    () => partitionTournamentsByMode(tournaments),
    [tournaments],
  )

  // Keep selected ID valid if tournaments load; auto-select when 1 Live tournament exists
  const tournamentId = singleLiveTournament
    ? singleLiveTournament.id
    : selectedTournamentId || searchParams.get("tournamentId") || ""
  const selectedTournament = tournaments.find((item) => item.id === tournamentId)

  const handleTournamentChange = (id: string) => {
    setSelectedTournamentId(id)
    if (id) {
      setSearchParams({ tournamentId: id })
    } else {
      setSearchParams({})
    }
  }

  const teamsPath = useMemo(
    () => (tournamentId ? `/admin/teams?tournamentId=${tournamentId}` : null),
    [tournamentId],
  )
  const teamsQuery = useAdminQuery<TeamsResponse>(teamsPath)
  const playersQuery = useAdminQuery<PlayersResponse>(
    "/admin/players?pageSize=100&active=true",
  )
  const applicationsQuery = useAdminQuery<TeamApplicationsResponse>(
    "/admin/teams/applications?status=PENDING",
  )

  const teams = teamsQuery.data?.items ?? []
  const players = playersQuery.data?.items ?? []
  const pendingApplications = applicationsQuery.data?.items ?? []
  const [appBusyId, setAppBusyId] = useState<string | null>(null)
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null)

  const handleApplicationAction = async (
    application: TeamApplicationRow,
    action: "accept" | "reject",
  ) => {
    setFormError(null)
    setNotice(null)
    setAppBusyId(application.id)
    try {
      await apiFetch(`/admin/teams/applications/${application.id}/${action}`, {
        method: "POST",
      })
      setNotice(
        action === "accept"
          ? `Accepted "${application.teamName}" into ${application.tournament.name}.`
          : `Rejected application for "${application.teamName}".`,
      )
      applicationsQuery.reload()
      teamsQuery.reload()
      playersQuery.reload()
      window.dispatchEvent(new CustomEvent("stepup:admin-summary-changed"))
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setAppBusyId(null)
    }
  }

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!tournamentId) {
      setFormError("Please select a tournament first before adding teams.")
      return
    }
    if (!form.name.trim()) {
      setFormError("A team name is required.")
      return
    }

    setSubmitting(true)
    try {
      await apiFetch("/admin/teams", {
        method: "POST",
        body: {
          tournamentId,
          name: form.name.trim(),
          shortName: form.shortName.trim() || null,
          colorHex: form.colorHex,
        },
      })
      setForm({ name: "", shortName: "", colorHex: COLORS[0]! })
      setNotice("Team created. Add players to the squad next.")
      teamsQuery.reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Teams"
        description="Select a tournament first to view, build squads, and manage teams for that tournament."
      >
        <div className="flex items-center gap-2">
          {singleLiveTournament ? (
            <Badge variant="success" className="h-8 gap-1.5 px-3 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              Live: {singleLiveTournament.name}
            </Badge>
          ) : (
            <>
              <span className="text-xs text-muted-foreground whitespace-nowrap hidden sm:inline">
                Tournament:
              </span>
              <AdminSelect
                value={tournamentId}
                onChange={(event) => handleTournamentChange(event.target.value)}
                className="w-64"
                aria-label="Select tournament"
                disabled={tournaments.length === 0}
              >
                <option value="">Choose tournament…</option>
                {liveTournaments.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>
                    {tournament.name} ({tournament.status})
                  </option>
                ))}
                {readOnlyTournaments.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>
                    {tournament.name} (Read-only)
                  </option>
                ))}
              </AdminSelect>
            </>
          )}
        </div>
      </AdminPageHeader>

      {tournamentsQuery.error ? (
        <AdminAlert>{tournamentsQuery.error}</AdminAlert>
      ) : null}

      {pendingApplications.length > 0 ? (
        <Card className="mb-6 border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="h-5 w-5 text-primary" />
                Pending Team Applications ({pendingApplications.length})
              </CardTitle>
              <Badge variant="warning">Needs Review</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingApplications.map((app) => {
              const squad = Array.isArray(app.playersJson) ? app.playersJson : []
              const isExpanded = expandedAppId === app.id
              const busy = appBusyId === app.id
              return (
                <div
                  key={app.id}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {app.captainPhotoUrl ? (
                        <img
                          src={app.captainPhotoUrl}
                          alt={app.captainName}
                          className="h-12 w-12 rounded-full object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                          {app.shortName || app.teamName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-base text-foreground">
                            {app.teamName}
                          </h3>
                          {app.shortName ? (
                            <Badge variant="outline" className="text-[10px]">
                              {app.shortName}
                            </Badge>
                          ) : null}
                          <Badge variant="secondary" className="text-[10px]">
                            {app.tournament.name}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Captain: <strong>{app.captainName}</strong> (
                          {playingRoleLabels[app.captainRole]}) &middot;{" "}
                          <Phone className="inline h-3 w-3 mr-0.5" />
                          {app.contactNumber} &middot; {app.playerCount} players
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {squad.length > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setExpandedAppId(isExpanded ? null : app.id)
                          }
                        >
                          {isExpanded ? (
                            <ChevronUp className="mr-1 h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="mr-1 h-3.5 w-3.5" />
                          )}
                          Squad ({squad.length})
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => handleApplicationAction(app, "reject")}
                      >
                        <X className="mr-1 h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => handleApplicationAction(app, "accept")}
                      >
                        {busy ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="mr-1 h-3.5 w-3.5" />
                        )}
                        Accept Team
                      </Button>
                    </div>
                  </div>

                  {isExpanded && squad.length > 0 ? (
                    <div className="grid gap-2 border-t border-border/60 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                      {squad.map((p, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-secondary/20 px-3 py-2 text-xs"
                        >
                          {p.photoUrl ? (
                            <img
                              src={p.photoUrl}
                              alt={p.fullName}
                              className="h-8 w-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary font-semibold">
                              {idx + 2}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-foreground">
                              {p.fullName}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {playingRoleLabels[p.playingRole]}
                              {p.contactNumber ? ` · ${p.contactNumber}` : ""}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </CardContent>
        </Card>
      ) : null}

      {!tournamentsQuery.loading && tournaments.length === 0 ? (
        <AdminEmpty
          title="No tournaments found"
          description="Create a tournament first in Tournaments, then come back to add its teams."
        />
      ) : null}

      {/* Step 1: Prompt to Select a Tournament if none is selected yet */}
      {!tournamentId && tournaments.length > 0 ? (
        <Card className="border-dashed">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mb-2">
              <Trophy className="h-7 w-7 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Select a Tournament First</CardTitle>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto mt-1">
              Teams are organized per tournament. Please choose a tournament below to view its squads, assign captains, and add new teams.
            </p>
          </CardHeader>
          <CardContent className="pt-2 pb-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto">
              {tournaments.map((tournament) => (
                <button
                  key={tournament.id}
                  type="button"
                  onClick={() => handleTournamentChange(tournament.id)}
                  className="flex flex-col items-start p-4 rounded-xl border border-border/80 bg-card hover:border-primary/50 hover:bg-accent/40 transition-all text-left group shadow-sm"
                >
                  <div className="flex w-full items-start justify-between gap-2 mb-2">
                    <span className="font-semibold group-hover:text-primary transition-colors text-base line-clamp-1">
                      {tournament.name}
                    </span>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {tournament.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    Squad max: {tournament.maxSquadSize} players
                  </p>
                  <div className="mt-auto flex items-center text-xs font-semibold text-primary">
                    Manage teams
                    <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 2: Once Tournament is selected, show Teams and Management */}
      {tournamentId ? (
        <div className="space-y-4">
          {/* Active Tournament Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Trophy className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold">{selectedTournament?.name}</h2>
                  <Badge variant="outline" className="text-xs">
                    {selectedTournament?.status}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Max squad: {selectedTournament?.maxSquadSize} players ·{" "}
                  {teams.length} team{teams.length === 1 ? "" : "s"} in this tournament
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTournamentChange("")}
            >
              Switch tournament
            </Button>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              {teamsQuery.error ? <AdminAlert>{teamsQuery.error}</AdminAlert> : null}
              {formError ? <AdminAlert>{formError}</AdminAlert> : null}
              {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}
              {teamsQuery.loading ? <AdminLoading label="Loading teams…" /> : null}

              {!teamsQuery.loading && teams.length === 0 ? (
                <AdminEmpty
                  title="No teams in this tournament"
                  description="Create the first team using the form on the right."
                />
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                {teams.map((team) => (
                  <TeamCard
                    key={team.id}
                    team={team}
                    players={players}
                    onChanged={teamsQuery.reload}
                    setError={setFormError}
                    setNotice={setNotice}
                  />
                ))}
              </div>
            </div>

            <Card className="h-fit xl:sticky xl:top-20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users className="h-4 w-4 text-primary" />
                  New team
                </CardTitle>
                {selectedTournament ? (
                  <p className="text-xs text-muted-foreground">
                    Adding team to <strong className="text-foreground">{selectedTournament.name}</strong>
                  </p>
                ) : null}
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={handleSubmit} noValidate>
                  {selectedTournament ? (
                    <p className="rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                      Tournament squad limit: <strong>{selectedTournament.maxSquadSize}</strong> players
                    </p>
                  ) : null}

                  <AdminField label="Team name" htmlFor="team-name">
                    <Input
                      id="team-name"
                      value={form.name}
                      onChange={(event) => set("name", event.target.value)}
                      placeholder="Warriors CC"
                      maxLength={60}
                      required
                    />
                  </AdminField>

                  <AdminField label="Short name" htmlFor="team-short" hint="Up to 6 characters">
                    <Input
                      id="team-short"
                      value={form.shortName}
                      onChange={(event) => set("shortName", event.target.value)}
                      placeholder="WAR"
                      maxLength={6}
                    />
                  </AdminField>

                  <AdminField label="Colour" htmlFor="team-color">
                    <div className="flex items-center gap-2">
                      <input
                        id="team-color"
                        type="color"
                        value={form.colorHex}
                        onChange={(event) => set("colorHex", event.target.value)}
                        className="h-10 w-14 cursor-pointer rounded-lg border border-input bg-background p-1"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => set("colorHex", color)}
                            className="h-6 w-6 rounded-full border border-border"
                            style={{ backgroundColor: color }}
                            aria-label={`Use colour ${color}`}
                          />
                        ))}
                      </div>
                    </div>
                  </AdminField>

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    Create team
                  </Button>

                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    A player can only belong to one squad in this tournament. Removing a
                    player keeps the historical record.
                  </p>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  )
}
