import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TeamLink } from "@/components/TeamLink"
import { Calendar, MapPin } from "lucide-react"

export function MatchesPage() {
  const matches = [
    {
      id: 1,
      tournament: "Step Up Unity Summer League 2026",
      teamA: { name: "Warriors CC", short: "WAR" },
      teamB: { name: "Eagles United", short: "EAG" },
      status: "LIVE",
      scoreA: "145/6",
      scoreB: "78/3",
      overs: "12.4",
      venue: "Unity Ground A",
    },
    {
      id: 2,
      tournament: "Unity Cup Knockout 2026",
      teamA: { name: "Titans FC", short: "TIT" },
      teamB: { name: "Phoenix XI", short: "PHX" },
      status: "UPCOMING",
      date: "Oct 22, 2026 - 2:00 PM",
      venue: "Main Stadium",
    },
    {
      id: 3,
      tournament: "Step Up Unity Summer League 2026",
      teamA: { name: "Strikers", short: "STR" },
      teamB: { name: "Lions CC", short: "LIO" },
      status: "COMPLETED",
      scoreA: "178/8",
      scoreB: "165/9",
      result: "Strikers won by 13 runs",
      venue: "Unity Ground B",
    },
  ]

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12">
        <h1 className="mb-4 text-4xl font-bold">Matches</h1>
        <p className="text-lg text-muted-foreground">
          Live scores, upcoming fixtures, and match results
        </p>
      </div>
      <div className="space-y-4">
        {matches.map((match) => (
          <Card key={match.id} className="overflow-hidden">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-medium text-muted-foreground">{match.tournament}</CardTitle>
                {match.status === "LIVE" && <Badge variant="success" className="animate-pulse">● LIVE</Badge>}
                {match.status === "UPCOMING" && <Badge variant="warning">Upcoming</Badge>}
                {match.status === "COMPLETED" && <Badge variant="secondary">Completed</Badge>}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-1 items-center justify-between gap-4 md:max-w-md">
                  <div className="flex flex-1 items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-lg font-bold">
                      {match.teamA.short}
                    </div>
                    <div>
                      <div className="font-semibold">
                        <TeamLink name={match.teamA.name} className="font-semibold" />
                      </div>
                      {match.status !== "UPCOMING" && (
                        <div className="text-2xl font-bold text-primary">{match.scoreA}</div>
                      )}
                    </div>
                  </div>
                  <div className="text-sm font-medium text-muted-foreground">VS</div>
                  <div className="flex flex-1 items-center justify-end gap-3">
                    <div className="text-right">
                      <div className="font-semibold">
                        <TeamLink name={match.teamB.name} className="font-semibold" />
                      </div>
                      {match.status !== "UPCOMING" && (
                        <div className="text-2xl font-bold">{match.scoreB}</div>
                      )}
                      {match.status === "LIVE" && <div className="text-xs text-muted-foreground">({match.overs} ov)</div>}
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary text-lg font-bold">
                      {match.teamB.short}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 text-sm text-muted-foreground md:items-end">
                  {match.status === "UPCOMING" && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{match.date}</span>
                    </div>
                  )}
                  {match.status === "COMPLETED" && match.result && (
                    <div className="font-medium text-foreground">
                      <TeamLink name="Strikers" className="font-medium" /> won by 13 runs
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>{match.venue}</span>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/matches/${match.id}`}>View Scorecard</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
