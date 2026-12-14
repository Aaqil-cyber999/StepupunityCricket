import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ChevronRight,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { TeamLink } from "@/components/TeamLink"
import { CardGridSkeleton } from "@/components/ui/skeleton"
import { ErrorState, StaleDataNotice } from "@/components/ui/error-state"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import { RegisterPlayerDialog } from "@/components/RegisterPlayerDialog"
import { apiFetch } from "@/lib/api"
import { usePolledResource } from "@/lib/usePolledResource"

export type PublicPlayer = {
  id: string
  playerId: string
  slug: string
  name: string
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
    matches: number
    innings: number
    runs: number
    wickets: number
    average: number | null
    strikeRate: number | null
    bowlingAverage: number | null
    economy: number | null
    catches: number
    stumpings: number
    runOuts: number
  }
}

const roleLabels: Record<string, string> = {
  BATTER: "Batter",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-Rounder",
  WICKET_KEEPER: "Wicketkeeper",
}

export function PlayersPage() {
  const [search, setSearch] = useState("")
  const [selectedRole, setSelectedRole] = useState<string>("ALL")
  const [registerOpen, setRegisterOpen] = useState(false)
  const { data, error, loading, refresh } = usePolledResource<{ items: PublicPlayer[] }>(
    "players:list",
    () => apiFetch<{ items: PublicPlayer[] }>("/players"),
    { intervalMs: 15_000 },
  )
  const playerList = data?.items ?? []

  const filteredPlayers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return playerList.filter((player) => {
      if (selectedRole !== 'ALL' && player.role !== selectedRole) {
        return false
      }
      if (!query) return true
      const matchesName = player.name.toLowerCase().includes(query)
      const matchesId = player.playerId.toLowerCase().includes(query)
      const matchesTeam = player.team.toLowerCase().includes(query)
      return matchesName || matchesId || matchesTeam
    })
  }, [playerList, search, selectedRole])

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <CardGridSkeleton cards={6} />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Players could not be loaded"
          message="The player directory will appear automatically when the connection is restored."
          onRetry={refresh}
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <UserCheck className="h-4 w-4" />
            <span>Permanent Player Directory</span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Players</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Official profiles, unique Player IDs, and permanent career statistics.
          </p>
        </div>

        {/* Register as a Player Button */}
        <div>
          <Button
            size="lg"
            onClick={() => setRegisterOpen(true)}
            className="shadow-sm gap-2"
          >
            <UserPlus className="h-4 w-4" />
            Register as a Player
          </Button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      {error ? <StaleDataNotice onRetry={refresh} className="mb-4" /> : null}
      <div className="mb-8 space-y-4 rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by player name or Player ID (e.g. STU001)..."
              className="pl-10 h-10 text-sm"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground whitespace-nowrap">
            <span>Showing {filteredPlayers.length} of {playerList.length} players</span>
          </div>
        </div>

        {/* Role Filters */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-border/40">
          <span className="self-center text-xs text-muted-foreground mr-1">Position:</span>
          {[
            { id: 'ALL', label: 'All Positions' },
            { id: 'BATTER', label: 'Batsmen' },
            { id: 'BOWLER', label: 'Bowlers' },
            { id: 'ALL_ROUNDER', label: 'All-rounders' },
            { id: 'WICKET_KEEPER', label: 'Wicketkeepers' },
          ].map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedRole(role.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedRole === role.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              }`}
            >
              {role.label}
            </button>
          ))}
        </div>
      </div>

      {/* Players List Grid */}
      {loading ? (
        <CardGridSkeleton cards={6} />
      ) : filteredPlayers.length === 0 ? (
        <Card className="p-12 text-center">
          <CardContent className="space-y-4">
            <Users className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="text-xl font-bold">No players found</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              No players match "{search}". Try searching by another name or Player ID.
            </p>
            <div className="pt-2">
              <Button variant="outline" size="sm" onClick={() => { setSearch(""); setSelectedRole("ALL") }}>
                Clear Filters
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredPlayers.map((player) => (
            <Card key={player.playerId || player.slug} className="group h-full transition-all hover:border-primary/40 hover:shadow-primary/10 hover:shadow-xl">
              <CardContent className="flex items-center gap-4 p-5 sm:p-6">
                <Link to={`/players/${player.slug}`} className="pressable shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-label={`View ${player.name}'s profile`}>
                  <PlayerAvatar name={player.name} photoUrl={player.photoUrl} className="h-14 w-14 rounded-2xl text-lg shadow-sm" style={{ backgroundColor: player.teamColor || '#3b82f6' }} />
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <Link to={`/players/${player.slug}`} className="pressable truncate text-base font-bold underline-offset-4 transition-colors hover:text-primary hover:underline group-hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {player.name}
                    </Link>
                    <Badge variant="outline" className="font-mono text-[11px] font-semibold text-primary shrink-0">
                      {player.playerId}
                    </Badge>
                  </div>

                  <div className="mb-2.5 text-xs text-muted-foreground truncate">
                    {player.team === 'Free Agent' ? (
                      <span className="italic text-muted-foreground/80">Available for squad</span>
                    ) : (
                      <TeamLink name={player.team} />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="text-[11px] py-0 px-2">
                      {roleLabels[player.role]}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {player.stats.matches} match{player.stats.matches === 1 ? '' : 'es'}
                    </span>
                  </div>
                </div>

                <div className="hidden shrink-0 text-right sm:block border-l border-border/40 pl-3">
                  <div className="text-base font-bold tabular-nums text-primary">{player.stats.runs}</div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Runs</div>
                  <div className="mt-1.5 text-sm font-semibold tabular-nums">{player.stats.wickets}</div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Wkts</div>
                </div>

                <Link to={`/players/${player.slug}`} className="shrink-0 sm:hidden text-muted-foreground" aria-label={`View profile for ${player.name}`}>
                  <ChevronRight className="h-5 w-5" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Registration Dialog */}
      <RegisterPlayerDialog open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </div>
  )
}
