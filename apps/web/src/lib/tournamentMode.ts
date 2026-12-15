export type TournamentAccessMode = "LIVE" | "READ_ONLY"

const STORAGE_KEY = "stepup:tournament-access-modes"

function readModeMap(): Record<string, TournamentAccessMode> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, TournamentAccessMode>)
      : {}
  } catch {
    return {}
  }
}

export function getTournamentAccessMode(tournament: {
  id: string
  status?: string
}): TournamentAccessMode {
  const stored = readModeMap()[tournament.id]
  if (stored === "LIVE" || stored === "READ_ONLY") {
    return stored
  }
  if (tournament.status === "COMPLETED" || tournament.status === "CANCELLED") {
    return "READ_ONLY"
  }
  return "LIVE"
}

export function setTournamentAccessMode(
  tournamentId: string,
  mode: TournamentAccessMode,
): void {
  if (typeof window === "undefined") return
  try {
    const next = { ...readModeMap(), [tournamentId]: mode }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage errors.
  }
}

export function partitionTournamentsByMode<
  T extends { id: string; status?: string },
>(tournaments: T[]) {
  const liveTournaments: T[] = []
  const readOnlyTournaments: T[] = []
  for (const tournament of tournaments) {
    if (getTournamentAccessMode(tournament) === "LIVE") {
      liveTournaments.push(tournament)
    } else {
      readOnlyTournaments.push(tournament)
    }
  }
  const singleLiveTournament =
    liveTournaments.length === 1 ? liveTournaments[0]! : null
  return { liveTournaments, readOnlyTournaments, singleLiveTournament }
}
