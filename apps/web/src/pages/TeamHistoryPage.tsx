import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import {
  findTeamBySlug,
  teamForm,
  teamMatches,
  teamSquad,
  type DemoMatch,
  type TeamRecord,
} from "@/data/teams"
import { initials, roleLabels } from "@/data/players"
import {
  ArrowLeft,
  BarChart3,
  Shield,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react"
import type { ReactNode } from "react"

function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string
  value: string | number
  hint?: string
  icon?: ReactNode
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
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

function outcomeFor(team: TeamRecord, match: DemoMatch) {
  if (match.status !== "COMPLETED" || !match.result) return null
  if (match.result.toLowerCase().includes("tied")) {
    return { label: "Tied", variant: "warning" as const }
  }
  return match.result.startsWith(team.name)
    ? { label: "Won", variant: "success" as const }
    : { label: "Lost", variant: "secondary" as const }
}

export function TeamHistoryPage() {
  const { slug } = useParams()
  const team = findTeamBySlug(slug)

  if (!team) {
    return <TeamNotFound slug={slug} />
  }

  const s = team.stats
  const squad = teamSquad(team)
  const matches = teamMatches(team)
  const form = teamForm(team)
  const winRate = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/teams">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All teams
        </Link>
      </Button>

      {/* Identity ---------------------------------------------------------- */}
      <Card className="mb-8 overflow-hidden">
        <div
          className="h-2 w-full"
          style={{
            backgroundImage: `linear-gradient(to right, ${team.color}, #34d399)`,
          }}
        />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl text-3xl font-bold text-white shadow-lg"
              style={{ backgroundColor: team.color }}
              aria-hidden="true"
            >
              {team.short}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold sm:text-4xl">{team.name}</h1>
                <Badge variant="secondary">Est. {team.founded}</Badge>
                <Badge variant="outline">{team.homeGround}</Badge>
              </div>
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>
                  Captain <PlayerLink name={team.captain} className="text-foreground" />
                </span>
                <span>Coach {team.coach}</span>
                <span>
                  {team.tournaments} tournament{team.tournaments === 1 ? "" : "s"}
                </span>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {team.about}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/50 pt-6 sm:grid-cols-4">
            <HeaderHighlight label="League position" value={`#${s.position}`} />
            <HeaderHighlight label="Played" value={s.played} />
            <HeaderHighlight label="Won" value={s.won} />
            <HeaderHighlight label="Titles" value={s.titles} />
          </div>
        </CardContent>
      </Card>

      {/* Headline numbers --------------------------------------------------- */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Win rate"
          value={`${winRate}%`}
          hint={`${s.won} wins from ${s.played} matches`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          label="Points"
          value={s.points}
          hint={`${s.tied} tied · ${s.noResult} no result`}
          icon={<Trophy className="h-4 w-4" />}
        />
        <StatCard
          label="Net run rate"
          value={s.nrr}
          hint="Across the current season"
          icon={<BarChart3 className="h-4 w-4" />}
        />
        <StatCard
          label="Squad size"
          value={team.squadSize}
          hint={`${squad.length} players with profiles`}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      {/* Record, club info, honours ----------------------------------------- */}
      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Season record</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <InfoRow label="Position" value={`#${s.position}`} />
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
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Club information</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <InfoRow label="Founded" value={team.founded} />
            <InfoRow label="Home ground" value={team.homeGround} />
            <InfoRow label="Captain" value={<PlayerLink name={team.captain} />} />
            <InfoRow label="Coach" value={team.coach} />
            <InfoRow label="Squad size" value={team.squadSize} />
            <InfoRow
              label="Tournaments"
              value={`${team.tournaments} entered`}
            />
            <InfoRow
              label="Team colours"
              value={
                <span className="inline-flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: team.color }}
                    aria-hidden="true"
                  />
                  {team.short}
                </span>
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Honours & form</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="space-y-3">
              {team.honors.map((honor) => (
                <div key={`${honor.label}-${honor.season}`} className="flex items-start gap-3">
                  <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <div className="text-sm font-semibold">{honor.label}</div>
                    <div className="text-xs text-muted-foreground">{honor.season}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-border/40 pt-4">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Recent form
              </div>
              {form.length === 0 ? (
                <p className="text-sm text-muted-foreground">No completed matches yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {form.map((result, index) => (
                    <Badge
                      key={`${result}-${index}`}
                      variant={
                        result === "W" ? "success" : result === "T" ? "warning" : "secondary"
                      }
                      className="h-7 w-7 justify-center p-0"
                      title={result === "W" ? "Won" : result === "T" ? "Tied" : "Lost"}
                    >
                      {result}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Match history ------------------------------------------------------ */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-lg">Matches & results</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {matches.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">
              No matches have been recorded for this team yet.
            </p>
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
                  {matches.map((match) => {
                    const opponent =
                      match.teamA === team.name ? match.teamB : match.teamA
                    const outcome = outcomeFor(team, match)
                    return (
                      <TableRow key={match.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          <div>{match.date}</div>
                          <div className="text-xs">{match.venue}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {match.tournament}
                        </TableCell>
                        <TableCell>
                          <TeamLink name={opponent} />
                        </TableCell>
                        <TableCell>
                          {outcome ? (
                            <div className="flex flex-col gap-1">
                              <Badge variant={outcome.variant} className="w-fit">
                                {outcome.label}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {match.result}
                              </span>
                            </div>
                          ) : (
                            <Badge variant="warning" className="w-fit">
                              Upcoming
                            </Badge>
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
          <p className="px-6 pt-4 text-xs text-muted-foreground">
            Results are shown from the shared demo scorecards until the scoring API is connected.
          </p>
        </CardContent>
      </Card>

      {/* Squad -------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Squad</CardTitle>
        </CardHeader>
        <CardContent>
          {squad.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No player profiles have been recorded for this team yet.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {squad.map((player) => (
                  <div
                    key={player.slug}
                    className="flex items-center gap-4 rounded-xl border border-border/60 bg-accent/20 p-4"
                  >
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                      style={{ backgroundColor: player.teamColor }}
                      aria-hidden="true"
                    >
                      {initials(player.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">
                        <PlayerLink name={player.name} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {roleLabels[player.role]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {player.stats.runs} runs · {player.stats.wickets} wkts
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Showing {squad.length} of {team.squadSize} squad members with recorded profiles.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function TeamNotFound({ slug }: { slug?: string }) {
  return (
    <div className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
            <Shield className="h-7 w-7 text-muted-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Team not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {slug ? `No team history matches "${slug}".` : "No team was specified."}
            </p>
          </div>
          <Button asChild>
            <Link to="/teams">Browse all teams</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
