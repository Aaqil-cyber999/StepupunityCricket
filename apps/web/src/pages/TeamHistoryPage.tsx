import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { ArrowLeft, BarChart3, Pencil, Shield, TrendingUp, Trophy, Users } from "lucide-react"
import { useState, type ReactNode } from "react"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import { useAdminAuth } from "@/lib/adminAuth"
import { useTeamAuth } from "@/lib/teamAuth"
import { roleLabels } from "@/lib/playerPresentation"
import { apiFetch, ApiError } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type TeamDetail = {
  id: string
  slug: string
  name: string
  short: string
  color: string
  logoUrl?: string | null
  founded: number
  homeGround: string
  captain: string
  about: string
  tournaments: number
  squadSize: number
  stats: {
    position: number
    played: number
    won: number
    lost: number
    tied: number
    noResult: number
    points: number
    nrr: string
    titles: number
  }
  squad: Array<{ id: string; name: string; role: string; photoUrl?: string | null; teamColor?: string; stats?: { runs?: number; wickets?: number } }>
  matches?: Array<{ id: string; date: string; tournament: string; teamA: string; teamB: string; status: string; result?: string; venue: string }>
}

function StatCard({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon?: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          {icon ? <span className="text-primary">{icon}</span> : null}
        </div>
        <div className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</div>
        {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
      </CardContent>
    </Card>
  )
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold">{value}</span>
    </div>
  )
}

function HeaderHighlight({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-2xl font-bold tabular-nums text-primary">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

export function TeamHistoryPage() {
  const { slug } = useParams()
  const { user: adminUser } = useAdminAuth()
  const { team: loggedInTeam } = useTeamAuth()
  const [logoSaving, setLogoSaving] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const { data: team, error, loading, refresh } = usePolledResource<TeamDetail>(
    `team:${slug ?? "none"}`,
    () => apiFetch<TeamDetail>(`/teams/${slug}`),
    { intervalMs: 15_000, enabled: Boolean(slug) },
  )

  if (loading) {
    return <PageSkeleton layout="detail" />
  }

  if (!team) {
    const notFound = error instanceof ApiError && error.status === 404
    if (!notFound) {
      return (
        <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
          <ErrorState
            title="Team could not be loaded"
            message="Team history and statistics will appear automatically when the connection is restored."
            onRetry={refresh}
          />
        </div>
      )
    }
    return (
      <div className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <Card className="mx-auto max-w-lg">
          <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
              <Shield className="h-7 w-7 text-muted-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Team not found</h1>
              <p className="mt-2 text-sm text-muted-foreground">No team history matches this page.</p>
            </div>
            <Button asChild>
              <Link to="/teams">Browse all teams</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const s = team.stats
  const winRate = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0
  const positionLabel = s.position > 0 ? `#${s.position}` : '—'

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/teams">
            <ArrowLeft className="mr-2 h-4 w-4" />
            All teams
          </Link>
        </Button>
        {loggedInTeam?.id === team.id ? (
          <Button size="sm" asChild className="gap-1.5">
            <Link to="/my-team">
              <Pencil className="h-3.5 w-3.5" />
              Edit My Team
            </Link>
          </Button>
        ) : null}
      </div>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-6" /> : null}

      <Card className="mb-8 overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundImage: `linear-gradient(to right, ${team.color}, #34d399)` }} />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-3xl font-bold text-white shadow-lg" style={{ backgroundColor: team.color }} aria-hidden="true">
              {team.logoUrl ? (
                <img
                  src={team.logoUrl}
                  alt={`${team.name} logo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                team.short
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold sm:text-4xl">{team.name}</h1>
                <Badge variant="secondary">Est. {team.founded}</Badge>
                <Badge variant="outline">{team.homeGround}</Badge>
              </div>
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>Captain <PlayerLink name={team.captain} className="text-foreground" /></span>
                <span>{team.tournaments} tournament{team.tournaments === 1 ? '' : 's'}</span>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">{team.about}</p>
              {adminUser ? (
                <div className="mt-4 rounded-xl border border-border/60 bg-secondary/20 p-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Team profile photo (Admin)
                  </div>
                  <PlayerPhotoUpload
                    value={team.logoUrl || undefined}
                    name={team.name}
                    scope="admin"
                    onBusyChange={setLogoSaving}
                    onChange={async (url) => {
                      setLogoError(null)
                      setLogoSaving(true)
                      try {
                        await apiFetch(`/admin/teams/${team.id}`, {
                          method: "PATCH",
                          body: { logoUrl: url ?? null },
                        })
                        await refresh()
                      } catch (caught) {
                        setLogoError(
                          caught instanceof Error ? caught.message : "Could not update team photo.",
                        )
                      } finally {
                        setLogoSaving(false)
                      }
                    }}
                  />
                  {logoSaving ? (
                    <p className="mt-1 text-xs text-muted-foreground">Saving team photo...</p>
                  ) : null}
                  {logoError ? (
                    <p className="mt-1 text-xs text-destructive">{logoError}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/50 pt-6 sm:grid-cols-4">
            <HeaderHighlight label="League position" value={positionLabel} />
            <HeaderHighlight label="Played" value={s.played} />
            <HeaderHighlight label="Won" value={s.won} />
            <HeaderHighlight label="Titles" value={s.titles} />
          </div>
        </CardContent>
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Win rate" value={`${winRate}%`} hint={`${s.won} wins from ${s.played} matches`} icon={<TrendingUp className="h-4 w-4" />} />
        <StatCard label="Points" value={s.points} hint={`${s.tied} tied · ${s.noResult} no result`} icon={<Trophy className="h-4 w-4" />} />
        <StatCard label="Net run rate" value={s.nrr} hint="Across the current season" icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Squad size" value={team.squadSize} hint={`${team.squad.length} players with profiles`} icon={<Users className="h-4 w-4" />} />
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Season record</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <InfoRow label="Position" value={positionLabel} />
            <InfoRow label="Played" value={s.played} />
            <InfoRow label="Won" value={s.won} />
            <InfoRow label="Lost" value={s.lost} />
            <InfoRow label="Tied" value={s.tied} />
            <InfoRow label="No result" value={s.noResult} />
            <InfoRow label="Points" value={s.points} />
            <InfoRow label="Net run rate" value={s.nrr} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Club information</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <InfoRow label="Captain" value={<PlayerLink name={team.captain} />} />
            <InfoRow label="Squad size" value={team.squadSize} />
            <InfoRow label="Tournaments" value={`${team.tournaments} entered`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Squad</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <div className="space-y-3">
              {team.squad.length === 0 ? (
                <p className="text-sm text-muted-foreground">No player profiles have been recorded for this team yet.</p>
              ) : team.squad.map((player) => (
                  <Link
                    key={player.id}
                    to={`/players/${player.id}`}
                    className="pressable flex items-center gap-4 rounded-xl border border-border/60 bg-accent/20 p-3 transition-colors hover:border-primary/40 hover:bg-accent/40"
                  >
                    <PlayerAvatar name={player.name} photoUrl={player.photoUrl} className="h-12 w-12 rounded-full text-sm" style={{ backgroundColor: team.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-foreground">{player.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-xs">{(roleLabels as Record<string, string>)[player.role] ?? player.role}</Badge>
                        <span className="text-xs text-muted-foreground">{player.stats?.runs ?? 0} runs · {player.stats?.wickets ?? 0} wkts</span>
                      </div>
                    </div>
                  </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-lg">Matches & results</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {!team.matches || team.matches.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No matches have been recorded for this team yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Tournament</TableHead>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="text-right">Scorecard</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {team.matches.map((match) => {
                    const opponent = match.teamA === team.name ? match.teamB : match.teamA
                    return (
                      <TableRow key={match.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground"><div>{match.date}</div><div className="text-xs">{match.venue}</div></TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">{match.tournament}</TableCell>
                        <TableCell><TeamLink name={opponent} /></TableCell>
                        <TableCell>
                          {match.result ? (
                            <div className="flex flex-col gap-1">
                              <Badge variant={match.result.toLowerCase().includes('won') ? 'success' : 'secondary'} className="w-fit">{match.result.toLowerCase().includes('won') ? 'Won' : 'Result'}</Badge>
                              <span className="text-xs text-muted-foreground">{match.result}</span>
                            </div>
                          ) : (
                            <Badge variant="warning" className="w-fit">Upcoming</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="link" size="sm" asChild>
                            <Link to={`/matches/${match.id}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
