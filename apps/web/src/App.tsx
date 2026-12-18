import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react"
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom"
import { PublicLayout } from "./layouts/PublicLayout"
import { HomePage } from "./pages/HomePage"
import { AdminGuestOnly, RequireAdmin } from "./components/admin/AdminRoute"
import { PwaUpdatePrompt } from "./components/PwaUpdatePrompt"
import { AdminAuthProvider } from "./lib/adminAuth"
import { TeamAuthProvider } from "./lib/teamAuth"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

function lazyWithRetry<T extends ComponentType<Record<string, never>>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await factory()
    } catch (error) {
      if (typeof window !== "undefined") {
        try {
          const last = Number(window.sessionStorage.getItem("stepup:chunk-reload") || "0")
          if (Date.now() - last > 15_000) {
            window.sessionStorage.setItem("stepup:chunk-reload", String(Date.now()))
            window.location.reload()
            return await new Promise<{ default: T }>(() => {})
          }
        } catch {
          // Ignore storage errors and surface via ErrorBoundary.
        }
      }
      throw error
    }
  })
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center text-foreground">
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            The app was updated or a page failed to load. Reload to get the latest version.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Reload app
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

const AdminLayout = lazyWithRetry(() =>
  import("./layouts/AdminLayout").then((m) => ({ default: m.AdminLayout })),
)
const TournamentsPage = lazyWithRetry(() =>
  import("./pages/TournamentsPage").then((m) => ({ default: m.TournamentsPage })),
)
const TournamentDetailPage = lazyWithRetry(() =>
  import("./pages/TournamentDetailPage").then((m) => ({ default: m.TournamentDetailPage })),
)
const MatchesPage = lazyWithRetry(() =>
  import("./pages/MatchesPage").then((m) => ({ default: m.MatchesPage })),
)
const MatchDetailPage = lazyWithRetry(() =>
  import("./pages/MatchDetailPage").then((m) => ({ default: m.MatchDetailPage })),
)
const LeaderboardsPage = lazyWithRetry(() =>
  import("./pages/LeaderboardsPage").then((m) => ({ default: m.LeaderboardsPage })),
)
const TeamsPage = lazyWithRetry(() =>
  import("./pages/TeamsPage").then((m) => ({ default: m.TeamsPage })),
)
const TeamHistoryPage = lazyWithRetry(() =>
  import("./pages/TeamHistoryPage").then((m) => ({ default: m.TeamHistoryPage })),
)
const PlayersPage = lazyWithRetry(() =>
  import("./pages/PlayersPage").then((m) => ({ default: m.PlayersPage })),
)
const PlayerProfilePage = lazyWithRetry(() =>
  import("./pages/PlayerProfilePage").then((m) => ({ default: m.PlayerProfilePage })),
)
const AdminLoginPage = lazyWithRetry(() =>
  import("./pages/admin/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })),
)
const AdminDashboard = lazyWithRetry(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard })),
)
const AdminScoringWizard = lazyWithRetry(() =>
  import("./pages/admin/AdminScoringWizard").then((m) => ({ default: m.AdminScoringWizard })),
)
const AdminMatchesPage = lazyWithRetry(() =>
  import("./pages/admin/AdminMatchesPage").then((m) => ({ default: m.AdminMatchesPage })),
)
const AdminPlayersPage = lazyWithRetry(() =>
  import("./pages/admin/AdminPlayersPage").then((m) => ({ default: m.AdminPlayersPage })),
)
const AdminTeamsPage = lazyWithRetry(() =>
  import("./pages/admin/AdminTeamsPage").then((m) => ({ default: m.AdminTeamsPage })),
)
const AdminTournamentsPage = lazyWithRetry(() =>
  import("./pages/admin/AdminTournamentsPage").then((m) => ({ default: m.AdminTournamentsPage })),
)
const AdminSettingsPage = lazyWithRetry(() =>
  import("./pages/admin/AdminSettingsPage").then((m) => ({ default: m.AdminSettingsPage })),
)
const AdminTeamLoginsPage = lazyWithRetry(() =>
  import("./pages/admin/AdminTeamLoginsPage").then((m) => ({ default: m.AdminTeamLoginsPage })),
)
const MyTeamPage = lazyWithRetry(() =>
  import("./pages/MyTeamPage").then((m) => ({ default: m.MyTeamPage })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
    },
  },
})

// GitHub Pages project sites live under /<repo>/. Vite exposes that base as
// BASE_URL; React Router wants the same value without a trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/"

function PageFallback() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
    >
      <svg
        width="64"
        height="64"
        viewBox="0 0 72 72"
        fill="none"
        aria-hidden="true"
        className="drop-shadow"
      >
        <g style={{ transformOrigin: "28px 12px", animation: "su-bat-swing 1.1s ease-in-out infinite" }}>
          <rect x="25" y="10" width="6" height="15" rx="2" fill="#d97706" />
          <rect x="22" y="24" width="12" height="30" rx="4" fill="#f59e0b" />
          <line x1="28" y1="26" x2="28" y2="52" stroke="#b45309" strokeWidth="2" />
        </g>
        <g style={{ animation: "su-ball-bounce 1.1s ease-in-out infinite" }}>
          <circle cx="45" cy="48" r="8" fill="#ef4444" />
          <path d="M39 45 C43 48, 47 48, 51 45" stroke="#fecaca" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </svg>
      <span className="text-xs font-medium tracking-wide text-muted-foreground">
        Loading…
      </span>
    </div>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <TeamAuthProvider>
          <BrowserRouter basename={basename}>
          <AppErrorBoundary>
            <Suspense fallback={<PageFallback />}>
            <Routes>
            <Route path="/" element={<PublicLayout />}>
              <Route index element={<HomePage />} />
              <Route path="tournaments" element={<TournamentsPage />} />
              <Route path="tournaments/:slug" element={<TournamentDetailPage />} />
              <Route path="matches" element={<MatchesPage />} />
              <Route path="matches/:id" element={<MatchDetailPage />} />
              <Route path="leaderboards" element={<LeaderboardsPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="teams/:slug" element={<TeamHistoryPage />} />
              <Route path="my-team" element={<MyTeamPage />} />
              <Route path="players" element={<PlayersPage />} />
              <Route path="players/:slug" element={<PlayerProfilePage />} />
            </Route>

            <Route
              path="/admin/login"
              element={
                <AdminGuestOnly>
                  <AdminLoginPage />
                </AdminGuestOnly>
              }
            />

            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="matches" element={<AdminMatchesPage />} />
              <Route path="players" element={<AdminPlayersPage />} />
              <Route path="teams" element={<AdminTeamsPage />} />
              <Route path="team-logins" element={<AdminTeamLoginsPage />} />
              <Route path="tournaments" element={<AdminTournamentsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            <Route
              path="/admin/matches/:id/score"
              element={
                <RequireAdmin>
                  <AdminScoringWizard />
                </RequireAdmin>
              }
            />

            <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
            </Routes>
          </Suspense>
          </AppErrorBoundary>
          <PwaUpdatePrompt />
          </BrowserRouter>
        </TeamAuthProvider>
      </AdminAuthProvider>
    </QueryClientProvider>
  )
}

export default App
