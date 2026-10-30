import { Link, useNavigate, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { players } from "@/data/players"
import { demoMatches, findTeamByName } from "@/data/teams"
import { Calendar, MapPin, Trophy, ArrowLeft, Users } from "lucide-react"

const standings = [
  { pos: 1, team: "Warriors CC", p: 6, w: 5, l: 1, t: 0, nr: 0, pts: 10, nrr: "+1.452" },
  { pos: 2, team: "Eagles United", p: 6, w: 4, l: 2, t: 0, nr: 0, pts: 8, nrr: "+0.873" },
  { pos: 3, team: "Titans FC", p: 5, w: 3, l: 2, t: 0, nr: 0, pts: 6, nrr: "+0.215" },
  { pos: 4, team: "Strikers", p: 6, w: 2, l: 3, t: 1, nr: 0, pts: 5, nrr: "-0.342" },
  { pos: 5, team: "Lions CC", p: 6, w: 2, l: 4, t: 0, nr: 0, pts: 4, nrr: "-0.688" },
  { pos: 6, team: "Phoenix XI", p: 5, w: 1, l: 3, t: 1, nr: 0, pts: 3, nrr: "-1.102" },
]

const fixtures = demoMatches

const topRunScorers = [...players]
  .sort((a, b) => b.stats.runs - a.stats.runs)
  .slice(0, 3)
  .map((p) => ({ name: p.name, team: p.team, runs: p.stats.runs, avg: p.stats.average }))

const topWicketTakers = [...players]
  .sort((a, b) => b.stats.wickets - a.stats.wickets)
  .slice(0, 3)
  .map((p) => ({ name: p.name, team: p.team, wickets: p.stats.wickets, avg: p.stats.bowlingAverage }))

export function TournamentDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const name = slug
    ? slug
        .split("-")
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(" ")
    : "Tournament"

  const openTeamHistory = (teamName: string) => {
    const team = findTeamByName(teamName)
    if (team) navigate(`/teams/${team.slug}`)
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/tournaments">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All tournaments
        </Link>
      </Button>

      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <Badge variant="success">In Progress</Badge>
            <Badge variant="outline">League · T20</Badge>
          </div>
          <h1 className="text-3xl font-bold sm:text-4xl">{name}</h1>
          <p className="mt-2 text-muted-foreground">6 teams · 28 matches · Season 2026</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={`/teams?tournament=${slug}`}>
              <Users className="mr-2 h-4 w-4" />
              Teams
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/leaderboards">
              <Trophy className="mr-2 h-4 w-4" />
              Leaderboards
            </Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="standings">
        <TabsList className="mb-6 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="standings">Standings</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures & Results</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        <TabsContent value="standings">
          <Card>
            <CardHeader>
              <CardTitle>Points Table</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Team</TableHead>
                      <TableHead className="text-right">P</TableHead>
                      <TableHead className="text-right">W</TableHead>
                      <TableHead className="text-right">L</TableHead>
                      <TableHead className="text-right">T</TableHead>
                      <TableHead className="text-right">NR</TableHead>
                      <TableHead className="text-right">Pts</TableHead>
                      <TableHead className="text-right">NRR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {standings.map((row) => (
                      <TableRow
                        key={row.team}
                        role="link"
                        tabIndex={0}
                        aria-label={`View ${row.team} history`}
                        onClick={() => openTeamHistory(row.team)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()
                            openTeamHistory(row.team)
                          }
                        }}
                        className="group cursor-pointer focus-visible:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <TableCell>
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                            {row.pos}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">
                          <span className="font-semibold underline-offset-4 group-hover:text-primary group-hover:underline">
                            {row.team}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.p}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.w}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.l}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.t}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.nr}</TableCell>
                        <TableCell className="text-right text-base font-bold text-primary">{row.pts}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{row.nrr}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fixtures">
          <div className="space-y-3">
            {fixtures.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 items-center gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-semibold">
                        <TeamLink name={m.teamA} className="font-semibold" />
                      </span>
                      <span className="font-semibold">
                        <TeamLink name={m.teamB} className="font-semibold" />
                      </span>
                    </div>
                    <Badge variant={m.status === "COMPLETED" ? "secondary" : "warning"}>
                      {m.status === "COMPLETED" ? "Result" : "Scheduled"}
                    </Badge>
                  </div>
                  <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:items-end">
                    {m.result ? (
                      <span className="font-medium text-foreground">{m.result}</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        {m.date}
                      </span>
                    )}
                    <span className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      {m.venue}
                    </span>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/matches/${m.id}`}>Scorecard</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="stats">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Most Runs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topRunScorers.map((p, i) => (
                  <div key={p.name} className="flex items-center justify-between rounded-lg bg-accent/40 px-3 py-2">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-primary">{i + 1}</span>
                      <div>
                        <div className="text-sm font-medium"><PlayerLink name={p.name} /></div>
                        <div className="text-xs text-muted-foreground">
                          <TeamLink name={p.team} />
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{p.runs}</div>
                      <div className="text-xs text-muted-foreground">Avg {p.avg}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Most Wickets</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topWicketTakers.map((p, i) => (
                  <div key={p.name} className="flex items-center justify-between rounded-lg bg-accent/40 px-3 py-2">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-primary">{i + 1}</span>
                      <div>
                        <div className="text-sm font-medium"><PlayerLink name={p.name} /></div>
                        <div className="text-xs text-muted-foreground">
                          <TeamLink name={p.team} />
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{p.wickets}</div>
                      <div className="text-xs text-muted-foreground">Avg {p.avg}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
