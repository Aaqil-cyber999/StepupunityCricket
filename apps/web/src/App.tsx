import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom"
import { PublicLayout } from "./layouts/PublicLayout"
import { AdminLayout } from "./layouts/AdminLayout"
import { HomePage } from "./pages/HomePage"
import { TournamentsPage } from "./pages/TournamentsPage"
import { MatchesPage } from "./pages/MatchesPage"
import { LeaderboardsPage } from "./pages/LeaderboardsPage"
import { TeamsPage } from "./pages/TeamsPage"
import { TeamHistoryPage } from "./pages/TeamHistoryPage"
import { PlayersPage } from "./pages/PlayersPage"
import { PlayerProfilePage } from "./pages/PlayerProfilePage"
import { AdminLoginPage } from "./pages/admin/AdminLoginPage"
import { AdminDashboard } from "./pages/admin/AdminDashboard"
import { AdminScoringWizard } from "./pages/admin/AdminScoringWizard"
import { AdminMatchesPage } from "./pages/admin/AdminMatchesPage"
import { AdminPlayersPage } from "./pages/admin/AdminPlayersPage"
import { AdminTeamsPage } from "./pages/admin/AdminTeamsPage"
import { AdminTournamentsPage } from "./pages/admin/AdminTournamentsPage"
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage"
import { TournamentDetailPage } from "./pages/TournamentDetailPage"
import { MatchDetailPage } from "./pages/MatchDetailPage"
import { AdminGuestOnly, RequireAdmin } from "./components/admin/AdminRoute"
import { AdminAuthProvider } from "./lib/adminAuth"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const queryClient = new QueryClient()

// GitHub Pages project sites live under /<repo>/. Vite exposes that base as
// BASE_URL; React Router wants the same value without a trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/"

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <BrowserRouter basename={basename}>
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
        </BrowserRouter>
      </AdminAuthProvider>
    </QueryClientProvider>
  )
}

export default App
