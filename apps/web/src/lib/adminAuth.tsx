import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { ApiError, apiFetch, setAuthToken, setCsrfToken } from "@/lib/api"

export type AdminRole = "ADMIN" | "SUPER_ADMIN"

export interface AdminUser {
  id: string
  email: string
  name: string
  role: AdminRole
  mustChangePassword: boolean
}

type AuthStatus = "checking" | "authenticated" | "unauthenticated"

interface SessionResponse {
  user: AdminUser
  csrfToken: string
  sessionToken?: string
}

interface AdminAuthValue {
  status: AuthStatus
  user: AdminUser | null
  /** Set when the session check itself failed (for example, the API is down). */
  sessionError: string | null
  login: (email: string, password: string) => Promise<AdminUser>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null)

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("checking")
  const [user, setUser] = useState<AdminUser | null>(null)
  const [sessionError, setSessionError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const session = await apiFetch<SessionResponse>("/auth/session")
      if (session.sessionToken) setAuthToken(session.sessionToken)
      setCsrfToken(session.csrfToken)
      setUser(session.user)
      setSessionError(null)
      setStatus("authenticated")
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthToken(null)
      }
      setCsrfToken(null)
      setUser(null)
      setStatus("unauthenticated")
      if (error instanceof ApiError && error.status !== 401) {
        setSessionError(error.message)
      } else {
        setSessionError(null)
      }
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    const session = await apiFetch<SessionResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    })
    if (session.sessionToken) setAuthToken(session.sessionToken)
    setCsrfToken(session.csrfToken)
    setUser(session.user)
    setSessionError(null)
    setStatus("authenticated")
    return session.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiFetch<{ ok: true }>("/auth/logout", { method: "POST" })
    } finally {
      setAuthToken(null)
      setCsrfToken(null)
      setUser(null)
      setStatus("unauthenticated")
      setSessionError(null)
    }
  }, [])

  const value = useMemo(
    () => ({ status, user, sessionError, login, logout, refresh }),
    [status, user, sessionError, login, logout, refresh],
  )

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext)
  if (!context) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider")
  }
  return context
}
