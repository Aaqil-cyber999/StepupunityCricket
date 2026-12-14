import { useState } from "react"
import { Link, NavLink } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Trophy, UserPlus } from "lucide-react"
import { BackButton } from "./BackButton"
import { ThemeToggle } from "./ThemeToggle"
import { RegisterPlayerDialog } from "@/components/RegisterPlayerDialog"
import { IS_STATIC_DEMO } from "@/lib/env"

export function SiteHeader() {
  const [registerOpen, setRegisterOpen] = useState(false)

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 lg:gap-6">
            <BackButton hideOnHome className="-ml-2 shrink-0" />
            <Link to="/" className="brand-nav-hover flex items-center gap-2">
              <div className="brand-nav-icon flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <Trophy className="h-5 w-5 text-primary" />
              </div>
              <div className="hidden flex-col sm:flex">
                <span className="text-sm font-semibold leading-none">Step Up Unity</span>
                <span className="mt-1 text-xs font-semibold leading-none text-primary">
                  Sports
                </span>
              </div>
            </Link>
            <nav className="hidden items-center gap-5 lg:flex">
              <NavLink
                to="/tournaments"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Tournaments
              </NavLink>
              <NavLink
                to="/matches"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Matches
              </NavLink>
              <NavLink
                to="/leaderboards"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Leaderboards
              </NavLink>
              <NavLink
                to="/teams"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Teams
              </NavLink>
              <NavLink
                to="/players"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Players
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {IS_STATIC_DEMO ? (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Static demo
              </span>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRegisterOpen(true)}
                  aria-label="Register as Player"
                  className="gap-1.5 border-primary/40 text-xs font-semibold hover:border-primary"
                >
                  <UserPlus className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline">Register as Player</span>
                </Button>
                <Button variant="ghost" size="sm" asChild className="hidden sm:flex text-xs">
                  <Link to="/admin/login">Admin Login</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <RegisterPlayerDialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
    </>
  )
}
