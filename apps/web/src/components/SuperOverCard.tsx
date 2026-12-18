import { useState, type FormEvent } from "react"
import { Flame, Loader2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin/AdminUI"
import { ApiError, apiFetch } from "@/lib/api"

interface TeamOption {
  id: string
  name: string
}

export function SuperOverCard({
  tournamentId,
  teams,
  defaultVenue,
  onCreated,
}: {
  tournamentId: string
  teams: TeamOption[]
  defaultVenue: string
  onCreated: () => void
}) {
  const [teamAId, setTeamAId] = useState("")
  const [teamBId, setTeamBId] = useState("")
  const [venue, setVenue] = useState(defaultVenue)
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setNotice(null)

    if (!teamAId || !teamBId) {
      setError("Select both teams for the Super Over.")
      return
    }
    if (teamAId === teamBId) {
      setError("Select two different teams for the Super Over.")
      return
    }

    setBusy(true)
    try {
      await apiFetch(`/admin/custom-fixture/${tournamentId}/super-over`, {
        method: "POST",
        body: {
          teamAId,
          teamBId,
          venue: venue.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      })
      setNotice("Super Over match created (1 over per side).")
      setTeamAId("")
      setTeamBId("")
      setNotes("")
      onCreated()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create Super Over match.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card id="super-over-card" className="border-amber-500/30">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Flame className="h-4 w-4 text-amber-500" />
          Super Over
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Create a 1-over tie-breaker match between any two teams in this tournament.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {error ? <AdminAlert tone="error">{error}</AdminAlert> : null}
          {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField label="Team A" htmlFor="super-over-team-a">
              <AdminSelect
                id="super-over-team-a"
                value={teamAId}
                onChange={(e) => setTeamAId(e.target.value)}
              >
                <option value="">Select Team A…</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id} disabled={team.id === teamBId}>
                    {team.name}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>

            <AdminField label="Team B" htmlFor="super-over-team-b">
              <AdminSelect
                id="super-over-team-b"
                value={teamBId}
                onChange={(e) => setTeamBId(e.target.value)}
              >
                <option value="">Select Team B…</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id} disabled={team.id === teamAId}>
                    {team.name}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField label="Venue (optional)" htmlFor="super-over-venue">
              <Input
                id="super-over-venue"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder={defaultVenue || "Ground"}
                maxLength={120}
              />
            </AdminField>

            <AdminField label="Notes (optional)" htmlFor="super-over-notes">
              <Input
                id="super-over-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Group A tie-breaker"
                maxLength={240}
              />
            </AdminField>
          </div>

          <Button type="submit" disabled={busy || teams.length < 2} className="w-full sm:w-auto gap-1.5">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create Super Over Match
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
