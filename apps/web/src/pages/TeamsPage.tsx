import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users } from "lucide-react"

export function TeamsPage() {
  const teams = [
    { name: "Warriors CC", short: "WAR", players: 15, tournaments: 2 },
    { name: "Eagles United", short: "EAG", players: 16, tournaments: 2 },
    { name: "Titans FC", short: "TIT", players: 14, tournaments: 1 },
    { name: "Strikers", short: "STR", players: 15, tournaments: 1 },
    { name: "Lions CC", short: "LIO", players: 16, tournaments: 1 },
    { name: "Phoenix XI", short: "PHX", players: 15, tournaments: 1 },
  ]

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
          <Card key={team.short} className="transition-all hover:shadow-primary/10 hover:shadow-xl">
            <CardHeader>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 text-2xl font-bold text-primary">
                  {team.short}
                </div>
                <div>
                  <CardTitle>{team.name}</CardTitle>
                  <Badge variant="outline" className="mt-1">{team.short}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>{team.players} Players</span>
                </div>
                <div>•</div>
                <span>{team.tournaments} Tournament{team.tournaments > 1 ? 's' : ''}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
