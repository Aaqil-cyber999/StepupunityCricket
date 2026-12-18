import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { BattingStyle, BowlingStyle, PlayingRole } from "@stepup/shared"
import { ApiError, apiFetch, getTeamToken, setTeamToken } from "@/lib/api"

export interface TeamPortalPlayer {
  id: string
  fullName: string
  displayName: string | null
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  photoUrl: string | null
  jerseyNumber: number | null
}

export interface TeamPortalTeam {
  id: string
  name: string
  shortName: string | null
  colorHex: string
  logoUrl: string | null
  tournamentId: string
  tournamentName: string
  maxSquadSize: number
  players: TeamPortalPlayer[]
}

export interface TeamAccountInfo {
  id: string
  username: string
}

type TeamAuthStatus = "checking" | "authenticated" | "unauthenticated"

interface TeamSessionResponse {
  token?: string
  account: TeamAccountInfo
  team: TeamPortalTeam
}

interface TeamAuthValue {
  status: TeamAuthStatus
  account: TeamAccountInfo | null
  team: TeamPortalTeam | null
  login: (username: string, password: string) => Promise<TeamPortalTeam>
  logout: () => void
  refresh: () => Promise<void>
  setTeamState: (team: TeamPortalTeam) => void
}

const TeamAuthContext = createContext<TeamAuthValue | null>(null)

export function TeamAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<TeamAuthStatus>(() =>
    getTeamToken() ? "checking" : "unauthenticated",
  )
  const [account, setAccount] = useState<TeamAccountInfo | null>(null)
  const [team, setTeam] = useState<TeamPortalTeam | null>(null)

  const refresh = useCallback(async () => {
    const token = getTeamToken()
    if (!token) {
      setAccount(null)
      setTeam(null)
      setStatus("unauthenticated")
      return
    }
    try {
      const res = await apiFetch<TeamSessionResponse>("/team-portal/me")
      setAccount(res.account)
      setTeam(res.team)
      setStatus("authenticated")
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setTeamToken(null)
      }
      setAccount(null)
      setTeam(null)
      setStatus("unauthenticated")
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiFetch<TeamSessionResponse>("/team-portal/login", {
      method: "POST",
      body: { username, password },
    })
    if (res.token) setTeamToken(res.token)
    setAccount(res.account)
    setTeam(res.team)
    setStatus("authenticated")
    return res.team
  }, [])

  const logout = useCallback(() => {
    setTeamToken(null)
    setAccount(null)
    setTeam(null)
    setStatus("unauthenticated")
  }, [])

  const value = useMemo(
    () => ({
      status,
      account,
      team,
      login,
      logout,
      refresh,
      setTeamState: setTeam,
    }),
    [status, account, team, login, logout, refresh],
  )

  return <TeamAuthContext.Provider value={value}>{children}</TeamAuthContext.Provider>
}

export function useTeamAuth(): TeamAuthValue {
  const ctx = useContext(TeamAuthContext)
  if (!ctx) throw new Error("useTeamAuth must be used inside TeamAuthProvider")
  return ctx
}
