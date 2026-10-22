import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  ArrowLeft,
  Award,
  BarChart3,
  Target,
  TrendingUp,
  UserX,
} from "lucide-react"
import type { ReactNode } from "react"
import { findPlayerBySlug, initials, roleLabels } from "@/data/players"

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

function CareerRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  )
}

export function PlayerProfilePage() {
  const { slug } = useParams()
  const player = findPlayerBySlug(slug)

  if (!player) {
    return <PlayerNotFound slug={slug} />
  }

  const s = player.stats
  const dismissals = s.catches + s.stumpings + s.runOuts

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/players">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All players
        </Link>
      </Button>

      {/* Identity ---------------------------------------------------------- */}
      <Card className="mb-8 overflow-hidden">
        <div
          className="h-2 w-full"
          style={{
            backgroundImage: `linear-gradient(to right, ${player.teamColor}, #34d399)`,
          }}
        />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl text-3xl font-bold text-white shadow-lg"
              style={{ backgroundColor: player.teamColor }}
              aria-hidden="true"
            >
              {initials(player.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold sm:text-4xl">{player.name}</h1>
                <Badge variant="secondary">{roleLabels[player.role]}</Badge>
                <Badge variant="outline">
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: player.teamColor }}
                    aria-hidden="true"
                  />
                  {player.team}
                </Badge>
              </div>
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>{player.battingStyle}</span>
                <span>{player.bowlingStyle}</span>
                <span>Age {player.age}</span>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {player.bio}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/50 pt-6 sm:grid-cols-4">
            <HeaderHighlight label="Matches" value={s.matches} />
            <HeaderHighlight label="Runs" value={s.runs} />
            <HeaderHighlight label="Wickets" value={s.wickets} />
            <HeaderHighlight label="Player of the Match" value={s.playerOfMatch} />
          </div>
        </CardContent>
      </Card>

      {/* Headline numbers --------------------------------------------------- */}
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

      {/* Career breakdown -------------------------------------------------- */}
      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Batting</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Innings" value={s.innings} />
            <CareerRow label="Runs" value={s.runs} />
            <CareerRow label="High score" value={s.highScore} />
            <CareerRow label="Average" value={format(s.average)} />
            <CareerRow label="Strike rate" value={format(s.strikeRate, 1)} />
            <CareerRow label="Fifties" value={s.fifties} />
            <CareerRow label="Hundreds" value={s.hundreds} />
            <CareerRow label="Fours / sixes" value={`${s.fours} / ${s.sixes}`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Bowling</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Bowling innings" value={s.bowlingInnings} />
            <CareerRow label="Overs" value={s.overs} />
            <CareerRow label="Runs conceded" value={s.runsConceded} />
            <CareerRow label="Wickets" value={s.wickets} />
            <CareerRow label="Best figures" value={s.bestFigures} />
            <CareerRow label="Average" value={format(s.bowlingAverage)} />
            <CareerRow label="Economy" value={format(s.economy)} />
            <CareerRow label="Strike rate" value={format(s.bowlingStrikeRate, 1)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Fielding & honours</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Catches" value={s.catches} />
            <CareerRow label="Stumpings" value={s.stumpings} />
            <CareerRow label="Run-outs" value={s.runOuts} />
            <CareerRow label="Total dismissals" value={dismissals} />
            <CareerRow label="Player of the Match" value={s.playerOfMatch} />
            <CareerRow label="Matches played" value={s.matches} />
            <CareerRow label="Role" value={roleLabels[player.role]} />
            <CareerRow label="Team" value={player.team} />
          </CardContent>
        </Card>
      </div>

      {/* Recent form ------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent performances</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {player.recent.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">
              No completed matches recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Batting</TableHead>
                    <TableHead>Bowling / fielding</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="text-right">Scorecard</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {player.recent.map((match) => (
                    <TableRow key={`${match.matchId}-${match.date}`}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {match.date}
                      </TableCell>
                      <TableCell className="font-medium">
                        <Link
                          to={`/matches/${match.matchId}`}
                          className="rounded-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {match.opponent}
                        </Link>
                        {match.playerOfMatch ? (
                          <Badge variant="success" className="ml-2">
                            POM
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{match.batting}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                        {match.bowling}
                      </TableCell>
                      <TableCell
                        className={
                          match.result.startsWith("Won")
                            ? "whitespace-nowrap text-emerald-400"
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
            Statistics are derived from completed scorecards. Placeholder figures are shown until
            the scoring API is connected.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function HeaderHighlight({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-2xl font-bold tabular-nums text-primary">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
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
