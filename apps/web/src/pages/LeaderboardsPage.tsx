import { useRef, useState, type TouchEvent } from "react"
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

const LEADERBOARD_TABS = ["batting", "bowling", "fielding"] as const
type LeaderboardTab = (typeof LEADERBOARD_TABS)[number]

export function LeaderboardsPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>("batting")
  const touchStartX = useRef<number | null>(null)

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current
    const delta = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) < 48) return
    const currentIndex = LEADERBOARD_TABS.indexOf(activeTab)
    if (delta < 0 && currentIndex < LEADERBOARD_TABS.length - 1) {
      setActiveTab(LEADERBOARD_TABS[currentIndex + 1]!)
    } else if (delta > 0 && currentIndex > 0) {
      setActiveTab(LEADERBOARD_TABS[currentIndex - 1]!)
    }
  }
  const { data, error, loading, refresh } = usePolledResource<{
    batting: LeaderboardItem[]
    bowling: LeaderboardItem[]
    fielding: LeaderboardItem[]
  }>("leaderboards", () => apiFetch<{
    batting: LeaderboardItem[]
    bowling: LeaderboardItem[]
    fielding: LeaderboardItem[]
  }>("/leaderboards"), { intervalMs: 15_000 })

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
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as LeaderboardTab)}
        className="w-full"
      >
        <div className="mb-6 flex flex-col gap-2 sm:mb-8">
          <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
            <TabsTrigger value="batting">Batting</TabsTrigger>
            <TabsTrigger value="bowling">Bowling</TabsTrigger>
            <TabsTrigger value="fielding">Fielding</TabsTrigger>
          </TabsList>
          <div className="flex items-center justify-between text-xs text-muted-foreground sm:hidden">
            <span>Swipe left or right to switch</span>
            <div className="flex items-center gap-1.5">
              {LEADERBOARD_TABS.map((tab) => (
                <span
                  key={tab}
                  className={
                    activeTab === tab
                      ? "h-1.5 w-4 rounded-full bg-primary transition-all"
                      : "h-1.5 w-1.5 rounded-full bg-muted-foreground/30 transition-all"
                  }
                />
              ))}
            </div>
          </div>
        </div>

        <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>

        <TabsContent value="batting">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" />
                Most Runs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 sm:hidden">
                {batting.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No batting data is available yet.
                  </p>
                ) : (
                  batting.map((player, index) => (
                    <div
                      key={player.slug}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-accent/20 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Rank position={index + 1} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            <PlayerLink name={player.name} playerId={player.slug} />
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            <TeamLink name={player.team} /> · {player.matches ?? 0}M
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-lg font-extrabold text-primary">
                          {player.runs ?? 0} <span className="text-xs font-medium">runs</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Avg {fmt(player.average, 1)} · SR {fmt(player.strikeRate, 1)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="hidden overflow-x-auto sm:block">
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
                        <td className="py-4"><PlayerLink name={player.name} playerId={player.slug} /></td>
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
              <div className="space-y-3 sm:hidden">
                {bowling.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No bowling data is available yet.
                  </p>
                ) : (
                  bowling.map((player, index) => (
                    <div
                      key={player.slug}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-accent/20 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Rank position={index + 1} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            <PlayerLink name={player.name} playerId={player.slug} />
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            <TeamLink name={player.team} /> · {player.matches ?? 0}M
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-lg font-extrabold text-primary">
                          {player.wickets ?? 0} <span className="text-xs font-medium">wkts</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Avg {fmt(player.average, 2)} · Econ {fmt(player.economy, 2)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="hidden overflow-x-auto sm:block">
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
                        <td className="py-4"><PlayerLink name={player.name} playerId={player.slug} /></td>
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
              <div className="space-y-3 sm:hidden">
                {fielding.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No fielding data is available yet.
                  </p>
                ) : (
                  fielding.map((player, index) => (
                    <div
                      key={player.slug}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-accent/20 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Rank position={index + 1} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            <PlayerLink name={player.name} playerId={player.slug} />
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            <TeamLink name={player.team} />
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-lg font-extrabold text-primary">
                          {player.dismissals ?? 0}
                        </div>
                        <div className="text-[11px] text-muted-foreground">dismissals</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="hidden overflow-x-auto sm:block">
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
                        <td className="py-4"><PlayerLink name={player.name} playerId={player.slug} /></td>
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
        </div>
      </Tabs>
    </div>
  )
}
