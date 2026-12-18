import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TeamLink } from "@/components/TeamLink"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { Trophy, Calendar, Users, BarChart3, ArrowRight, Activity, MapPin, UserPlus, Lock } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"
import {
  RegisterTeamDialog,
  type RegisterTeamTournament,
} from "@/components/RegisterTeamDialog"
import { MyTeamDialog } from "@/components/MyTeamDialog"
import {
  listApprovedMyTeams,
  MY_TEAMS_CHANGED_EVENT,
  syncMyTeamsStatus,
  type SavedMyTeam,
} from "@/lib/myTeams"

const HERO_BACKGROUNDS = [
  "https://jjdxrulwmktdrkkxufgb.supabase.co/storage/v1/object/public/hero-backgrounds/hero-1.jpg",
  "https://jjdxrulwmktdrkkxufgb.supabase.co/storage/v1/object/public/hero-backgrounds/hero-2.jpg",
  "https://jjdxrulwmktdrkkxufgb.supabase.co/storage/v1/object/public/hero-backgrounds/hero-3.jpg",
  "https://jjdxrulwmktdrkkxufgb.supabase.co/storage/v1/object/public/hero-backgrounds/hero-4.jpg",
  "https://jjdxrulwmktdrkkxufgb.supabase.co/storage/v1/object/public/hero-backgrounds/hero-5.jpg",
]

type SummaryStats = {
  tournaments: number
  teams: number
  players: number
  liveMatches: number
}

type ChaseInfo = {
  battingTeam: string
  target: number
  runsNeeded: number
  ballsLeft: number
}

type MatchItem = {
  id: string
  matchNumber?: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string; score?: string; overs?: string }
  teamB: { name: string; short: string; score?: string; overs?: string }
  status: string
  venue: string
  result?: string | null
  winner?: string | null
  scoreA?: string
  scoreB?: string
  overs?: string
  chase?: ChaseInfo | null
}

type LiveMatchCard = {
  id: string
  matchNumber?: string
  tournament: string
  tournamentSlug: string
  teamA: { name: string; short: string; score: string; overs: string }
  teamB: { name: string; short: string; score: string; overs: string }
  chase: ChaseInfo | null
  venue: string
}

type LeaderboardsSummary = {
  batting: Array<{
    name: string
    team: string
    runs: number
    matches: number
    average: number | null
    strikeRate: number | null
    slug: string
  }>
  bowling: Array<{
    name: string
    team: string
    wickets: number
    matches: number
    average: number | null
    economy: number | null
    slug: string
  }>
}

type TournamentItem = {
  id: string
  slug: string
  name: string
  status: string
  venue: string
  startDate: string
  oversPerInnings: number
  playersPerSide: number
  maxSquadSize: number
  _count?: { teams: number; matches: number }
}

const TOURNAMENT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  REGISTRATION_OPEN: "Registration Open",
  TEAMS_PENDING: "Registration Closed",
  TEAMS_CONFIRMED: "Teams Confirmed",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  POSTPONED: "Postponed",
  CANCELLED: "Cancelled",
}

export function HomePage() {
  const summary = usePolledResource<SummaryStats>(
    "home:summary",
    () => apiFetch<SummaryStats>("/summary"),
    { intervalMs: 30_000 },
  )
  const matches = usePolledResource<{ items: MatchItem[] }>(
    "home:matches",
    () => apiFetch<{ items: MatchItem[] }>("/matches"),
    { intervalMs: 10_000 },
  )
  const tournaments = usePolledResource<{ items: TournamentItem[] }>(
    "home:tournaments",
    () => apiFetch<{ items: TournamentItem[] }>("/tournaments"),
    { intervalMs: 30_000 },
  )
  const leaderboards = usePolledResource<LeaderboardsSummary>(
    "home:leaderboards",
    () => apiFetch<LeaderboardsSummary>("/leaderboards"),
    { intervalMs: 30_000 },
  )

  const [registeringTournament, setRegisteringTournament] =
    useState<RegisterTeamTournament | null>(null)
  const [approvedTeams, setApprovedTeams] = useState<SavedMyTeam[]>(() => listApprovedMyTeams())
  const [myTeamDialogId, setMyTeamDialogId] = useState<string | null>(null)

  useEffect(() => {
    const syncLocal = () => setApprovedTeams(listApprovedMyTeams())
    const syncRemote = () => {
      void syncMyTeamsStatus().then(() => setApprovedTeams(listApprovedMyTeams()))
    }
    syncRemote()
    window.addEventListener(MY_TEAMS_CHANGED_EVENT, syncLocal)
    window.addEventListener("storage", syncLocal)
    window.addEventListener("focus", syncRemote)
    return () => {
      window.removeEventListener(MY_TEAMS_CHANGED_EVENT, syncLocal)
      window.removeEventListener("storage", syncLocal)
      window.removeEventListener("focus", syncRemote)
    }
  }, [])

  const approvedTeamFor = (t: { id: string; slug: string }) =>
    approvedTeams.find((m) => m.tournamentId === t.id || m.tournamentSlug === t.slug) ?? null

  const topBatter = leaderboards.data?.batting[0] ?? null
  const topBowler = leaderboards.data?.bowling[0] ?? null

  const [activeBg, setActiveBg] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveBg((prev) => (prev + 1) % HERO_BACKGROUNDS.length)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [])

  const stats = summary.data ?? { tournaments: 0, teams: 0, players: 0, liveMatches: 0 }
  const loading = summary.loading || matches.loading

  const liveMatches = useMemo<LiveMatchCard[]>(() => {
    return (matches.data?.items ?? [])
      .filter((match) => match.status === "LIVE")
      .map((currentLive) => ({
        id: currentLive.id,
        matchNumber: currentLive.matchNumber,
        tournament: currentLive.tournament,
        tournamentSlug: currentLive.tournamentSlug,
        teamA: {
          name: currentLive.teamA.name,
          short: currentLive.teamA.short,
          score: currentLive.teamA.score ?? currentLive.scoreA ?? "0/0",
          overs: currentLive.teamA.overs ?? currentLive.overs ?? "0.0",
        },
        teamB: {
          name: currentLive.teamB.name,
          short: currentLive.teamB.short,
          score: currentLive.teamB.score ?? currentLive.scoreB ?? "0/0",
          overs: currentLive.teamB.overs ?? currentLive.overs ?? "0.0",
        },
        chase: currentLive.chase ?? null,
        venue: currentLive.venue,
      }))
  }, [matches.data])

  const liveMatch = liveMatches[0] ?? null

  const liveScoresUnavailable = Boolean(matches.error && !matches.data)

  const tournamentItems = tournaments.data?.items ?? []
  const liveTournament = useMemo(
    () =>
      tournamentItems.find(
        (t) => t.status === "IN_PROGRESS" || t.status === "TEAMS_CONFIRMED",
      ) ?? null,
    [tournamentItems],
  )
  const registrationTournament = useMemo(
    () => tournamentItems.find((t) => t.status === "REGISTRATION_OPEN") ?? null,
    [tournamentItems],
  )
  const lastMatch = useMemo(
    () => (matches.data?.items ?? []).find((m) => m.status === "COMPLETED") ?? null,
    [matches.data],
  )

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="flex h-full w-full transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${activeBg * 100}%)` }}
          >
            {HERO_BACKGROUNDS.map((src, index) => (
              <div key={src} className="h-full w-full shrink-0">
                <img
                  src={src}
                  alt=""
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={index === 0 ? "high" : "low"}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
          <div className="absolute inset-0 bg-background/70 dark:bg-background/75" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent" />
        <div className="container relative mx-auto px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-24 lg:px-8 lg:pt-20 lg:pb-28">
          {/* Left Floating Cricket Stat: Most Wicket Taker of All Time */}
          {(() => {
            const cls = "hero-float-left group hidden lg:flex lg:absolute lg:left-4 lg:top-44 xl:left-10 xl:top-48 z-10 w-56 flex-col items-center text-center focus-visible:outline-none";
            const inner = (
              <div className="relative flex flex-col items-center px-4 py-3">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-red-500/10 blur-2xl transition-opacity group-hover:bg-red-500/20" />
                <svg viewBox="0 0 140 140" aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto h-32 w-32 opacity-80 drop-shadow-[0_14px_24px_rgba(185,28,28,0.35)] transition-transform duration-300 group-hover:scale-110">
                  <defs>
                    <radialGradient id="real-ball-grad" cx="32%" cy="28%" r="72%">
                      <stop offset="0%" stopColor="#f87171" />
                      <stop offset="35%" stopColor="#dc2626" />
                      <stop offset="75%" stopColor="#991b1b" />
                      <stop offset="100%" stopColor="#450a0a" />
                    </radialGradient>
                  </defs>
                  <circle cx="70" cy="70" r="58" fill="url(#real-ball-grad)" />
                  <ellipse cx="50" cy="44" rx="18" ry="11" transform="rotate(-28 50 44)" fill="#ffffff" opacity="0.22" />
                  <path d="M27 42 C54 64, 86 76, 113 98" fill="none" stroke="#450a0a" strokeWidth="7" strokeLinecap="round" opacity="0.45" />
                  <path d="M25 40 C52 62, 84 74, 111 96" fill="none" stroke="#fef2f2" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
                  <path d="M29 44 C56 66, 88 78, 115 100" fill="none" stroke="#fef2f2" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
                </svg>
                <span className="relative z-10 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white backdrop-blur-sm">Most Wickets</span>
                <div className="relative z-10 mt-1 max-w-[12rem] truncate text-base font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] group-hover:text-emerald-300 transition-colors">
                  {topBowler?.name ?? "Pending"}
                </div>
                <div className="relative z-10 mt-1 inline-flex items-baseline gap-1 rounded-full bg-background/90 px-3 py-0.5 text-primary shadow-md ring-1 ring-primary/40">
                  <span className="text-2xl font-black leading-tight">{topBowler?.wickets ?? "—"}</span>
                  {topBowler && <span className="text-xs font-bold uppercase">wkts</span>}
                </div>
                {topBowler && <div className="relative z-10 mt-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-sm">{topBowler.team}</div>}
              </div>
            );
            return topBowler ? <Link to={`/players/${topBowler.slug}`} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
          })()}

          {/* Right Floating Cricket Stat: Top Scorer of All Time */}
          {(() => {
            const cls = "hero-float-right group hidden lg:flex lg:absolute lg:right-4 lg:top-44 xl:right-10 xl:top-48 z-10 w-56 flex-col items-center text-center focus-visible:outline-none";
            const inner = (
              <div className="relative flex flex-col items-center px-4 py-3">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-amber-500/10 blur-2xl transition-opacity group-hover:bg-amber-500/20" />
                <svg viewBox="0 0 140 140" aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto h-32 w-32 opacity-80 drop-shadow-[0_14px_24px_rgba(217,119,6,0.3)] transition-transform duration-300 group-hover:scale-110">
                  <defs>
                    <linearGradient id="real-bat-willow" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#fde68a" />
                      <stop offset="48%" stopColor="#f59e0b" />
                      <stop offset="52%" stopColor="#d97706" />
                      <stop offset="100%" stopColor="#92400e" />
                    </linearGradient>
                    <linearGradient id="real-bat-grip" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#22c55e" />
                      <stop offset="50%" stopColor="#15803d" />
                      <stop offset="100%" stopColor="#052e16" />
                    </linearGradient>
                  </defs>
                  <g transform="rotate(30 70 70)">
                    <rect x="64" y="6" width="12" height="36" rx="4" fill="url(#real-bat-grip)" />
                    <path d="M64 14 H76 M64 20 H76 M64 26 H76 M64 32 H76" stroke="#86efac" strokeWidth="1.2" opacity="0.55" />
                    <rect x="63" y="40" width="14" height="5" rx="1.5" fill="#1f2937" />
                    <path d="M61 45 L50 55 L50 118 Q50 132 70 132 Q90 132 90 118 L90 55 L79 45 Z" fill="url(#real-bat-willow)" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="1.5" />
                    <line x1="70" y1="47" x2="70" y2="124" stroke="#fffbeb" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
                    <line x1="58" y1="62" x2="58" y2="118" stroke="#78350f" strokeOpacity="0.25" strokeWidth="1" />
                    <line x1="82" y1="62" x2="82" y2="118" stroke="#78350f" strokeOpacity="0.25" strokeWidth="1" />
                    <path d="M51 122 Q70 131 89 122 L89 125 Q70 134 51 125 Z" fill="#111827" opacity="0.85" />
                  </g>
                </svg>
                <span className="relative z-10 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white backdrop-blur-sm">Top Scorer</span>
                <div className="relative z-10 mt-1 max-w-[12rem] truncate text-base font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] group-hover:text-amber-300 transition-colors">
                  {topBatter?.name ?? "Pending"}
                </div>
                <div className="relative z-10 mt-1 inline-flex items-baseline gap-1 rounded-full bg-background/90 px-3 py-0.5 text-primary shadow-md ring-1 ring-primary/40">
                  <span className="text-2xl font-black leading-tight">{topBatter?.runs ?? "—"}</span>
                  {topBatter && <span className="text-xs font-bold uppercase">runs</span>}
                </div>
                {topBatter && <div className="relative z-10 mt-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-sm">{topBatter.team}</div>}
              </div>
            );
            return topBatter ? <Link to={`/players/${topBatter.slug}`} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
          })()}

          <div className="mx-auto max-w-2xl xl:max-w-3xl text-center">
            <Badge variant="success" className="mb-6">
              <Activity className="mr-1 h-3 w-3" />
              Live Cricket Tournament Platform
            </Badge>
            <h1 className="mb-6 flex flex-col items-center font-bold tracking-tight">
              <span className="inline-flex flex-wrap items-baseline justify-center px-1 pt-1 pb-0 text-[clamp(2.55rem,11.2vw,3.15rem)] leading-[1.06] font-extrabold sm:px-4 sm:py-1 sm:text-5xl md:text-6xl lg:text-7xl">
                {"Step Up".split("").map((char, index) => (
                  <span
                    key={`su-${index}`}
                    className={
                      char === " "
                        ? "w-[0.26em]"
                        : "brand-letter text-green-800 dark:text-green-600"
                    }
                  >
                    {char === " " ? "\u00A0" : char}
                  </span>
                ))}
                <span className="w-[0.26em]">{"\u00A0"}</span>
                {"Unity".split("").map((char, index) => (
                  <span
                    key={`un-${index}`}
                    className="brand-letter text-black dark:text-white"
                  >
                    {char}
                  </span>
                ))}
              </span>
              <span className="-mt-1 inline-flex items-baseline justify-center text-[clamp(2.1rem,9.2vw,2.6rem)] leading-tight font-extrabold sm:-mt-0.5 sm:text-4xl md:text-5xl lg:text-6xl">
                {"Sports".split("").map((char, index) => (
                  <span
                    key={`sp-${index}`}
                    className="brand-letter text-primary"
                  >
                    {char}
                  </span>
                ))}
              </span>
            </h1>
            <p className="mb-6 text-sm text-muted-foreground sm:hidden">
              Live scores, standings &amp; stats.
            </p>
            <p className="mb-10 hidden text-lg text-muted-foreground sm:block sm:text-xl">
              Follow every match ball by ball, with live scores, standings, leaderboards and
              player statistics — all in one place.
            </p>

            {/* Mobile / Tablet All-Time Leaders (Cardless Cricket Watermark) */}
            <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-6 lg:hidden">
              {(() => {
                const cls = "hero-float-left group relative flex flex-col items-center px-2 py-2 text-center";
                const inner = (
                  <>
                    <svg viewBox="0 0 140 140" aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto h-24 w-24 opacity-80 drop-shadow-md">
                      <defs>
                        <radialGradient id="real-ball-grad-sm" cx="32%" cy="28%" r="72%">
                          <stop offset="0%" stopColor="#f87171" /><stop offset="35%" stopColor="#dc2626" /><stop offset="75%" stopColor="#991b1b" /><stop offset="100%" stopColor="#450a0a" />
                        </radialGradient>
                      </defs>
                      <circle cx="70" cy="70" r="58" fill="url(#real-ball-grad-sm)" />
                      <ellipse cx="50" cy="44" rx="18" ry="11" transform="rotate(-28 50 44)" fill="#ffffff" opacity="0.22" />
                      <path d="M25 40 C52 62, 84 74, 111 96" fill="none" stroke="#fef2f2" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
                      <path d="M29 44 C56 66, 88 78, 115 100" fill="none" stroke="#fef2f2" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
                    </svg>
                    <span className="relative z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-sm">Most Wickets</span>
                    <div className="relative z-10 mt-1 max-w-full truncate text-sm font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] group-hover:text-emerald-300">{topBowler?.name ?? "Pending"}</div>
                    <div className="relative z-10 mt-1 inline-flex items-baseline gap-1 rounded-full bg-background/90 px-2.5 py-0.5 text-primary shadow-md ring-1 ring-primary/40">
                      <span className="text-lg font-black leading-tight">{topBowler?.wickets ?? "—"}</span>
                      {topBowler && <span className="text-[10px] font-bold uppercase">wkts</span>}
                    </div>
                  </>
                );
                return topBowler ? <Link to={`/players/${topBowler.slug}`} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
              })()}
              {(() => {
                const cls = "hero-float-right group relative flex flex-col items-center px-2 py-2 text-center";
                const inner = (
                  <>
                    <svg viewBox="0 0 140 140" aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto h-24 w-24 opacity-80 drop-shadow-md">
                      <defs>
                        <linearGradient id="real-bat-willow-sm" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#fde68a" /><stop offset="48%" stopColor="#f59e0b" /><stop offset="52%" stopColor="#d97706" /><stop offset="100%" stopColor="#92400e" />
                        </linearGradient>
                        <linearGradient id="real-bat-grip-sm" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#22c55e" /><stop offset="50%" stopColor="#15803d" /><stop offset="100%" stopColor="#052e16" />
                        </linearGradient>
                      </defs>
                      <g transform="rotate(30 70 70)">
                        <rect x="64" y="6" width="12" height="36" rx="4" fill="url(#real-bat-grip-sm)" />
                        <rect x="63" y="40" width="14" height="5" rx="1.5" fill="#1f2937" />
                        <path d="M61 45 L50 55 L50 118 Q50 132 70 132 Q90 132 90 118 L90 55 L79 45 Z" fill="url(#real-bat-willow-sm)" />
                        <line x1="70" y1="47" x2="70" y2="124" stroke="#fffbeb" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
                      </g>
                    </svg>
                    <span className="relative z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-sm">Top Scorer</span>
                    <div className="relative z-10 mt-1 max-w-full truncate text-sm font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] group-hover:text-amber-300">{topBatter?.name ?? "Pending"}</div>
                    <div className="relative z-10 mt-1 inline-flex items-baseline gap-1 rounded-full bg-background/90 px-2.5 py-0.5 text-primary shadow-md ring-1 ring-primary/40">
                      <span className="text-lg font-black leading-tight">{topBatter?.runs ?? "—"}</span>
                      {topBatter && <span className="text-[10px] font-bold uppercase">runs</span>}
                    </div>
                  </>
                );
                return topBatter ? <Link to={`/players/${topBatter.slug}`} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
              })()}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
              {registrationTournament ? (
                (() => {
                  const myApproved = approvedTeamFor(registrationTournament)
                  return myApproved ? (
                    <Button
                      size="lg"
                      className="group"
                      onClick={() => setMyTeamDialogId(myApproved.applicationId)}
                    >
                      <Users className="mr-2 h-4 w-4" />
                      My Team
                      <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      className="group"
                      onClick={() => setRegisteringTournament(registrationTournament)}
                    >
                      <UserPlus className="mr-2 h-4 w-4" />
                      Register Your Team
                      <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Button>
                  )
                })()
              ) : liveTournament ? (
                <Button size="lg" asChild className="group">
                  <Link to={`/tournaments/${liveTournament.slug}`}>
                    <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-current" />
                    Live Tournament
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
              ) : (
                <Button size="lg" asChild className="group">
                  <Link to="/tournaments">
                    Browse Tournaments
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
              )}
              {liveMatch ? (
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Link to={`/matches/${liveMatch.id}`}>
                    <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-primary" />
                    Live: {liveMatch.teamA.short} vs {liveMatch.teamB.short}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              ) : null}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:gap-3 sm:justify-center">
              <Button size="lg" variant="outline" asChild className="px-3 text-xs sm:px-8 sm:text-sm">
                <Link to="/matches">View Matches</Link>
              </Button>
              <Button size="lg" variant="secondary" asChild className="px-3 text-xs sm:px-8 sm:text-sm">
                <Link to="/leaderboards">
                  <BarChart3 className="mr-1.5 h-4 w-4 shrink-0 sm:mr-2" />
                  <span className="truncate">View Leaderboards</span>
                </Link>
              </Button>
            </div>

            {loading ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <div
                  role="status"
                  aria-live="polite"
                  aria-label="Loading live match"
                  className="rounded-xl border border-border bg-card p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-4 sm:gap-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-6 w-16" />
                        <Skeleton className="h-3 w-14" />
                      </div>
                    </div>
                    <Skeleton className="h-3 w-5 shrink-0" />
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
                      <div className="min-w-0 flex-1 space-y-2 text-right">
                        <Skeleton className="ml-auto h-4 w-3/4" />
                        <Skeleton className="ml-auto h-6 w-16" />
                        <Skeleton className="ml-auto h-3 w-14" />
                      </div>
                      <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
                    </div>
                  </div>
                  <Skeleton className="mt-5 h-9 w-full rounded-lg" />
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-8 w-40 rounded-md" />
                  </div>
                  <span className="sr-only">Loading live match…</span>
                </div>
              </div>
            ) : liveScoresUnavailable ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <ErrorState
                  title="Live scores are unavailable"
                  message="We could not reach the live score service. The rest of the site is still available."
                  onRetry={matches.refresh}
                />
              </div>
            ) : liveMatches.length > 0 ? (
              <div className="mx-auto mt-10 max-w-3xl space-y-4 text-left">
                {liveMatches.map((item) => (
                  <Card key={item.id} className="overflow-hidden border-primary/30 bg-card/80 shadow-2xl shadow-primary/10 backdrop-blur">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="success" className="gap-1.5">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                            LIVE NOW
                          </Badge>
                          {item.matchNumber ? (
                            <Badge variant="outline" className="font-mono text-xs">
                              {item.matchNumber}
                            </Badge>
                          ) : null}
                        </div>
                        <span className="truncate text-xs text-muted-foreground">
                          {item.tournament}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between gap-3 sm:gap-6">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                            {item.teamA.short}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold">
                              <TeamLink name={item.teamA.name} className="font-semibold" />
                            </div>
                            <div className="text-2xl font-bold text-primary">{item.teamA.score}</div>
                            <div className="text-xs text-muted-foreground">({item.teamA.overs} ov)</div>
                          </div>
                        </div>

                        <div className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">vs</div>

                        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
                          <div className="min-w-0">
                            <div className="truncate font-semibold">
                              <TeamLink name={item.teamB.name} className="font-semibold" />
                            </div>
                            <div className="text-2xl font-bold">{item.teamB.score}</div>
                            <div className="text-xs text-muted-foreground">({item.teamB.overs} ov)</div>
                          </div>
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold">
                            {item.teamB.short}
                          </div>
                        </div>
                      </div>

                      {item.chase ? (
                        <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary sm:text-sm">
                          <TeamLink name={item.chase.battingTeam} className="font-semibold" /> need{" "}
                          {item.chase.runsNeeded} runs from {item.chase.ballsLeft} balls
                        </p>
                      ) : (
                        <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-center text-xs font-medium text-primary sm:text-sm">
                          Match in progress
                        </p>
                      )}

                      <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5" />
                          {item.venue}
                        </span>
                        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                          <Button size="sm" variant="outline" asChild>
                            <Link to={`/tournaments/${item.tournamentSlug}`}>Follow live tournament</Link>
                          </Button>
                          <Button size="sm" asChild>
                            <Link to={`/matches/${item.id}`}>Follow live match</Link>
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {liveTournament ? (
                  <Card className="overflow-hidden border-primary/40 bg-card/95 backdrop-blur-sm">
                    <CardContent className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="success" className="gap-1.5">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                          Live Tournament
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {TOURNAMENT_STATUS_LABELS[liveTournament.status] ?? liveTournament.status}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-foreground sm:text-xl">
                        {liveTournament.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground sm:text-sm">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" />
                          {liveTournament.venue}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {liveTournament._count?.teams ?? 0} teams · {liveTournament._count?.matches ?? 0} matches
                        </span>
                      </div>
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                        <Button size="sm" asChild>
                          <Link to={`/tournaments/${liveTournament.slug}`}>
                            View Live Tournament
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            ) : liveTournament ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <Card className="overflow-hidden border-primary/40 bg-card/95 backdrop-blur-sm">
                  <CardContent className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="success" className="gap-1.5">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                        Live Tournament
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {TOURNAMENT_STATUS_LABELS[liveTournament.status] ?? liveTournament.status}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-bold text-foreground sm:text-2xl">
                      {liveTournament.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground sm:text-sm">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" />
                        {liveTournament.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        {liveTournament._count?.teams ?? 0} teams · {liveTournament._count?.matches ?? 0} matches
                      </span>
                    </div>
                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                      <Button size="sm" asChild>
                        <Link to={`/tournaments/${liveTournament.slug}`}>
                          View Live Tournament
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : registrationTournament ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <Card className="overflow-hidden border-primary/40 bg-card/95 backdrop-blur-sm">
                  <CardContent className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="success" className="gap-1.5">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                        Registration Open
                      </Badge>
                    </div>
                    <h3 className="mt-4 text-xl font-bold text-foreground sm:text-2xl">
                      {registrationTournament.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground sm:text-sm">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" />
                        {registrationTournament.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        {registrationTournament._count?.teams ?? 0} teams registered
                      </span>
                    </div>
                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/tournaments/${registrationTournament.slug}`}>
                          Tournament Details
                        </Link>
                      </Button>
                      {(() => {
                        const myApproved = approvedTeamFor(registrationTournament)
                        return myApproved ? (
                          <Button
                            size="sm"
                            onClick={() => setMyTeamDialogId(myApproved.applicationId)}
                          >
                            <Users className="mr-1.5 h-4 w-4" />
                            My Team
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setRegisteringTournament(registrationTournament)}
                          >
                            <UserPlus className="mr-1.5 h-4 w-4" />
                            Register Your Team
                          </Button>
                        )
                      })()}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : lastMatch ? (
              <div className="mx-auto mt-10 max-w-3xl text-left">
                <Card className="overflow-hidden border-border/80 bg-card/95 backdrop-blur-sm">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">Last Match</Badge>
                        {lastMatch.matchNumber ? (
                          <Badge variant="outline" className="font-mono text-xs">
                            {lastMatch.matchNumber}
                          </Badge>
                        ) : null}
                      </div>
                      <span className="truncate text-xs text-muted-foreground">{lastMatch.tournament}</span>
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-4 sm:gap-6">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                          {lastMatch.teamA.short}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            <TeamLink name={lastMatch.teamA.name} className="font-semibold" />
                          </div>
                          <div className="text-2xl font-bold">
                            {lastMatch.teamA.score ?? lastMatch.scoreA ?? "-"}
                          </div>
                          {lastMatch.teamA.overs ? (
                            <div className="text-xs text-muted-foreground">({lastMatch.teamA.overs} ov)</div>
                          ) : null}
                        </div>
                      </div>
                      <div className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">vs</div>
                      <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            <TeamLink name={lastMatch.teamB.name} className="font-semibold" />
                          </div>
                          <div className="text-2xl font-bold">
                            {lastMatch.teamB.score ?? lastMatch.scoreB ?? "-"}
                          </div>
                          {lastMatch.teamB.overs ? (
                            <div className="text-xs text-muted-foreground">({lastMatch.teamB.overs} ov)</div>
                          ) : null}
                        </div>
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold">
                          {lastMatch.teamB.short}
                        </div>
                      </div>
                    </div>
                    {lastMatch.result ? (
                      <p className="mt-4 rounded-lg bg-secondary/70 px-3 py-2 text-center text-xs font-medium text-foreground sm:text-sm">
                        {lastMatch.result}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {lastMatch.venue}
                      </span>
                      <Button size="sm" asChild>
                        <Link to={`/matches/${lastMatch.id}`}>View Scorecard</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="mx-auto mt-10 max-w-xl text-left">
                <Card className="border-dashed border-border/70 bg-card/60">
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                    <Badge variant="secondary" className="gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                      No live matches ongoing
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                      At the moment there are no matches in progress. Check the tournament fixtures or upcoming schedule.
                    </p>
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/matches">View all matches</Link>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Tournaments Section */}
      {tournamentItems.length > 0 ? (
        <section className="container mx-auto px-4 pt-16 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Tournaments</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Register your team while registration is open or follow ongoing tournaments
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/tournaments">
                All Tournaments
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {tournamentItems.slice(0, 6).map((t) => {
              const isOpen = t.status === "REGISTRATION_OPEN"
              return (
                <Card key={t.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={isOpen ? "success" : "secondary"}>
                        {TOURNAMENT_STATUS_LABELS[t.status] ?? t.status}
                      </Badge>
                    </div>
                    <CardTitle className="mt-2 text-lg">{t.name}</CardTitle>
                    <CardDescription className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{t.venue}</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-0">
                    <span className="text-xs text-muted-foreground">
                      {t._count?.teams ?? 0} teams registered
                    </span>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/tournaments/${t.slug}`}>View</Link>
                      </Button>
                      {(() => {
                        const myApproved = approvedTeamFor(t)
                        if (myApproved) {
                          return (
                            <Button
                              size="sm"
                              onClick={() => setMyTeamDialogId(myApproved.applicationId)}
                            >
                              <Users className="mr-1.5 h-3.5 w-3.5" />
                              My Team
                            </Button>
                          )
                        }
                        if (isOpen) {
                          return (
                            <Button size="sm" onClick={() => setRegisteringTournament(t)}>
                              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                              Register Your Team
                            </Button>
                          )
                        }
                        return (
                          <Button size="sm" variant="secondary" disabled>
                            <Lock className="mr-1.5 h-3.5 w-3.5" />
                            Closed
                          </Button>
                        )
                      })()}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>
      ) : null}

      {/* Features Section */}
      <section className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold sm:text-4xl">Everything in One Place</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            From the first ball to the final, follow the whole tournament here
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-primary/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Tournaments</CardTitle>
              <CardDescription>League and knockout tournaments with groups, fixtures and points tables</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-blue-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <CardTitle>Live Scorecards</CardTitle>
              <CardDescription>Ball-by-ball scorecards that update live on match day</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-purple-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
                <BarChart3 className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <CardTitle>Player Statistics</CardTitle>
              <CardDescription>Batting and bowling numbers built from every completed scorecard</CardDescription>
            </CardHeader>
          </Card>
          <Card className="relative overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-amber-500/10 to-transparent blur-2xl" />
            <CardHeader className="relative">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-500/10">
                <Users className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <CardTitle>Leaderboards</CardTitle>
              <CardDescription>Top run scorers, wicket takers and team rankings at a glance</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Stats Preview */}
      <section className="border-y border-border/40 bg-card/30">
        <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  role="status"
                  aria-live="polite"
                  aria-label="Loading statistics"
                  className="text-center"
                >
                  <Skeleton className="mx-auto mb-2 h-10 w-20" />
                  <Skeleton className="mx-auto h-3.5 w-24" />
                </div>
              ))
            ) : (
              <>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.tournaments}</div>
                  <div className="text-sm text-muted-foreground">Tournaments</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.teams}</div>
                  <div className="text-sm text-muted-foreground">Teams</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.players}</div>
                  <div className="text-sm text-muted-foreground">Players</div>
                </div>
                <div className="text-center">
                  <div className="mb-2 text-4xl font-bold text-primary">{stats.liveMatches}</div>
                  <div className="text-sm text-muted-foreground">Live Matches</div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-24 sm:px-6 lg:px-8">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-primary/10" />
          <CardContent className="relative flex flex-col items-center gap-6 py-16 text-center">
            <h2 className="text-3xl font-bold sm:text-4xl">Ready to Get Started?</h2>
            <p className="max-w-2xl text-lg text-muted-foreground">
              Explore tournaments, track live matches, and explore player and team statistics
            </p>
            <div className="flex flex-col gap-4 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/tournaments">Browse All Tournaments</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/leaderboards">View Leaderboards</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
      <RegisterTeamDialog
        tournament={registeringTournament}
        onClose={() => setRegisteringTournament(null)}
        onRegistered={() => {
          tournaments.refresh()
          summary.refresh()
        }}
      />
      <MyTeamDialog
        open={Boolean(myTeamDialogId)}
        teams={approvedTeams}
        initialApplicationId={myTeamDialogId}
        onClose={() => setMyTeamDialogId(null)}
      />
    </div>
  )
}
