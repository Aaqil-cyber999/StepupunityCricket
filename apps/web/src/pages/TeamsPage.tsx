import { useMemo } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowRight, Trophy, Users, Shield, MapPin, Calendar } from "lucide-react"
import {
  getTeamsByTournament,
  tournamentsList,
  type TeamRecord,
} from "@/data/teams"

export function TeamsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedSlug = searchParams.get("tournament") || "summer-league-2026"

  const selectedTournament = useMemo(
    () => tournamentsList.find((t) => t.slug === selectedSlug),
    [selectedSlug],
  )

  const displayedTeams = useMemo(
    () => getTeamsByTournament(selectedSlug),
    [selectedSlug],
  )

  const handleSelectTournament = (slug: string) => {
    if (slug === "all") {
      setSearchParams({ tournament: "all" })
    } else {
      setSearchParams({ tournament: slug })
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "IN_PROGRESS":
        return <Badge variant="success">In Progress</Badge>
      case "REGISTRATION_OPEN":
        return <Badge variant="warning">Registration Open</Badge>
      case "COMPLETED":
        return <Badge variant="secondary">Completed</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="mb-2 text-4xl font-bold tracking-tight">Teams</h1>
        <p className="text-lg text-muted-foreground">
          Select a tournament first to view the participating teams and squads.
        </p>
      </div>

      {/* Tournament Selection Section */}
      <div className="mb-8 rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Trophy className="h-4 w-4" />
              <span>Step 1: Choose Tournament</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold text-foreground">
                {selectedSlug === "all"
                  ? "All Tournaments"
                  : selectedTournament?.name ?? "Selected Tournament"}
              </h2>
              {selectedTournament ? getStatusBadge(selectedTournament.status) : null}
            </div>
            {selectedTournament ? (
              <p className="text-xs text-muted-foreground">
                {selectedTournament.format} · Season {selectedTournament.season} ·{" "}
                {displayedTeams.length} teams competing
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Showing all {displayedTeams.length} registered clubs across all competitions
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <label htmlFor="tournament-select" className="sr-only">
              Select Tournament
            </label>
            <select
              id="tournament-select"
              value={selectedSlug}
              onChange={(e) => handleSelectTournament(e.target.value)}
              className="flex h-10 min-w-[240px] rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {tournamentsList.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
              <option value="all">All Tournaments (All Clubs)</option>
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

        {/* Quick-switch Buttons */}
        <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t border-border/50">
          <span className="self-center text-xs text-muted-foreground mr-1">Quick select:</span>
          {tournamentsList.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => handleSelectTournament(t.slug)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedSlug === t.slug
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
              }`}
            >
              {t.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectTournament("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              selectedSlug === "all"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            }`}
          >
            All Tournaments
          </button>
        </div>
      </div>

      {/* Teams Grid */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xl font-bold tracking-tight">
          Participating Teams
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            ({displayedTeams.length})
          </span>
        </h3>
      </div>

      {displayedTeams.length === 0 ? (
        <Card className="p-8 text-center">
          <CardContent className="space-y-3">
            <Users className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="text-base font-semibold">No teams found</p>
            <p className="text-sm text-muted-foreground">
              No teams are currently registered for this tournament.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {displayedTeams.map((team: TeamRecord) => (
            <Link
              key={team.slug}
              to={`/teams/${team.slug}`}
              className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-primary/10 group-hover:shadow-xl">
                <CardHeader>
                  <div className="flex items-center gap-4">
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl text-2xl font-bold text-white shadow-sm"
                      style={{ backgroundColor: team.color }}
                      aria-hidden="true"
                    >
                      {team.short}
                    </div>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="flex items-center gap-1 group-hover:text-primary truncate">
                        <span className="truncate">{team.name}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </CardTitle>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge variant="outline">{team.short}</Badge>
                        <span className="text-xs text-muted-foreground truncate">
                          Capt: {team.captain}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      <span>{team.squadSize} Squad</span>
                    </div>
                    <div>•</div>
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="truncate">{team.homeGround}</span>
                    </div>
                  </div>

                  {/* Tournament Record Preview */}
                  {selectedSlug === "summer-league-2026" ? (
                    <div className="grid grid-cols-4 rounded-lg bg-secondary/50 p-2 text-center text-xs">
                      <div>
                        <div className="font-bold text-foreground">#{team.stats.position}</div>
                        <div className="text-[10px] text-muted-foreground">Rank</div>
                      </div>
                      <div>
                        <div className="font-bold text-foreground">{team.stats.played}</div>
                        <div className="text-[10px] text-muted-foreground">Played</div>
                      </div>
                      <div>
                        <div className="font-bold text-foreground">{team.stats.won}</div>
                        <div className="text-[10px] text-muted-foreground">Won</div>
                      </div>
                      <div>
                        <div className="font-bold text-primary">{team.stats.points}</div>
                        <div className="text-[10px] text-muted-foreground">Pts</div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-lg bg-secondary/40 px-3 py-2 text-xs">
                      <span className="text-muted-foreground">Overall Titles</span>
                      <span className="flex items-center gap-1 font-semibold text-primary">
                        <Trophy className="h-3.5 w-3.5" />
                        {team.stats.titles}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
