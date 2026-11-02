import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { Trophy, TrendingUp, Shield } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type LeaderboardItem = {
  name: string
  team: string
  slug: string
  runs?: number
  wickets?: number
  dismissals?: number
  matches?: number
  average?: number
  strikeRate?: number
  economy?: number
}

function fmt(value: number | null | undefined, digits = 2) {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : value.toFixed(digits)
}

function Rank({ position }: { position: number }) {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
      {position}
    </div>
  )
}

export function LeaderboardsPage() {
  const { data, error, loading, refresh } = usePolledResource<{
    batting: LeaderboardItem[]
    bowling: LeaderboardItem[]
    fielding: LeaderboardItem[]
  }>("leaderboards", () => apiFetch<{
    batting: LeaderboardItem[]
    bowling: LeaderboardItem[]
    fielding: LeaderboardItem[]
  }>("/leaderboards"), { intervalMs: 60_000 })

  const batting = data?.batting ?? []
  const bowling = data?.bowling ?? []
  const fielding = data?.fielding ?? []

  if (loading) {
    return <PageSkeleton layout="grid" cards={6} />
  }

  if (error && !data) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-12">
          <h1 className="mb-4 text-4xl font-bold">Leaderboards</h1>
        </div>
        <ErrorState
          title="Leaderboards could not be loaded"
          message="Rankings will appear automatically when the connection is restored."
          onRetry={refresh}
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Leaderboards</h1>
        <p className="text-lg text-muted-foreground">
          Top performers across all tournaments with qualification rules applied
        </p>
      </div>
      {error ? <StaleDataNotice onRetry={refresh} className="mb-6" /> : null}
      <Tabs defaultValue="batting" className="w-full">
        <TabsList className="mb-8 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="batting">Batting</TabsTrigger>
          <TabsTrigger value="bowling">Bowling</TabsTrigger>
          <TabsTrigger value="fielding">Fielding</TabsTrigger>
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
                    {batting.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-sm text-muted-foreground">No batting data is available yet.</td>
                      </tr>
                    ) : batting.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4"><Rank position={index + 1} /></td>
                        <td className="py-4"><PlayerLink name={player.name} /></td>
                        <td className="py-4 text-muted-foreground"><TeamLink name={player.team} /></td>
                        <td className="py-4 text-right text-muted-foreground">{player.matches ?? 0}</td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.runs ?? 0}</td>
                        <td className="py-4 text-right">{fmt(player.average, 1)}</td>
                        <td className="py-4 text-right">{fmt(player.strikeRate, 1)}</td>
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
                    {bowling.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-sm text-muted-foreground">No bowling data is available yet.</td>
                      </tr>
                    ) : bowling.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4"><Rank position={index + 1} /></td>
                        <td className="py-4"><PlayerLink name={player.name} /></td>
                        <td className="py-4 text-muted-foreground"><TeamLink name={player.team} /></td>
                        <td className="py-4 text-right text-muted-foreground">{player.matches ?? 0}</td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.wickets ?? 0}</td>
                        <td className="py-4 text-right">{fmt(player.average, 2)}</td>
                        <td className="py-4 text-right">{fmt(player.economy, 2)}</td>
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
                      <th className="pb-3 text-right text-sm font-medium text-muted-foreground">Dismissals</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fielding.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-muted-foreground">No fielding data is available yet.</td>
                      </tr>
                    ) : fielding.map((player, index) => (
                      <tr key={player.slug} className="border-b border-border/50 transition-colors hover:bg-accent/50">
                        <td className="py-4"><Rank position={index + 1} /></td>
                        <td className="py-4"><PlayerLink name={player.name} /></td>
                        <td className="py-4 text-muted-foreground"><TeamLink name={player.team} /></td>
                        <td className="py-4 text-right text-lg font-bold text-primary">{player.dismissals ?? 0}</td>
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
