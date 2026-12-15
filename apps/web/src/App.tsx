import { lazy, Suspense } from "react"
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom"
import { PublicLayout } from "./layouts/PublicLayout"
import { HomePage } from "./pages/HomePage"
import { AdminGuestOnly, RequireAdmin } from "./components/admin/AdminRoute"
import { PwaUpdatePrompt } from "./components/PwaUpdatePrompt"
import { AdminAuthProvider } from "./lib/adminAuth"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const AdminLayout = lazy(() =>
  import("./layouts/AdminLayout").then((m) => ({ default: m.AdminLayout })),
)
const TournamentsPage = lazy(() =>
  import("./pages/TournamentsPage").then((m) => ({ default: m.TournamentsPage })),
)
const TournamentDetailPage = lazy(() =>
  import("./pages/TournamentDetailPage").then((m) => ({ default: m.TournamentDetailPage })),
)
const MatchesPage = lazy(() =>
  import("./pages/MatchesPage").then((m) => ({ default: m.MatchesPage })),
)
const MatchDetailPage = lazy(() =>
  import("./pages/MatchDetailPage").then((m) => ({ default: m.MatchDetailPage })),
)
const LeaderboardsPage = lazy(() =>
  import("./pages/LeaderboardsPage").then((m) => ({ default: m.LeaderboardsPage })),
)
const TeamsPage = lazy(() =>
  import("./pages/TeamsPage").then((m) => ({ default: m.TeamsPage })),
)
const TeamHistoryPage = lazy(() =>
  import("./pages/TeamHistoryPage").then((m) => ({ default: m.TeamHistoryPage })),
)
const PlayersPage = lazy(() =>
  import("./pages/PlayersPage").then((m) => ({ default: m.PlayersPage })),
)
const PlayerProfilePage = lazy(() =>
  import("./pages/PlayerProfilePage").then((m) => ({ default: m.PlayerProfilePage })),
)
const AdminLoginPage = lazy(() =>
  import("./pages/admin/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })),
)
const AdminDashboard = lazy(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard })),
)
const AdminScoringWizard = lazy(() =>
  import("./pages/admin/AdminScoringWizard").then((m) => ({ default: m.AdminScoringWizard })),
)
const AdminMatchesPage = lazy(() =>
  import("./pages/admin/AdminMatchesPage").then((m) => ({ default: m.AdminMatchesPage })),
)
const AdminPlayersPage = lazy(() =>
  import("./pages/admin/AdminPlayersPage").then((m) => ({ default: m.AdminPlayersPage })),
)
const AdminTeamsPage = lazy(() =>
  import("./pages/admin/AdminTeamsPage").then((m) => ({ default: m.AdminTeamsPage })),
)
const AdminTournamentsPage = lazy(() =>
  import("./pages/admin/AdminTournamentsPage").then((m) => ({ default: m.AdminTournamentsPage })),
)
const AdminSettingsPage = lazy(() =>
  import("./pages/admin/AdminSettingsPage").then((m) => ({ default: m.AdminSettingsPage })),
)

const queryClient = new QueryClient()

// GitHub Pages project sites live under /<repo>/. Vite exposes that base as
// BASE_URL; React Router wants the same value without a trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/"

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <BrowserRouter basename={basename}>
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
          <PwaUpdatePrompt />
        </BrowserRouter>
      </AdminAuthProvider>
    </QueryClientProvider>
  )
}

export default App
