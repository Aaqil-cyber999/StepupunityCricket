import { useCallback, useEffect, useRef, useState } from "react"

type Options = {
  /** Milliseconds between background refreshes. Zero disables the timer. */
  intervalMs?: number
  /** Set false when the page has nothing to fetch yet (for example a missing route param). */
  enabled?: boolean
  /** Skip immediate revalidation when cached data is fresher than this (ms). */
  staleTimeMs?: number
}

export type PolledResource<T> = {
  data: T | null
  error: Error | null
  /** True only for the very first load of a key, so skeleton screens do not flash on refresh. */
  loading: boolean
  /** True while a background refresh is in flight. */
  refreshing: boolean
  refresh: () => void
}

const MAX_CACHE_ENTRIES = 100
const PERSIST_PREFIX = "su:cache:v1:"
const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000
const resourceCache = new Map<string, { data: unknown; updatedAt: number }>()

export function clearPolledResourceCache() {
  resourceCache.clear()
  if (typeof window === "undefined") return
  try {
    const toRemove: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && k.startsWith(PERSIST_PREFIX)) toRemove.push(k)
    }
    for (const k of toRemove) window.localStorage.removeItem(k)
  } catch {
    // Ignore storage errors.
  }
}

function getCacheEntry<T>(key: string): { data: T; updatedAt: number } | null {
  const mem = resourceCache.get(key)
  if (mem) return mem as { data: T; updatedAt: number }

  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(`${PERSIST_PREFIX}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data?: unknown; updatedAt?: number } | null
    if (!parsed || typeof parsed.updatedAt !== "number" || parsed.data === undefined) {
      return null
    }
    if (Date.now() - parsed.updatedAt > PERSIST_MAX_AGE_MS) {
      window.localStorage.removeItem(`${PERSIST_PREFIX}${key}`)
      return null
    }
    const entry = { data: parsed.data, updatedAt: parsed.updatedAt }
    resourceCache.set(key, entry)
    return entry as { data: T; updatedAt: number }
  } catch {
    return null
  }
}

function getCached<T>(key: string): T | null {
  return getCacheEntry<T>(key)?.data ?? null
}

function setCached(key: string, data: unknown) {
  if (resourceCache.size >= MAX_CACHE_ENTRIES && !resourceCache.has(key)) {
    const oldestKey = resourceCache.keys().next().value
    if (oldestKey !== undefined) resourceCache.delete(oldestKey)
  }
  const entry = { data, updatedAt: Date.now() }
  resourceCache.set(key, entry)
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(`${PERSIST_PREFIX}${key}`, JSON.stringify(entry))
  } catch {
    // Ignore quota / private browsing errors; in-memory cache still works.
  }
}

function jitteredInterval(intervalMs: number): number {
  if (intervalMs <= 0) return 0
  // Add +-10% jitter so concurrent visitors do not synchronize polling bursts.
  const spread = intervalMs * 0.1
  return Math.max(1000, Math.round(intervalMs + (Math.random() * 2 - 1) * spread))
}

function toError(cause: unknown, fallback: string): Error {
  return cause instanceof Error ? cause : new Error(fallback)
}

/**
 * Fetch a public resource and keep it fresh with an in-memory SWR cache.
 *
 * Returning users see the cached snapshot immediately without a skeleton flash
 * while a background revalidation runs. Polling pauses while the tab is hidden
 * and an immediate refresh runs when the tab becomes visible again or reconnects.
 */
export function usePolledResource<T>(
  key: string,
  fetcher: () => Promise<T>,
  { intervalMs = 0, enabled = true, staleTimeMs }: Options = {},
): PolledResource<T> {
  const initialCached = enabled ? getCached<T>(key) : null
  const [data, setData] = useState<T | null>(() => initialCached)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(enabled && initialCached === null)
  const [refreshing, setRefreshing] = useState(false)

  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const keyRef = useRef(key)
  const runRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }

    let disposed = false
    let inFlight = false
    let timer: ReturnType<typeof setInterval> | null = null
    let firstRun = getCached<T>(key) === null

    if (keyRef.current !== key) {
      keyRef.current = key
      const cached = getCached<T>(key)
      setData(cached)
      setError(null)
      setLoading(cached === null)
      firstRun = cached === null
    }

    async function run() {
      if (disposed || inFlight) return
      if (typeof navigator !== "undefined" && navigator.onLine === false) return

      inFlight = true
      if (!firstRun) setRefreshing(true)

      try {
        const next = await fetcherRef.current()
        if (disposed) return
        setCached(key, next)
        setData(next)
        setError(null)
      } catch (cause) {
        if (disposed) return
        // Keep the last good payload on a background failure; the page can show
        // a small "could not refresh" note instead of wiping the scorecard.
        setError(toError(cause, "Could not load the latest data."))
      } finally {
        if (!disposed) {
          setLoading(false)
          setRefreshing(false)
          firstRun = false
        }
        inFlight = false
      }
    }

    runRef.current = () => {
      void run()
    }

    const effectiveInterval = jitteredInterval(intervalMs)
    const startTimer = () => {
      if (timer !== null || effectiveInterval <= 0) return
      timer = setInterval(() => {
        if (document.visibilityState === "visible") void run()
      }, effectiveInterval)
    }

    const stopTimer = () => {
      if (timer === null) return
      clearInterval(timer)
      timer = null
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void run()
        startTimer()
      } else {
        stopTimer()
      }
    }

    const handleOnline = () => {
      void run()
    }

    const effectiveStaleMs =
      staleTimeMs ?? (intervalMs > 0 ? Math.min(intervalMs * 0.5, 5_000) : 30_000)
    const initialEntry = getCacheEntry<T>(key)
    const isFresh =
      initialEntry !== null && Date.now() - initialEntry.updatedAt < effectiveStaleMs

    if (!isFresh) {
      void run()
    }
    startTimer()
    document.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("online", handleOnline)

    return () => {
      disposed = true
      stopTimer()
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener("online", handleOnline)
      runRef.current = null
    }
  }, [key, intervalMs, enabled, staleTimeMs])

  const refresh = useCallback(() => {
    runRef.current?.()
  }, [])

  return { data, error, loading, refreshing, refresh }
}
