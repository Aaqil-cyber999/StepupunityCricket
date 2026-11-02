// ---------------------------------------------------------------------------
// Small presentation helpers for player names and roles.
//
// These are pure display utilities — no player data lives here. Every real
// player record comes from the API, so this module can never leak demo data
// into a public view.
// ---------------------------------------------------------------------------

export const roleLabels: Record<string, string> = {
  BATTER: "Batter",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-rounder",
  WICKET_KEEPER: "Wicketkeeper",
}

/** Two-letter monogram used by avatars when no photo is available. */
export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}
