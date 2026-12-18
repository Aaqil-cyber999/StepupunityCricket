import { useEffect, useState, type ReactNode } from "react"
import { Link, useParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Award, BarChart3, Target, TrendingUp, UserCheck, X } from "lucide-react"
import { TeamLink } from "@/components/TeamLink"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { apiFetch, ApiError } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

const roleLabels: Record<string, string> = {
  BATTER: "Batter",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-Rounder",
  WICKET_KEEPER: "Wicketkeeper",
}

type PublicPlayerProfile = {
  id: string
  playerId: string
  slug: string
  name: string
  displayName?: string | null
  team: string
  teamShort: string
  teamColor: string
  role: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"
  battingStyle: string
  bowlingStyle: string
  age: number
  bio: string
  photoUrl?: string
  isActive: boolean
  stats: {
    tournamentsCount?: number
    matches: number
    innings: number
    runs: number
    highScore: string | number
    average: number | null
    strikeRate: number | null
    thirties?: number
    fifties: number
    hundreds: number
    fours: number
    sixes: number
    bowlingInnings: number
    overs: string
    runsConceded: number
    wickets: number
    bestFigures: string
    bowlingAverage: number | null
    economy: number | null
    bowlingStrikeRate: number | null
    catches: number
    stumpings: number
    runOuts: number
    playerOfMatch: number
  }
  recent: Array<{ date: string; opponent: string; batting: string; bowling: string; result: string }>
  tournamentHistory?: Array<{ tournamentSlug: string; tournamentName: string; team: string; matches: number; runs: number; wickets: number; season: string }>
}

function format(value: number | null, digits = 2, fallback = "—") {
  return value === null || Number.isNaN(value) ? fallback : value.toFixed(digits)
}

function StatCard({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon?: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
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
  const [photoOpen, setPhotoOpen] = useState(false)

  useEffect(() => {
    if (!photoOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [photoOpen])
  const { data: player, error, loading, refresh } = usePolledResource<PublicPlayerProfile>(
    `player:${slug ?? "none"}`,
    () => apiFetch<PublicPlayerProfile>(`/players/${slug}`),
    { intervalMs: 15_000, enabled: Boolean(slug) },
  )

  if (loading) {
    return <PageSkeleton layout="detail" />
  }

  if (!player) {
    const notFound = error instanceof ApiError && error.status === 404
    if (!notFound) {
      return (
        <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
          <ErrorState
            title="Player could not be loaded"
            message="Career statistics will appear automatically when the connection is restored."
            onRetry={refresh}
          />
        </div>
      )
    }
    return (
      <div className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <Card className="mx-auto max-w-lg">
          <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
              <UserCheck className="h-7 w-7 text-muted-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Player not found</h1>
              <p className="mt-2 text-sm text-muted-foreground">No player profile matches this slug.</p>
            </div>
            <Button asChild>
              <Link to="/players">Browse all players</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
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

      {error ? <StaleDataNotice onRetry={refresh} className="mb-6" /> : null}

      <Card className="mb-8 overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundImage: `linear-gradient(to right, ${player.teamColor || '#3b82f6'}, #34d399)` }} />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            {player.photoUrl ? (
              <button
                type="button"
                onClick={() => setPhotoOpen(true)}
                aria-label={`View larger photo of ${player.name}`}
                className="group relative w-fit cursor-zoom-in rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PlayerAvatar
                  name={player.name}
                  photoUrl={player.photoUrl}
                  className="h-24 w-24 rounded-2xl text-3xl shadow-lg ring-2 ring-border transition-transform group-hover:scale-105"
                  style={{ backgroundColor: player.teamColor || '#3b82f6' }}
                />
              </button>
            ) : (
              <PlayerAvatar
                name={player.name}
                photoUrl={player.photoUrl}
                className="h-24 w-24 rounded-2xl text-3xl shadow-lg ring-2 ring-border"
                style={{ backgroundColor: player.teamColor || '#3b82f6' }}
              />
            )}

            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2 sm:gap-3">
                <h1 className="text-3xl font-bold sm:text-4xl text-foreground">{player.name}</h1>
                <Badge variant="outline" className="font-mono text-sm px-2.5 py-0.5 border-primary/50 text-primary font-bold shadow-sm">
                  ID: {player.playerId}
                </Badge>
                <Badge variant="secondary">{roleLabels[player.role] ?? player.role}</Badge>
                {player.team !== 'Free Agent' ? (
                  <Badge variant="outline">
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: player.teamColor }} aria-hidden="true" />
                    <TeamLink name={player.team} />
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-muted-foreground">Available for team selection</Badge>
                )}
              </div>

              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>{player.battingStyle}</span>
                <span>•</span>
                <span>{player.bowlingStyle}</span>
                <span>•</span>
                <span className="flex items-center gap-1 text-success font-medium">
                  <UserCheck className="h-3.5 w-3.5" />
                  Permanent Profile
                </span>
              </div>

              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">{player.bio}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/50 pt-6 sm:grid-cols-4">
            <HeaderHighlight label="Tournaments" value={player.tournamentHistory?.length ?? s.tournamentsCount ?? 1} />
            <HeaderHighlight label="Career Matches" value={s.matches} />
            <HeaderHighlight label="Career Runs" value={s.runs} />
            <HeaderHighlight label="Career Wickets" value={s.wickets} />
          </div>
        </CardContent>
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Batting average" value={format(s.average)} hint={`${s.runs} runs in ${s.innings} innings`} icon={<TrendingUp className="h-4 w-4" />} />
        <StatCard label="Strike rate" value={format(s.strikeRate, 1)} hint={`${s.fours} fours · ${s.sixes} sixes`} icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Bowling average" value={format(s.bowlingAverage)} hint={`${s.wickets} wickets · best ${s.bestFigures}`} icon={<Target className="h-4 w-4" />} />
        <StatCard label="Economy" value={format(s.economy)} hint={`${s.overs} overs bowled`} icon={<Award className="h-4 w-4" />} />
      </div>

      <div className="mb-10 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Batting Statistics</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Matches played" value={s.matches} />
            <CareerRow label="Innings" value={s.innings} />
            <CareerRow label="Total runs" value={s.runs} />
            <CareerRow label="High score" value={s.highScore} />
            <CareerRow label="Batting average" value={format(s.average)} />
            <CareerRow label="Strike rate" value={format(s.strikeRate, 1)} />
            <CareerRow label="30s" value={s.thirties ?? 0} />
            <CareerRow label="50s" value={s.fifties} />
            <CareerRow label="Fours / Sixes" value={`${s.fours} / ${s.sixes}`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Bowling Statistics</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Bowling innings" value={s.bowlingInnings} />
            <CareerRow label="Overs bowled" value={s.overs} />
            <CareerRow label="Wickets taken" value={s.wickets} />
            <CareerRow label="Best figures" value={s.bestFigures} />
            <CareerRow label="Bowling average" value={format(s.bowlingAverage)} />
            <CareerRow label="Economy rate" value={format(s.economy)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-lg">Fielding & impact</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <CareerRow label="Catches" value={s.catches} />
            <CareerRow label="Stumpings" value={s.stumpings} />
            <CareerRow label="Run-outs" value={s.runOuts} />
            <CareerRow label="Dismissals" value={dismissals} />
            <CareerRow label="Player of the match" value={s.playerOfMatch} />
            <CareerRow label="Recent form" value={player.recent.length} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent performances</CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {player.recent.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No recent performances recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Batting</TableHead>
                    <TableHead>Bowling</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {player.recent.map((match, index) => (
                    <TableRow key={`${match.date}-${index}`}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{match.date}</TableCell>
                      <TableCell>{match.opponent}</TableCell>
                      <TableCell>{match.batting}</TableCell>
                      <TableCell>{match.bowling}</TableCell>
                      <TableCell>{match.result}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {photoOpen && player.photoUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${player.name} profile photo`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPhotoOpen(false)}
        >
          <button
            type="button"
            onClick={() => setPhotoOpen(false)}
            aria-label="Close photo preview"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-background/90 text-foreground shadow-lg hover:bg-background"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="flex max-h-[90vh] max-w-2xl flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={player.photoUrl}
              alt={player.name}
              className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl ring-1 ring-white/15"
            />
            <p className="text-sm font-medium text-white">{player.name}</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
