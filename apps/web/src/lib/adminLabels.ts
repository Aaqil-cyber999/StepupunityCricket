import type { BadgeProps } from "@/components/ui/badge"
import type {
  BattingStyle,
  BowlingStyle,
  KnockoutTeamCount,
  MatchStage,
  MatchStatus,
  PlayingRole,
  TournamentStatus,
} from "@stepup/shared"

export const playingRoleLabels: Record<PlayingRole, string> = {
  BATTER: "Batter",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-rounder",
  WICKET_KEEPER: "Wicket-keeper",
}

export const battingStyleLabels: Record<BattingStyle, string> = {
  RIGHT_HAND: "Right-hand",
  LEFT_HAND: "Left-hand",
}

export const bowlingStyleLabels: Record<BowlingStyle, string> = {
  NONE: "Does not bowl",
  RIGHT_ARM: "Right arm",
  LEFT_ARM: "Left arm",
  RIGHT_ARM_MEDIUM: "Right-arm medium",
  RIGHT_ARM_FAST: "Right-arm fast",
  RIGHT_ARM_OFF_BREAK: "Right-arm off-break",
  RIGHT_ARM_LEG_BREAK: "Right-arm leg-break",
  LEFT_ARM_MEDIUM: "Left-arm medium",
  LEFT_ARM_FAST: "Left-arm fast",
  LEFT_ARM_ORTHODOX: "Left-arm orthodox",
}

/**
 * Options offered in the player form. Detailed historical values stay in the
 * enum so older players keep their label, but new players pick a simple arm.
 */
export const bowlingStyleChoices: BowlingStyle[] = ["NONE", "RIGHT_ARM", "LEFT_ARM"]

export const tournamentStatusLabels: Record<TournamentStatus, string> = {
  DRAFT: "Draft",
  REGISTRATION_OPEN: "Registration open",
  TEAMS_PENDING: "Teams pending",
  TEAMS_CONFIRMED: "Teams confirmed",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  POSTPONED: "Postponed",
  CANCELLED: "Cancelled",
}

export const matchStatusLabels: Record<MatchStatus, string> = {
  SCHEDULED: "Scheduled",
  LIVE: "Live",
  COMPLETED: "Completed",
  ABANDONED: "Abandoned",
  CANCELLED: "Cancelled",
  NO_RESULT: "No result",
}

export const matchStageLabels: Record<MatchStage, string> = {
  LEAGUE: "League",
  ROUND_OF_16: "Round of 16",
  QUARTER: "Quarter-final",
  SEMI: "Semi-final",
  FINAL: "Final",
  OTHER: "Other",
}

export const knockoutTeamLabels: Record<KnockoutTeamCount, string> = {
  0: "Group stage only",
  2: "Final — top 2 teams",
  4: "Semi-finals — top 4 teams",
  8: "Quarter-finals — top 8 teams",
  16: "Round of 16 — top 16 teams",
}

export const knockoutTeamChoices: KnockoutTeamCount[] = [0, 2, 4, 8, 16]

export function knockoutTeamLabel(size: number): string {
  return knockoutTeamLabels[(size as KnockoutTeamCount) ?? 0] ?? knockoutTeamLabels[0]
}

export function knockoutStageAction(stage: MatchStage | null): string {
  switch (stage) {
    case "ROUND_OF_16":
      return "Create round of 16"
    case "QUARTER":
      return "Create quarter-finals"
    case "SEMI":
      return "Create semi-finals"
    case "FINAL":
      return "Create final"
    default:
      return "Create knockout round"
  }
}

const green = new Set(["COMPLETED", "IN_PROGRESS", "TEAMS_CONFIRMED", "LIVE"])
const amber = new Set(["TEAMS_PENDING", "POSTPONED", "NO_RESULT", "REGISTRATION_OPEN"])

export function statusVariant(status: string): BadgeProps["variant"] {
  if (green.has(status)) return "success"
  if (amber.has(status)) return "warning"
  if (status === "CANCELLED" || status === "ABANDONED") return "destructive"
  return "outline"
}

export interface PersonName {
  firstName?: string
  lastName?: string
  displayName?: string | null
}

export function playerName(person: PersonName): string {
  if (person.displayName) return person.displayName
  return [person.firstName, person.lastName].filter(Boolean).join(" ")
}

export function shortPlayerName(person: PersonName): string {
  return [person.firstName, person.lastName].filter(Boolean).join(" ")
}
