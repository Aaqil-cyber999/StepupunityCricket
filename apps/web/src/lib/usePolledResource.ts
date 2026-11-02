import { useCallback, useEffect, useRef, useState } from "react"

type Options = {
  /** Milliseconds between background refreshes. Zero disables the timer. */
  intervalMs?: number
  /** Set false when the page has nothing to fetch yet (for example a missing route param). */
  enabled?: boolean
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

function toError(cause: unknown, fallback: string): Error {
  return cause instanceof Error ? cause : new Error(fallback)
}

/**
 * Fetch a public resource and keep it fresh.
 *
 * The first load drives the skeleton state; later refreshes replace the data
 * silently so live scores never reset the page or make existing content
 * disappear. Polling pauses while the tab is hidden and an immediate refresh
 * runs when the tab becomes visible again or the device reconnects.
 */
export function usePolledResource<T>(
  key: string,
  fetcher: () => Promise<T>,
  { intervalMs = 0, enabled = true }: Options = {},
): PolledResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(enabled)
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
    let firstRun = true

    if (keyRef.current !== key) {
      keyRef.current = key
      setData(null)
      setError(null)
      setLoading(true)
    }

    async function run() {
      if (disposed || inFlight) return
      if (typeof navigator !== "undefined" && navigator.onLine === false) return

      inFlight = true
      if (!firstRun) setRefreshing(true)

      try {
        const next = await fetcherRef.current()
        if (disposed) return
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

    const startTimer = () => {
      if (timer !== null || intervalMs <= 0) return
      timer = setInterval(() => {
        if (document.visibilityState === "visible") void run()
      }, intervalMs)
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

    void run()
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
  }, [key, intervalMs, enabled])

  const refresh = useCallback(() => {
    runRef.current?.()
  }, [])

  return { data, error, loading, refreshing, refresh }
}
