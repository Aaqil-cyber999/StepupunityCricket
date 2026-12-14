import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

interface PlayerLinkProps {
  /** Display name exactly as it appears in the roster. */
  name: string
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
 * directly from the player name so the public site continues to work even when
 * the older local demo roster has not been kept in sync with live Supabase data.
 */
export function PlayerLink({ name, className }: PlayerLinkProps) {
  const trimmed = name.trim()
  const isPlaceholder = !trimmed || /^(tbc|to be confirmed|n\/a|-)$/i.test(trimmed)

  if (isPlaceholder) {
    return (
      <span className={cn("font-medium text-muted-foreground", className)}>
        {trimmed || "TBC"}
      </span>
    )
  }

  const slug = slugify(trimmed)

  return (
    <Link
      to={`/players/${slug}`}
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
