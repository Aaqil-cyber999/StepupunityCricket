import { useMemo, useState, type FormEvent } from "react"
import { Loader2, Plus, Shield, Trash2, UserPlus, Users } from "lucide-react"
import type { PlayingRole } from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { apiFetch } from "@/lib/api"
import { errorMessage, useAdminQuery } from "@/lib/adminApi"
import { playerName, playingRoleLabels } from "@/lib/adminLabels"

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
  const [busy, setBusy] = useState(false)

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
    if (!window.confirm(`Remove ${playerName(player)} from ${team.name}?`)) return
    void run(
      () =>
        apiFetch(`/admin/teams/${team.id}/members/${player.id}`, {
          method: "DELETE",
        }),
      `${playerName(player)} removed from ${team.name}.`,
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

  const deleteTeam = () => {
    if (
      !window.confirm(
        `Delete ${team.name}? This cannot be undone. Teams used by a match cannot be deleted.`,
      )
    ) {
      return
    }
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
            <span
              className="h-9 w-9 shrink-0 rounded-lg"
              style={{ backgroundColor: team.colorHex }}
              aria-hidden="true"
            />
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
      </CardHeader>
      <CardContent className="space-y-3">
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
                      <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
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
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  aria-label={`Remove ${playerName(player)}`}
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
    </Card>
  )
}

export function AdminTeamsPage() {
  const [selectedTournamentId, setSelectedTournamentId] = useState("")
  const [form, setForm] = useState({ name: "", shortName: "", colorHex: COLORS[0]! })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const tournamentsQuery = useAdminQuery<TournamentsResponse>(
    "/admin/tournaments?pageSize=100",
  )
  const tournaments = tournamentsQuery.data?.items ?? []
  const tournamentId = selectedTournamentId || tournaments[0]?.id || ""
  const selectedTournament = tournaments.find((item) => item.id === tournamentId)

  const teamsPath = useMemo(
    () => (tournamentId ? `/admin/teams?tournamentId=${tournamentId}` : null),
    [tournamentId],
  )
  const teamsQuery = useAdminQuery<TeamsResponse>(teamsPath)
  const playersQuery = useAdminQuery<PlayersResponse>(
    "/admin/players?pageSize=100&active=true",
  )

  const teams = teamsQuery.data?.items ?? []
  const players = playersQuery.data?.items ?? []

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!tournamentId) {
      setFormError("Create a tournament before adding teams.")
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
        description="Build squads, assign captains and keep membership within the tournament squad limit."
      >
        <AdminSelect
          value={tournamentId}
          onChange={(event) => setSelectedTournamentId(event.target.value)}
          className="w-64"
          aria-label="Select tournament"
          disabled={tournaments.length === 0}
        >
          {tournaments.length === 0 ? <option value="">No tournaments</option> : null}
          {tournaments.map((tournament) => (
            <option key={tournament.id} value={tournament.id}>
              {tournament.name}
            </option>
          ))}
        </AdminSelect>
      </AdminPageHeader>

      {tournamentsQuery.error ? (
        <AdminAlert>{tournamentsQuery.error}</AdminAlert>
      ) : null}

      {!tournamentsQuery.loading && tournaments.length === 0 ? (
        <AdminEmpty
          title="No tournaments yet"
          description="Create a tournament first, then come back to build its teams."
        />
      ) : null}

      {tournamentId ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {teamsQuery.error ? <AdminAlert>{teamsQuery.error}</AdminAlert> : null}
            {formError ? <AdminAlert>{formError}</AdminAlert> : null}
            {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}
            {teamsQuery.loading ? <AdminLoading label="Loading teams…" /> : null}

            {!teamsQuery.loading && teams.length === 0 ? (
              <AdminEmpty
                title="No teams in this tournament"
                description="Create the first team with the form on the right."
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
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={handleSubmit} noValidate>
                {selectedTournament ? (
                  <p className="rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                    {selectedTournament.name} · squad limit{" "}
                    {selectedTournament.maxSquadSize}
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
      ) : null}
    </div>
  )
}
