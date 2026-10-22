import { Link } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ChevronRight } from "lucide-react"
import { initials, players, roleLabels } from "@/data/players"

export function PlayersPage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Players</h1>
        <p className="text-lg text-muted-foreground">
          Player database with profiles and career statistics
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {players.map((player) => (
          <Link
            key={player.slug}
            to={`/players/${player.slug}`}
            className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-primary/10 group-hover:shadow-xl">
              <CardContent className="flex items-center gap-4 p-6">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
                  style={{ backgroundColor: player.teamColor }}
                  aria-hidden="true"
                >
                  {initials(player.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-1 font-semibold group-hover:text-primary">
                    <span className="truncate">{player.name}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                  <div className="mb-2 text-sm text-muted-foreground">{player.team}</div>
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
          </Link>
        ))}
      </div>
    </div>
  )
}
