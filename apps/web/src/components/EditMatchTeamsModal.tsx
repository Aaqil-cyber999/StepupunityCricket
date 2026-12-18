import { useEffect, useState, type FormEvent } from "react"
import { Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin/AdminUI"
import { ApiError, apiFetch } from "@/lib/api"

interface TeamOption {
  id: string
  name: string
}

export function EditMatchTeamsModal({
  open,
  matchId,
  matchLabel,
  initialTeamAId,
  initialTeamBId,
  teams,
  onClose,
  onSaved,
}: {
  open: boolean
  matchId: string | null
  matchLabel: string
  initialTeamAId: string
  initialTeamBId: string
  teams: TeamOption[]
  onClose: () => void
  onSaved: () => void
}) {
  const [teamAId, setTeamAId] = useState(initialTeamAId)
  const [teamBId, setTeamBId] = useState(initialTeamBId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setTeamAId(initialTeamAId)
      setTeamBId(initialTeamBId)
      setError(null)
    }
  }, [open, initialTeamAId, initialTeamBId])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!matchId || saving) return
    if (!teamAId || !teamBId || teamAId === teamBId) {
      setError("Select two different teams.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await apiFetch(`/admin/matches/${matchId}`, {
        method: "PATCH",
        body: { teamAId, teamBId },
      })
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update match teams.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveModal
      open={open}
      onClose={() => {
        if (!saving) onClose()
      }}
      labelledBy="edit-match-teams-title"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
        <ResponsiveModalHeader
          onClose={() => {
            if (!saving) onClose()
          }}
        >
          <h2 id="edit-match-teams-title" className="text-lg font-bold">
            Edit Match Teams
          </h2>
          {matchLabel ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{matchLabel}</p>
          ) : null}
        </ResponsiveModalHeader>
        <ResponsiveModalBody className="space-y-4">
          {error ? <AdminAlert tone="error">{error}</AdminAlert> : null}

          <AdminField label="Team A" htmlFor="edit-match-team-a">
            <AdminSelect
              id="edit-match-team-a"
              value={teamAId}
              onChange={(e) => setTeamAId(e.target.value)}
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === teamBId}>
                  {t.name}
                </option>
              ))}
            </AdminSelect>
          </AdminField>

          <AdminField label="Team B" htmlFor="edit-match-team-b">
            <AdminSelect
              id="edit-match-team-b"
              value={teamBId}
              onChange={(e) => setTeamBId(e.target.value)}
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === teamAId}>
                  {t.name}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
        </ResponsiveModalBody>
        <ResponsiveModalFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="gap-1.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : "Save Teams"}
          </Button>
        </ResponsiveModalFooter>
      </form>
    </ResponsiveModal>
  )
}
