import { Link } from "react-router-dom"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Trophy, ArrowRight } from "lucide-react"

export function TournamentsPage() {
  const tournaments = [
    {
      id: 1,
      name: "Step Up Unity Summer League 2026",
      slug: "summer-league-2026",
      status: "IN_PROGRESS",
      format: "LEAGUE",
      teams: 8,
      matches: 28,
    },
    {
      id: 2,
      name: "Unity Cup Knockout 2026",
      slug: "unity-cup-2026",
      status: "REGISTRATION_OPEN",
      format: "KNOCKOUT",
      teams: 16,
      matches: 15,
    },
    {
      id: 3,
      name: "Winter T20 Championship 2025",
      slug: "winter-t20-2025",
      status: "COMPLETED",
      format: "LEAGUE_KNOCKOUT",
      teams: 12,
      matches: 45,
    },
  ]

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "IN_PROGRESS":
        return <Badge variant="success">In Progress</Badge>
      case "REGISTRATION_OPEN":
        return <Badge variant="warning">Registration Open</Badge>
      case "COMPLETED":
        return <Badge variant="secondary">Completed</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Tournaments</h1>
        <p className="text-lg text-muted-foreground">
          Browse all tournaments, view standings, schedules, and results
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {tournaments.map((tournament) => (
          <Card key={tournament.id} className="group overflow-hidden transition-all hover:shadow-primary/10 hover:shadow-2xl">
            <div className="h-2 bg-gradient-to-r from-primary to-emerald-400" />
            <CardHeader>
              <div className="mb-2 flex items-center justify-between">
                {getStatusBadge(tournament.status)}
                <Badge variant="outline">{tournament.format.replace("_", " ")}</Badge>
              </div>
              <CardTitle className="group-hover:text-primary transition-colors">{tournament.name}</CardTitle>
              <CardDescription>T20 Format</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6 grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>{tournament.teams} Teams</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Trophy className="h-4 w-4" />
                  <span>{tournament.matches} Matches</span>
                </div>
              </div>
              <Button asChild className="w-full group/btn">
                <Link to={`/tournaments/${tournament.slug}`}>
                  View Tournament
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
