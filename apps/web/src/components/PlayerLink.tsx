import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"
import { findPlayerByName } from "@/data/players"

interface PlayerLinkProps {
  /** Display name exactly as it appears in the roster. */
  name: string
  className?: string
}

/**
 * Renders a player name as a link to their profile. Names that are not in the
 * roster (e.g. placeholders in a live scorecard) fall back to plain text so a
 * dead link is never shown.
 */
export function PlayerLink({ name, className }: PlayerLinkProps) {
  const player = findPlayerByName(name)

  if (!player) {
    return <span className={className}>{name}</span>
  }

  return (
    <Link
      to={`/players/${player.slug}`}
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
