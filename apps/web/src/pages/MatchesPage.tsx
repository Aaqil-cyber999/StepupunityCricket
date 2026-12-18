import { useMemo } from "react"
import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TeamLink } from "@/components/TeamLink"
import { CardListSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { Calendar, MapPin } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type MatchItem = {
  id: string
  matchNumber?: string
  round?: number | null
  stage?: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string }
  teamB: { name: string; short: string }
  status: string
  venue: string
  scheduledAt?: string | null
  result?: string | null
  winner?: string | null
  scoreA?: string
  scoreB?: string
  overs?: string
}

export function MatchesPage() {
  const { data, error, loading, refresh } = usePolledResource<{ items: MatchItem[] }>(
    "matches:list",
    () => apiFetch<{ items: MatchItem[] }>("/matches"),
    { intervalMs: 10_000 },
  )
  const matches = useMemo(() => {
    const items = [...(data?.items ?? [])]
    items.sort((a, b) => {
      const numA = a.matchNumber ?? ""
      const numB = b.matchNumber ?? ""
      if (numA && numB) {
        const cmp = numA.localeCompare(numB, undefined, { numeric: true })
        if (cmp !== 0) return cmp
      }
      const timeA = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0
      const timeB = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0
      return timeA - timeB
    })
    return items
  }, [data?.items])

  const liveMatches = useMemo(
    () => matches.filter((m) => m.status === "LIVE"),
    [matches],
  )
  const nextMatch = useMemo(
    () => matches.find((m) => m.status === "SCHEDULED") ?? null,
    [matches],
  )

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-12">
          <h1 className="mb-4 text-4xl font-bold">Matches</h1>
          <p className="text-lg text-muted-foreground">
            Live scores, upcoming fixtures, and match results
          </p>
        </div>
        <CardListSkeleton cards={3} />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-12">
          <h1 className="mb-4 text-4xl font-bold">Matches</h1>
        </div>
        <ErrorState
          title="Matches could not be loaded"
          message="Check your connection and try again. Live scores will resume automatically."
          onRetry={refresh}
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Matches</h1>
        <p className="text-lg text-muted-foreground">
          Live scores, upcoming fixtures, and match results
        </p>
      </div>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-4" /> : null}

      {matches.length === 0 ? (
        <Card className="p-8 text-center">
          <CardContent>
            <p className="text-base font-medium">No matches are currently available.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {liveMatches.length > 0 ? (
            <div className="space-y-4">
              {liveMatches.map((match) => (
                <Card
                  key={`featured-live-${match.id}`}
                  className="overflow-hidden border-primary/50 bg-card shadow-xl shadow-primary/10 ring-1 ring-primary/20"
                >
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {match.matchNumber ? (
                          <Badge variant="outline" className="shrink-0 font-mono text-xs">
                            {match.matchNumber}
                          </Badge>
                        ) : null}
                        {match.round ? (
                          <Badge variant="secondary" className="shrink-0 text-xs">
                            Round {match.round}
                          </Badge>
                        ) : null}
                        <CardTitle className="truncate text-base font-semibold text-foreground">
                          {match.tournament}
                        </CardTitle>
                      </div>
                      <Badge variant="success" className="animate-pulse px-3 py-1 text-xs font-bold">
                        ● LIVE
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-6">
                    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                      <div className="flex flex-1 items-center justify-between gap-4 md:max-w-lg">
                        <div className="flex flex-1 items-center gap-3.5">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-lg font-bold text-primary">
                            {match.teamA.short}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-base font-bold sm:text-lg">
                              <TeamLink name={match.teamA.name} className="font-bold" />
                            </div>
                            <div className="text-3xl font-extrabold text-primary">
                              {match.scoreA ?? "—"}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-muted-foreground">VS</div>
                        <div className="flex flex-1 items-center justify-end gap-3.5">
                          <div className="min-w-0 text-right">
                            <div className="truncate text-base font-bold sm:text-lg">
                              <TeamLink name={match.teamB.name} className="font-bold" />
                            </div>
                            <div className="text-3xl font-extrabold">
                              {match.scoreB ?? "—"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ({match.overs ?? "0.0"} ov)
                            </div>
                          </div>
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-secondary text-lg font-bold">
                            {match.teamB.short}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 text-sm text-muted-foreground md:items-end">
                        {match.result ? (
                          <div className="font-medium text-foreground">{match.result}</div>
                        ) : null}
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          <span>{match.venue}</span>
                        </div>
                        <Button size="default" asChild>
                          <Link to={`/matches/${match.id}`}>Watch Live Scorecard</Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {nextMatch ? (
                <Card className="overflow-hidden border-amber-500/40 bg-amber-500/5">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge variant="warning" className="shrink-0 font-semibold">
                        Next Match
                      </Badge>
                      {nextMatch.matchNumber ? (
                        <Badge variant="outline" className="shrink-0 font-mono text-xs">
                          {nextMatch.matchNumber}
                        </Badge>
                      ) : null}
                      <span className="font-semibold">
                        {nextMatch.teamA.name} vs {nextMatch.teamB.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        · {nextMatch.scheduledAt ? new Date(nextMatch.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Schedule TBC"}
                      </span>
                    </div>
                    <Button size="sm" variant="outline" asChild className="shrink-0 self-end sm:self-center">
                      <Link to={`/matches/${nextMatch.id}`}>Match Info</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-4">
          {matches.map((match, idx) => {
            const isLive = match.status === 'LIVE'
            const isScheduled = match.status === 'SCHEDULED'
            const isCompleted = match.status === 'COMPLETED'
            const isResultStatus = ['ABANDONED', 'CANCELLED', 'NO_RESULT'].includes(match.status)
            const isNextMatch = isScheduled && nextMatch?.id === match.id
            const prevRound = idx > 0 ? matches[idx - 1]?.round ?? null : null
            const currRound = match.round ?? null
            const showRoundHeader =
              (idx === 0 && currRound !== null) ||
              (currRound !== null && currRound !== prevRound)

            return (
              <div key={match.id} className="space-y-3">
                {showRoundHeader ? (
                  <div className="flex items-center gap-3 pt-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                      Round {currRound}
                    </h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                ) : null}
              <Card className="overflow-hidden">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {match.matchNumber ? (
                        <Badge variant="outline" className="shrink-0 font-mono text-xs">
                          {match.matchNumber}
                        </Badge>
                      ) : null}
                      {match.round ? (
                        <Badge variant="secondary" className="shrink-0 text-[11px]">
                          Round {match.round}
                        </Badge>
                      ) : null}
                      <CardTitle className="truncate text-base font-medium text-muted-foreground">
                        {match.tournament}
                      </CardTitle>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isNextMatch ? <Badge variant="warning">Next Match</Badge> : null}
                      {isLive && <Badge variant="success" className="animate-pulse">● LIVE</Badge>}
                      {isScheduled && !isNextMatch && <Badge variant="outline">Scheduled</Badge>}
                      {isCompleted && <Badge variant="secondary">Completed</Badge>}
                      {isResultStatus && <Badge variant="outline">{match.status}</Badge>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div className="flex flex-1 items-center justify-between gap-4 md:max-w-md">
                      <div className="flex flex-1 items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-lg font-bold">
                          {match.teamA.short}
                        </div>
                        <div>
                          <div className="font-semibold">
                            <TeamLink name={match.teamA.name} className="font-semibold" />
                          </div>
                          {!isScheduled && !isResultStatus && (
                            <div className="text-2xl font-bold text-primary">{match.scoreA ?? "—"}</div>
                          )}
                        </div>
                      </div>
                      <div className="text-sm font-medium text-muted-foreground">VS</div>
                      <div className="flex flex-1 items-center justify-end gap-3">
                        <div className="text-right">
                          <div className="font-semibold">
                            <TeamLink name={match.teamB.name} className="font-semibold" />
                          </div>
                          {!isScheduled && !isResultStatus && (
                            <div className="text-2xl font-bold">{match.scoreB ?? "—"}</div>
                          )}
                          {isLive && <div className="text-xs text-muted-foreground">({match.overs ?? '0.0'} ov)</div>}
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary text-lg font-bold">
                          {match.teamB.short}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 text-sm text-muted-foreground md:items-end">
                      {isScheduled && (
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          <span>{match.scheduledAt ? new Date(match.scheduledAt).toLocaleString() : 'Schedule TBC'}</span>
                        </div>
                      )}
                      {isCompleted && match.result && (
                        <div className="font-medium text-foreground">{match.result}</div>
                      )}
                      {!isScheduled && !isCompleted && match.result && (
                        <div className="font-medium text-foreground">{match.result}</div>
                      )}
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        <span>{match.venue}</span>
                      </div>
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/matches/${match.id}`}>View Scorecard</Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
              </div>
            )
          })}
          </div>
        </div>
      )}
    </div>
  )
}
