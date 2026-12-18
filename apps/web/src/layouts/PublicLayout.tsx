import { useEffect } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { SiteHeader } from "@/components/layout/SiteHeader"
import { SiteFooter } from "@/components/layout/SiteFooter"
import { IS_STATIC_DEMO } from "@/lib/env"

export function PublicLayout() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      {IS_STATIC_DEMO && (
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-center text-[11px] leading-relaxed text-warning-foreground sm:text-xs">
          <strong>Static GitHub Pages demo.</strong> Public data is a snapshot and works offline.
          Admin scoring, registrations and live writes need the API, so they are disabled here.
        </div>
      )}
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
