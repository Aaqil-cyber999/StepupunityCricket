import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { Trophy, TrendingUp, Shield, Zap } from "lucide-react"
import { players } from "@/data/players"

function fmt(value: number | null, digits = 2) {
  return value === null || Number.isNaN(value) ? "—" : value.toFixed(digits)
}

const battingLeaders = [...players]
  .sort((a, b) => b.stats.runs - a.stats.runs)
  .slice(0, 5)

const bowlingLeaders = [...players]
  .sort((a, b) => b.stats.wickets - a.stats.wickets)
  .slice(0, 5)

const fieldingLeaders = players
  .map((player) => ({
    player,
    dismissals: player.stats.catches + player.stats.stumpings + player.stats.runOuts,
  }))
  .sort((a, b) => b.dismissals - a.dismissals)
  .slice(0, 5)

const allRoundLeaders = players
  .filter((player) => player.stats.wickets > 0 && player.stats.runs > 0)
  .sort(
    (a, b) =>
      b.stats.runs + b.stats.wickets * 20 - (a.stats.runs + a.stats.wickets * 20),
  )
  .slice(0, 5)

function Rank({ position }: { position: number }) {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
      {position}
    </div>
  )
}

export function LeaderboardsPage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Leaderboards</h1>
        <p className="text-lg text-muted-foreground">
          Top performers across all tournaments with qualification rules applied
        </p>
      </div>
      <Tabs defaultValue="batting" className="w-full">
        <TabsList className="mb-8 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="batting">Batting</TabsTrigger>
          <TabsTrigger value="bowling">Bowling</TabsTrigger>
          <TabsTrigger value="fielding">Fielding</TabsTrigger>
          <TabsTrigger value="all-round">All-Round</TabsTrigger>
        </TabsList>

        <TabsContent value="batting">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" />
                Most Runs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Rank</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Player</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Team</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Matches</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Runs</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Average</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Strike Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {battingLeaders.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4">
                          <Rank position={index + 1} />
                        </td>
                        <td className="py-4">
                          <PlayerLink name={player.name} />
                        </td>
                        <td className="py-4 text-muted-foreground">
                          <TeamLink name={player.team} />
                        </td>
                        <td className="py-4 text-right text-muted-foreground">{player.stats.matches}</td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.stats.runs}</td>
                        <td className="py-4 text-right">{fmt(player.stats.average, 1)}</td>
                        <td className="py-4 text-right">{fmt(player.stats.strikeRate, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bowling">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Most Wickets
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Rank</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Player</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Team</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Matches</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Wickets</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Average</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Economy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bowlingLeaders.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4">
                          <Rank position={index + 1} />
                        </td>
                        <td className="py-4">
                          <PlayerLink name={player.name} />
                        </td>
                        <td className="py-4 text-muted-foreground">
                          <TeamLink name={player.team} />
                        </td>
                        <td className="py-4 text-right text-muted-foreground">{player.stats.matches}</td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.stats.wickets}</td>
                        <td className="py-4 text-right">{fmt(player.stats.bowlingAverage)}</td>
                        <td className="py-4 text-right">{fmt(player.stats.economy)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fielding">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                Most Dismissals
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Rank</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Player</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Team</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Catches</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Stumpings</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Run-outs</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fieldingLeaders.map(({ player, dismissals }, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4">
                          <Rank position={index + 1} />
                        </td>
                        <td className="py-4">
                          <PlayerLink name={player.name} />
                        </td>
                        <td className="py-4 text-muted-foreground">
                          <TeamLink name={player.team} />
                        </td>
                        <td className="py-4 text-right">{player.stats.catches}</td>
                        <td className="py-4 text-right">{player.stats.stumpings}</td>
                        <td className="py-4 text-right">{player.stats.runOuts}</td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{dismissals}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all-round">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-primary" />
                Best All-Rounders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Rank</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Player</th>
                      <th className="pb-3 text-left text-sm font-medium text-muted-foreground">Team</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Runs</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Bat Avg</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Wickets</th>
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Bowl Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allRoundLeaders.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4">
                          <Rank position={index + 1} />
                        </td>
                        <td className="py-4">
                          <PlayerLink name={player.name} />
                        </td>
                        <td className="py-4 text-muted-foreground">
                          <TeamLink name={player.team} />
                        </td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.stats.runs}</td>
                        <td className="py-4 text-right">{fmt(player.stats.average, 1)}</td>
                        <td className="py-4 text-right text-lg font-bold">{player.stats.wickets}</td>
                        <td className="py-4 text-right">{fmt(player.stats.bowlingAverage)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
