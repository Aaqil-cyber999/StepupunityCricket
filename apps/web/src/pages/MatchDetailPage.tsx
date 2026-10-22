import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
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
                <div className="text-lg font-semibold">Warriors CC</div>
                <div className="text-3xl font-bold text-primary">178/8</div>
                <div className="text-xs text-muted-foreground">20.0 overs</div>
              </div>
            </div>
            <div className="text-sm font-medium text-muted-foreground">vs</div>
            <div className="flex flex-1 items-center gap-4 sm:justify-end">
              <div className="sm:text-right">
                <div className="text-lg font-semibold">Lions CC</div>
                <div className="text-3xl font-bold">154/9</div>
                <div className="text-xs text-muted-foreground">20.0 overs</div>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-secondary text-xl font-bold">
                LIO
              </div>
            </div>
          </div>
          <div className="mt-6 rounded-lg bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
            Warriors CC won by 24 runs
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
          <TabsTrigger value="innings1">Warriors CC innings</TabsTrigger>
          <TabsTrigger value="innings2">Lions CC innings</TabsTrigger>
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
                      <TableHead>Batter</TableHead>
                      <TableHead>Dismissal</TableHead>
                      <TableHead className="text-right">R</TableHead>
                      <TableHead className="text-right">B</TableHead>
                      <TableHead className="text-right">4s</TableHead>
                      <TableHead className="text-right">6s</TableHead>
                      <TableHead className="text-right">SR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inningsA.batting.map((b) => (
                      <TableRow key={b.name}>
                        <TableCell>
                          <PlayerLink name={b.name} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">{b.dismissal}</TableCell>
                        <TableCell className="text-right font-bold">{b.runs}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{b.balls}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{b.fours}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{b.sixes}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{b.sr.toFixed(2)}</TableCell>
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
                      <TableHead>Bowler</TableHead>
                      <TableHead className="text-right">O</TableHead>
                      <TableHead className="text-right">M</TableHead>
                      <TableHead className="text-right">R</TableHead>
                      <TableHead className="text-right">W</TableHead>
                      <TableHead className="text-right">Econ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inningsA.bowling.map((b) => (
                      <TableRow key={b.name}>
                        <TableCell>
                          <PlayerLink name={b.name} />
                        </TableCell>
                        <TableCell className="text-right">{b.overs}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{b.maidens}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{b.runs}</TableCell>
                        <TableCell className="text-right font-bold text-primary">{b.wickets}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{b.econ.toFixed(2)}</TableCell>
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
