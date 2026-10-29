import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { ArrowLeft, MapPin, Calendar, AlertCircle } from "lucide-react"

const inningsA = {
  team: "Warriors CC",
  runs: 178,
  wickets: 8,
  overs: "20.0",
  batting: [
    { name: "Rahul Sharma", dismissal: "c Patel b Verma", runs: 64, balls: 42, fours: 6, sixes: 3, sr: 152.38 },
    { name: "Karan Mehta", dismissal: "b Reddy", runs: 32, balls: 28, fours: 3, sixes: 1, sr: 114.29 },
    { name: "Arjun Patel", dismissal: "run out (Singh)", runs: 28, balls: 21, fours: 2, sixes: 1, sr: 133.33 },
    { name: "Vikram Singh", dismissal: "c Mehta b Joshi", runs: 21, balls: 17, fours: 1, sixes: 1, sr: 123.53 },
    { name: "Amit Reddy", dismissal: "not out", runs: 18, balls: 9, fours: 1, sixes: 1, sr: 200.0 },
    { name: "Deepak Joshi", dismissal: "b Verma", runs: 5, balls: 4, fours: 0, sixes: 0, sr: 125.0 },
  ],
  bowling: [
    { name: "Sanjay Verma", overs: "4.0", maidens: 0, runs: 28, wickets: 3, econ: 7.0 },
    { name: "Amit Reddy", overs: "4.0", maidens: 1, runs: 32, wickets: 2, econ: 8.0 },
    { name: "Deepak Joshi", overs: "4.0", maidens: 0, runs: 36, wickets: 1, econ: 9.0 },
    { name: "Manish Gupta", overs: "4.0", maidens: 0, runs: 40, wickets: 1, econ: 10.0 },
    { name: "Rajesh Nair", overs: "4.0", maidens: 0, runs: 39, wickets: 0, econ: 9.75 },
  ],
}

export function MatchDetailPage() {
  const { id } = useParams()

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/matches">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All matches
        </Link>
      </Button>

      <Card className="mb-8 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-primary to-emerald-400" />
        <CardContent className="p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Badge variant="success">Completed</Badge>
            <Badge variant="outline">Match #{id}</Badge>
            <Badge variant="outline">T20 · League</Badge>
          </div>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary">
                WAR
              </div>
              <div>
                <div className="text-lg font-semibold">
                  <TeamLink name="Warriors CC" className="font-semibold" />
                </div>
                <div className="text-3xl font-bold text-primary">178/8</div>
                <div className="text-xs text-muted-foreground">20.0 overs</div>
              </div>
            </div>
            <div className="text-sm font-medium text-muted-foreground">vs</div>
            <div className="flex flex-1 items-center gap-4 sm:justify-end">
              <div className="sm:text-right">
                <div className="text-lg font-semibold">
                  <TeamLink name="Lions CC" className="font-semibold" />
                </div>
                <div className="text-3xl font-bold">154/9</div>
                <div className="text-xs text-muted-foreground">20.0 overs</div>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-secondary text-xl font-bold">
                LIO
              </div>
            </div>
          </div>
          <div className="mt-6 rounded-lg bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
            <TeamLink name="Warriors CC" className="font-semibold" /> won by 24 runs
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Oct 18, 2026
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Unity Ground A
            </span>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="innings1">
        <TabsList className="mb-6">
          <TabsTrigger value="innings1">1st innings</TabsTrigger>
          <TabsTrigger value="innings2">2nd innings</TabsTrigger>
        </TabsList>

        <TabsContent value="innings1" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Batting</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-2 sm:px-3">Batter</TableHead>
                      <TableHead className="hidden px-2 sm:table-cell sm:px-3">Dismissal</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">R</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">B</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">4s</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">6s</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">SR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inningsA.batting.map((b) => (
                      <TableRow key={b.name}>
                        <TableCell className="px-2 sm:px-3">
                          <PlayerLink name={b.name} />
                          <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">
                            {b.dismissal}
                          </span>
                        </TableCell>
                        <TableCell className="hidden px-2 text-muted-foreground sm:table-cell sm:px-3">
                          {b.dismissal}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right font-bold sm:px-3">
                          {b.runs}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">
                          {b.balls}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">
                          {b.fours}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">
                          {b.sixes}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right font-mono text-xs sm:px-3">
                          {b.sr.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-wrap gap-4 border-t border-border/50 px-6 py-3 text-sm">
                <span className="text-muted-foreground">Extras <strong className="text-foreground">10</strong></span>
                <span className="text-muted-foreground">Total <strong className="text-foreground">178/8 (20.0)</strong></span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bowling</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-2 sm:px-3">Bowler</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">O</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">M</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">R</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">W</TableHead>
                      <TableHead className="px-2 text-right sm:px-3">Econ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inningsA.bowling.map((b) => (
                      <TableRow key={b.name}>
                        <TableCell className="px-2 sm:px-3">
                          <PlayerLink name={b.name} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right sm:px-3">{b.overs}</TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">
                          {b.maidens}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">
                          {b.runs}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right font-bold text-primary sm:px-3">
                          {b.wickets}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2 text-right font-mono text-xs sm:px-3">
                          {b.econ.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="innings2">
          <Card>
            <CardContent className="flex items-center gap-3 p-8 text-sm text-muted-foreground">
              <AlertCircle className="h-5 w-5" />
              Second innings scorecard will appear once entry is complete.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
