import { useState } from "react"
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom"
import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { BackButton } from "@/components/layout/BackButton"
import { ThemeToggle } from "@/components/layout/ThemeToggle"
import { useAdminAuth } from "@/lib/adminAuth"
import { cn } from "@/lib/utils"

const navItems = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/matches", label: "Matches & Scoring", icon: ClipboardList },
  { to: "/admin/players", label: "Players", icon: Users },
  { to: "/admin/teams", label: "Teams", icon: Users },
  { to: "/admin/tournaments", label: "Tournaments", icon: Trophy },
  { to: "/admin/settings", label: "Settings", icon: Settings },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAdminAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const { logout } = useAdminAuth()

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await logout()
      navigate("/admin/login", { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-border px-4">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title="Return to the public website"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Trophy className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold leading-none">
              Step Up Unity <span className="text-primary">X Power Warriors</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] leading-none text-muted-foreground">
              <ShieldCheck className="h-3 w-3 text-primary" />
              Admin Portal
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "pressable flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-border p-3">
        <div className="mb-2 rounded-lg bg-secondary/60 px-3 py-2.5">
          <div className="truncate text-sm font-medium">{user?.name}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {user?.email}
          </div>
          <Badge variant="outline" className="mt-2 text-[10px]">
            {user?.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
          </Badge>
        </div>
        <Link
          to="/"
          onClick={onNavigate}
          className="pressable mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          View public website
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "Signing out…" : "Sign out of admin"}
        </button>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-card md:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close admin menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-border bg-card shadow-2xl">
            <div className="flex justify-end p-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="-mt-10 h-[calc(100%-0.5rem)]">
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <BackButton className="-ml-2" />
            <Badge variant="success" className="gap-1">
              <ShieldCheck className="h-3 w-3" />
              Admin
            </Badge>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Signed in to the management portal
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link to="/">
                <ExternalLink className="mr-2 h-4 w-4" />
                Public site
              </Link>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
