import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TeamLink } from "@/components/TeamLink"
import { Trophy, Calendar, Users, BarChart3, ArrowRight, Activity, MapPin } from "lucide-react"

const liveMatch = {
  id: 1,
  tournament: "Step Up Unity Summer League 2026",
  tournamentSlug: "summer-league-2026",
  teamA: { name: "Warriors CC", short: "WAR", score: "145/6", overs: "20.0" },
  teamB: { name: "Eagles United", short: "EAG", score: "78/3", overs: "12.4" },
  runsNeeded: 68,
  ballsLeft: 44,
  venue: "Unity Ground A",
}

export function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent" />
        <div className="container relative mx-auto px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
          <div className="mx-auto max-w-4xl text-center">
            <Badge variant="success" className="mb-6">
              <Activity className="mr-1 h-3 w-3" />
              Live Cricket Tournament Platform
            </Badge>
            <h1 className="mb-6 text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              Step Up <span className="text-primary">Unity</span>
              <br />
              <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl">Cricket Tournament Platform</span>
            </h1>
            <p className="mb-10 text-lg text-muted-foreground sm:text-xl">
              Full scorecard-style scoring, derived statistics from facts only, real-time standings,
              comprehensive leaderboards, and powerful admin tools. Built for complete accuracy and transparency.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
              <Button size="lg" asChild className="group">
                <Link to="/tournaments">
                  Browse Tournaments
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/matches">View Live Matches</Link>
              </Button>
            </div>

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
                        <div className="text-2xl font-bold text-primary">
                          {liveMatch.teamA.score}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          ({liveMatch.teamA.overs} ov)
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      vs
                    </div>

                    <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">
                          <TeamLink name={liveMatch.teamB.name} className="font-semibold" />
                        </div>
                        <div className="text-2xl font-bold">{liveMatch.teamB.score}</div>
                        <div className="text-xs text-muted-foreground">
                          ({liveMatch.teamB.overs} ov)
                        </div>
                      </div>
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold">
                        {liveMatch.teamB.short}
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary sm:text-sm">
                    <TeamLink name={liveMatch.teamB.name} className="font-semibold" /> need{" "}
                    {liveMatch.runsNeeded} runs from{" "}
                    {liveMatch.ballsLeft} balls
                  </p>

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
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold sm:text-4xl">Everything You Need</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            A complete cricket tournament management system with end-to-end coverage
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
              <CardDescription>Manage leagues, groups, and knockout formats with full control</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-blue-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Calendar className="h-6 w-6 text-blue-400" />
              </div>
              <CardTitle>Scorecard Scoring</CardTitle>
              <CardDescription>Mobile-first scoring wizard with complete validation and audit trail</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-purple-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
                <BarChart3 className="h-6 w-6 text-purple-400" />
              </div>
              <CardTitle>Derived Stats</CardTitle>
              <CardDescription>All career and tournament stats computed from facts only, always accurate</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-amber-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-500/10">
                <Users className="h-6 w-6 text-amber-400" />
              </div>
              <CardTitle>Leaderboards</CardTitle>
              <CardDescription>Rankings with proper qualification rules, averages, and run rates</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Stats Preview */}
      <section className="border-y border-border/40 bg-card/30">
        <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="text-center">
              <div className="mb-2 text-4xl font-bold text-primary">100%</div>
              <div className="text-sm text-muted-foreground">Facts-Based Stats</div>
            </div>
            <div className="text-center">
              <div className="mb-2 text-4xl font-bold text-primary">Full</div>
              <div className="text-sm text-muted-foreground">Scorecard Audit Trail</div>
            </div>
            <div className="text-center">
              <div className="mb-2 text-4xl font-bold text-primary">Mobile</div>
              <div className="text-sm text-muted-foreground">First Scoring Wizard</div>
            </div>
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
              Explore tournaments, track live matches, and dive into comprehensive cricket statistics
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
