import { useCallback, useEffect, useState, type FormEvent } from "react"
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Phone,
  Plus,
  Save,
  Shield,
  Trash2,
  User,
} from "lucide-react"
import {
  battingStyles,
  type BattingStyle,
  type BowlingStyle,
  type PlayingRole,
} from "@stepup/shared"
import {
  battingStyleLabels,
  bowlingStyleChoices,
  bowlingStyleLabels,
} from "@/lib/adminLabels"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import { ApiError, apiFetch } from "@/lib/api"
import { removeMyTeam, saveMyTeam, type SavedMyTeam } from "@/lib/myTeams"

interface SquadPlayerDraft {
  fullName: string
  displayName: string
  contactNumber: string
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  photoUrl: string
}

function emptyPlayerDraft(): SquadPlayerDraft {
  return {
    fullName: "",
    displayName: "",
    contactNumber: "",
    playingRole: "ALL_ROUNDER",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "RIGHT_ARM",
    photoUrl: "",
  }
}

interface MyTeamApiResponse {
  application: {
    id: string
    status: "PENDING" | "APPROVED" | "REJECTED"
    tournamentId: string
    tournament: {
      id: string
      name: string
      slug: string
      status: string
      maxSquadSize: number
      playersPerSide: number
    }
    teamName: string
    shortName: string | null
    teamLogoUrl: string | null
    teamId: string | null
    captainName: string
    captainDisplayName: string | null
    contactNumber: string
    captainRole: PlayingRole
    captainBattingStyle: BattingStyle
    captainBowlingStyle: BowlingStyle
    captainPhotoUrl: string | null
    playerCount: number
    players: Array<{
      fullName: string
      displayName?: string | null
      contactNumber?: string | null
      playingRole?: PlayingRole
      battingStyle?: BattingStyle
      bowlingStyle?: BowlingStyle
      photoUrl?: string | null
    }>
  }
}

interface MyTeamDialogProps {
  open: boolean
  teams: SavedMyTeam[]
  initialApplicationId?: string | null
  onClose: () => void
}

export function MyTeamDialog({ open, teams, initialApplicationId, onClose }: MyTeamDialogProps) {
  const [selectedId, setSelectedId] = useState<string>(
    () => initialApplicationId || teams[0]?.applicationId || "",
  )
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING")
  const [tournamentStatus, setTournamentStatus] = useState<string>("REGISTRATION_OPEN")
  const [tournamentName, setTournamentName] = useState("")
  const [tournamentSlug, setTournamentSlug] = useState("")
  const [maxSquadSize, setMaxSquadSize] = useState(15)
  const [teamId, setTeamId] = useState<string | null>(null)

  const [teamName, setTeamName] = useState("")
  const [shortName, setShortName] = useState("")
  const [teamLogoUrl, setTeamLogoUrl] = useState("")
  const [captainName, setCaptainName] = useState("")
  const [captainDisplayName, setCaptainDisplayName] = useState("")
  const [contactNumber, setContactNumber] = useState("")
  const [captainRole, setCaptainRole] = useState<PlayingRole>("ALL_ROUNDER")
  const [captainBattingStyle, setCaptainBattingStyle] = useState<BattingStyle>("RIGHT_HAND")
  const [captainBowlingStyle, setCaptainBowlingStyle] = useState<BowlingStyle>("RIGHT_ARM")
  const [captainPhotoUrl, setCaptainPhotoUrl] = useState("")
  const [squadPlayers, setSquadPlayers] = useState<SquadPlayerDraft[]>([])
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({})

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (initialApplicationId && teams.some((t) => t.applicationId === initialApplicationId)) {
      setSelectedId(initialApplicationId)
      return
    }
    if (teams.length > 0 && !teams.some((t) => t.applicationId === selectedId)) {
      setSelectedId(teams[0]!.applicationId)
    }
  }, [open, teams, selectedId, initialApplicationId])

  const selectedEntry = teams.find((t) => t.applicationId === selectedId) ?? teams[0] ?? null

  const loadTeam = useCallback(async (entry: SavedMyTeam) => {
    setLoading(true)
    setLoadError(null)
    setSaveError(null)
    setSaveNotice(null)
    try {
      const response = await apiFetch<MyTeamApiResponse>(
        `/tournaments/my-team/${entry.applicationId}`,
        {
          headers: {
            "x-team-edit-token": entry.editToken,
          },
        },
      )
      const app = response.application
      if (app.status === "REJECTED" || (app.status === "APPROVED" && !app.teamId)) {
        removeMyTeam(entry.applicationId)
        setLoadError(
          app.status === "REJECTED"
            ? "This team registration was rejected by an admin."
            : "This team was deleted by an admin.",
        )
        return
      }
      setStatus(app.status)
      setTournamentStatus(app.tournament.status ?? "REGISTRATION_OPEN")
      setTournamentName(app.tournament.name)
      setTournamentSlug(app.tournament.slug)
      setMaxSquadSize(app.tournament.maxSquadSize || 15)
      setTeamId(app.teamId)
      setTeamName(app.teamName)
      setShortName(app.shortName ?? "")
      setTeamLogoUrl(app.teamLogoUrl ?? "")
      setCaptainName(app.captainName)
      setCaptainDisplayName(app.captainDisplayName ?? "")
      setContactNumber(app.contactNumber)
      setCaptainRole(app.captainRole ?? "ALL_ROUNDER")
      setCaptainBattingStyle(app.captainBattingStyle ?? "RIGHT_HAND")
      setCaptainBowlingStyle(app.captainBowlingStyle ?? "RIGHT_ARM")
      setCaptainPhotoUrl(app.captainPhotoUrl ?? "")
      setSquadPlayers(
        (app.players ?? []).map((p) => ({
          fullName: p.fullName ?? "",
          displayName: p.displayName ?? "",
          contactNumber: p.contactNumber ?? "",
          playingRole: p.playingRole ?? "ALL_ROUNDER",
          battingStyle: p.battingStyle ?? "RIGHT_HAND",
          bowlingStyle: p.bowlingStyle ?? "RIGHT_ARM",
          photoUrl: p.photoUrl ?? "",
        })),
      )
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 403 || caught.status === 404)) {
        setLoadError("This team registration is no longer available on this device.")
      } else {
        setLoadError(
          caught instanceof Error ? caught.message : "Could not load your registered team.",
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open && selectedEntry) {
      void loadTeam(selectedEntry)
    }
  }, [open, selectedEntry, loadTeam])

  if (!open) return null

  const anyPhotoUploading = Object.values(uploadingMap).some(Boolean)
  const setPhotoBusy = (key: string, busy: boolean) =>
    setUploadingMap((prev) => ({ ...prev, [key]: busy }))

  const updateSquadPlayer = <K extends keyof SquadPlayerDraft>(
    index: number,
    key: K,
    value: SquadPlayerDraft[K],
  ) => {
    setSquadPlayers((prev) =>
      prev.map((player, i) => (i === index ? { ...player, [key]: value } : player)),
    )
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedEntry) return
    setSaveError(null)
    setSaveNotice(null)

    if (anyPhotoUploading) {
      setSaveError("Please wait for all photos to finish uploading.")
      return
    }
    if (teamName.trim().length < 2) {
      setSaveError("Please enter a team name (at least 2 characters).")
      return
    }
    if (captainName.trim().length < 2) {
      setSaveError("Please enter the captain's full name (at least 2 characters).")
      return
    }
    if (contactNumber.trim().length < 5) {
      setSaveError("Please enter a valid captain contact number.")
      return
    }

    const activePlayers = squadPlayers.filter((p) => p.fullName.trim().length >= 2)
    setSaving(true)
    try {
      await apiFetch(`/tournaments/my-team/${selectedEntry.applicationId}`, {
        method: "PATCH",
        headers: {
          "x-team-edit-token": selectedEntry.editToken,
        },
        body: {
          teamName: teamName.trim(),
          shortName: shortName.trim() || undefined,
          teamLogoUrl: teamId ? teamLogoUrl.trim() || null : undefined,
          captainName: captainName.trim(),
          captainDisplayName: captainDisplayName.trim() || undefined,
          contactNumber: contactNumber.trim(),
          captainRole,
          captainBattingStyle,
          captainBowlingStyle,
          captainPhotoUrl: captainPhotoUrl.trim() || undefined,
          players: activePlayers.map((p) => ({
            fullName: p.fullName.trim(),
            displayName: p.displayName.trim() || undefined,
            contactNumber: p.contactNumber.trim() || undefined,
            playingRole: p.playingRole,
            battingStyle: p.battingStyle,
            bowlingStyle: p.bowlingStyle,
            photoUrl: p.photoUrl.trim() || undefined,
          })),
        },
      })

      saveMyTeam({
        ...selectedEntry,
        teamName: teamName.trim(),
        shortName: shortName.trim() || null,
        tournamentName: tournamentName || selectedEntry.tournamentName,
        tournamentSlug: tournamentSlug || selectedEntry.tournamentSlug,
      })
      setSaveNotice("Team details saved.")
    } catch (caught) {
      setSaveError(
        caught instanceof Error ? caught.message : "Could not save team changes.",
      )
    } finally {
      setSaving(false)
    }
  }

  const registrationClosed = tournamentStatus !== "REGISTRATION_OPEN"
  const readOnly = status === "REJECTED" || registrationClosed

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      labelledBy="my-team-title"
      maxWidthClassName="max-w-2xl"
    >
      <ResponsiveModalHeader onClose={onClose} closeLabel="Close My Team dialog">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="my-team-title" className="text-lg font-bold">
            My Team
          </h2>
          {!loading && !loadError ? (
            <Badge
              variant={
                status === "APPROVED"
                  ? "success"
                  : status === "REJECTED"
                    ? "destructive"
                    : "outline"
              }
              className="text-[11px]"
            >
              {status === "APPROVED"
                ? "Approved"
                : status === "REJECTED"
                  ? "Rejected"
                  : "Pending approval"}
            </Badge>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {tournamentName
            ? `${tournamentName} · Saved on this device`
            : "Edit your registered team from this device"}
        </p>
      </ResponsiveModalHeader>

      {teams.length > 1 ? (
        <div className="border-b border-border/60 bg-muted/20 px-4 py-2 sm:px-6">
          <label className="text-[11px] font-medium text-muted-foreground" htmlFor="my-team-switch">
            Switch registered team
          </label>
          <select
            id="my-team-switch"
            value={selectedEntry?.applicationId ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            {teams.map((entry) => (
              <option key={entry.applicationId} value={entry.applicationId}>
                {entry.teamName} — {entry.tournamentName}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
        <ResponsiveModalBody className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading your team…
            </div>
          ) : loadError ? (
            <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              <p>{loadError}</p>
              {selectedEntry ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => removeMyTeam(selectedEntry.applicationId)}
                >
                  Remove from this device
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              {saveError ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  {saveError}
                </div>
              ) : null}
              {saveNotice ? (
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs font-medium text-primary">
                  {saveNotice}
                </div>
              ) : null}
              {registrationClosed ? (
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  Registration is closed for this tournament. Your team is view-only.
                </div>
              ) : null}

              {/* Team Info */}
              <div className="space-y-3 rounded-xl border border-border/80 bg-secondary/20 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Team Information
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-name">
                      Team Name <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Shield className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="mt-name"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        maxLength={60}
                        disabled={readOnly}
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-short">
                      Short Code
                    </label>
                    <Input
                      id="mt-short"
                      value={shortName}
                      onChange={(e) => setShortName(e.target.value.toUpperCase())}
                      maxLength={6}
                      disabled={readOnly}
                    />
                  </div>
                </div>
                {teamId && (!readOnly || teamLogoUrl) ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Team Profile Picture {!readOnly ? <span className="text-muted-foreground">(optional)</span> : null}
                    </label>
                    {readOnly ? (
                      <img src={teamLogoUrl} alt={teamName} className="h-14 w-14 rounded-lg object-cover border border-border" />
                    ) : (
                      <PlayerPhotoUpload
                        value={teamLogoUrl || undefined}
                        name={teamName}
                        scope="public"
                        onChange={(url) => setTeamLogoUrl(url ?? "")}
                        onBusyChange={(busy) => setPhotoBusy("team-logo", busy)}
                      />
                    )}
                  </div>
                ) : null}
              </div>

              {/* Captain Details */}
              <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Player 1 &middot; Captain Details
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Captain
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-captain">
                      Full Name <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="mt-captain"
                        value={captainName}
                        onChange={(e) => setCaptainName(e.target.value)}
                        maxLength={100}
                        disabled={readOnly}
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-cap-display">
                      Display Name <span className="text-muted-foreground">(optional)</span>
                    </label>
                    <Input
                      id="mt-cap-display"
                      value={captainDisplayName}
                      onChange={(e) => setCaptainDisplayName(e.target.value)}
                      maxLength={80}
                      disabled={readOnly}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-phone">
                      Contact Number <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="mt-phone"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        maxLength={30}
                        disabled={readOnly}
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-cap-role">
                      Preferred Playing Position
                    </label>
                    <select
                      id="mt-cap-role"
                      value={captainRole}
                      onChange={(e) => setCaptainRole(e.target.value as PlayingRole)}
                      disabled={readOnly}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="BATTER">Batsman</option>
                      <option value="BOWLER">Bowler</option>
                      <option value="ALL_ROUNDER">All-rounder</option>
                      <option value="WICKET_KEEPER">Wicketkeeper</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-cap-bat">
                      Batting
                    </label>
                    <select
                      id="mt-cap-bat"
                      value={captainBattingStyle}
                      onChange={(e) => setCaptainBattingStyle(e.target.value as BattingStyle)}
                      disabled={readOnly}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      {battingStyles.map((style) => (
                        <option key={style} value={style}>
                          {battingStyleLabels[style]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground" htmlFor="mt-cap-bowl">
                      Bowling
                    </label>
                    <select
                      id="mt-cap-bowl"
                      value={captainBowlingStyle}
                      onChange={(e) => setCaptainBowlingStyle(e.target.value as BowlingStyle)}
                      disabled={readOnly}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      {bowlingStyleChoices.map((style) => (
                        <option key={style} value={style}>
                          {bowlingStyleLabels[style]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!readOnly || captainPhotoUrl ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Captain Photo {!readOnly ? <span className="text-muted-foreground">(optional)</span> : null}
                    </label>
                    {readOnly ? (
                      <img src={captainPhotoUrl} alt={captainName} className="h-14 w-14 rounded-lg object-cover border border-border" />
                    ) : (
                      <PlayerPhotoUpload
                        value={captainPhotoUrl || undefined}
                        name={captainName}
                        scope="public"
                        onChange={(url) => setCaptainPhotoUrl(url ?? "")}
                        onBusyChange={(busy) => setPhotoBusy("captain", busy)}
                      />
                    )}
                  </div>
                ) : null}
              </div>

              {/* Squad Players */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Squad Players ({squadPlayers.length})
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {1 + squadPlayers.length}/{maxSquadSize} slots
                  </span>
                </div>

                {squadPlayers.map((player, idx) => {
                  const isExpanded = expandedIndex === idx
                  const playerNum = idx + 2
                  return (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-xl border border-border/80 bg-background/60"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-accent/40"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                            {playerNum}
                          </span>
                          <span className="truncate text-sm font-medium text-foreground">
                            {player.fullName.trim() || `Player ${playerNum}`}
                          </span>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                      </button>

                      {isExpanded ? (
                        <div className="space-y-3 border-t border-border/60 p-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-name-${idx}`}>
                                Full Name <span className="text-destructive">*</span>
                              </label>
                              <Input
                                id={`mtp-name-${idx}`}
                                value={player.fullName}
                                onChange={(e) => updateSquadPlayer(idx, "fullName", e.target.value)}
                                maxLength={100}
                                disabled={readOnly}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-disp-${idx}`}>
                                Display Name <span className="text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id={`mtp-disp-${idx}`}
                                value={player.displayName}
                                onChange={(e) => updateSquadPlayer(idx, "displayName", e.target.value)}
                                maxLength={80}
                                disabled={readOnly}
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-phone-${idx}`}>
                                Contact Number <span className="text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id={`mtp-phone-${idx}`}
                                value={player.contactNumber}
                                onChange={(e) => updateSquadPlayer(idx, "contactNumber", e.target.value)}
                                maxLength={30}
                                disabled={readOnly}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-role-${idx}`}>
                                Preferred Playing Position
                              </label>
                              <select
                                id={`mtp-role-${idx}`}
                                value={player.playingRole}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "playingRole", e.target.value as PlayingRole)
                                }
                                disabled={readOnly}
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                              >
                                <option value="BATTER">Batsman</option>
                                <option value="BOWLER">Bowler</option>
                                <option value="ALL_ROUNDER">All-rounder</option>
                                <option value="WICKET_KEEPER">Wicketkeeper</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-bat-${idx}`}>
                                Batting
                              </label>
                              <select
                                id={`mtp-bat-${idx}`}
                                value={player.battingStyle}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "battingStyle", e.target.value as BattingStyle)
                                }
                                disabled={readOnly}
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                              >
                                {battingStyles.map((style) => (
                                  <option key={style} value={style}>
                                    {battingStyleLabels[style]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground" htmlFor={`mtp-bowl-${idx}`}>
                                Bowling
                              </label>
                              <select
                                id={`mtp-bowl-${idx}`}
                                value={player.bowlingStyle}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "bowlingStyle", e.target.value as BowlingStyle)
                                }
                                disabled={readOnly}
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                              >
                                {bowlingStyleChoices.map((style) => (
                                  <option key={style} value={style}>
                                    {bowlingStyleLabels[style]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {!readOnly || player.photoUrl ? (
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium text-foreground">
                                Profile Photo {!readOnly ? <span className="text-muted-foreground">(optional)</span> : null}
                              </label>
                              {readOnly ? (
                                <img src={player.photoUrl} alt={player.fullName} className="h-14 w-14 rounded-lg object-cover border border-border" />
                              ) : (
                                <PlayerPhotoUpload
                                  value={player.photoUrl || undefined}
                                  name={player.fullName}
                                  scope="public"
                                  onChange={(url) => updateSquadPlayer(idx, "photoUrl", url ?? "")}
                                  onBusyChange={(busy) => setPhotoBusy(`player-${idx}`, busy)}
                                />
                              )}
                            </div>
                          ) : null}

                          {!readOnly && status === "PENDING" && squadPlayers.length > 5 ? (
                            <div className="flex justify-end">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  setSquadPlayers((prev) => prev.filter((_, i) => i !== idx))
                                  setExpandedIndex(null)
                                }}
                              >
                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                Remove player
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )
                })}

                {!readOnly && 1 + squadPlayers.length < maxSquadSize ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSquadPlayers((prev) => [...prev, emptyPlayerDraft()])
                      setExpandedIndex(squadPlayers.length)
                    }}
                    className="h-11 w-full border-dashed"
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add Player ({1 + squadPlayers.length}/{maxSquadSize} slots used)
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </ResponsiveModalBody>

        <ResponsiveModalFooter>
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="h-11">
              Close
            </Button>
            {!loading && !loadError && !readOnly ? (
              <Button
                type="submit"
                disabled={saving || anyPhotoUploading}
                className="h-11"
              >
                {saving || anyPhotoUploading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Changes
              </Button>
            ) : null}
          </div>
        </ResponsiveModalFooter>
      </form>
    </ResponsiveModal>
  )
}
