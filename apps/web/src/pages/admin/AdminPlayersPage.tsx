import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import {
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  Loader2,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react"
import {
  battingStyles,
  playingRoles,
} from "@stepup/shared"
import type { BattingStyle, BowlingStyle, PlayingRole } from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  AdminAlert,
  AdminEmpty,
  AdminField,
  AdminLoading,
  AdminPageHeader,
  AdminSelect,
  AdminTextarea,
} from "@/components/admin/AdminUI"
import { DatePicker } from "@/components/admin/DatePicker"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiFetch } from "@/lib/api"
import { errorMessage, useAdminQuery } from "@/lib/adminApi"
import {
  battingStyleLabels,
  bowlingStyleChoices,
  bowlingStyleLabels,
  playerName,
  playingRoleLabels,
} from "@/lib/adminLabels"
import {
  approvePlayerRegistration,
  deletePlayerRegistration,
  getAllRegistrations,
  rejectPlayerRegistration,
  updatePlayerRegistration,
  type PlayerRegistration,
} from "@/data/playerRegistrations"

interface PlayerRow {
  id: string
  playerId?: string
  firstName: string
  lastName: string
  displayName: string | null
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  dateOfBirth: string | null
  bio?: string | null
  photoUrl?: string | null
  isActive: boolean
  memberships: Array<{
    team: {
      id: string
      name: string
      shortName: string | null
      colorHex: string
      tournament: { id: string; name: string }
    }
  }>
  statCache: {
    matchesPlayed: number
    runs: number
    wickets: number
    catches: number
  } | null
}

interface PlayersResponse {
  items: PlayerRow[]
  total: number
}

interface PlayerForm {
  firstName: string
  lastName: string
  displayName: string
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  dateOfBirth: string
  bio: string
  photoUrl: string
}

function emptyForm(): PlayerForm {
  return {
    firstName: "",
    lastName: "",
    displayName: "",
    playingRole: "BATTER",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "NONE",
    dateOfBirth: "",
    bio: "",
    photoUrl: "",
  }
}

export function AdminPlayersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get("tab") || "players"

  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [activeFilter, setActiveFilter] = useState("true")
  const [form, setForm] = useState<PlayerForm>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editingPlayer, setEditingPlayer] = useState<PlayerRow | null>(null)
  const [editForm, setEditForm] = useState<PlayerForm>(emptyForm)
  const [editSaving, setEditSaving] = useState(false)
  const [editPhotoUploading, setEditPhotoUploading] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Registration state
  const [registrations, setRegistrations] = useState<PlayerRegistration[]>([])
  const [registrationsLoading, setRegistrationsLoading] = useState(true)
  const [regStatusFilter, setRegStatusFilter] = useState<string>("PENDING")
  const [editingReg, setEditingReg] = useState<PlayerRegistration | null>(null)
  const [editingRegPhotoUploading, setEditingRegPhotoUploading] = useState(false)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState("")

  const reloadRegistrations = async () => {
    try {
      const items = await getAllRegistrations()
      setRegistrations(items)
    } catch (caught) {
      setFormError(errorMessage(caught, "Could not load registrations."))
    } finally {
      setRegistrationsLoading(false)
    }
  }

  useEffect(() => {
    void reloadRegistrations()
  }, [])

  const pendingCount = useMemo(
    () => registrations.filter((r) => r.status === "PENDING").length,
    [registrations],
  )

  const path = useMemo(() => {
    const params = new URLSearchParams({ pageSize: "100" })
    if (appliedSearch) params.set("q", appliedSearch)
    if (roleFilter) params.set("role", roleFilter)
    if (activeFilter) params.set("active", activeFilter)
    return `/admin/players?${params.toString()}`
  }, [appliedSearch, roleFilter, activeFilter])

  const { data, error, loading, reload } = useAdminQuery<PlayersResponse>(path)

  const set = <K extends keyof PlayerForm>(key: K, value: PlayerForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleApprove = async (reg: PlayerRegistration) => {
    setNotice(null)
    setFormError(null)
    const result = await approvePlayerRegistration(reg.id)
    if (!result.ok) {
      setFormError(result.error || "Approval failed.")
      return
    }
    setNotice(
      `Application approved for ${reg.fullName}. The official player record is now available in the register.`,
    )
    void reloadRegistrations()
    reload()
  }

  const handleReject = async (regId: string) => {
    setNotice(null)
    setFormError(null)
    const result = await rejectPlayerRegistration(regId, rejectReason.trim() || undefined)
    if (!result.ok) {
      setFormError(result.error || "Rejection failed.")
      return
    }
    setNotice("Registration rejected.")
    setRejectingId(null)
    setRejectReason("")
    void reloadRegistrations()
  }

  const [confirmDeleteReg, setConfirmDeleteReg] = useState<{ id: string; name: string } | null>(
    null,
  )
  const [deletingReg, setDeletingReg] = useState(false)

  const handleDelete = (regId: string, name: string) => {
    setConfirmDeleteReg({ id: regId, name })
  }

  const performDeleteRegistration = async () => {
    if (!confirmDeleteReg) return
    setDeletingReg(true)
    try {
      const result = await deletePlayerRegistration(confirmDeleteReg.id)
      if (!result.ok) {
        setFormError(result.error || "Delete failed.")
        return
      }
      setNotice(`Registration for ${confirmDeleteReg.name} removed.`)
      setConfirmDeleteReg(null)
      void reloadRegistrations()
    } finally {
      setDeletingReg(false)
    }
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingReg) return
    if (editingRegPhotoUploading) {
      setFormError("Please wait for the photo to finish uploading.")
      return
    }
    const result = await updatePlayerRegistration(editingReg.id, {
      fullName: editingReg.fullName,
      contactNumber: editingReg.contactNumber,
      playingRole: editingReg.playingRole,
      bio: editingReg.bio,
      photoUrl: editingReg.photoUrl,
    })
    if (!result.ok) {
      setFormError(result.error || "Update failed.")
      return
    }
    setNotice(`Registration for ${editingReg.fullName} updated.`)
    setEditingReg(null)
    void reloadRegistrations()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setFormError("First and last name are required.")
      return
    }

    if (photoUploading) {
      setFormError("Please wait for the photo to finish uploading.")
      return
    }

    setSubmitting(true)
    try {
      const firstName = form.firstName.trim()
      const lastName = form.lastName.trim()
      await apiFetch("/admin/players", {
        method: "POST",
        body: {
          firstName,
          lastName,
          displayName: form.displayName.trim() || undefined,
          playingRole: form.playingRole,
          battingStyle: form.battingStyle,
          bowlingStyle: form.bowlingStyle,
          dateOfBirth: form.dateOfBirth
            ? new Date(`${form.dateOfBirth}T00:00:00`).toISOString()
            : undefined,
          bio: form.bio.trim() || undefined,
          photoUrl: form.photoUrl || undefined,
        },
      })

      setForm(emptyForm())
      setNotice(`Player ${firstName} ${lastName} added to the official register.`)
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  const [confirmDeactivate, setConfirmDeactivate] = useState<PlayerRow | null>(null)

  const performToggleActive = async (player: PlayerRow) => {
    setBusyId(player.id)
    setNotice(null)
    setFormError(null)
    try {
      await apiFetch(`/admin/players/${player.id}`, {
        method: "PATCH",
        body: { isActive: !player.isActive },
      })
      setConfirmDeactivate(null)
      reload()
    } catch (caught) {
      setFormError(errorMessage(caught))
    } finally {
      setBusyId(null)
    }
  }

  const toggleActive = async (player: PlayerRow) => {
    if (player.isActive) {
      setConfirmDeactivate(player)
      return
    }
    await performToggleActive(player)
  }

  // The official register is the API's player list only - no local demo rows.
  const displayedPlayers = useMemo(
    () =>
      (data?.items ?? []).map((player) => ({
        ...player,
        playerId: player.playerId || player.id.slice(0, 8).toUpperCase(),
      })),
    [data],
  )

  const filteredRegistrations = useMemo(() => {
    if (regStatusFilter === "ALL") return registrations
    return registrations.filter((r) => r.status === regStatusFilter)
  }, [registrations, regStatusFilter])

  return (
    <div>
      <AdminPageHeader
        title="Players & Registrations"
        description="Review self-service player applications, approve them into the official register, and manage squads."
      />

      {/* Tabs */}
      <div className="mb-6 flex border-b border-border">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: "players" })}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === "players"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Official Players</span>
          <Badge variant="outline" className="text-xs">
            {displayedPlayers.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setSearchParams({ tab: "registrations" })}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === "registrations"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <UserPlus className="h-4 w-4" />
          <span>Pending Registrations</span>
          {pendingCount > 0 ? (
            <Badge variant="warning" className="text-xs px-2 py-0">
              {pendingCount} Pending
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs">
              0
            </Badge>
          )}
        </button>
      </div>

      {notice ? <AdminAlert tone="success" className="mb-4">{notice}</AdminAlert> : null}
      {formError ? <AdminAlert className="mb-4">{formError}</AdminAlert> : null}

      {/* TAB 1: PENDING REGISTRATIONS APPROVAL SYSTEM */}
      {activeTab === "registrations" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-primary" />
                  Player Registration Submissions
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Review applicant details, approve to create an official player record, or reject.
                </p>
              </div>

              {/* Status filter buttons */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "PENDING", label: `Pending (${pendingCount})` },
                  { id: "APPROVED", label: "Approved" },
                  { id: "REJECTED", label: "Rejected" },
                  { id: "ALL", label: "All Submissions" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRegStatusFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      regStatusFilter === f.id
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {registrationsLoading ? (
                <AdminLoading label="Loading registrations…" />
              ) : filteredRegistrations.length === 0 ? (
                <AdminEmpty
                  title="No registrations in this view"
                  description={
                    regStatusFilter === "PENDING"
                      ? "All submitted player registrations have been reviewed."
                      : "No player registrations match the selected filter."
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Player Name</TableHead>
                        <TableHead>Contact Number</TableHead>
                        <TableHead>Position</TableHead>
                        <TableHead>Bio / Details</TableHead>
                        <TableHead>Status / ID</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRegistrations.map((reg) => (
                        <TableRow key={reg.id}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(reg.submittedAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </TableCell>

                          <TableCell className="font-semibold text-foreground">
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatar
                                name={reg.fullName}
                                photoUrl={reg.photoUrl}
                                className="h-9 w-9 rounded-full bg-primary text-xs"
                              />
                              <span>{reg.fullName}</span>
                            </div>
                          </TableCell>

                          <TableCell className="whitespace-nowrap text-xs font-mono">
                            <span className="flex items-center gap-1.5 text-foreground">
                              <Phone className="h-3 w-3 text-muted-foreground" />
                              {reg.contactNumber}
                            </span>
                          </TableCell>

                          <TableCell>
                            <Badge variant="secondary" className="text-xs">
                              {playingRoleLabels[reg.playingRole] || reg.playingRole}
                            </Badge>
                          </TableCell>

                          <TableCell className="max-w-xs text-xs text-muted-foreground truncate" title={reg.bio || ""}>
                            {reg.bio || <span className="italic text-muted-foreground/60">No bio provided</span>}
                          </TableCell>

                          <TableCell>
                            {reg.status === "PENDING" ? (
                              <Badge variant="warning" className="gap-1 text-xs">
                                <Clock className="h-3 w-3" />
                                Pending Approval
                              </Badge>
                            ) : reg.status === "APPROVED" ? (
                              <div className="space-y-1">
                                <Badge variant="success" className="gap-1 text-xs">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Approved
                                </Badge>
                                {reg.playerId ? (
                                  <div className="font-mono text-xs font-bold text-primary">
                                    ID: {reg.playerId.slice(0, 8).toUpperCase()}
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <Badge variant="outline" className="gap-1 text-xs text-destructive">
                                  <XCircle className="h-3 w-3" />
                                  Rejected
                                </Badge>
                                {reg.reviewNotes ? (
                                  <div className="text-[10px] text-muted-foreground truncate max-w-[120px]" title={reg.reviewNotes}>
                                    {reg.reviewNotes}
                                  </div>
                                ) : null}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            {reg.status === "PENDING" ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => handleApprove(reg)}
                                  className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingReg(reg)}
                                  className="h-8 text-xs"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setRejectingId(reg.id)}
                                  className="h-8 text-xs"
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingReg(reg)}
                                  className="h-8 text-xs"
                                  title="Edit registration info"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDelete(reg.id, reg.fullName)}
                                  className="h-8 text-xs text-destructive hover:bg-destructive/10"
                                  title="Delete registration"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reject Reason Modal */}
          {rejectingId ? (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
                <h3 className="text-lg font-bold">Reject Registration</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-4">
                  Optionally provide a reason for rejecting this registration submission.
                </p>
                <div className="space-y-3">
                  <Input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="e.g. Duplicate application / phone number verification failed"
                    className="h-10 text-xs"
                  />
                  <div className="flex gap-2 justify-end pt-2">
                    <Button variant="outline" size="sm" onClick={() => setRejectingId(null)}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleReject(rejectingId)}
                    >
                      Confirm Rejection
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Edit Registration Modal */}
          {editingReg ? (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">Edit Registration Details</h3>
                  <button type="button" onClick={() => setEditingReg(null)} className="text-muted-foreground">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Full Name</label>
                    <Input
                      value={editingReg.fullName}
                      onChange={(e) => setEditingReg({ ...editingReg, fullName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Contact Number</label>
                    <Input
                      value={editingReg.contactNumber}
                      onChange={(e) => setEditingReg({ ...editingReg, contactNumber: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Playing Position</label>
                    <select
                      value={editingReg.playingRole}
                      onChange={(e) =>
                        setEditingReg({
                          ...editingReg,
                          playingRole: e.target.value as "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER",
                        })
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="BATTER">Batsman</option>
                      <option value="BOWLER">Bowler</option>
                      <option value="ALL_ROUNDER">All-rounder</option>
                      <option value="WICKET_KEEPER">Wicketkeeper</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Short Bio</label>
                    <textarea
                      value={editingReg.bio || ""}
                      onChange={(e) => setEditingReg({ ...editingReg, bio: e.target.value })}
                      rows={2}
                      className="flex w-full rounded-lg border border-input bg-background p-2 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Profile Photo</label>
                    <PlayerPhotoUpload
                      value={editingReg.photoUrl ?? ""}
                      name={editingReg.fullName}
                      scope="admin"
                      onChange={(url) =>
                        setEditingReg({ ...editingReg, photoUrl: url ?? "" })
                      }
                      onBusyChange={setEditingRegPhotoUploading}
                    />
                  </div>

                  <div className="flex gap-2 justify-end pt-3">
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditingReg(null)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={editingRegPhotoUploading}
                    >
                      Save Changes
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* TAB 2: OFFICIAL PLAYER REGISTER */
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-lg">Official Player Register</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Permanent players available across all tournaments with unified career statistics.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <form
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    setAppliedSearch(search.trim())
                  }}
                >
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search name or ID"
                      className="h-9 w-44 pl-8"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="outline">
                    Search
                  </Button>
                </form>
                <AdminSelect
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                  className="h-9 w-36"
                  aria-label="Filter by role"
                >
                  <option value="">All roles</option>
                  {playingRoles.map((role) => (
                    <option key={role} value={role}>
                      {playingRoleLabels[role]}
                    </option>
                  ))}
                </AdminSelect>
                <AdminSelect
                  value={activeFilter}
                  onChange={(event) => setActiveFilter(event.target.value)}
                  className="h-9 w-32"
                  aria-label="Filter by status"
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                  <option value="">Everyone</option>
                </AdminSelect>
              </div>
            </CardHeader>
            <CardContent>
              {error ? <AdminAlert>{error}</AdminAlert> : null}
              {loading ? <AdminLoading label="Loading players…" /> : null}

              {!loading && displayedPlayers.length === 0 ? (
                <AdminEmpty
                  title="No players found"
                  description="Approve a registration or add a player with the form on the right."
                />
              ) : null}

              {displayedPlayers.length > 0 ? (
                <div className="mt-3 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player ID</TableHead>
                        <TableHead>Player</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Current Squad</TableHead>
                        <TableHead>Career Stats</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {displayedPlayers.map((player) => {
                        const squad = player.memberships[0]?.team
                        return (
                          <TableRow key={player.id || player.playerId}>
                            <TableCell className="font-mono text-xs font-bold text-primary whitespace-nowrap">
                              {player.playerId || player.id.slice(0, 8).toUpperCase()}
                            </TableCell>

                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <PlayerAvatar
                                  name={playerName(player)}
                                  photoUrl={player.photoUrl}
                                  className="h-9 w-9 rounded-full bg-primary text-xs"
                                />
                                <div>
                                  <div className="font-medium">{playerName(player)}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {player.firstName} {player.lastName}
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell>
                              <div>{playingRoleLabels[player.playingRole]}</div>
                              <div className="text-xs text-muted-foreground">
                                {battingStyleLabels[player.battingStyle]} ·{" "}
                                {bowlingStyleLabels[player.bowlingStyle]}
                              </div>
                            </TableCell>

                            <TableCell>
                              {squad ? (
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: squad.colorHex }}
                                  />
                                  <div>
                                    <div className="text-sm">{squad.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {squad.tournament.name}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">
                                  Available for draft
                                </span>
                              )}
                            </TableCell>

                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {player.statCache ? (
                                <>
                                  <strong className="text-foreground">{player.statCache.matchesPlayed}</strong> M ·{" "}
                                  <strong className="text-primary">{player.statCache.runs}</strong> R ·{" "}
                                  <strong className="text-foreground">{player.statCache.wickets}</strong> W
                                </>
                              ) : (
                                "No stats yet"
                              )}
                            </TableCell>

                            <TableCell>
                              <Badge variant={player.isActive ? "success" : "outline"}>
                                {player.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditError(null)
                                    setEditForm({
                                      firstName: player.firstName,
                                      lastName: player.lastName,
                                      displayName: player.displayName ?? "",
                                      playingRole: player.playingRole,
                                      battingStyle: player.battingStyle,
                                      bowlingStyle: player.bowlingStyle,
                                      dateOfBirth: player.dateOfBirth
                                        ? player.dateOfBirth.slice(0, 10)
                                        : "",
                                      bio: player.bio ?? "",
                                      photoUrl: player.photoUrl ?? "",
                                    })
                                    setEditingPlayer(player)
                                  }}
                                >
                                  <Edit2 className="mr-1 h-3.5 w-3.5" />
                                  Edit
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => toggleActive(player)}
                                  disabled={busyId === player.id}
                                >
                                  {busyId === player.id ? (
                                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                  ) : null}
                                  {player.isActive ? "Deactivate" : "Reactivate"}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Form to directly register/add a player */}
          <Card className="h-fit xl:sticky xl:top-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserPlus className="h-4 w-4 text-primary" />
                Add Official Player
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Directly add an authorized player to the permanent database.
              </p>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={handleSubmit} noValidate>
                <div className="grid grid-cols-2 gap-3">
                  <AdminField label="First name" htmlFor="p-first">
                    <Input
                      id="p-first"
                      value={form.firstName}
                      onChange={(event) => set("firstName", event.target.value)}
                      maxLength={60}
                      required
                    />
                  </AdminField>
                  <AdminField label="Last name" htmlFor="p-last">
                    <Input
                      id="p-last"
                      value={form.lastName}
                      onChange={(event) => set("lastName", event.target.value)}
                      maxLength={60}
                      required
                    />
                  </AdminField>
                </div>

                <AdminField
                  label="Display name"
                  htmlFor="p-display"
                  hint="Optional; shown on public leaderboards"
                >
                  <Input
                    id="p-display"
                    value={form.displayName}
                    onChange={(event) => set("displayName", event.target.value)}
                    maxLength={80}
                  />
                </AdminField>

                <AdminField
                  label="Profile photo"
                  hint="Optional; JPG, PNG or WEBP up to 2 MB"
                >
                  <PlayerPhotoUpload
                    value={form.photoUrl || undefined}
                    name={`${form.firstName} ${form.lastName}`.trim()}
                    scope="admin"
                    onChange={(url) => set("photoUrl", url ?? "")}
                    onBusyChange={setPhotoUploading}
                  />
                </AdminField>

                <AdminField label="Playing role" htmlFor="p-role">
                  <AdminSelect
                    id="p-role"
                    value={form.playingRole}
                    onChange={(event) =>
                      set("playingRole", event.target.value as PlayingRole)
                    }
                  >
                    {playingRoles.map((role) => (
                      <option key={role} value={role}>
                        {playingRoleLabels[role]}
                      </option>
                    ))}
                  </AdminSelect>
                </AdminField>

                <div className="grid grid-cols-2 gap-3">
                  <AdminField label="Batting" htmlFor="p-bat">
                    <AdminSelect
                      id="p-bat"
                      value={form.battingStyle}
                      onChange={(event) =>
                        set("battingStyle", event.target.value as BattingStyle)
                      }
                    >
                      {battingStyles.map((style) => (
                        <option key={style} value={style}>
                          {battingStyleLabels[style]}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminField>
                  <AdminField label="Bowling" htmlFor="p-bowl">
                    <AdminSelect
                      id="p-bowl"
                      value={form.bowlingStyle}
                      onChange={(event) =>
                        set("bowlingStyle", event.target.value as BowlingStyle)
                      }
                    >
                      {bowlingStyleChoices.map((style) => (
                        <option key={style} value={style}>
                          {bowlingStyleLabels[style]}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminField>
                </div>

                <AdminField label="Date of birth" htmlFor="p-dob" hint="Optional">
                  <DatePicker
                    id="p-dob"
                    value={form.dateOfBirth}
                    onChange={(event) => set("dateOfBirth", event.target.value)}
                  />
                </AdminField>

                <AdminField label="Bio" htmlFor="p-bio" hint="Optional, max 2000 chars">
                  <AdminTextarea
                    id="p-bio"
                    value={form.bio}
                    onChange={(event) => set("bio", event.target.value)}
                    rows={3}
                    maxLength={2000}
                  />
                </AdminField>

                <Button type="submit" className="w-full" disabled={submitting || photoUploading}>
                  {submitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 h-4 w-4" />
                  )}
                  Create Official Player
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ResponsiveModal
        open={Boolean(editingPlayer)}
        onClose={() => setEditingPlayer(null)}
        labelledBy="edit-player-title"
      >
        <ResponsiveModalHeader
          onClose={() => setEditingPlayer(null)}
          closeLabel="Close edit player dialog"
        >
          <h2 id="edit-player-title" className="text-lg font-bold">
            Edit Player Profile
          </h2>
          <p className="text-xs text-muted-foreground">
            Update player name, photo, playing role, batting/bowling styles, or bio.
          </p>
        </ResponsiveModalHeader>

        <form
          onSubmit={async (event) => {
            event.preventDefault()
            if (!editingPlayer) return
            setEditError(null)
            if (editPhotoUploading) {
              setEditError("Please wait for the photo to finish uploading.")
              return
            }
            if (!editForm.firstName.trim() || !editForm.lastName.trim()) {
              setEditError("First name and last name are required.")
              return
            }
            setEditSaving(true)
            try {
              await apiFetch(`/admin/players/${editingPlayer.id}`, {
                method: "PATCH",
                body: {
                  firstName: editForm.firstName.trim(),
                  lastName: editForm.lastName.trim(),
                  displayName: editForm.displayName.trim() || null,
                  playingRole: editForm.playingRole,
                  battingStyle: editForm.battingStyle,
                  bowlingStyle: editForm.bowlingStyle,
                  dateOfBirth: editForm.dateOfBirth || null,
                  bio: editForm.bio.trim() || null,
                  photoUrl: editForm.photoUrl.trim() || null,
                },
              })
              setNotice(`Updated ${editForm.firstName.trim()} ${editForm.lastName.trim()}.`)
              setEditingPlayer(null)
              reload()
            } catch (caught) {
              setEditError(errorMessage(caught, "Could not update player."))
            } finally {
              setEditSaving(false)
            }
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ResponsiveModalBody className="space-y-4">
            {editError ? <AdminAlert>{editError}</AdminAlert> : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AdminField label="First name" htmlFor="ep-first">
                <Input
                  id="ep-first"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                  maxLength={60}
                  required
                />
              </AdminField>
              <AdminField label="Last name" htmlFor="ep-last">
                <Input
                  id="ep-last"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                  maxLength={60}
                  required
                />
              </AdminField>
            </div>

            <AdminField label="Display name" htmlFor="ep-display" hint="Optional scorecard name">
              <Input
                id="ep-display"
                value={editForm.displayName}
                onChange={(e) => setEditForm((p) => ({ ...p, displayName: e.target.value }))}
                maxLength={80}
              />
            </AdminField>

            <AdminField label="Photo" htmlFor="ep-photo" hint="Optional; JPG, PNG or WEBP up to 2 MB">
              <PlayerPhotoUpload
                value={editForm.photoUrl || undefined}
                name={`${editForm.firstName} ${editForm.lastName}`.trim()}
                scope="admin"
                onChange={(url) => setEditForm((p) => ({ ...p, photoUrl: url ?? "" }))}
                onBusyChange={setEditPhotoUploading}
              />
            </AdminField>

            <AdminField label="Playing role" htmlFor="ep-role">
              <AdminSelect
                id="ep-role"
                value={editForm.playingRole}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, playingRole: e.target.value as PlayingRole }))
                }
              >
                {playingRoles.map((role) => (
                  <option key={role} value={role}>
                    {playingRoleLabels[role]}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>

            <div className="grid grid-cols-2 gap-3">
              <AdminField label="Batting" htmlFor="ep-bat">
                <AdminSelect
                  id="ep-bat"
                  value={editForm.battingStyle}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, battingStyle: e.target.value as BattingStyle }))
                  }
                >
                  {battingStyles.map((style) => (
                    <option key={style} value={style}>
                      {battingStyleLabels[style]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Bowling" htmlFor="ep-bowl">
                <AdminSelect
                  id="ep-bowl"
                  value={editForm.bowlingStyle}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, bowlingStyle: e.target.value as BowlingStyle }))
                  }
                >
                  {bowlingStyleChoices.map((style) => (
                    <option key={style} value={style}>
                      {bowlingStyleLabels[style]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
            </div>

            <AdminField label="Date of birth" htmlFor="ep-dob" hint="Optional">
              <DatePicker
                id="ep-dob"
                value={editForm.dateOfBirth}
                onChange={(e) => setEditForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
              />
            </AdminField>

            <AdminField label="Bio" htmlFor="ep-bio" hint="Optional, max 2000 chars">
              <AdminTextarea
                id="ep-bio"
                value={editForm.bio}
                onChange={(e) => setEditForm((p) => ({ ...p, bio: e.target.value }))}
                rows={3}
                maxLength={2000}
              />
            </AdminField>
          </ResponsiveModalBody>

          <ResponsiveModalFooter>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPlayer(null)}
                disabled={editSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editSaving || editPhotoUploading}>
                {editSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save changes
              </Button>
            </div>
          </ResponsiveModalFooter>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={Boolean(confirmDeactivate)}
        onClose={() => {
          if (!busyId) setConfirmDeactivate(null)
        }}
        labelledBy="deactivate-player-title"
        maxWidthClassName="max-w-md"
      >
        <ResponsiveModalHeader
          onClose={() => {
            if (!busyId) setConfirmDeactivate(null)
          }}
          closeLabel="Close deactivate confirmation"
        >
          <h2 id="deactivate-player-title" className="text-lg font-bold">
            Deactivate player?
          </h2>
        </ResponsiveModalHeader>
        <ResponsiveModalBody>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to deactivate{" "}
            <span className="font-medium text-foreground">
              {confirmDeactivate
                ? confirmDeactivate.displayName ||
                  `${confirmDeactivate.firstName} ${confirmDeactivate.lastName}`.trim()
                : ""}
            </span>
            ? They will be hidden from active player lists until reactivated.
          </p>
        </ResponsiveModalBody>
        <ResponsiveModalFooter>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeactivate(null)}
              disabled={Boolean(busyId)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!confirmDeactivate || Boolean(busyId)}
              onClick={() => {
                if (confirmDeactivate) void performToggleActive(confirmDeactivate)
              }}
            >
              {busyId && busyId === confirmDeactivate?.id ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Deactivate
            </Button>
          </div>
        </ResponsiveModalFooter>
      </ResponsiveModal>
      <ConfirmDeleteDialog
        open={Boolean(confirmDeleteReg)}
        title="Delete registration?"
        description={
          confirmDeleteReg
            ? `Delete registration submission for ${confirmDeleteReg.name}?`
            : ""
        }
        busy={deletingReg}
        onCancel={() => setConfirmDeleteReg(null)}
        onConfirm={() => void performDeleteRegistration()}
      />
    </div>
  )
}
