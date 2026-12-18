import type { ReactNode } from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

interface ResponsiveModalProps {
  open: boolean
  onClose: () => void
  labelledBy: string
  maxWidthClassName?: string
  children: ReactNode
}

/**
 * Shared mobile-first modal container that adapts to `100dvh` (including
 * mobile browser toolbars and virtual keyboards) and respects safe-area insets.
 */
export function ResponsiveModal({
  open,
  onClose,
  labelledBy,
  maxWidthClassName = "sm:max-w-lg",
  children,
}: ResponsiveModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 pt-[env(safe-area-inset-top)] backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          "relative flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl transition-all sm:max-h-[min(90dvh,52rem)] sm:rounded-2xl",
          maxWidthClassName,
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

export function ResponsiveModalHeader({
  children,
  onClose,
  closeLabel = "Close dialog",
  className,
}: {
  children?: ReactNode
  onClose: () => void
  closeLabel?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-start justify-between gap-3 border-b border-border/60 px-5 py-4 sm:px-6",
        className,
      )}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  )
}

export function ResponsiveModalBody({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5",
        className,
      )}
    >
      {children}
    </div>
  )
}

export function ResponsiveModalFooter({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 shrink-0 border-t border-border/60 bg-card/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6",
        className,
      )}
    >
      {children}
    </div>
  )
}
