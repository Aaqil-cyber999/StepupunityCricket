import { apiFetch } from "@/lib/api"

export interface SavedMyTeam {
  applicationId: string
  editToken: string
  teamName: string
  shortName?: string | null
  tournamentId?: string
  tournamentSlug: string
  tournamentName: string
  status?: "PENDING" | "APPROVED"
  savedAt: string
}

const STORAGE_KEY = "stepup:my-teams:v1"
export const MY_TEAMS_CHANGED_EVENT = "stepup:my-teams-changed"

export function listMyTeams(): SavedMyTeam[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is SavedMyTeam =>
        Boolean(item) &&
        typeof item.applicationId === "string" &&
        typeof item.editToken === "string" &&
        typeof item.teamName === "string",
    )
  } catch {
    return []
  }
}

export function listApprovedMyTeams(): SavedMyTeam[] {
  return listMyTeams().filter((item) => item.status === "APPROVED")
}

export function saveMyTeam(entry: SavedMyTeam) {
  if (typeof window === "undefined") return
  try {
    const existing = listMyTeams().filter(
      (item) => item.applicationId !== entry.applicationId,
    )
    const next = [entry, ...existing].slice(0, 20)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(MY_TEAMS_CHANGED_EVENT))
  } catch {
    // Ignore storage errors (e.g. private browsing).
  }
}

export function removeMyTeam(applicationId: string) {
  if (typeof window === "undefined") return
  try {
    const next = listMyTeams().filter((item) => item.applicationId !== applicationId)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(MY_TEAMS_CHANGED_EVENT))
  } catch {
    // Ignore storage errors.
  }
}

export async function syncMyTeamsStatus(): Promise<SavedMyTeam[]> {
  const current = listMyTeams()
  if (current.length === 0) return []
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return current
  }

  try {
    const res = await apiFetch<{
      items: Array<{
        applicationId: string
        tournamentId: string
        tournamentSlug: string
        tournamentName: string
        teamName: string
        shortName: string | null
        status: "PENDING" | "APPROVED" | "REJECTED" | "DELETED"
      }>
    }>("/tournaments/my-teams/status", {
      method: "POST",
      body: {
        items: current.map((item) => ({
          applicationId: item.applicationId,
          editToken: item.editToken,
        })),
      },
    })

    const serverMap = new Map(res.items.map((item) => [item.applicationId, item]))
    const next: SavedMyTeam[] = []
    let changed = false

    for (const local of current) {
      const server = serverMap.get(local.applicationId)
      if (!server || server.status === "REJECTED" || server.status === "DELETED") {
        changed = true
        continue
      }
      const updated: SavedMyTeam = {
        ...local,
        tournamentId: server.tournamentId,
        tournamentSlug: server.tournamentSlug,
        tournamentName: server.tournamentName,
        teamName: server.teamName,
        shortName: server.shortName,
        status: server.status,
      }
      if (
        updated.status !== local.status ||
        updated.teamName !== local.teamName ||
        updated.tournamentId !== local.tournamentId
      ) {
        changed = true
      }
      next.push(updated)
    }

    if (changed && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        window.dispatchEvent(new CustomEvent(MY_TEAMS_CHANGED_EVENT))
      } catch {
        // Ignore storage errors.
      }
    }

    return next
  } catch {
    return current
  }
}
