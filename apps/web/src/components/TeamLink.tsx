import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"
import { findTeamByName } from "@/data/teams"

interface TeamLinkProps {
  /** Display name exactly as it appears in the team directory. */
  name: string
  className?: string
}

/**
 * Renders a team name as a link to its history page. Names that are not in the
 * directory (e.g. ad-hoc admin teams) fall back to plain text so a dead link is
 * never shown.
 */
export function TeamLink({ name, className }: TeamLinkProps) {
  const team = findTeamByName(name)

  if (!team) {
    return <span className={className}>{name}</span>
  }

  return (
    <Link
      to={`/teams/${team.slug}`}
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
