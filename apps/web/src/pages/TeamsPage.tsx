import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, Trophy, Users } from "lucide-react"
import { teams } from "@/data/teams"

export function TeamsPage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Teams</h1>
        <p className="text-lg text-muted-foreground">
          All registered teams across tournaments
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => (
          <Link
            key={team.slug}
            to={`/teams/${team.slug}`}
            className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-primary/10 group-hover:shadow-xl">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg text-2xl font-bold text-white"
                    style={{ backgroundColor: team.color }}
                    aria-hidden="true"
                  >
                    {team.short}
                  </div>
                  <div>
                    <CardTitle className="flex items-center gap-1 group-hover:text-primary">
                      {team.name}
                      <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </CardTitle>
                    <Badge variant="outline" className="mt-1">{team.short}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    <span>{team.squadSize} Players</span>
                  </div>
                  <div>•</div>
                  <span>
                    {team.tournaments} Tournament{team.tournaments > 1 ? "s" : ""}
                  </span>
                  <div>•</div>
                  <span className="flex items-center gap-1">
                    <Trophy className="h-4 w-4" />
                    {team.stats.titles} title{team.stats.titles === 1 ? "" : "s"}
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
