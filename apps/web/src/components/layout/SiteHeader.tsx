import { Link, NavLink } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Trophy, Menu } from "lucide-react"
import { BackButton } from "./BackButton"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 md:gap-6">
          <BackButton hideOnHome className="-ml-2 shrink-0" />
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Trophy className="h-5 w-5 text-primary" />
            </div>
            <div className="hidden flex-col sm:flex">
              <span className="text-sm font-semibold leading-none">Step Up Unity</span>
              <span className="text-xs text-muted-foreground leading-none mt-1">Cricket Tournament Platform</span>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/tournaments" className={({isActive}) => `text-sm transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              Tournaments
            </NavLink>
            <NavLink to="/matches" className={({isActive}) => `text-sm transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              Matches
            </NavLink>
            <NavLink to="/leaderboards" className={({isActive}) => `text-sm transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              Leaderboards
            </NavLink>
            <NavLink to="/teams" className={({isActive}) => `text-sm transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              Teams
            </NavLink>
            <NavLink to="/players" className={({isActive}) => `text-sm transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
              Players
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Button size="sm" asChild>
            <Link to="/tournaments">View Tournaments</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild className="hidden sm:flex">
            <Link to="/admin/login">Admin Login</Link>
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  )
}
