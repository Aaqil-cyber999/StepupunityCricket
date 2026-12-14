import { useMemo } from "react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TeamLink } from "@/components/TeamLink"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { Trophy, Calendar, Users, BarChart3, ArrowRight, Activity, MapPin } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type SummaryStats = {
  tournaments: number
  teams: number
  players: number
  liveMatches: number
}

type ChaseInfo = {
  battingTeam: string
  target: number
  runsNeeded: number
  ballsLeft: number
}

type MatchItem = {
  id: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string; score?: string; overs?: string }
  teamB: { name: string; short: string; score?: string; overs?: string }
  status: string
  venue: string
  result?: string | null
  winner?: string | null
  scoreA?: string
  scoreB?: string
  overs?: string
  chase?: ChaseInfo | null
}

type LiveMatchCard = {
  id: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string; score: string; overs: string }
  teamB: { name: string; short: string; score: string; overs: string }
  chase: ChaseInfo | null
  venue: string
}

export function HomePage() {
  const summary = usePolledResource<SummaryStats>(
    "home:summary",
    () => apiFetch<SummaryStats>("/summary"),
    { intervalMs: 30_000 },
  )
  const matches = usePolledResource<{ items: MatchItem[] }>(
    "home:matches",
    () => apiFetch<{ items: MatchItem[] }>("/matches"),
    { intervalMs: 10_000 },
  )

  const stats = summary.data ?? { tournaments: 0, teams: 0, players: 0, liveMatches: 0 }
  const loading = summary.loading || matches.loading

  const liveMatch = useMemo<LiveMatchCard | null>(() => {
    const currentLive = (matches.data?.items ?? []).find((match) => match.status === "LIVE")
    if (!currentLive) return null

    return {
      id: currentLive.id,
      tournament: currentLive.tournament,
      tournamentSlug: currentLive.tournamentSlug,
      teamA: {
        name: currentLive.teamA.name,
        short: currentLive.teamA.short,
        score: currentLive.teamA.score ?? currentLive.scoreA ?? "0/0",
        overs: currentLive.teamA.overs ?? currentLive.overs ?? "0.0",
      },
      teamB: {
        name: currentLive.teamB.name,
        short: currentLive.teamB.short,
        score: currentLive.teamB.score ?? currentLive.scoreB ?? "0/0",
        overs: currentLive.teamB.overs ?? currentLive.overs ?? "0.0",
      },
      chase: currentLive.chase ?? null,
      venue: currentLive.venue,
    }
  }, [matches.data])

  const liveScoresUnavailable = Boolean(matches.error && !matches.data)

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent" />
        <div className="container relative mx-auto px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-24 lg:px-8 lg:pt-20 lg:pb-28">
          <div className="mx-auto max-w-4xl text-center">
            <Badge variant="success" className="mb-6">
              <Activity className="mr-1 h-3 w-3" />
              Live Cricket Tournament Platform
            </Badge>
            <h1 className="mb-6 text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              <span className="relative inline-flex flex-col items-center px-6 py-3">
                {/* Base colored text (visible outside the X) */}
                <span
                  className="relative z-0 flex flex-col items-center font-extrabold"
                  style={{ WebkitTextStroke: "1.2px currentColor" }}
                >
                  <span>
                    <span className="text-green-800 dark:text-green-600">Step Up</span>{" "}
                    <span className="text-black dark:text-white">Unity</span>
                  </span>
                  <span className="mt-1">
                    <span className="text-black dark:text-white">Power</span>{" "}
                    <span className="text-primary">Warriors</span>
                  </span>
                </span>

                {/* Animated 3D X */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 200"
                  className="hero-x-float pointer-events-none absolute inset-0 z-10 m-auto h-[105%] w-auto select-none opacity-85"
                >
                  <defs>
                    <linearGradient id="x-front-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#4ade80" />
                      <stop offset="55%" stopColor="#22c55e" />
                      <stop offset="100%" stopColor="#15803d" />
                    </linearGradient>
                  </defs>
                  {/* 3D extruded depth & side bevels */}
                  <g fill="#14532d">
                    <polygon points="42,32 80,32 192,182 154,182" />
                    <polygon points="154,32 192,32 80,182 42,182" />
                    <polygon points="68,20 80,32 192,182 180,170" fill="#166534" />
                    <polygon points="180,20 192,32 80,182 68,170" fill="#166534" />
                    <polygon points="142,170 180,170 192,182 154,182" fill="#052e16" />
                    <polygon points="30,170 68,170 80,182 42,182" fill="#052e16" />
                  </g>
                  {/* Crisp front face */}
                  <g fill="url(#x-front-grad)" stroke="#bbf7d0" strokeOpacity="0.45" strokeWidth="1.2">
                    <polygon points="30,20 68,20 180,170 142,170" />
                    <polygon points="142,20 180,20 68,170 30,170" />
                  </g>
                </svg>

                {/* Hollow white-outlined overlay (shows X through overlapping letters) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 flex select-none flex-col items-center justify-center px-6 py-3 font-extrabold text-transparent"
                  style={{ WebkitTextStroke: "1px #ffffff" }}
                >
                  <span>
                    <span>Step Up</span> <span>Unity</span>
                  </span>
                  <span className="mt-1">
                    <span>Power</span> <span>Warriors</span>
                  </span>
                </span>
              </span>
              <br />
              <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl">
                Cricket Tournament Platform
              </span>
            </h1>
            <p className="mb-10 text-lg text-muted-foreground sm:text-xl">
              Follow every match ball by ball, with live scores, standings, leaderboards and
              player statistics — all in one place.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
              <Button size="lg" asChild className="group">
                <Link to="/tournaments">
                  Browse Tournaments
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/matches">View Matches</Link>
              </Button>
            </div>
            <div className="mt-4 flex justify-center">
              <Button size="lg" variant="secondary" asChild>
                <Link to="/leaderboards">
                  <BarChart3 className="mr-2 h-4 w-4" />
                  View Leaderboards
                </Link>
              </Button>
            </div>

            {loading ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <div
                  role="status"
                  aria-live="polite"
                  aria-label="Loading live match"
                  className="rounded-xl border border-border bg-card p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-4 sm:gap-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-6 w-16" />
                        <Skeleton className="h-3 w-14" />
                      </div>
                    </div>
                    <Skeleton className="h-3 w-5 shrink-0" />
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
                      <div className="min-w-0 flex-1 space-y-2 text-right">
                        <Skeleton className="ml-auto h-4 w-3/4" />
                        <Skeleton className="ml-auto h-6 w-16" />
                        <Skeleton className="ml-auto h-3 w-14" />
                      </div>
                      <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
                    </div>
                  </div>
                  <Skeleton className="mt-5 h-9 w-full rounded-lg" />
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-8 w-40 rounded-md" />
                  </div>
                  <span className="sr-only">Loading live match…</span>
                </div>
              </div>
            ) : liveScoresUnavailable ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <ErrorState
                  title="Live scores are unavailable"
                  message="We could not reach the live score service. The rest of the site is still available."
                  onRetry={matches.refresh}
                />
              </div>
            ) : liveMatch ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <Card className="overflow-hidden border-primary/30 bg-card/80 shadow-2xl shadow-primary/10 backdrop-blur">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-3">
                      <Badge variant="success" className="gap-1.5">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                        LIVE NOW
                      </Badge>
                      <span className="truncate text-xs text-muted-foreground">
                        {liveMatch.tournament}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between gap-3 sm:gap-6">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                          {liveMatch.teamA.short}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            <TeamLink name={liveMatch.teamA.name} className="font-semibold" />
                          </div>
                          <div className="text-2xl font-bold text-primary">{liveMatch.teamA.score}</div>
                          <div className="text-xs text-muted-foreground">({liveMatch.teamA.overs} ov)</div>
                        </div>
                      </div>

                      <div className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">vs</div>

                      <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            <TeamLink name={liveMatch.teamB.name} className="font-semibold" />
                          </div>
                          <div className="text-2xl font-bold">{liveMatch.teamB.score}</div>
                          <div className="text-xs text-muted-foreground">({liveMatch.teamB.overs} ov)</div>
                        </div>
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold">
                          {liveMatch.teamB.short}
                        </div>
                      </div>
                    </div>

                    {liveMatch.chase ? (
                      <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary sm:text-sm">
                        <TeamLink name={liveMatch.chase.battingTeam} className="font-semibold" /> need{" "}
                        {liveMatch.chase.runsNeeded} runs from {liveMatch.chase.ballsLeft} balls
                      </p>
                    ) : (
                      <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary sm:text-sm">
                        Match in progress
                      </p>
                    )}

                    <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {liveMatch.venue}
                      </span>
                      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/tournaments/${liveMatch.tournamentSlug}`}>Follow live tournament</Link>
                        </Button>
                        <Button size="sm" asChild>
                          <Link to={`/matches/${liveMatch.id}`}>Follow live match</Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="mx-auto mt-10 max-w-xl text-left">
                <Card className="border-dashed border-border/70 bg-card/60">
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                    <Badge variant="secondary" className="gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                      No live matches ongoing
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                      At the moment there are no matches in progress. Check the tournament fixtures or upcoming schedule.
                    </p>
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/matches">View all matches</Link>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold sm:text-4xl">Everything in One Place</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            From the first ball to the final, follow the whole tournament here
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-primary/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Tournaments</CardTitle>
              <CardDescription>League and knockout tournaments with groups, fixtures and points tables</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-blue-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <CardTitle>Live Scorecards</CardTitle>
              <CardDescription>Ball-by-ball scorecards that update live on match day</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-purple-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
                <BarChart3 className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <CardTitle>Player Statistics</CardTitle>
              <CardDescription>Batting and bowling numbers built from every completed scorecard</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-amber-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-500/10">
                <Users className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <CardTitle>Leaderboards</CardTitle>
              <CardDescription>Top run scorers, wicket takers and team rankings at a glance</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Stats Preview */}
      <section className="border-y border-border/40 bg-card/30">
        <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  role="status"
                  aria-live="polite"
                  aria-label="Loading statistics"
                  className="text-center"
                >
                  <Skeleton className="mx-auto mb-2 h-10 w-20" />
                  <Skeleton className="mx-auto h-3.5 w-24" />
                </div>
              ))
            ) : (
              <>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.tournaments}</div>
                  <div className="text-sm text-muted-foreground">Tournaments</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.teams}</div>
                  <div className="text-sm text-muted-foreground">Teams</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.players}</div>
                  <div className="text-sm text-muted-foreground">Players</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.liveMatches}</div>
                  <div className="text-sm text-muted-foreground">Live Matches</div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-primary/10" />
          <CardContent className="relative flex flex-col items-center gap-6 py-16 text-center">
            <h2 className="text-3xl font-bold sm:text-4xl">Ready to Get Started?</h2>
            <p className="max-w-2xl text-lg text-muted-foreground">
              Explore tournaments, track live matches, and explore player and team statistics
            </p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/tournaments">Browse All Tournaments</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/leaderboards">View Leaderboards</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
