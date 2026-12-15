import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { TeamLink } from "@/components/TeamLink"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { ArrowLeft, MapPin, Calendar, AlertCircle } from "lucide-react"
import { apiFetch, ApiError } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

type MatchApi = {
  id: string
  matchNumber?: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string }
  teamB: { name: string; short: string }
  status: string
  venue: string
  scheduledAt?: string | null
  result?: string | null
  winner?: string | null
  playerOfMatch?: string | null
  innings?: Array<{
    batting?: Array<{ name: string; dismissal: string; runs: number; balls: number; fours: number; sixes: number; strikeRate: number }>
    bowling?: Array<{ name: string; overs: string; maidens: number; runs: number; wickets: number; economy: number }>
    team: string
    runs: number
    wickets: number
    overs: string
  }>
}

type InningsApi = NonNullable<MatchApi["innings"]>[number]

function num(value: unknown, digits = 2) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "—"
}

function InningsTables({ innings }: { innings: InningsApi | null }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {innings ? `${innings.team} batting` : "Batting"}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          {innings?.batting && innings.batting.length > 0 ? (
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
                  {innings.batting.map((b, index) => (
                    <TableRow key={`${innings.team}-${b.name}-${index}`}>
                      <TableCell className="px-2 sm:px-3">
                        <PlayerLink name={b.name} />
                        <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">{b.dismissal}</span>
                      </TableCell>
                      <TableCell className="hidden px-2 text-muted-foreground sm:table-cell sm:px-3">{b.dismissal}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right font-bold sm:px-3">{b.runs}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">{b.balls}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">{b.fours}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">{b.sixes}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right font-mono text-xs sm:px-3">{num(b.strikeRate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-6 text-sm text-muted-foreground">No batting details available yet.</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bowling</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          {innings?.bowling && innings.bowling.length > 0 ? (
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
                  {innings.bowling.map((b, index) => (
                    <TableRow key={`${innings.team}-${b.name}-${index}`}>
                      <TableCell className="px-2 sm:px-3">
                        <PlayerLink name={b.name} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right sm:px-3">{b.overs}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">{b.maidens}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right text-muted-foreground sm:px-3">{b.runs}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right font-bold text-primary sm:px-3">{b.wickets}</TableCell>
                      <TableCell className="whitespace-nowrap px-2 text-right font-mono text-xs sm:px-3">{num(b.economy)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-6 text-sm text-muted-foreground">No bowling details available yet.</div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function MatchDetailPage() {
  const { id } = useParams()
  const { data: match, error, loading, refresh } = usePolledResource<MatchApi>(
    `match:${id ?? "none"}`,
    () => apiFetch<MatchApi>(`/matches/${id}`),
    { intervalMs: 10_000, enabled: Boolean(id) },
  )

  if (!id) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <Card className="p-8 text-center">
          <CardContent>
            <p className="text-base font-medium">Match not found.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading) {
    return <PageSkeleton layout="detail" />
  }

  if (!match) {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        {notFound ? (
          <Card className="p-8 text-center">
            <CardContent>
              <p className="text-base font-medium">Match not found.</p>
            </CardContent>
          </Card>
        ) : (
          <ErrorState
            title="Match could not be loaded"
            message="Live scores will appear automatically when the connection is restored."
            onRetry={refresh}
          />
        )}
      </div>
    )
  }

  const allInnings = match.innings ?? []
  const firstInnings = allInnings[0] ?? null
  const secondInnings = allInnings[1] ?? null
  const inningsA =
    allInnings.find((innings) => innings.team === match.teamA.name) ?? firstInnings
  const inningsB =
    allInnings.find((innings) => innings.team === match.teamB.name) ?? secondInnings

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link to="/matches">
          <ArrowLeft className="mr-2 h-4 w-4" />
          All matches
        </Link>
      </Button>

      {error ? <StaleDataNotice onRetry={refresh} className="mb-6" /> : null}

      <Card className="mb-8 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-primary to-emerald-400" />
        <CardContent className="p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Badge variant={match.status === 'COMPLETED' ? 'secondary' : 'success'}>{match.status}</Badge>
            <Badge variant="outline" className="font-mono">
              {match.matchNumber ?? `Match #${id}`}
            </Badge>
            <Badge variant="outline">{match.tournament}</Badge>
          </div>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary">
                {match.teamA.short}
              </div>
              <div>
                <div className="text-lg font-semibold">
                  <TeamLink name={match.teamA.name} className="font-semibold" />
                </div>
                <div className="text-3xl font-bold text-primary">{inningsA?.runs ?? '—'}/{inningsA?.wickets ?? '—'}</div>
                <div className="text-xs text-muted-foreground">{inningsA?.overs ?? '—'} overs</div>
              </div>
            </div>
            <div className="text-sm font-medium text-muted-foreground">vs</div>
            <div className="flex flex-1 items-center gap-4 sm:justify-end">
              <div className="sm:text-right">
                <div className="text-lg font-semibold">
                  <TeamLink name={match.teamB.name} className="font-semibold" />
                </div>
                <div className="text-3xl font-bold">{inningsB?.runs ?? '—'}/{inningsB?.wickets ?? '—'}</div>
                <div className="text-xs text-muted-foreground">{inningsB?.overs ?? '—'} overs</div>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-secondary text-xl font-bold">
                {match.teamB.short}
              </div>
            </div>
          </div>
          {match.result ? (
            <div className="mt-6 rounded-lg bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
              {match.result}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {match.scheduledAt ? new Date(match.scheduledAt).toLocaleDateString() : 'Schedule TBC'}
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              {match.venue}
            </span>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="innings1">
        <TabsList className="mb-6">
          <TabsTrigger value="innings1">1st innings</TabsTrigger>
          <TabsTrigger value="innings2">2nd innings</TabsTrigger>
        </TabsList>

        <TabsContent value="innings1">
          <InningsTables innings={firstInnings} />
        </TabsContent>

        <TabsContent value="innings2">
          {secondInnings ? (
            <InningsTables innings={secondInnings} />
          ) : (
            <Card>
              <CardContent className="flex items-center gap-3 p-8 text-sm text-muted-foreground">
                <AlertCircle className="h-5 w-5" />
                Second innings scorecard will appear once entry is complete.
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
