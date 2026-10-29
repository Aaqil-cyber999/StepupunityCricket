import { Link } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ChevronRight } from "lucide-react"
import { TeamLink } from "@/components/TeamLink"
import { initials, players, roleLabels } from "@/data/players"

export function PlayersPage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Players</h1>
        <p className="text-lg text-muted-foreground">
          Profiles and career statistics for every player in the league.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {players.map((player) => (
          <Card
            key={player.slug}
            className="group h-full transition-all hover:border-primary/40 hover:shadow-primary/10 hover:shadow-xl"
          >
            <CardContent className="flex items-center gap-4 p-6">
              <Link
                to={`/players/${player.slug}`}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                style={{ backgroundColor: player.teamColor }}
                aria-label={`View ${player.name}'s profile`}
              >
                {initials(player.name)}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-1 font-semibold">
                  <Link
                    to={`/players/${player.slug}`}
                    className="truncate rounded-sm underline-offset-4 transition-colors hover:text-primary hover:underline group-hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {player.name}
                  </Link>
                  <Link
                    to={`/players/${player.slug}`}
                    className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Open ${player.name}'s profile`}
                  >
                    <ChevronRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </div>
                <div className="mb-2 text-sm text-muted-foreground">
                  <TeamLink name={player.team} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {roleLabels[player.role]}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {player.stats.matches} matches
                  </Badge>
                </div>
              </div>
              <div className="hidden shrink-0 text-right sm:block">
                <div className="text-lg font-bold tabular-nums text-primary">{player.stats.runs}</div>
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Runs</div>
                <div className="mt-2 text-sm font-semibold tabular-nums">{player.stats.wickets}</div>
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Wkts</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
