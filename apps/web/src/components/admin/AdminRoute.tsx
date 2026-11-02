import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { ShieldCheck } from "lucide-react"
import { Skeleton, SkeletonText } from "@/components/ui/skeleton"
import { useAdminAuth } from "@/lib/adminAuth"

export function AdminRouteFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="min-h-screen bg-background"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-7 w-14" />
              <Skeleton className="mt-3 h-3 w-24" />
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
            <Skeleton className="h-4 w-40" />
            <SkeletonText className="mt-4" lines={4} />
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-4 w-32" />
            <SkeletonText className="mt-4" lines={3} />
          </div>
        </div>

        <span className="sr-only">{label}</span>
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
    return <AdminRouteFallback label="Checking your access…" />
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
    return <AdminRouteFallback label="Checking your access…" />
  }

  if (status === "authenticated") {
    return <Navigate to={from} replace />
  }

  return <>{children}</>
}
