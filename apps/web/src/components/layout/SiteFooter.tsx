import { Link } from "react-router-dom"
import { BrandLogoMark } from "@/components/brand/BrandLogo"
import { IS_STATIC_DEMO } from "@/lib/env"

export function SiteFooter() {
  return (
    <footer className="border-t border-border/40 bg-background">
      <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              to="/"
              className="pressable inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Step Up Unity Sports home"
            >
              <BrandLogoMark size="md" />
              <span className="text-lg font-semibold">
                Step Up Unity <span className="text-primary">Sports</span>
              </span>
            </Link>
            <p className="mt-4 max-w-md text-sm text-muted-foreground">
              Follow every Step Up Unity Sports match with live scores, full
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
            &copy; {new Date().getFullYear()} Step Up Unity Sports. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
