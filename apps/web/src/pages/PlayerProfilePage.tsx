import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ArrowLeft,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Shield,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  UserX,
} from "lucide-react"
import type { ReactNode } from "react"
import { findPlayerBySlug, initials, roleLabels } from "@/data/players"
import { TeamLink } from "@/components/TeamLink"

function format(value: number | null, digits = 2, fallback = "—") {
  return value === null || Number.isNaN(value) ? fallback : value.toFixed(digits)
}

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

function CareerRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  )
}

function HeaderHighlight({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <div className="text-2xl font-bold tabular-nums text-primary">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

export function PlayerProfilePage() {
  const { slug } = useParams()
  const player = findPlayerBySlug(slug)
  const [activeTournamentFilter, setActiveTournamentFilter] = useState<string>("ALL")
  const [expandedTournament, setExpandedTournament] = useState<string | null>(null)

  if (!player) {
    return <PlayerNotFound slug={slug} />
  }

  const s = player.stats
  const dismissals = s.catches + s.stumpings + s.runOuts
  const tournamentsCount = player.tournamentHistory?.length || s.tournamentsCount || 1

  const history = player.tournamentHistory || [
    {
      tournamentSlug: "summer-league-2026",
      tournamentName: "Step Up Unity Summer League 2026",
      season: "2026",
      team: player.team,
      matches: s.matches,
      runs: s.runs,
      wickets: s.wickets,
      highScore: s.highScore,
      bestFigures: s.bestFigures,
      performances: player.recent,
    },
  ]

  const displayedPerformances =
    activeTournamentFilter === "ALL"
      ? player.recent
      : history.find((t) => t.tournamentSlug === activeTournamentFilter)?.performances || player.recent

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/players">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All players
        </Link>
      </Button>

      {/* Identity Card ---------------------------------------------------- */}
      <Card className="mb-8 overflow-hidden">
        <div
          className="h-2 w-full"
          style={{
            backgroundImage: `linear-gradient(to right, ${player.teamColor || "#3b82f6"}, #34d399)`,
          }}
        />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl text-3xl font-bold text-white shadow-lg"
              style={{ backgroundColor: player.teamColor || "#3b82f6" }}
              aria-hidden="true"
            >
              {initials(player.name)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2 sm:gap-3">
                <h1 className="text-3xl font-bold sm:text-4xl text-foreground">
                  {player.name}
                </h1>
                <Badge
                  variant="outline"
                  className="font-mono text-sm px-2.5 py-0.5 border-primary/50 text-primary font-bold shadow-sm"
                >
                  ID: {player.playerId}
                </Badge>
                <Badge variant="secondary">{roleLabels[player.role]}</Badge>
                {player.team !== "Free Agent" ? (
                  <Badge variant="outline">
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: player.teamColor }}
                      aria-hidden="true"
                    />
                    <TeamLink name={player.team} />
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-muted-foreground">
                    Available for team selection
                  </Badge>
                )}
              </div>

              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>{player.battingStyle}</span>
                <span>•</span>
                <span>{player.bowlingStyle}</span>
                <span>•</span>
                <span>Age {player.age}</span>
                <span>•</span>
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <UserCheck className="h-3.5 w-3.5" />
                  Permanent Profile
                </span>
              </div>

              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {player.bio}
              </p>
            </div>
          </div>

          {/* Quick Stats Highlights */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/50 pt-6 sm:grid-cols-4">
            <HeaderHighlight label="Tournaments" value={tournamentsCount} />
            <HeaderHighlight label="Career Matches" value={s.matches} />
            <HeaderHighlight label="Career Runs" value={s.runs} />
            <HeaderHighlight label="Career Wickets" value={s.wickets} />
          </div>
        </CardContent>
      </Card>

      {/* Headline Numbers -------------------------------------------------- */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Batting average"
          value={format(s.average)}
          hint={`${s.runs} runs in ${s.innings} innings`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          label="Strike rate"
          value={format(s.strikeRate, 1)}
          hint={`${s.fours} fours · ${s.sixes} sixes`}
          icon={<BarChart3 className="h-4 w-4" />}
        />
        <StatCard
          label="Bowling average"
          value={format(s.bowlingAverage)}
          hint={`${s.wickets} wickets · best ${s.bestFigures}`}
          icon={<Target className="h-4 w-4" />}
        />
        <StatCard
          label="Economy"
          value={format(s.economy)}
          hint={`${s.overs} overs bowled`}
          icon={<Award className="h-4 w-4" />}
        />
      </div>

      {/* Career Breakdown -------------------------------------------------- */}
      <div className="mb-10 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Batting Statistics</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Matches played" value={s.matches} />
            <CareerRow label="Innings" value={s.innings} />
            <CareerRow label="Total runs" value={s.runs} />
            <CareerRow label="High score" value={s.highScore} />
            <CareerRow label="Batting average" value={format(s.average)} />
            <CareerRow label="Strike rate" value={format(s.strikeRate, 1)} />
            <CareerRow label="Fifties" value={s.fifties} />
            <CareerRow label="Hundreds" value={s.hundreds} />
            <CareerRow label="Fours / Sixes" value={`${s.fours} / ${s.sixes}`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Bowling Statistics</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Bowling innings" value={s.bowlingInnings} />
            <CareerRow label="Overs bowled" value={s.overs} />
            <CareerRow label="Runs conceded" value={s.runsConceded} />
            <CareerRow label="Wickets taken" value={s.wickets} />
            <CareerRow label="Best figures" value={s.bestFigures} />
            <CareerRow label="Bowling average" value={format(s.bowlingAverage)} />
            <CareerRow label="Economy rate" value={format(s.economy)} />
            <CareerRow label="Strike rate" value={format(s.bowlingStrikeRate, 1)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Overall & Fielding</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Permanent Player ID" value={<span className="font-mono font-bold text-primary">{player.playerId}</span>} />
            <CareerRow label="Tournaments participated" value={tournamentsCount} />
            <CareerRow label="Total matches played" value={s.matches} />
            <CareerRow label="Catches" value={s.catches} />
            <CareerRow label="Stumpings" value={s.stumpings} />
            <CareerRow label="Run-outs" value={s.runOuts} />
            <CareerRow label="Total dismissals" value={dismissals} />
            <CareerRow label="Player of the Match" value={s.playerOfMatch} />
          </CardContent>
        </Card>
      </div>

      {/* Tournament History Section (Requirement 5) ----------------------- */}
      <Card className="mb-10">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <History className="h-4 w-4" />
                <span>Career Record Across Competitions</span>
              </div>
              <CardTitle className="text-xl">Tournament History</CardTitle>
            </div>
            <p className="text-xs text-muted-foreground">
              Participated in {tournamentsCount} tournament{tournamentsCount === 1 ? "" : "s"}
            </p>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tournament</TableHead>
                  <TableHead>Season</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">Matches</TableHead>
                  <TableHead className="text-right">Runs</TableHead>
                  <TableHead className="text-right">High Score</TableHead>
                  <TableHead className="text-right">Wickets</TableHead>
                  <TableHead className="text-right">Best Bowling</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((tourney) => (
                  <TableRow key={tourney.tournamentSlug}>
                    <TableCell className="font-semibold">
                      <Link
                        to={`/tournaments/${tourney.tournamentSlug}`}
                        className="hover:text-primary transition-colors underline-offset-4 hover:underline"
                      >
                        {tourney.tournamentName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{tourney.season}</TableCell>
                    <TableCell>
                      <TeamLink name={tourney.team} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{tourney.matches}</TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-primary">{tourney.runs}</TableCell>
                    <TableCell className="text-right tabular-nums">{tourney.highScore}</TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">{tourney.wickets}</TableCell>
                    <TableCell className="text-right tabular-nums">{tourney.bestFigures}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setExpandedTournament(
                            expandedTournament === tourney.tournamentSlug
                              ? null
                              : tourney.tournamentSlug,
                          )
                        }
                        className="text-xs h-8"
                      >
                        {expandedTournament === tourney.tournamentSlug ? (
                          <>Hide matches <ChevronUp className="ml-1 h-3.5 w-3.5" /></>
                        ) : (
                          <>View matches <ChevronDown className="ml-1 h-3.5 w-3.5" /></>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Expanded Tournament Breakdown */}
          {expandedTournament ? (
            <div className="rounded-xl border border-border/80 bg-secondary/30 p-4 animate-in fade-in duration-200">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-bold">
                  Match Performances in{" "}
                  {history.find((t) => t.tournamentSlug === expandedTournament)?.tournamentName}
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedTournament(null)}
                  className="text-xs h-7"
                >
                  Close
                </Button>
              </div>
              <div className="space-y-2">
                {history
                  .find((t) => t.tournamentSlug === expandedTournament)
                  ?.performances.map((m) => (
                    <div
                      key={`${m.matchId}-${m.date}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card p-2.5 text-xs border border-border/50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{m.date}</span>
                        <span>vs <strong>{m.opponent}</strong></span>
                        {m.playerOfMatch ? (
                          <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                            POM
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <span>Bat: <strong className="text-foreground">{m.batting}</strong></span>
                        <span>Bowl: <strong className="text-foreground">{m.bowling}</strong></span>
                        <span className="text-primary font-medium">{m.result}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Recent Match Performances ----------------------------------------- */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Recent Match Performances</CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Filter by:</span>
              <select
                value={activeTournamentFilter}
                onChange={(e) => setActiveTournamentFilter(e.target.value)}
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs ring-offset-background"
              >
                <option value="ALL">All Competitions</option>
                {history.map((t) => (
                  <option key={t.tournamentSlug} value={t.tournamentSlug}>
                    {t.tournamentName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {displayedPerformances.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">
              No completed matches recorded for this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Batting</TableHead>
                    <TableHead>Bowling / Fielding</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="text-right">Scorecard</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedPerformances.map((match) => (
                    <TableRow key={`${match.matchId}-${match.date}`}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {match.date}
                      </TableCell>
                      <TableCell className="font-medium">
                        <TeamLink name={match.opponent} />
                        {match.playerOfMatch ? (
                          <Badge variant="success" className="ml-2">
                            POM
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {match.batting}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                        {match.bowling}
                      </TableCell>
                      <TableCell
                        className={
                          match.result.startsWith("Won")
                            ? "whitespace-nowrap text-emerald-400 font-medium"
                            : "whitespace-nowrap text-muted-foreground"
                        }
                      >
                        {match.result}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="link" size="sm" asChild>
                          <Link to={`/matches/${match.matchId}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="px-6 pt-4 text-xs text-muted-foreground">
            Career statistics update automatically as each match scorecard is finalized. Contact numbers and private details are restricted to authorized admins.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function PlayerNotFound({ slug }: { slug?: string }) {
  return (
    <div className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
            <UserX className="h-7 w-7 text-muted-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Player not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {slug ? `No player profile matches "${slug}".` : "No player was specified."}
            </p>
          </div>
          <Button asChild>
            <Link to="/players">Browse all players</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
