import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

interface PlayerLinkProps {
  /** Display name exactly as it appears in the roster. */
  name: string
  /** Optional unique player ID so duplicate names resolve to the right profile. */
  playerId?: string
  className?: string
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "player"
}

/**
 * Renders a player name as a link to their public profile. We build the route
 * directly from the player ID when available, or fall back to the slugified name.
 */
export function PlayerLink({ name, playerId, className }: PlayerLinkProps) {
  const trimmed = name.trim()
  const isPlaceholder = !trimmed || /^(tbc|to be confirmed|n\/a|-)$/i.test(trimmed)

  if (isPlaceholder) {
    return (
      <span className={cn("font-medium text-muted-foreground", className)}>
        {trimmed || "TBC"}
      </span>
    )
  }

  const target = playerId?.trim() || slugify(trimmed)

  return (
    <Link
      to={`/players/${target}`}
      className={cn(
        "rounded-sm font-medium underline-offset-4 transition-colors",
        "hover:text-primary hover:underline",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      {name}
    </Link>
  )
}
