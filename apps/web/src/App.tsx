import { BrowserRouter, Routes, Route } from "react-router-dom"
import { PublicLayout } from "./layouts/PublicLayout"
import { HomePage } from "./pages/HomePage"
import { TournamentsPage } from "./pages/TournamentsPage"
import { MatchesPage } from "./pages/MatchesPage"
import { LeaderboardsPage } from "./pages/LeaderboardsPage"
import { TeamsPage } from "./pages/TeamsPage"
import { PlayersPage } from "./pages/PlayersPage"
import { PlayerProfilePage } from "./pages/PlayerProfilePage"
import { AdminLoginPage } from "./pages/admin/AdminLoginPage"
import { AdminDashboard } from "./pages/admin/AdminDashboard"
import { AdminScoringWizard } from "./pages/admin/AdminScoringWizard"
import { TournamentDetailPage } from "./pages/TournamentDetailPage"
import { MatchDetailPage } from "./pages/MatchDetailPage"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const queryClient = new QueryClient()

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="tournaments" element={<TournamentsPage />} />
            <Route path="tournaments/:slug" element={<TournamentDetailPage />} />
            <Route path="matches" element={<MatchesPage />} />
            <Route path="matches/:id" element={<MatchDetailPage />} />
            <Route path="leaderboards" element={<LeaderboardsPage />} />
            <Route path="teams" element={<TeamsPage />} />
            <Route path="players" element={<PlayersPage />} />
            <Route path="players/:slug" element={<PlayerProfilePage />} />
          </Route>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/matches/:id/score" element={<AdminScoringWizard />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
