import { useCallback, useEffect, useState } from "react"
import { ApiError, apiFetch } from "@/lib/api"

export function errorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message || fallback
  }
  return fallback
}

const MAX_ADMIN_CACHE = 80
const adminQueryCache = new Map<string, unknown>()

function setAdminCache(key: string, value: unknown) {
  if (adminQueryCache.size >= MAX_ADMIN_CACHE && !adminQueryCache.has(key)) {
    const oldest = adminQueryCache.keys().next().value
    if (oldest !== undefined) adminQueryCache.delete(oldest)
  }
  adminQueryCache.set(key, value)
}

/**
 * Small GET wrapper with in-memory SWR cache and manual reload. Pass a stable
 * path (memoise it) so the effect does not refetch on every render.
 */
export function useAdminQuery<T>(path: string | null) {
  const initialCached = path ? ((adminQueryCache.get(path) as T | undefined) ?? null) : null
  const [data, setData] = useState<T | null>(() => initialCached)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(path) && initialCached === null)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((value) => value + 1), [])

  useEffect(() => {
    if (!path) {
      setData(null)
      setError(null)
      setLoading(false)
      return
    }

    const cached = (adminQueryCache.get(path) as T | undefined) ?? null
    if (cached !== null) {
      setData(cached)
      setLoading(false)
    } else if (tick === 0) {
      setLoading(true)
    }

    let active = true

    apiFetch<T>(path)
      .then((response) => {
        if (!active) return
        setAdminCache(path, response)
        setData(response)
        setError(null)
      })
      .catch((caught: unknown) => {
        if (!active) return
        setError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [path, tick])

  useEffect(() => {
    if (!path || typeof window === "undefined") return
    const refreshOnReturn = () => {
      if (document.visibilityState === "visible") {
        setTick((value) => value + 1)
      }
    }
    window.addEventListener("focus", refreshOnReturn)
    document.addEventListener("visibilitychange", refreshOnReturn)
    return () => {
      window.removeEventListener("focus", refreshOnReturn)
      document.removeEventListener("visibilitychange", refreshOnReturn)
    }
  }, [path])

  return { data, error, loading, reload, setData }
}

/** Turns a `datetime-local` value into an ISO string, or null when empty. */
export function toIso(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  })
}

export function toDateTimeInput(value: string | null | undefined) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

export function toDateInput(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
