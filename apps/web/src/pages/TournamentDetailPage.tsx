import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { Calendar, Download, MapPin, Trophy, ArrowLeft, Users } from "lucide-react"
import { apiFetch, ApiError } from "@/lib/api"
import { downloadTournamentReport } from "@/lib/tournamentReport"
import { usePolledResource } from "@/lib/usePolledResource"
import { MyOwnFixturePanel, type CustomFixtureState } from "@/components/MyOwnFixturePanel"

type TournamentGroupStanding = {
  teamId: string
  teamName: string
  played: number
  wins: number
  losses: number
  tied: number
  points: number
  nrr: number | null
}

type TournamentGroupApi = {
  id: string
  name: string
  teams?: Array<{ team: { id: string; name: string; shortName?: string | null } }>
  standings?: TournamentGroupStanding[]
}

type TournamentApi = {
  id: string
  name: string
  slug: string
  status?: string
  format?: string
  venue?: string
  startDate?: string
  endDate?: string
  _count?: { teams?: number; matches?: number; registrations?: number }
  teams?: Array<{ id: string; name: string; shortName?: string | null; colorHex?: string }>
  groups?: TournamentGroupApi[]
  standings?: TournamentGroupStanding[]
  stats?: {
    topRunScorers?: Array<{ playerId: string; name: string; runs: number }>
    topWicketTakers?: Array<{ playerId: string; name: string; wickets: number }>
  }
  matches?: Array<{
    id: string
    matchNumber?: string
    stage?: string
    round?: number | null
    teamA: { name: string; shortName?: string | null }
    teamB: { name: string; shortName?: string | null }
    scheduledAt?: string | null
    status?: string
    venue?: string | null
    resultNote?: string | null
    winner?: { name: string } | null
  }>
}

const formatNrr = (nrr: number | null) => {
  if (nrr === null || Number.isNaN(nrr)) return '—'
  return `${nrr >= 0 ? '+' : ''}${nrr.toFixed(2)}`
}

function StandingsTable({
  rows,
  keyPrefix,
  onSelectTeam,
}: {
  rows: Array<TournamentGroupStanding & { slotLabel?: string }>
  keyPrefix: string
  onSelectTeam: (teamName: string) => void
}) {
  if (rows.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-muted-foreground">
        No standings yet — they appear once matches are completed.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">#</TableHead>
            <TableHead>Team</TableHead>
            <TableHead className="text-right">M</TableHead>
            <TableHead className="text-right">W</TableHead>
            <TableHead className="text-right">L</TableHead>
            <TableHead className="text-right">T</TableHead>
            <TableHead className="text-right">Pts</TableHead>
            <TableHead className="text-right">NRR</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow
              key={`${keyPrefix}-${row.teamId}`}
              role="link"
              tabIndex={0}
              aria-label={`View ${row.teamName} history`}
              onClick={() => onSelectTeam(row.teamName)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelectTeam(row.teamName)
                }
              }}
              className="group cursor-pointer focus-visible:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <TableCell>
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {index + 1}
                </div>
              </TableCell>
              <TableCell className="font-medium">
                <div className="flex items-center gap-2">
                  {row.slotLabel ? (
                    <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                      {row.slotLabel}
                    </Badge>
                  ) : null}
                  <span className="font-semibold underline-offset-4 group-hover:text-primary group-hover:underline">
                    {row.teamName}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-right">{row.played}</TableCell>
              <TableCell className="text-right">{row.wins}</TableCell>
              <TableCell className="text-right">{row.losses}</TableCell>
              <TableCell className="text-right">{row.tied}</TableCell>
              <TableCell className="text-right font-semibold">{row.points}</TableCell>
              <TableCell className="text-right">{formatNrr(row.nrr)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

const knockoutHeading = (stage?: string, round?: number | null) => {
  if (stage === 'FINAL') return 'Final'
  if (stage === 'SEMI' || stage === 'SEMI_FINAL') {
    return round ? `Semi-Final ${round}` : 'Semi-Final'
  }
  if (stage === 'QUARTER' || stage === 'QUARTER_FINAL') {
    return round ? `Quarter-Final ${round}` : 'Quarter-Final'
  }
  if (stage === 'ROUND_OF_16') return round ? `Round of 16 · ${round}` : 'Round of 16'
  return null
}

const FIXTURE_STAGE_ORDER: Array<{ key: string; label: string }> = [
  { key: 'LEAGUE', label: 'Group / League Stage' },
  { key: 'ROUND_OF_16', label: 'Round of 16' },
  { key: 'QUARTER', label: 'Quarter-Finals' },
  { key: 'SEMI', label: 'Semi-Finals' },
  { key: 'FINAL', label: 'Final' },
  { key: 'OTHER', label: 'Other Matches' },
]

function normalizeStageKey(stage?: string) {
  if (!stage) return 'LEAGUE'
  if (stage === 'SEMI_FINAL') return 'SEMI'
  if (stage === 'QUARTER_FINAL') return 'QUARTER'
  return stage
}

export function TournamentDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [exporting, setExporting] = useState(false)
  const { data: tournament, error, loading, refresh } = usePolledResource<TournamentApi>(
    `tournament:${slug ?? "none"}`,
    () => apiFetch<TournamentApi>(`/tournaments/${slug}`),
    { intervalMs: 30_000, enabled: Boolean(slug) },
  )
  const customFixture = usePolledResource<CustomFixtureState>(
    `tournament:${slug ?? "none"}:custom-fixture`,
    () => apiFetch<CustomFixtureState>(`/tournaments/${slug}/custom-fixture`),
    { intervalMs: 30_000, enabled: Boolean(slug) },
  )
  const effectiveFixtureMode =
    customFixture.data?.fixtureMode === "CUSTOM" ? "CUSTOM" : "KNOCKOUT"

  if (!slug) {
    return null
  }

  const fixtures = tournament?.matches ?? []

  const topRunScorers = tournament?.stats?.topRunScorers ?? []
  const topWicketTakers = tournament?.stats?.topWicketTakers ?? []

  const openTeamHistory = (teamName: string) => {
    const teamSlug = teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    if (teamSlug) navigate(`/teams/${teamSlug}`)
  }

  const handleExportSummary = async () => {
    if (!slug || exporting) return
    setExporting(true)
    try {
      await downloadTournamentReport(slug)
    } finally {
      setExporting(false)
    }
  }

  if (loading) {
    return <PageSkeleton layout="detail" />
  }

  if (!tournament) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        {notFound ? (
          <Card className="p-8 text-center">
            <CardContent>
              <p className="text-base font-medium">Tournament not found.</p>
            </CardContent>
          </Card>
        ) : (
          <ErrorState
            title="Tournament could not be loaded"
            message="Standings and fixtures will appear automatically when the connection is restored."
            onRetry={refresh}
          />
        )}
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/tournaments">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All tournaments
        </Link>
      </Button>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-6" /> : null}

      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <Badge variant="success">{tournament.status ?? 'ACTIVE'}</Badge>
            <Badge variant="outline">{(tournament.format ?? 'T20').replace('_', ' ')} · League</Badge>
          </div>
          <h1 className="text-3xl font-bold sm:text-4xl">{tournament.name}</h1>
          <p className="mt-2 text-muted-foreground">
            {(tournament.teams?.length ?? tournament._count?.teams ?? 0)} teams · {(tournament.matches?.length ?? tournament._count?.matches ?? 0)} matches
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tournament.status === "COMPLETED" && (
            <Button variant="outline" onClick={handleExportSummary} disabled={exporting}>
              <Download className="mr-2 h-4 w-4" />
              {exporting ? "Exporting..." : "Export Summary"}
            </Button>
          )}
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
          {effectiveFixtureMode === "CUSTOM" && customFixture.data ? (
            <div className="space-y-6">
              {customFixture.data.round2.groups.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Round 2 Standings
                  </h3>
                  <div className="grid gap-6 xl:grid-cols-2">
                    {customFixture.data.round2.groups.map((group) => {
                      const slotMap = new Map<string, string>()
                      group.slots.forEach((slotTeam, idx) => {
                        if (slotTeam) slotMap.set(slotTeam.id, `${group.groupCode}${idx + 1}`)
                      })
                      return (
                      <Card key={`r2-${group.groupCode}`} className="min-w-0">
                        <CardHeader>
                          <CardTitle>Round 2 · Group {group.groupCode}</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0 sm:p-6">
                          <StandingsTable
                            rows={group.standings.map((r) => ({
                              teamId: r.teamId,
                              teamName: r.teamName,
                              team: r.teamName,
                              slotLabel: slotMap.get(r.teamId),
                              played: r.played,
                              wins: r.won,
                              won: r.won,
                              losses: r.lost,
                              lost: r.lost,
                              tied: r.tied,
                              nr: r.noResult,
                              points: r.points,
                              pts: r.points,
                              nrr: Number.isFinite(Number(r.nrr)) ? Number(r.nrr) : 0,
                            }))}
                            keyPrefix={`r2-${group.groupCode}`}
                            onSelectTeam={openTeamHistory}
                          />
                        </CardContent>
                      </Card>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              {customFixture.data.round1.groups.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Round 1 Standings
                  </h3>
                  <div className="grid gap-6 xl:grid-cols-2">
                    {customFixture.data.round1.groups.map((group) => {
                      const slotMap = new Map<string, string>()
                      group.slots.forEach((slotTeam, idx) => {
                        if (slotTeam) slotMap.set(slotTeam.id, `${group.groupCode}${idx + 1}`)
                      })
                      return (
                      <Card key={`r1-${group.groupCode}`} className="min-w-0">
                        <CardHeader>
                          <CardTitle>Group {group.groupCode}</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0 sm:p-6">
                          <StandingsTable
                            rows={group.standings.map((r) => ({
                              teamId: r.teamId,
                              teamName: r.teamName,
                              team: r.teamName,
                              slotLabel: slotMap.get(r.teamId),
                              played: r.played,
                              wins: r.won,
                              won: r.won,
                              losses: r.lost,
                              lost: r.lost,
                              tied: r.tied,
                              nr: r.noResult,
                              points: r.points,
                              pts: r.points,
                              nrr: Number.isFinite(Number(r.nrr)) ? Number(r.nrr) : 0,
                            }))}
                            keyPrefix={`r1-${group.groupCode}`}
                            onSelectTeam={openTeamHistory}
                          />
                        </CardContent>
                      </Card>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    Group standings will appear once Round 1 groups are created.
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <div className="grid gap-6 xl:grid-cols-2">
              {(tournament.groups ?? []).length === 0 ? (
                <Card className="min-w-0 xl:col-span-2">
                  <CardHeader>
                    <CardTitle>League table</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 sm:p-6">
                    <StandingsTable
                      rows={tournament.standings ?? []}
                      keyPrefix="league"
                      onSelectTeam={openTeamHistory}
                    />
                  </CardContent>
                </Card>
              ) : (
                (tournament.groups ?? []).map((group) => (
                  <Card key={group.id} className="min-w-0">
                    <CardHeader>
                      <CardTitle>{group.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 sm:p-6">
                      <StandingsTable
                        rows={group.standings ?? []}
                        keyPrefix={group.id}
                        onSelectTeam={openTeamHistory}
                      />
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="fixtures">
          <div className="space-y-4">
            {effectiveFixtureMode === "CUSTOM" ? (
              <MyOwnFixturePanel
                mode="public"
                state={customFixture.data ?? null}
                loading={customFixture.loading}
                error={customFixture.error ? "Could not load custom fixture." : null}
                onReload={customFixture.refresh}
              />
            ) : (
              <div className="space-y-3">
            {fixtures.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  No fixtures have been created for this tournament yet.
                </CardContent>
              </Card>
            ) : (
              FIXTURE_STAGE_ORDER.map((section) => {
                const sectionMatches = fixtures
                  .filter((m) => normalizeStageKey(m.stage) === section.key)
                  .sort((a, b) => (a.round ?? 0) - (b.round ?? 0))
                if (sectionMatches.length === 0) return null

                const renderMatchCard = (m: (typeof sectionMatches)[number]) => {
                  const heading = knockoutHeading(m.stage, m.round)
                  return (
                    <Card key={m.id}>
                      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-1 items-center gap-4">
                          {m.matchNumber ? (
                            <Badge variant="outline" className="shrink-0 font-mono text-xs">
                              {m.matchNumber}
                            </Badge>
                          ) : null}
                          <div className="flex flex-col gap-1">
                            {heading ? (
                              <span className="text-[11px] font-bold uppercase tracking-wide text-primary">
                                {heading}
                              </span>
                            ) : null}
                            <span className="font-semibold">
                              <TeamLink name={m.teamA.name} className="font-semibold" />
                            </span>
                            <span className="font-semibold">
                              <TeamLink name={m.teamB.name} className="font-semibold" />
                            </span>
                          </div>
                          <Badge variant={m.winner ? 'secondary' : 'warning'}>
                            {m.winner ? 'Result' : 'Scheduled'}
                          </Badge>
                        </div>
                        <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:items-end">
                          {m.resultNote ? (
                            <span className="font-medium text-foreground">{m.resultNote}</span>
                          ) : (
                            <span className="flex items-center gap-2">
                              <Calendar className="h-4 w-4" />
                              {m.scheduledAt ? new Date(m.scheduledAt).toLocaleString() : 'TBD'}
                            </span>
                          )}
                          <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4" />
                            {m.venue ?? tournament.venue ?? 'Venue TBD'}
                          </span>
                        </div>
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/matches/${m.id}`}>Scorecard</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  )
                }

                if (section.key === 'LEAGUE') {
                  const roundKeys = Array.from(
                    new Set(sectionMatches.map((m) => m.round ?? 0)),
                  ).sort((a, b) => a - b)

                  return (
                    <div key={section.key} className="space-y-4 pt-2">
                      <div className="flex items-center gap-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                          {section.label}
                        </h3>
                        <div className="h-px flex-1 bg-border" />
                      </div>
                      {roundKeys.map((roundNum) => {
                        const roundMatches = sectionMatches.filter(
                          (m) => (m.round ?? 0) === roundNum,
                        )
                        return (
                          <div key={`round-${roundNum}`} className="space-y-2.5">
                            {roundNum > 0 ? (
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Round {roundNum}
                              </div>
                            ) : null}
                            {roundMatches.map(renderMatchCard)}
                          </div>
                        )
                      })}
                    </div>
                  )
                }

                return (
                  <div key={section.key} className="space-y-3 pt-2">
                    <div className="flex items-center gap-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                        {section.label}
                      </h3>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                    {sectionMatches.map(renderMatchCard)}
                  </div>
                )
              })
            )}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="stats">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top run scorers</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topRunScorers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Statistics will appear here once match data is available.</p>
                ) : (
                  topRunScorers.map((player, index) => (
                    <div key={player.playerId} className="flex items-center justify-between gap-3 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                        <PlayerLink name={player.name} />
                      </div>
                      <span className="font-bold tabular-nums text-primary">{player.runs}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top wicket takers</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topWicketTakers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Statistics will appear here once match data is available.</p>
                ) : (
                  topWicketTakers.map((player, index) => (
                    <div key={player.playerId} className="flex items-center justify-between gap-3 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                        <PlayerLink name={player.name} />
                      </div>
                      <span className="font-bold tabular-nums text-primary">{player.wickets}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
