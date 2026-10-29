import { useMemo, useState, type FormEvent } from "react"
import { Loader2, Plus, Search, UserPlus } from "lucide-react"
import {
  battingStyles,
  playingRoles,
} from "@stepup/shared"
import type { BattingStyle, BowlingStyle, PlayingRole } from "@stepup/shared"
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
  AdminTextarea,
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
import { errorMessage, useAdminQuery } from "@/lib/adminApi"
import {
  battingStyleLabels,
  bowlingStyleChoices,
  bowlingStyleLabels,
  playerName,
  playingRoleLabels,
} from "@/lib/adminLabels"

interface PlayerRow {
  id: string
  firstName: string
  lastName: string
  displayName: string | null
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  dateOfBirth: string | null
  isActive: boolean
  memberships: Array<{
    team: {
      id: string
      name: string
      shortName: string | null
      colorHex: string
      tournament: { id: string; name: string }
    }
  }>
  statCache: {
    matchesPlayed: number
    runs: number
    wickets: number
    catches: number
  } | null
}

interface PlayersResponse {
  items: PlayerRow[]
  total: number
}

interface PlayerForm {
  firstName: string
  lastName: string
  displayName: string
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  dateOfBirth: string
  bio: string
}

function emptyForm(): PlayerForm {
  return {
    firstName: "",
    lastName: "",
    displayName: "",
    playingRole: "BATTER",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "NONE",
    dateOfBirth: "",
    bio: "",
  }
}

export function AdminPlayersPage() {
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [activeFilter, setActiveFilter] = useState("true")
  const [form, setForm] = useState<PlayerForm>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const path = useMemo(() => {
    const params = new URLSearchParams({ pageSize: "100" })
    if (appliedSearch) params.set("q", appliedSearch)
    if (roleFilter) params.set("role", roleFilter)
    if (activeFilter) params.set("active", activeFilter)
    return `/admin/players?${params.toString()}`
  }, [appliedSearch, roleFilter, activeFilter])

  const { data, error, loading, reload } = useAdminQuery<PlayersResponse>(path)

  const set = <K extends keyof PlayerForm>(key: K, value: PlayerForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setFormError("First and last name are required.")
      return
    }

    setSubmitting(true)
    try {
      await apiFetch("/admin/players", {
        method: "POST",
        body: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          displayName: form.displayName.trim() || undefined,
          playingRole: form.playingRole,
          battingStyle: form.battingStyle,
          bowlingStyle: form.bowlingStyle,
          dateOfBirth: form.dateOfBirth
            ? new Date(`${form.dateOfBirth}T00:00:00`).toISOString()
            : undefined,
          bio: form.bio.trim() || undefined,
        },
      })
      setForm(emptyForm())
      setNotice("Player added to the register.")
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  const toggleActive = async (player: PlayerRow) => {
    setBusyId(player.id)
    setNotice(null)
    setFormError(null)
    try {
      await apiFetch(`/admin/players/${player.id}`, {
        method: "PATCH",
        body: { isActive: !player.isActive },
      })
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setBusyId(null)
    }
  }

  const players = data?.items ?? []

  return (
    <div>
      <AdminPageHeader
        title="Players"
        description="The central player register. Squad membership is managed under Teams."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Player register</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  setAppliedSearch(search.trim())
                }}
              >
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search name"
                    className="h-9 w-40 pl-8"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline">
                  Search
                </Button>
              </form>
              <AdminSelect
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                className="h-9 w-36"
                aria-label="Filter by role"
              >
                <option value="">All roles</option>
                {playingRoles.map((role) => (
                  <option key={role} value={role}>
                    {playingRoleLabels[role]}
                  </option>
                ))}
              </AdminSelect>
              <AdminSelect
                value={activeFilter}
                onChange={(event) => setActiveFilter(event.target.value)}
                className="h-9 w-32"
                aria-label="Filter by status"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
                <option value="">Everyone</option>
              </AdminSelect>
            </div>
          </CardHeader>
          <CardContent>
            {error ? <AdminAlert>{error}</AdminAlert> : null}
            {formError ? <AdminAlert>{formError}</AdminAlert> : null}
            {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}
            {loading ? <AdminLoading label="Loading players…" /> : null}

            {!loading && players.length === 0 ? (
              <AdminEmpty
                title="No players found"
                description="Add a player with the form on the right."
              />
            ) : null}

            {players.length > 0 ? (
              <div className="mt-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Player</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Squad</TableHead>
                      <TableHead>Career</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {players.map((player) => {
                      const squad = player.memberships[0]?.team
                      return (
                        <TableRow key={player.id}>
                          <TableCell>
                            <div className="font-medium">{playerName(player)}</div>
                            <div className="text-xs text-muted-foreground">
                              {player.firstName} {player.lastName}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>{playingRoleLabels[player.playingRole]}</div>
                            <div className="text-xs text-muted-foreground">
                              {battingStyleLabels[player.battingStyle]} ·{" "}
                              {bowlingStyleLabels[player.bowlingStyle]}
                            </div>
                          </TableCell>
                          <TableCell>
                            {squad ? (
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: squad.colorHex }}
                                />
                                <div>
                                  <div className="text-sm">{squad.name}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {squad.tournament.name}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Unassigned</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {player.statCache ? (
                              <>
                                {player.statCache.matchesPlayed} M · {player.statCache.runs} R ·{" "}
                                {player.statCache.wickets} W
                              </>
                            ) : (
                              "No stats yet"
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={player.isActive ? "success" : "outline"}>
                              {player.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleActive(player)}
                              disabled={busyId === player.id}
                            >
                              {busyId === player.id ? (
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              {player.isActive ? "Deactivate" : "Reactivate"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="h-fit xl:sticky xl:top-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-4 w-4 text-primary" />
              Add player
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={handleSubmit} noValidate>
              <div className="grid grid-cols-2 gap-3">
                <AdminField label="First name" htmlFor="p-first">
                  <Input
                    id="p-first"
                    value={form.firstName}
                    onChange={(event) => set("firstName", event.target.value)}
                    maxLength={60}
                    required
                  />
                </AdminField>
                <AdminField label="Last name" htmlFor="p-last">
                  <Input
                    id="p-last"
                    value={form.lastName}
                    onChange={(event) => set("lastName", event.target.value)}
                    maxLength={60}
                    required
                  />
                </AdminField>
              </div>

              <AdminField
                label="Display name"
                htmlFor="p-display"
                hint="Optional; shown on the public site"
              >
                <Input
                  id="p-display"
                  value={form.displayName}
                  onChange={(event) => set("displayName", event.target.value)}
                  maxLength={80}
                />
              </AdminField>

              <AdminField label="Playing role" htmlFor="p-role">
                <AdminSelect
                  id="p-role"
                  value={form.playingRole}
                  onChange={(event) =>
                    set("playingRole", event.target.value as PlayingRole)
                  }
                >
                  {playingRoles.map((role) => (
                    <option key={role} value={role}>
                      {playingRoleLabels[role]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>

              <div className="grid grid-cols-2 gap-3">
                <AdminField label="Batting" htmlFor="p-bat">
                  <AdminSelect
                    id="p-bat"
                    value={form.battingStyle}
                    onChange={(event) =>
                      set("battingStyle", event.target.value as BattingStyle)
                    }
                  >
                    {battingStyles.map((style) => (
                      <option key={style} value={style}>
                        {battingStyleLabels[style]}
                      </option>
                    ))}
                  </AdminSelect>
                </AdminField>
                <AdminField label="Bowling" htmlFor="p-bowl">
                  <AdminSelect
                    id="p-bowl"
                    value={form.bowlingStyle}
                    onChange={(event) =>
                      set("bowlingStyle", event.target.value as BowlingStyle)
                    }
                  >
                    {bowlingStyleChoices.map((style) => (
                      <option key={style} value={style}>
                        {bowlingStyleLabels[style]}
                      </option>
                    ))}
                  </AdminSelect>
                </AdminField>
              </div>

              <AdminField label="Date of birth" htmlFor="p-dob" hint="Optional">
                <DatePicker
                  id="p-dob"
                  value={form.dateOfBirth}
                  onChange={(event) => set("dateOfBirth", event.target.value)}
                />
              </AdminField>

              <AdminField label="Bio" htmlFor="p-bio" hint="Optional, max 2000 chars">
                <AdminTextarea
                  id="p-bio"
                  value={form.bio}
                  onChange={(event) => set("bio", event.target.value)}
                  rows={3}
                  maxLength={2000}
                />
              </AdminField>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Add player
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
