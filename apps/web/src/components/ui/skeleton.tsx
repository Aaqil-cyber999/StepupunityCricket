import type { HTMLAttributes } from "react"
import { cn } from "@/lib/utils"

/**
 * Shimmering placeholder block. The shimmer itself is defined in index.css so
 * it respects `prefers-reduced-motion` without per-component logic.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("skeleton rounded-md", className)} {...props} />
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn("h-3", index === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <SkeletonText className="mt-5" lines={3} />
    </div>
  )
}

export function CardGridSkeleton({
  cards = 6,
  className,
}: {
  cards?: number
  className?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading…"
      className={cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", className)}
    >
      {Array.from({ length: cards }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export function CardListSkeleton({
  cards = 3,
  className,
}: {
  cards?: number
  className?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading…"
      className={cn("space-y-4", className)}
    >
      {Array.from({ length: cards }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/**
 * Full-page skeleton used while a route fetches its data.
 *
 * - `grid`   card grid (players, teams, tournaments)
 * - `list`   stacked wide cards (matches)
 * - `detail` hero + stat strip + two-column content (profile pages)
 */
export function PageSkeleton({
  layout = "grid",
  cards = 6,
  className,
}: {
  layout?: "grid" | "list" | "detail"
  cards?: number
  className?: string
}) {
  if (layout === "detail") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading…"
        className={cn("container mx-auto px-4 py-12 sm:px-6 lg:px-8", className)}
      >
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-3 h-7 w-20" />
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
        <span className="sr-only">Loading…</span>
      </div>
    )
  }

  return (
    <div className={cn("container mx-auto px-4 py-12 sm:px-6 lg:px-8", className)}>
      <div className="mb-12 space-y-3">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {layout === "list" ? (
        <CardListSkeleton cards={cards} />
      ) : (
        <CardGridSkeleton cards={cards} />
      )}
    </div>
  )
}
