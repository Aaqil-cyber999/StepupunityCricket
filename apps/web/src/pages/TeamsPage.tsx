import { useMemo } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CardGridSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { ArrowRight, Trophy, Users, MapPin } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type TournamentSummary = {
  id: string
  name: string
  slug: string
  status?: string
  format?: string
  season?: string | number
}

type TeamRecord = {
  id: string
  slug: string
  name: string
  short: string
  color: string
  logoUrl?: string | null
  homeGround: string
  captain: string
  about: string
  founded: number
  tournaments: number
  squadSize: number
  tournamentId?: string | null
  tournamentSlug?: string | null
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
}

export function TeamsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedSlug = searchParams.get("tournament") || ""
  const { data, error, loading, refresh } = usePolledResource<{
    tournaments: TournamentSummary[]
    teams: TeamRecord[]
  }>(
    "teams:directory",
    async () => {
      const [tournamentResponse, teamsResponse] = await Promise.all([
        apiFetch<{ items: TournamentSummary[] }>('/tournaments'),
        apiFetch<{ items: TeamRecord[] }>('/teams'),
      ])
      return {
        tournaments: tournamentResponse.items ?? [],
        teams: teamsResponse.items ?? [],
      }
    },
    { intervalMs: 15_000 },
  )
  const tournaments = data?.tournaments ?? []
  const teams = data?.teams ?? []

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.slug === selectedSlug) ?? tournaments[0] ?? null,
    [selectedSlug, tournaments],
  )

  const displayedTeams = useMemo(() => {
    if (!selectedSlug || selectedSlug === 'all') return teams
    return teams.filter((team) => {
      const teamTournament = team.tournamentSlug ?? team.tournamentId
      return teamTournament === selectedSlug
    })
  }, [selectedSlug, teams])

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="mb-2 text-4xl font-bold tracking-tight">Teams</h1>
          <p className="text-lg text-muted-foreground">
            View the participating clubs, squads, and team records for each tournament.
          </p>
        </div>
        <CardGridSkeleton cards={6} />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="mb-2 text-4xl font-bold tracking-tight">Teams</h1>
        </div>
        <ErrorState
          title="Teams could not be loaded"
          message="The team directory will appear automatically when the connection is restored."
          onRetry={refresh}
        />
      </div>
    )
  }

  const handleSelectTournament = (slug: string) => {
    setSearchParams(slug ? { tournament: slug } : {})
  }

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'IN_PROGRESS':
        return <Badge variant="success">In Progress</Badge>
      case 'REGISTRATION_OPEN':
        return <Badge variant="warning">Registration Open</Badge>
      case 'COMPLETED':
        return <Badge variant="secondary">Completed</Badge>
      default:
        return <Badge variant="outline">{status ?? 'Active'}</Badge>
    }
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold tracking-tight">Teams</h1>
        <p className="text-lg text-muted-foreground">
          View the participating clubs, squads, and team records for each tournament.
        </p>
      </div>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-4" /> : null}

      <div className="mb-8 rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Trophy className="h-4 w-4" />
              <span>Choose Tournament</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold text-foreground">
                {selectedTournament?.name ?? 'All Tournaments'}
              </h2>
              {selectedTournament ? getStatusBadge(selectedTournament.status) : null}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              id="tournament-select"
              value={selectedSlug || (tournaments[0]?.slug ?? '')}
              onChange={(e) => handleSelectTournament(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm sm:min-w-[240px]"
            >
              {tournaments.map((t) => (
                <option key={t.slug} value={t.slug}>{t.name}</option>
              ))}
              <option value="all">All Tournaments</option>
            </select>

            {selectedTournament ? (
              <Button variant="outline" size="sm" asChild className="shrink-0">
                <Link to={`/tournaments/${selectedTournament.slug}`}>
                  Standings & Fixtures
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {loading ? (
        <CardGridSkeleton cards={6} />
      ) : displayedTeams.length === 0 ? (
        <Card className="p-8 text-center">
          <CardContent>
            <p className="text-base font-medium">No teams found for this tournament.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {displayedTeams.map((team) => (
            <Link key={team.id} to={`/teams/${team.slug}`} className="pressable group block min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
              <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-primary/10 group-hover:shadow-xl">
                <CardHeader>
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl text-2xl font-bold text-white shadow-sm" style={{ backgroundColor: team.color }} aria-hidden="true">
                      {team.logoUrl ? (
                        <img
                          src={team.logoUrl}
                          alt={`${team.name} logo`}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        team.short
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="flex items-center gap-1 group-hover:text-primary truncate">
                        <span className="truncate">{team.name}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </CardTitle>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge variant="outline">{team.short}</Badge>
                        <span className="text-xs text-muted-foreground truncate">Capt: {team.captain}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /><span>{team.squadSize} Squad</span></div>
                    <div>•</div>
                    <div className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /><span className="truncate">{team.homeGround}</span></div>
                  </div>
                  <div className="grid grid-cols-4 rounded-lg bg-secondary/50 p-2 text-center text-xs">
                    <div><div className="font-bold text-foreground">#{team.stats.position}</div><div className="text-[10px] text-muted-foreground">Rank</div></div>
                    <div><div className="font-bold text-foreground">{team.stats.played}</div><div className="text-[10px] text-muted-foreground">Played</div></div>
                    <div><div className="font-bold text-foreground">{team.stats.won}</div><div className="text-[10px] text-muted-foreground">Won</div></div>
                    <div><div className="font-bold text-foreground">{team.stats.points}</div><div className="text-[10px] text-muted-foreground">Pts</div></div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
