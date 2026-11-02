import { Link } from "react-router-dom"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CardGridSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { Users, Trophy, ArrowRight } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type TournamentItem = {
  id: string
  name: string
  slug: string
  status?: string
  format?: string
  venue?: string
  startDate?: string
  endDate?: string
  _count?: {
    teams?: number
    matches?: number
    registrations?: number
  }
  teams?: Array<{ id: string; name: string }>
}

export function TournamentsPage() {
  const { data, error, loading, refresh } = usePolledResource<{ items: TournamentItem[] }>(
    "tournaments:list",
    () => apiFetch<{ items: TournamentItem[] }>("/tournaments"),
    { intervalMs: 60_000 },
  )
  const tournaments = data?.items ?? []

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'IN_PROGRESS':
        return <Badge variant="success">In Progress</Badge>
      case 'REGISTRATION_OPEN':
        return <Badge variant="warning">Registration Open</Badge>
      case 'UPCOMING':
      case 'SCHEDULED':
        return <Badge variant="warning">Upcoming</Badge>
      case 'COMPLETED':
        return <Badge variant="secondary">Completed</Badge>
      default:
        return <Badge variant="outline">{status ?? 'Active'}</Badge>
    }
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Tournaments</h1>
        <p className="text-lg text-muted-foreground">
          Browse all tournaments, view standings, schedules, and results
        </p>
      </div>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-4" /> : null}

      {loading ? (
        <CardGridSkeleton cards={6} />
      ) : error && !data ? (
        <ErrorState
          title="Tournaments could not be loaded"
          message="The tournament list will appear automatically when the connection is restored."
          onRetry={refresh}
        />
      ) : tournaments.length === 0 ? (
        <Card className="p-8 text-center">
          <CardContent>
            <p className="text-base font-medium">No tournaments are available yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tournaments.map((tournament) => {
            const teamsCount = tournament._count?.teams ?? tournament.teams?.length ?? 0
            const matchesCount = tournament._count?.matches ?? 0

            return (
              <Card key={tournament.id} className="group overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
                <div className="h-2 bg-gradient-to-r from-primary to-emerald-400" />
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    {getStatusBadge(tournament.status)}
                    <Badge variant="outline">{(tournament.format ?? 'T20').replace('_', ' ')}</Badge>
                  </div>
                  <CardTitle className="group-hover:text-primary transition-colors">{tournament.name}</CardTitle>
                  <CardDescription>{tournament.venue ?? 'Venue TBD'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-6 grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{teamsCount} Teams</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Trophy className="h-4 w-4" />
                      <span>{matchesCount} Matches</span>
                    </div>
                  </div>
                  <Button asChild className="w-full group/btn">
                    <Link to={`/tournaments/${tournament.slug}`}>
                      View Tournament
                      <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
