import { AlertCircle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export function ErrorState({
  title = "Something went wrong",
  message = "The latest data could not be loaded. Check your connection and try again.",
  onRetry,
  className,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <Card className={cn("border-destructive/30", className)}>
      <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        </div>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Try again
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}

/** Non-blocking notice for a failed background refresh; existing content stays. */
export function StaleDataNotice({
  onRetry,
  className,
}: {
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-foreground",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        Showing the last update. Live refresh is temporarily unavailable.
      </span>
      {onRetry ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          className="h-7 text-warning-foreground hover:bg-warning/10 hover:text-warning-foreground"
        >
          Retry
        </Button>
      ) : null}
    </div>
  )
}
