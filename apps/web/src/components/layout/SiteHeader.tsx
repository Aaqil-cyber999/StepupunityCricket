import { useEffect, useState } from "react"
import { Link, NavLink } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { PlusSquare, Share, Users, X } from "lucide-react"
import { BrandLogoMark } from "@/components/brand/BrandLogo"
import { BackButton } from "./BackButton"
import { ThemeToggle } from "./ThemeToggle"
import { IS_STATIC_DEMO } from "@/lib/env"
import { useTeamAuth } from "@/lib/teamAuth"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function isIosBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/i.test(ua)
  const ipadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1
  return ios || ipadOs
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return (
    nav.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches === true
  )
}

const INSTALL_DISMISSED_KEY = "stepup-install-dismissed"

export function SiteHeader() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosGuide, setShowIosGuide] = useState(false)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [isIos] = useState(() => isIosBrowser() && !isStandaloneMode())
  const { team: loggedInTeam } = useTeamAuth()

  const isBannerDismissed = () => {
    try {
      return Boolean(window.localStorage.getItem(INSTALL_DISMISSED_KEY))
    } catch {
      return false
    }
  }

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
      if (!isStandaloneMode() && !isBannerDismissed()) {
        setShowInstallBanner(true)
      }
    }
    const onAppInstalled = () => {
      setInstallPrompt(null)
      setShowInstallBanner(false)
      setShowIosGuide(false)
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt)
    window.addEventListener("appinstalled", onAppInstalled)

    if (isIos && !isBannerDismissed()) {
      setShowInstallBanner(true)
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt)
      window.removeEventListener("appinstalled", onAppInstalled)
    }
  }, [isIos])

  const dismissInstallBanner = () => {
    setShowInstallBanner(false)
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, "1")
    } catch {
      // Ignore storage errors.
    }
  }

  const handleInstall = async () => {
    if (installPrompt) {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === "accepted") {
        setInstallPrompt(null)
        setShowInstallBanner(false)
      }
      return
    }
    if (isIos) {
      setShowIosGuide(true)
      dismissInstallBanner()
    }
  }

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 lg:gap-6">
            <BackButton hideOnHome className="-ml-2 shrink-0" />
            <Link
              to="/"
              className="brand-nav-hover pressable flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Step Up Unity Sports home"
            >
              <BrandLogoMark size="md" className="brand-nav-icon" />
              <div className="flex flex-col">
                <span className="whitespace-nowrap text-base font-bold leading-tight sm:text-lg">
                  Step Up Unity
                </span>
                <span className="-mt-0.5 text-xs font-semibold leading-tight text-primary sm:text-sm">
                  Sports
                </span>
              </div>
            </Link>
            <nav className="hidden items-center gap-5 lg:flex">
              <NavLink
                to="/tournaments"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Tournaments
              </NavLink>
              <NavLink
                to="/matches"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Matches
              </NavLink>
              <NavLink
                to="/leaderboards"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Leaderboards
              </NavLink>
              <NavLink
                to="/teams"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Teams
              </NavLink>
              <NavLink
                to="/players"
                className={({ isActive }) =>
                  `pressable text-sm transition-colors hover:text-primary ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`
                }
              >
                Players
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {!IS_STATIC_DEMO ? (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="h-9 gap-1.5 border-primary/40 bg-primary/10 px-2.5 text-xs font-semibold text-primary hover:bg-primary/20"
              >
                <Link to="/my-team">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">
                    {loggedInTeam?.shortName || "My Team"}
                  </span>
                </Link>
              </Button>
            ) : null}
            <ThemeToggle />
            {IS_STATIC_DEMO ? (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Static demo
              </span>
            ) : (
              <Button variant="ghost" size="sm" asChild className="hidden sm:flex text-xs">
                <Link to="/admin/login">Admin Login</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {showInstallBanner && !showIosGuide && (installPrompt || isIos) ? (
        <div
          role="region"
          aria-label="Install app"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border border-primary/30 bg-card/95 p-3.5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandLogoMark size="sm" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">Install Step Up Unity Sports</div>
                <div className="truncate text-xs text-muted-foreground">
                  {isIos
                    ? "Add to your iPhone Home Screen"
                    : "Install app for quick full-screen access"}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                onClick={() => void handleInstall()}
                className="h-8 px-3 text-xs"
              >
                Install
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Dismiss install prompt"
                onClick={dismissInstallBanner}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {showIosGuide ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="ios-install-title" className="text-base font-bold">
                  Install Step Up Unity on iPhone
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add this app to your Home Screen for quick full-screen access:
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close install guide"
                onClick={() => setShowIosGuide(false)}
                className="h-8 w-8 shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <ol className="mt-4 space-y-3 text-sm">
              <li className="flex items-center gap-3 rounded-xl border border-border/70 bg-accent/30 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Share className="h-4 w-4" />
                </span>
                <span>
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-border/70 bg-accent/30 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <span>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl border border-border/70 bg-accent/30 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-bold text-primary">
                  3
                </span>
                <span>
                  3. Tap <strong>Add</strong> in the top-right corner.
                </span>
              </li>
            </ol>

            <Button
              type="button"
              className="mt-4 w-full"
              onClick={() => setShowIosGuide(false)}
            >
              Got it
            </Button>
          </div>
        </div>
      ) : null}
    </>
  )
}
