import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { Input } from "@/components/ui/input"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import {
  AdminAlert,
  AdminEmpty,
  AdminLoading,
  AdminPageHeader,
} from "@/components/admin/AdminUI"
import { ApiError, apiFetch } from "@/lib/api"

interface TeamAccountRow {
  teamId: string
  teamName: string
  shortName: string | null
  colorHex: string
  logoUrl: string | null
  tournamentId: string
  tournamentName: string
  account: {
    id: string
    username: string
    isActive: boolean
    lastLoginAt: string | null
    createdAt: string | null
    updatedAt: string | null
  } | null
}

function suggestUsername(teamName: string): string {
  const base = teamName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base.length >= 3 ? base : `team-${base || "login"}`
}

export function AdminTeamLoginsPage() {
  const [rows, setRows] = useState<TeamAccountRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  // Modal state
  const [editingRow, setEditingRow] = useState<TeamAccountRow | null>(null)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  // Delete state
  const [deletingRow, setDeletingRow] = useState<TeamAccountRow | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const loadRows = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch<{ teams: TeamAccountRow[] }>("/admin/team-accounts")
      setRows(res.teams)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load team logins.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRows()
  }, [loadRows])

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (row) =>
        row.teamName.toLowerCase().includes(q) ||
        row.tournamentName.toLowerCase().includes(q) ||
        (row.account?.username.toLowerCase().includes(q) ?? false),
    )
  }, [rows, query])

  const openModal = (row: TeamAccountRow) => {
    setEditingRow(row)
    setUsername(row.account?.username ?? suggestUsername(row.teamName))
    setPassword("")
    setShowPassword(false)
    setIsActive(row.account?.isActive ?? true)
    setModalError(null)
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    if (!editingRow || saving) return
    setModalError(null)
    setSaving(true)

    try {
      const isExisting = Boolean(editingRow.account)
      if (isExisting) {
        const body: { username?: string; password?: string; isActive?: boolean } = {
          username: username.trim(),
          isActive,
        }
        if (password.trim()) {
          body.password = password
        }
        await apiFetch(`/admin/team-accounts/${editingRow.teamId}`, {
          method: "PATCH",
          body,
        })
      } else {
        await apiFetch("/admin/team-accounts", {
          method: "POST",
          body: {
            teamId: editingRow.teamId,
            username: username.trim(),
            password,
            isActive,
          },
        })
      }
      setFeedback(`Saved login for ${editingRow.teamName}.`)
      setEditingRow(null)
      await loadRows()
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not save team login.")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deletingRow || deleteBusy) return
    setDeleteBusy(true)
    try {
      await apiFetch(`/admin/team-accounts/${deletingRow.teamId}`, { method: "DELETE" })
      setFeedback(`Removed login for ${deletingRow.teamName}.`)
      setDeletingRow(null)
      await loadRows()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete team login.")
      setDeletingRow(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Team Logins"
        description="Create and manage a username and password for each team so captains can sign in via My Team to edit their team name, logo, and players."
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadRows()}
          disabled={loading}
          className="gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </AdminPageHeader>

      {error ? <AdminAlert tone="error">{error}</AdminAlert> : null}
      {feedback ? <AdminAlert tone="success">{feedback}</AdminAlert> : null}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search team, tournament, or username…"
          className="pl-9"
        />
      </div>

      {loading ? (
        <AdminLoading />
      ) : filteredRows.length === 0 ? (
        <AdminEmpty
          title="No teams found"
          description={query ? "Try a different search filter." : "Create or approve a team first to assign a login."}
        />
      ) : (
        <div className="grid gap-3">
          {filteredRows.map((row) => (
            <Card key={row.teamId} className="border-border/70">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <PlayerAvatar
                    name={row.teamName}
                    photoUrl={row.logoUrl}
                    className="h-10 w-10 shrink-0 rounded-full"
                    style={{ backgroundColor: row.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{row.teamName}</span>
                      {row.shortName ? (
                        <Badge variant="outline" className="text-[10px]">
                          {row.shortName}
                        </Badge>
                      ) : null}
                      {row.account ? (
                        <Badge
                          variant={row.account.isActive ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {row.account.isActive ? "Login active" : "Disabled"}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          No login
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{row.tournamentName}</span>
                      {row.account ? (
                        <span>
                          Username: <strong className="text-foreground">{row.account.username}</strong>
                        </span>
                      ) : null}
                      {row.account?.lastLoginAt ? (
                        <span>
                          Last login: {new Date(row.account.lastLoginAt).toLocaleDateString()}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  <Button
                    type="button"
                    size="sm"
                    variant={row.account ? "outline" : "default"}
                    onClick={() => openModal(row)}
                    className="gap-1.5"
                  >
                    {row.account ? (
                      <>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit / Reset
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        Create Login
                      </>
                    )}
                  </Button>
                  {row.account ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDeletingRow(row)}
                      className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ResponsiveModal
        open={Boolean(editingRow)}
        onClose={() => {
          if (!saving) setEditingRow(null)
        }}
        labelledBy="team-login-modal-title"
      >
        <form onSubmit={(e) => void handleSave(e)} className="flex min-h-0 flex-1 flex-col">
          <ResponsiveModalHeader
            onClose={() => {
              if (!saving) setEditingRow(null)
            }}
          >
            <h2 id="team-login-modal-title" className="text-lg font-bold">
              {editingRow?.account
                ? `Edit Login · ${editingRow.teamName}`
                : `Create Login · ${editingRow?.teamName ?? ""}`}
            </h2>
          </ResponsiveModalHeader>
          <ResponsiveModalBody className="space-y-4">
            {modalError ? <AdminAlert tone="error">{modalError}</AdminAlert> : null}

            <div className="space-y-1.5">
              <label htmlFor="admin-team-username" className="text-xs font-medium">
                Username
              </label>
              <Input
                id="admin-team-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={3}
                maxLength={60}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-team-password" className="text-xs font-medium">
                {editingRow?.account ? "New Password (leave blank to keep current)" : "Password"}
              </label>
              <div className="relative">
                <Input
                  id="admin-team-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={editingRow?.account ? undefined : 6}
                  maxLength={120}
                  required={!editingRow?.account}
                  placeholder={editingRow?.account ? "Leave blank to keep existing" : "At least 6 characters"}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>Login enabled</span>
            </label>
          </ResponsiveModalBody>
          <ResponsiveModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingRow(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {saving ? "Saving…" : "Save Login"}
            </Button>
          </ResponsiveModalFooter>
        </form>
      </ResponsiveModal>

      <ConfirmDeleteDialog
        open={Boolean(deletingRow)}
        title="Delete team login?"
        description={
          deletingRow
            ? `Remove the login credentials for ${deletingRow.teamName}? The team and its players will not be deleted.`
            : ""
        }
        confirmLabel="Delete"
        busy={deleteBusy}
        onCancel={() => setDeletingRow(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}
