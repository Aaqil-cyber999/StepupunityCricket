import { useEffect, useState } from "react"
import { RefreshCw, X } from "lucide-react"
import { registerSW } from "virtual:pwa-register"
import { BrandLogoMark } from "@/components/brand/BrandLogo"
import { Button } from "@/components/ui/button"

let swInitialized = false
let needRefreshState = false
let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null
const listeners = new Set<(needRefresh: boolean) => void>()

function notifyListeners() {
  for (const listener of listeners) {
    listener(needRefreshState)
  }
}

function dismissRefreshPrompt() {
  needRefreshState = false
  notifyListeners()
}

function ensureSwRegistered() {
  if (swInitialized || typeof window === "undefined") return
  swInitialized = true

  const checkForSwUpdate = async (
    swUrl: string,
    registration: ServiceWorkerRegistration,
  ) => {
    if (registration.installing) return
    if ("onLine" in navigator && !navigator.onLine) return
    try {
      const response = await fetch(swUrl, {
        cache: "no-store",
        headers: {
          cache: "no-store",
          "cache-control": "no-cache",
        },
      })
      if (response.status === 200) {
        await registration.update()
      }
    } catch {
      // Ignore transient offline or network errors.
    }
  }

  updateSwFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefreshState = true
      notifyListeners()
    },
    onRegisteredSW(swUrl, registration) {
      if (!registration) return

      if (registration.waiting) {
        needRefreshState = true
        notifyListeners()
      }

      const intervalMs = 5 * 60 * 1000
      window.setInterval(() => {
        void checkForSwUpdate(swUrl, registration)
      }, intervalMs)

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          void checkForSwUpdate(swUrl, registration)
        }
      })
    },
  })
}

export function PwaUpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(() => needRefreshState)
  const [reloading, setReloading] = useState(false)
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  )
  const [offlineNotice, setOfflineNotice] = useState(false)

  useEffect(() => {
    listeners.add(setNeedRefresh)
    ensureSwRegistered()
    setNeedRefresh(needRefreshState)

    const handleOnline = () => {
      setIsOffline(false)
      setOfflineNotice(false)
    }
    const handleOffline = () => {
      setIsOffline(true)
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      listeners.delete(setNeedRefresh)
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  if (!needRefresh) return null

  const handleReload = async () => {
    if (reloading) return
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOffline(true)
      setOfflineNotice(true)
      return
    }
    setOfflineNotice(false)
    setReloading(true)
    needRefreshState = false

    let reloaded = false
    const triggerReload = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }

    const fallbackTimer = window.setTimeout(triggerReload, 4000)
    const cancelFallback = () => window.clearTimeout(fallbackTimer)
    window.addEventListener("pagehide", cancelFallback, { once: true })

    try {
      await updateSwFn?.(true)
    } catch {
      cancelFallback()
      triggerReload()
    }
  }

  const showOfflineMessage = isOffline || offlineNotice

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-[60] mx-auto max-w-md rounded-2xl border border-primary/40 bg-card/95 p-4 shadow-2xl ring-1 ring-primary/20 backdrop-blur-md sm:left-auto sm:right-6 sm:mx-0"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogoMark size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground">
              Update available
            </div>
            <p
              className={`mt-0.5 text-xs ${
                showOfflineMessage
                  ? "font-medium text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              {showOfflineMessage
                ? "You are offline. Check your internet connection."
                : "A new version of Step Up Unity Sports is ready."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={reloading}
            onClick={() => void handleReload()}
            className="h-8 gap-1.5 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} />
            {reloading ? "Reloading…" : "Reload"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={reloading}
            aria-label="Dismiss update notification"
            onClick={dismissRefreshPrompt}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
