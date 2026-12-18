import { useEffect, useState, type FormEvent } from "react"
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Phone,
  Plus,
  Save,
  Shield,
  User,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import {
  battingStyles,
  type BattingStyle,
  type BowlingStyle,
} from "@stepup/shared"
import {
  battingStyleLabels,
  bowlingStyleChoices,
  bowlingStyleLabels,
} from "@/lib/adminLabels"
import { ApiError, apiFetch } from "@/lib/api"
import { saveMyTeam } from "@/lib/myTeams"

type PlayingRole = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"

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
  const [captainBattingStyle, setCaptainBattingStyle] = useState<BattingStyle>("RIGHT_HAND")
  const [captainBowlingStyle, setCaptainBowlingStyle] = useState<BowlingStyle>("RIGHT_ARM")
  const [captainPhotoUrl, setCaptainPhotoUrl] = useState("")

  // Remaining squad players (Players 2..N)
  const [squadPlayers, setSquadPlayers] = useState<SquadPlayerDraft[]>([])
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0)
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({})

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftNotice, setDraftNotice] = useState<string | null>(null)
  const [submittedTeam, setSubmittedTeam] = useState<string | null>(null)

  const draftKey = (tournamentId: string) => `stepup:register-team-draft:v1:${tournamentId}`

  useEffect(() => {
    if (tournament) {
      const initialCount = Math.max(
        1,
        Math.min(tournament.maxSquadSize, tournament.playersPerSide || 11),
      )
      let restored = false
      try {
        const raw = window.localStorage.getItem(draftKey(tournament.id))
        if (raw) {
          const parsed = JSON.parse(raw) as {
            teamName?: string
            shortName?: string
            playerCount?: string
            captainName?: string
            captainDisplayName?: string
            contactNumber?: string
            captainRole?: PlayingRole
            captainBattingStyle?: BattingStyle
            captainBowlingStyle?: BowlingStyle
            captainPhotoUrl?: string
            squadPlayers?: SquadPlayerDraft[]
          }
          setTeamName(parsed.teamName ?? "")
          setShortName(parsed.shortName ?? "")
          setPlayerCount(parsed.playerCount ?? String(initialCount))
          setCaptainName(parsed.captainName ?? "")
          setCaptainDisplayName(parsed.captainDisplayName ?? "")
          setContactNumber(parsed.contactNumber ?? "")
          setCaptainRole(parsed.captainRole ?? "ALL_ROUNDER")
          setCaptainBattingStyle(parsed.captainBattingStyle ?? "RIGHT_HAND")
          setCaptainBowlingStyle(parsed.captainBowlingStyle ?? "RIGHT_ARM")
          setCaptainPhotoUrl(parsed.captainPhotoUrl ?? "")
          setSquadPlayers(
            Array.isArray(parsed.squadPlayers) && parsed.squadPlayers.length > 0
              ? parsed.squadPlayers
              : Array.from({ length: Math.max(0, initialCount - 1) }, emptyPlayerDraft),
          )
          setDraftNotice("Saved draft restored from this device.")
          restored = true
        }
      } catch {
        // Ignore storage / parse errors.
      }
      if (!restored) {
        setTeamName("")
        setShortName("")
        setCaptainName("")
        setCaptainDisplayName("")
        setContactNumber("")
        setCaptainRole("ALL_ROUNDER")
        setCaptainBattingStyle("RIGHT_HAND")
        setCaptainBowlingStyle("RIGHT_ARM")
        setCaptainPhotoUrl("")
        setPlayerCount(String(initialCount))
        setSquadPlayers(
          Array.from({ length: Math.max(0, initialCount - 1) }, emptyPlayerDraft),
        )
        setDraftNotice(null)
      }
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
    setCaptainBattingStyle("RIGHT_HAND")
    setCaptainBowlingStyle("RIGHT_ARM")
    setCaptainPhotoUrl("")
    setSquadPlayers([])
    setUploadingMap({})
    setError(null)
    setDraftNotice(null)
    setSubmittedTeam(null)
    onClose()
  }

  const handleSaveDraft = () => {
    setError(null)
    try {
      window.localStorage.setItem(
        draftKey(tournament.id),
        JSON.stringify({
          teamName,
          shortName,
          playerCount,
          captainName,
          captainDisplayName,
          contactNumber,
          captainRole,
          captainBattingStyle,
          captainBowlingStyle,
          captainPhotoUrl,
          squadPlayers,
        }),
      )
      setDraftNotice("Draft saved on this device. You can finish registering later.")
    } catch {
      setError("Could not save draft on this device.")
    }
  }

  const handleClearDraft = () => {
    try {
      window.localStorage.removeItem(draftKey(tournament.id))
    } catch {
      // Ignore storage errors.
    }
    const initialCount = Math.max(
      1,
      Math.min(tournament.maxSquadSize, tournament.playersPerSide || 11),
    )
    setTeamName("")
    setShortName("")
    setPlayerCount(String(initialCount))
    setCaptainName("")
    setCaptainDisplayName("")
    setContactNumber("")
    setCaptainRole("ALL_ROUNDER")
    setCaptainBattingStyle("RIGHT_HAND")
    setCaptainBowlingStyle("RIGHT_ARM")
    setCaptainPhotoUrl("")
    setSquadPlayers(
      Array.from({ length: Math.max(0, initialCount - 1) }, emptyPlayerDraft),
    )
    setDraftNotice(null)
    setError(null)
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

    const minRequired = Math.min(6, tournament.maxSquadSize)
    const parsedCount = Number(playerCount)
    if (
      !Number.isInteger(parsedCount) ||
      parsedCount < minRequired ||
      parsedCount > tournament.maxSquadSize
    ) {
      setError(
        `Number of players must be between ${minRequired} and ${tournament.maxSquadSize}.`,
      )
      return
    }

    const expectedExtra = Math.max(0, parsedCount - 1)
    const activePlayers = squadPlayers.slice(0, expectedExtra)
    const compulsoryCount = Math.max(0, Math.min(5, expectedExtra))
    const missingIndex = activePlayers
      .slice(0, compulsoryCount)
      .findIndex((p) => p.fullName.trim().length < 2)
    if (missingIndex !== -1) {
      setExpandedIndex(missingIndex)
      setError(
        `Please enter the full name (at least 2 characters) for Player ${missingIndex + 2}.`,
      )
      return
    }

    const invalidOptionalIndex = activePlayers.findIndex(
      (p, idx) => idx >= compulsoryCount && p.fullName.trim().length === 1,
    )
    if (invalidOptionalIndex !== -1) {
      setExpandedIndex(invalidOptionalIndex)
      setError(
        `Player ${invalidOptionalIndex + 2}'s name must be at least 2 characters, or leave it blank.`,
      )
      return
    }

    const submittedPlayers = activePlayers.filter(
      (p) => p.fullName.trim().length >= 2,
    )

    setSubmitting(true)
    try {
      const response = await apiFetch<{
        ok: true
        application: {
          id: string
          teamName: string
          shortName?: string | null
          editToken?: string
        }
      }>(`/tournaments/${tournament.slug}/register-team`, {
        method: "POST",
        body: {
          teamName: teamName.trim(),
          shortName: shortName.trim() || undefined,
          captainName: captainName.trim(),
          captainDisplayName: captainDisplayName.trim() || undefined,
          contactNumber: contactNumber.trim(),
          captainRole,
          captainBattingStyle,
          captainBowlingStyle,
          captainPhotoUrl: captainPhotoUrl.trim() || undefined,
          playerCount: 1 + submittedPlayers.length,
          players: submittedPlayers.map((p) => ({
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
      if (response.application?.id && response.application?.editToken) {
        saveMyTeam({
          applicationId: response.application.id,
          editToken: response.application.editToken,
          teamName: response.application.teamName,
          shortName: response.application.shortName,
          tournamentId: tournament.id,
          tournamentSlug: tournament.slug,
          tournamentName: tournament.name,
          status: "PENDING",
          savedAt: new Date().toISOString(),
        })
      }
      try {
        window.localStorage.removeItem(draftKey(tournament.id))
      } catch {
        // Ignore storage errors.
      }
      setDraftNotice(null)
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
    <ResponsiveModal
      open={true}
      onClose={resetAndClose}
      labelledBy="register-team-title"
      maxWidthClassName="sm:max-w-2xl"
    >
      {submittedTeam ? (
        <>
          <ResponsiveModalHeader onClose={resetAndClose}>
            <Badge variant="warning" className="px-2.5 py-0.5 text-xs font-semibold">
              Pending Approval
            </Badge>
          </ResponsiveModalHeader>
          <ResponsiveModalBody>
            <div className="py-2 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary ring-8 ring-primary/5">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h2 id="register-team-title" className="text-2xl font-bold text-foreground">
                  Application Submitted!
                </h2>
                <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
                  <strong>{submittedTeam}</strong> has been submitted for{" "}
                  <strong>{tournament.name}</strong> and is awaiting admin acceptance.
                </p>
              </div>
            </div>
          </ResponsiveModalBody>
          <ResponsiveModalFooter>
            <Button onClick={resetAndClose} className="w-full h-11">
              Done
            </Button>
          </ResponsiveModalFooter>
        </>
      ) : (
        <>
          <ResponsiveModalHeader onClose={resetAndClose}>
            <Badge variant="success" className="mb-2">
              Registration Open
            </Badge>
            <h2 id="register-team-title" className="text-xl font-bold text-foreground">
              Register Your Team
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {tournament.name} &middot; Max squad {tournament.maxSquadSize} players
            </p>
          </ResponsiveModalHeader>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <ResponsiveModalBody className="space-y-5">
              {error ? (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              ) : null}
              {draftNotice ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
                  <span>{draftNotice}</span>
                  <button
                    type="button"
                    onClick={handleClearDraft}
                    className="font-semibold underline underline-offset-2 hover:opacity-80"
                  >
                    Clear draft
                  </button>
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-cap-bat">
                    Batting
                  </label>
                  <select
                    id="rt-cap-bat"
                    value={captainBattingStyle}
                    onChange={(e) => setCaptainBattingStyle(e.target.value as BattingStyle)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {battingStyles.map((style) => (
                      <option key={style} value={style}>
                        {battingStyleLabels[style]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="rt-cap-bowl">
                    Bowling
                  </label>
                  <select
                    id="rt-cap-bowl"
                    value={captainBowlingStyle}
                    onChange={(e) => setCaptainBowlingStyle(e.target.value as BowlingStyle)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {bowlingStyleChoices.map((style) => (
                      <option key={style} value={style}>
                        {bowlingStyleLabels[style]}
                      </option>
                    ))}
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
                    First 6 players (Captain + 5) required · rest optional
                  </span>
                </div>

                {squadPlayers.map((player, idx) => {
                  const isExpanded = expandedIndex === idx
                  const playerNum = idx + 2
                  const isCompulsory = playerNum <= 6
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
                          ) : isCompulsory ? (
                            <Badge variant="outline" className="text-[10px]">
                              Required
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px]">
                              Optional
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
                                Full Name{" "}
                                {isCompulsory ? (
                                  <span className="text-destructive">*</span>
                                ) : (
                                  <span className="text-muted-foreground">(optional)</span>
                                )}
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

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-bat-${idx}`}
                              >
                                Batting
                              </label>
                              <select
                                id={`p-bat-${idx}`}
                                value={player.battingStyle}
                                onChange={(e) =>
                                  updateSquadPlayer(
                                    idx,
                                    "battingStyle",
                                    e.target.value as BattingStyle,
                                  )
                                }
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {battingStyles.map((style) => (
                                  <option key={style} value={style}>
                                    {battingStyleLabels[style]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1.5">
                              <label
                                className="text-xs font-medium text-foreground"
                                htmlFor={`p-bowl-${idx}`}
                              >
                                Bowling
                              </label>
                              <select
                                id={`p-bowl-${idx}`}
                                value={player.bowlingStyle}
                                onChange={(e) =>
                                  updateSquadPlayer(
                                    idx,
                                    "bowlingStyle",
                                    e.target.value as BowlingStyle,
                                  )
                                }
                                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {bowlingStyleChoices.map((style) => (
                                  <option key={style} value={style}>
                                    {bowlingStyleLabels[style]}
                                  </option>
                                ))}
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

                {1 + squadPlayers.length < tournament.maxSquadSize ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const nextCount = Math.min(
                        tournament.maxSquadSize,
                        1 + squadPlayers.length + 1,
                      )
                      handlePlayerCountChange(String(nextCount))
                      setExpandedIndex(squadPlayers.length)
                    }}
                    className="w-full h-11 border-dashed"
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add Player ({1 + squadPlayers.length}/{tournament.maxSquadSize} slots used)
                  </Button>
                ) : null}
              </div>
            ) : null}

            </ResponsiveModalBody>
            <ResponsiveModalFooter>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetAndClose}
                  disabled={submitting || anyPhotoUploading}
                  className="h-11"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={submitting || anyPhotoUploading}
                  className="h-11"
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  Save Draft
                </Button>
                <Button type="submit" disabled={submitting || anyPhotoUploading} className="h-11">
                  {submitting || anyPhotoUploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Register Team
                </Button>
              </div>
            </ResponsiveModalFooter>
          </form>
        </>
      )}
    </ResponsiveModal>
  )
}
