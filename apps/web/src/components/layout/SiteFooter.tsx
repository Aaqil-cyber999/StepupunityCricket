import { Trophy } from "lucide-react"
import { Link } from "react-router-dom"
import { IS_STATIC_DEMO } from "@/lib/env"

export function SiteFooter() {
  return (
    <footer className="border-t border-border/40 bg-background">
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <Trophy className="h-5 w-5 text-primary" />
              </div>
              <span className="text-lg font-semibold">
                Step Up Unity <span className="text-primary">X Power Warriors</span>
              </span>
            </div>
            <p className="mt-4 max-w-md text-sm text-muted-foreground">
              Follow every Step Up Unity X Power Warriors match with live scores, full
              scorecards, standings, leaderboards and team histories.
            </p>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Platform</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/tournaments" className="hover:text-primary transition-colors">Tournaments</Link></li>
              <li><Link to="/matches" className="hover:text-primary transition-colors">Live & Recent Matches</Link></li>
              <li><Link to="/leaderboards" className="hover:text-primary transition-colors">Leaderboards</Link></li>
              <li><Link to="/teams" className="hover:text-primary transition-colors">Teams</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Resources</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/players" className="hover:text-primary transition-colors">Players</Link></li>
              {!IS_STATIC_DEMO && (
                <li><Link to="/admin/login" className="hover:text-primary transition-colors">Admin Portal</Link></li>
              )}
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-border/40 pt-8 text-center text-sm text-muted-foreground">
          <p>
            &copy; {new Date().getFullYear()} Step Up Unity X Power Warriors. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
