import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { Loader2, ShieldCheck } from "lucide-react"
import { useAdminAuth } from "@/lib/adminAuth"

export function AdminRouteFallback({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <ShieldCheck className="h-6 w-6 text-primary" />
        </div>
        <div>
          <p className="font-semibold">Admin Portal</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {label}
          </p>
        </div>
      </div>
    </div>
  )
}

function safeAdminPath(value: unknown, fallback: string) {
  if (
    typeof value === "string" &&
    value.startsWith("/admin") &&
    !value.startsWith("/admin/login")
  ) {
    return value
  }
  return fallback
}

/**
 * Client-side gate for the admin UI. This is only the UX half of the guard:
 * every admin API call is independently verified by the API's requireAdmin
 * middleware, so bypassing this component exposes no data or mutations.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { status } = useAdminAuth()
  const location = useLocation()

  if (status === "checking") {
    return <AdminRouteFallback label="Verifying your admin session…" />
  }

  if (status === "unauthenticated") {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <>{children}</>
}

/** Keeps a signed-in admin from landing back on the login form. */
export function AdminGuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAdminAuth()
  const location = useLocation()
  const from = safeAdminPath(
    (location.state as { from?: unknown } | null)?.from,
    "/admin/dashboard",
  )

  if (status === "checking") {
    return <AdminRouteFallback label="Checking your session…" />
  }

  if (status === "authenticated") {
    return <Navigate to={from} replace />
  }

  return <>{children}</>
}
