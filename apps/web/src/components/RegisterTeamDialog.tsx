import { useEffect, useState, type FormEvent } from "react"
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Phone,
  Shield,
  User,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import { ApiError, apiFetch } from "@/lib/api"

type PlayingRole = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"

interface SquadPlayerDraft {
  fullName: string
  displayName: string
  contactNumber: string
  playingRole: PlayingRole
  photoUrl: string
}

function emptyPlayerDraft(): SquadPlayerDraft {
  return {
    fullName: "",
    displayName: "",
    contactNumber: "",
    playingRole: "ALL_ROUNDER",
    photoUrl: "",
  }
}

export interface RegisterTeamTournament {
  id: string
  slug: string
  name: string
  playersPerSide: number
  maxSquadSize: number
}

interface RegisterTeamDialogProps {
  tournament: RegisterTeamTournament | null
  onClose: () => void
  onRegistered?: () => void
}

export function RegisterTeamDialog({
  tournament,
  onClose,
  onRegistered,
}: RegisterTeamDialogProps) {
  const [teamName, setTeamName] = useState("")
  const [shortName, setShortName] = useState("")
  const [playerCount, setPlayerCount] = useState("11")

  // Captain (Player 1)
  const [captainName, setCaptainName] = useState("")
  const [captainDisplayName, setCaptainDisplayName] = useState("")
  const [contactNumber, setContactNumber] = useState("")
  const [captainRole, setCaptainRole] = useState<PlayingRole>("ALL_ROUNDER")
  const [captainPhotoUrl, setCaptainPhotoUrl] = useState("")

  // Remaining squad players (Players 2..N)
  const [squadPlayers, setSquadPlayers] = useState<SquadPlayerDraft[]>([])
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0)
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({})

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedTeam, setSubmittedTeam] = useState<string | null>(null)

  useEffect(() => {
    if (tournament) {
      const initialCount = Math.max(
        1,
        Math.min(tournament.maxSquadSize, tournament.playersPerSide || 11),
      )
      setPlayerCount(String(initialCount))
      setSquadPlayers(
        Array.from({ length: Math.max(0, initialCount - 1) }, emptyPlayerDraft),
      )
      setExpandedIndex(0)
      setUploadingMap({})
      setError(null)
      setSubmittedTeam(null)
    }
  }, [tournament])

  if (!tournament) return null

  const anyPhotoUploading = Object.values(uploadingMap).some(Boolean)

  const setPhotoBusy = (key: string, busy: boolean) => {
    setUploadingMap((prev) => ({ ...prev, [key]: busy }))
  }

  const handlePlayerCountChange = (value: string) => {
    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < 1) {
      setPlayerCount(value)
      return
    }
    const clamped = Math.min(tournament.maxSquadSize, parsed)
    setPlayerCount(String(clamped)) // includes captain, capped at max squad
    const extraCount = Math.max(0, clamped - 1)
    setSquadPlayers((prev) => {
      if (prev.length === extraCount) return prev
      if (prev.length < extraCount) {
        return [
          ...prev,
          ...Array.from({ length: extraCount - prev.length }, emptyPlayerDraft),
        ]
      }
      return prev.slice(0, extraCount)
    })
  }

  const updateSquadPlayer = <K extends keyof SquadPlayerDraft>(
    index: number,
    key: K,
    value: SquadPlayerDraft[K],
  ) => {
    setSquadPlayers((prev) =>
      prev.map((player, i) => (i === index ? { ...player, [key]: value } : player)),
    )
  }

  const resetAndClose = () => {
    setTeamName("")
    setShortName("")
    setCaptainName("")
    setCaptainDisplayName("")
    setContactNumber("")
    setCaptainRole("ALL_ROUNDER")
    setCaptainPhotoUrl("")
    setSquadPlayers([])
    setUploadingMap({})
    setError(null)
    setSubmittedTeam(null)
    onClose()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (anyPhotoUploading) {
      setError("Please wait for all profile photos to finish uploading.")
      return
    }
    if (teamName.trim().length < 2) {
      setError("Please enter a team name (at least 2 characters).")
      return
    }
    if (captainName.trim().length < 2) {
      setError("Please enter the captain's full name (at least 2 characters).")
      return
    }
    if (contactNumber.trim().length < 5) {
      setError("Please enter a valid captain contact number.")
      return
    }

    const parsedCount = Number(playerCount)
    if (
      !Number.isInteger(parsedCount) ||
      parsedCount < 1 ||
      parsedCount > tournament.maxSquadSize
    ) {
      setError(
        `Number of players must be between 1 and ${tournament.maxSquadSize}.`,
      )
      return
    }

    const expectedExtra = Math.max(0, parsedCount - 1)
    const activePlayers = squadPlayers.slice(0, expectedExtra)
    const missingIndex = activePlayers.findIndex(
      (p) => p.fullName.trim().length < 2,
    )
    if (missingIndex !== -1) {
      setExpandedIndex(missingIndex)
      setError(
        `Please enter the full name (at least 2 characters) for Player ${missingIndex + 2}.`,
      )
      return
    }

    setSubmitting(true)
    try {
      await apiFetch(`/tournaments/${tournament.slug}/register-team`, {
        method: "POST",
        body: {
          teamName: teamName.trim(),
          shortName: shortName.trim() || undefined,
          captainName: captainName.trim(),
          captainDisplayName: captainDisplayName.trim() || undefined,
          contactNumber: contactNumber.trim(),
          captainRole,
          captainPhotoUrl: captainPhotoUrl.trim() || undefined,
          playerCount: parsedCount,
          players: activePlayers.map((p) => ({
            fullName: p.fullName.trim(),
            displayName: p.displayName.trim() || undefined,
            contactNumber: p.contactNumber.trim() || undefined,
            playingRole: p.playingRole,
            photoUrl: p.photoUrl.trim() || undefined,
          })),
        },
      })
      setSubmittedTeam(teamName.trim())
      onRegistered?.()
    } catch (caught) {
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "Could not complete team registration.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl transition-all sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-team-title"
      >
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {submittedTeam ? (
          <div className="py-4 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary ring-8 ring-primary/5">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-center">
                <Badge variant="warning" className="px-2.5 py-0.5 text-xs font-semibold">
                  Pending Approval
                </Badge>
              </div>
              <h2 id="register-team-title" className="text-2xl font-bold text-foreground">
                Application Submitted!
              </h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
                <strong>{submittedTeam}</strong> has been submitted for{" "}
                <strong>{tournament.name}</strong> and is awaiting admin acceptance.
              </p>
            </div>
            <Button onClick={resetAndClose} className="w-full sm:w-auto">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Badge variant="success" className="mb-2">
                Registration Open
              </Badge>
              <h2 id="register-team-title" className="text-xl font-bold text-foreground">
                Register Your Team
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {tournament.name} &middot; Max squad {tournament.maxSquadSize} players
              </p>
            </div>

            {error ? (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            {/* Team Information */}
            <div className="space-y-3 rounded-xl border border-border/80 bg-secondary/20 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Team Information
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-name">
                    Team Name <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <Shield className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="rt-name"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Unity Strikers"
                      maxLength={60}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-short">
                    Short Code
                  </label>
                  <Input
                    id="rt-short"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value.toUpperCase())}
                    placeholder="UST"
                    maxLength={6}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground" htmlFor="rt-count">
                  Number of Players (including Captain) <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="rt-count"
                    type="number"
                    min={1}
                    max={tournament.maxSquadSize}
                    value={playerCount}
                    onChange={(e) => handlePlayerCountChange(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Captain Details (Player 1) */}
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
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-captain">
                    Full Name <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="rt-captain"
                      value={captainName}
                      onChange={(e) => setCaptainName(e.target.value)}
                      placeholder="Captain full name"
                      maxLength={100}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-cap-display">
                    Display Name <span className="text-muted-foreground">(optional)</span>
                  </label>
                  <Input
                    id="rt-cap-display"
                    value={captainDisplayName}
                    onChange={(e) => setCaptainDisplayName(e.target.value)}
                    placeholder="e.g. A. Khan"
                    maxLength={80}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-phone">
                    Contact Number <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="rt-phone"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+94 77 123 4567"
                      maxLength={30}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-cap-role">
                    Preferred Playing Position
                  </label>
                  <select
                    id="rt-cap-role"
                    value={captainRole}
                    onChange={(e) => setCaptainRole(e.target.value as PlayingRole)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="BATTER">Batsman</option>
                    <option value="BOWLER">Bowler</option>
                    <option value="ALL_ROUNDER">All-rounder</option>
                    <option value="WICKET_KEEPER">Wicketkeeper</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Captain Photo <span className="text-muted-foreground">(optional)</span>
                </label>
                <PlayerPhotoUpload
                  value={captainPhotoUrl || undefined}
                  name={captainName}
                  scope="public"
                  onChange={(url) => setCaptainPhotoUrl(url ?? "")}
                  onBusyChange={(busy) => setPhotoBusy("captain", busy)}
                />
              </div>
            </div>

            {/* Squad Players (Players 2..N) */}
            {squadPlayers.length > 0 ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Squad Players ({squadPlayers.length})
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Enter details &amp; photo for each player
                  </span>
                </div>

                {squadPlayers.map((player, idx) => {
                  const isExpanded = expandedIndex === idx
                  const playerNum = idx + 2
                  const filled = player.fullName.trim().length >= 2
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-border/80 bg-background/60 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-accent/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                            {playerNum}
                          </span>
                          <span className="truncate text-sm font-medium text-foreground">
                            {player.fullName.trim() || `Player ${playerNum}`}
                          </span>
                          {filled ? (
                            <Badge variant="success" className="text-[10px]">
                              Ready
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              Required
                            </Badge>
                          )}
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                      </button>

                      {isExpanded ? (
                        <div className="space-y-3 border-t border-border/60 p-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-name-${idx}`}
                              >
                                Full Name <span className="text-destructive">*</span>
                              </label>
                              <Input
                                id={`p-name-${idx}`}
                                value={player.fullName}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "fullName", e.target.value)
                                }
                                placeholder={`Player ${playerNum} full name`}
                                maxLength={100}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-display-${idx}`}
                              >
                                Display Name{" "}
                                <span className="text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id={`p-display-${idx}`}
                                value={player.displayName}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "displayName", e.target.value)
                                }
                                placeholder="Short scorecard name"
                                maxLength={80}
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-phone-${idx}`}
                              >
                                Contact Number{" "}
                                <span className="text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id={`p-phone-${idx}`}
                                value={player.contactNumber}
                                onChange={(e) =>
                                  updateSquadPlayer(idx, "contactNumber", e.target.value)
                                }
                                placeholder="+94 77 123 4567"
                                maxLength={30}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-role-${idx}`}
                              >
                                Preferred Playing Position
                              </label>
                              <select
                                id={`p-role-${idx}`}
                                value={player.playingRole}
                                onChange={(e) =>
                                  updateSquadPlayer(
                                    idx,
                                    "playingRole",
                                    e.target.value as PlayingRole,
                                  )
                                }
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <option value="BATTER">Batsman</option>
                                <option value="BOWLER">Bowler</option>
                                <option value="ALL_ROUNDER">All-rounder</option>
                                <option value="WICKET_KEEPER">Wicketkeeper</option>
                              </select>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-medium text-foreground">
                              Profile Photo{" "}
                              <span className="text-muted-foreground">(optional)</span>
                            </label>
                            <PlayerPhotoUpload
                              value={player.photoUrl || undefined}
                              name={player.fullName}
                              scope="public"
                              onChange={(url) =>
                                updateSquadPlayer(idx, "photoUrl", url ?? "")
                              }
                              onBusyChange={(busy) =>
                                setPhotoBusy(`player-${idx}`, busy)
                              }
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetAndClose}
                disabled={submitting || anyPhotoUploading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || anyPhotoUploading}>
                {submitting || anyPhotoUploading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Register Team
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
