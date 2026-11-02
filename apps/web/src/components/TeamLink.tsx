import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

interface TeamLinkProps {
  /** Display name exactly as it appears in the team directory. */
  name: string
  className?: string
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "team"
}

/**
 * Renders a team name as a link to its public history page. Use the live slug
 * pattern directly so names remain valid even when the local demo team list is behind.
 */
export function TeamLink({ name, className }: TeamLinkProps) {
  const slug = slugify(name)

  return (
    <Link
      to={`/teams/${slug}`}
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
