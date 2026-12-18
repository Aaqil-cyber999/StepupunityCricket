import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Save,
  Shield,
  Trash2,
  Users,
} from "lucide-react"
import {
  battingStyles,
  playingRoles,
  type BattingStyle,
  type BowlingStyle,
  type PlayingRole,
} from "@stepup/shared"
import {
  battingStyleLabels,
  bowlingStyleChoices,
  bowlingStyleLabels,
  playingRoleLabels,
} from "@/lib/adminLabels"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PlayerAvatar } from "@/components/PlayerAvatar"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import {
  ResponsiveModal,
  ResponsiveModalBody,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
} from "@/components/ui/responsive-modal"
import { MyTeamDialog } from "@/components/MyTeamDialog"
import { ApiError, apiFetch } from "@/lib/api"
import { useTeamAuth, type TeamPortalPlayer, type TeamPortalTeam } from "@/lib/teamAuth"
import { listApprovedMyTeams, type SavedMyTeam } from "@/lib/myTeams"

interface PlayerFormState {
  fullName: string
  displayName: string
  playingRole: PlayingRole
  battingStyle: BattingStyle
  bowlingStyle: BowlingStyle
  photoUrl: string
}

function emptyPlayerForm(): PlayerFormState {
  return {
    fullName: "",
    displayName: "",
    playingRole: "ALL_ROUNDER",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "RIGHT_ARM",
    photoUrl: "",
  }
}

export function MyTeamPage() {
  const { status, account, team, login, logout, setTeamState } = useTeamAuth()

  // Login form state
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  // Local registration dialog fallback
  const [localTeams] = useState<SavedMyTeam[]>(() => listApprovedMyTeams())
  const [showLocalDialog, setShowLocalDialog] = useState(false)

  // Team info edit state
  const [teamName, setTeamName] = useState("")
  const [shortName, setShortName] = useState("")
  const [logoUrl, setLogoUrl] = useState("")
  const [savingTeam, setSavingTeam] = useState(false)
  const [teamFeedback, setTeamFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  // Player modal state
  const [playerModalOpen, setPlayerModalOpen] = useState(false)
  const [editingPlayer, setEditingPlayer] = useState<TeamPortalPlayer | null>(null)
  const [playerForm, setPlayerForm] = useState<PlayerFormState>(emptyPlayerForm)
  const [savingPlayer, setSavingPlayer] = useState(false)
  const [playerError, setPlayerError] = useState<string | null>(null)

  // Delete player state
  const [deletingPlayer, setDeletingPlayer] = useState<TeamPortalPlayer | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  useEffect(() => {
    if (team) {
      setTeamName(team.name)
      setShortName(team.shortName ?? "")
      setLogoUrl(team.logoUrl ?? "")
    }
  }, [team])

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault()
    if (loggingIn) return
    setLoginError(null)
    setLoggingIn(true)
    try {
      await login(username.trim(), password)
      setPassword("")
    } catch (error) {
      setLoginError(
        error instanceof ApiError
          ? error.message
          : "Unable to sign in. Check your internet connection and try again.",
      )
    } finally {
      setLoggingIn(false)
    }
  }

  const handleSaveTeam = async (event: FormEvent) => {
    event.preventDefault()
    if (!team || savingTeam) return
    setTeamFeedback(null)
    setSavingTeam(true)
    try {
      const res = await apiFetch<{ team: TeamPortalTeam }>("/team-portal/team", {
        method: "PATCH",
        body: {
          name: teamName.trim(),
          shortName: shortName.trim() || null,
          logoUrl: logoUrl.trim() || null,
        },
      })
      setTeamState(res.team)
      setTeamFeedback({ type: "ok", text: "Team profile updated." })
    } catch (error) {
      setTeamFeedback({
        type: "err",
        text: error instanceof ApiError ? error.message : "Could not update team details.",
      })
    } finally {
      setSavingTeam(false)
    }
  }

  const openAddPlayer = () => {
    setEditingPlayer(null)
    setPlayerForm(emptyPlayerForm())
    setPlayerError(null)
    setPlayerModalOpen(true)
  }

  const openEditPlayer = (player: TeamPortalPlayer) => {
    setEditingPlayer(player)
    setPlayerForm({
      fullName: player.fullName,
      displayName: player.displayName ?? "",
      playingRole: player.playingRole,
      battingStyle: player.battingStyle,
      bowlingStyle: bowlingStyleChoices.includes(player.bowlingStyle)
        ? player.bowlingStyle
        : "RIGHT_ARM",
      photoUrl: player.photoUrl ?? "",
    })
    setPlayerError(null)
    setPlayerModalOpen(true)
  }

  const handleSavePlayer = async (event: FormEvent) => {
    event.preventDefault()
    if (savingPlayer) return
    setPlayerError(null)
    setSavingPlayer(true)
    try {
      const payload = {
        fullName: playerForm.fullName.trim(),
        displayName: playerForm.displayName.trim() || null,
        playingRole: playerForm.playingRole,
        battingStyle: playerForm.battingStyle,
        bowlingStyle: playerForm.bowlingStyle,
        photoUrl: playerForm.photoUrl.trim() || null,
      }
      const res = editingPlayer
        ? await apiFetch<{ team: TeamPortalTeam }>(`/team-portal/players/${editingPlayer.id}`, {
            method: "PATCH",
            body: payload,
          })
        : await apiFetch<{ team: TeamPortalTeam }>("/team-portal/players", {
            method: "POST",
            body: payload,
          })
      setTeamState(res.team)
      setPlayerModalOpen(false)
    } catch (error) {
      setPlayerError(
        error instanceof ApiError ? error.message : "Could not save player details.",
      )
    } finally {
      setSavingPlayer(false)
    }
  }

  const handleDeletePlayer = async () => {
    if (!deletingPlayer || deleteBusy) return
    setDeleteBusy(true)
    try {
      const res = await apiFetch<{ team: TeamPortalTeam }>(
        `/team-portal/players/${deletingPlayer.id}`,
        { method: "DELETE" },
      )
      setTeamState(res.team)
      setDeletingPlayer(null)
    } catch (error) {
      setTeamFeedback({
        type: "err",
        text: error instanceof ApiError ? error.message : "Could not remove player.",
      })
      setDeletingPlayer(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  if (status === "checking") {
    return (
      <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4 py-12">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your team…
        </div>
      </div>
    )
  }

  if (!team) {
    return (
      <div className="container mx-auto px-4 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-md space-y-6">
          <Card className="border-border/70 shadow-lg">
            <CardHeader className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <KeyRound className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold">Team Login</CardTitle>
              <p className="text-xs text-muted-foreground">
                Sign in with the username and password given by the tournament admin to edit your
                team name, logo, and squad players.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
                {loginError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {loginError}
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <label htmlFor="team-login-username" className="text-xs font-medium">
                    Team Username
                  </label>
                  <Input
                    id="team-login-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter team username"
                    autoComplete="username"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="team-login-password" className="text-xs font-medium">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="team-login-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      required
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

                <Button type="submit" disabled={loggingIn} className="w-full gap-2">
                  {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
                  {loggingIn ? "Signing in…" : "Sign in to My Team"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {localTeams.length > 0 ? (
            <Card className="border-border/60 bg-card/70">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="text-xs text-muted-foreground">
                  Registered a team on this device?
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowLocalDialog(true)}
                  className="gap-1.5 text-xs"
                >
                  <Users className="h-3.5 w-3.5" />
                  Saved Team Registration
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <MyTeamDialog
          open={showLocalDialog}
          teams={localTeams}
          onClose={() => setShowLocalDialog(false)}
        />
      </div>
    )
  }

  const canAddMore = team.players.length < team.maxSquadSize

  return (
    <div className="container mx-auto space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <PlayerAvatar
            name={team.name}
            photoUrl={team.logoUrl}
            className="h-14 w-14 shrink-0 rounded-full"
            style={{ backgroundColor: team.colorHex }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold sm:text-2xl">{team.name}</h1>
              {team.shortName ? <Badge variant="secondary">{team.shortName}</Badge> : null}
            </div>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {team.tournamentName} · Signed in as <span className="font-medium text-foreground">@{account?.username}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link to={`/teams/${team.id}`}>
              <ExternalLink className="h-3.5 w-3.5" />
              Public Team Page
            </Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={logout} className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive">
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </div>

      {teamFeedback ? (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            teamFeedback.type === "ok"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {teamFeedback.text}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Team Name &amp; Logo</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveTeam(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="my-team-name" className="text-xs font-medium">
                  Team Name
                </label>
                <Input
                  id="my-team-name"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  maxLength={60}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="my-team-short" className="text-xs font-medium">
                  Short Name (optional)
                </label>
                <Input
                  id="my-team-short"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  maxLength={6}
                  placeholder="e.g. SUW"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium">Team Logo</span>
                <PlayerPhotoUpload
                  value={logoUrl}
                  onChange={(url) => setLogoUrl(url ?? "")}
                />
              </div>

              <Button type="submit" disabled={savingTeam} className="w-full gap-2">
                {savingTeam ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {savingTeam ? "Saving…" : "Save Team Info"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-lg">Squad Players</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {team.players.length} / {team.maxSquadSize} players
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={openAddPlayer}
              disabled={!canAddMore}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Player
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {team.players.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No players in this squad yet. Add your first player above.
              </p>
            ) : (
              team.players.map((player) => (
                <div
                  key={player.id}
                  className="flex flex-col gap-3 rounded-xl border border-border/60 bg-accent/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar
                      name={player.fullName}
                      photoUrl={player.photoUrl}
                      className="h-10 w-10 shrink-0 rounded-full"
                      style={{ backgroundColor: team.colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{player.fullName}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge variant="outline" className="text-[10px]">
                          {playingRoleLabels[player.playingRole] ?? player.playingRole}
                        </Badge>
                        <span>{battingStyleLabels[player.battingStyle] ?? player.battingStyle}</span>
                        <span>·</span>
                        <span>{bowlingStyleLabels[player.bowlingStyle] ?? player.bowlingStyle}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditPlayer(player)}
                      className="h-8 gap-1.5 px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeletingPlayer(player)}
                      className="h-8 gap-1.5 border-destructive/40 px-2.5 text-xs text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ResponsiveModal
        open={playerModalOpen}
        onClose={() => {
          if (!savingPlayer) setPlayerModalOpen(false)
        }}
        labelledBy="my-team-player-modal-title"
      >
        <form onSubmit={(e) => void handleSavePlayer(e)} className="flex min-h-0 flex-1 flex-col">
          <ResponsiveModalHeader
            onClose={() => {
              if (!savingPlayer) setPlayerModalOpen(false)
            }}
          >
            <h2 id="my-team-player-modal-title" className="text-lg font-bold">
              {editingPlayer ? "Edit Player" : "Add Player"}
            </h2>
          </ResponsiveModalHeader>
          <ResponsiveModalBody className="space-y-4">
            {playerError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {playerError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="player-full-name" className="text-xs font-medium">
                Full Name
              </label>
              <Input
                id="player-full-name"
                value={playerForm.fullName}
                onChange={(e) => setPlayerForm((p) => ({ ...p, fullName: e.target.value }))}
                maxLength={80}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="player-display-name" className="text-xs font-medium">
                Scoreboard Name (optional)
              </label>
              <Input
                id="player-display-name"
                value={playerForm.displayName}
                onChange={(e) => setPlayerForm((p) => ({ ...p, displayName: e.target.value }))}
                maxLength={80}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="player-role" className="text-xs font-medium">
                  Role
                </label>
                <select
                  id="player-role"
                  value={playerForm.playingRole}
                  onChange={(e) =>
                    setPlayerForm((p) => ({ ...p, playingRole: e.target.value as PlayingRole }))
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {playingRoles.map((role) => (
                    <option key={role} value={role}>
                      {playingRoleLabels[role]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="player-batting" className="text-xs font-medium">
                  Batting
                </label>
                <select
                  id="player-batting"
                  value={playerForm.battingStyle}
                  onChange={(e) =>
                    setPlayerForm((p) => ({ ...p, battingStyle: e.target.value as BattingStyle }))
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {battingStyles.map((style) => (
                    <option key={style} value={style}>
                      {battingStyleLabels[style]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="player-bowling" className="text-xs font-medium">
                  Bowling
                </label>
                <select
                  id="player-bowling"
                  value={playerForm.bowlingStyle}
                  onChange={(e) =>
                    setPlayerForm((p) => ({ ...p, bowlingStyle: e.target.value as BowlingStyle }))
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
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
              <span className="text-xs font-medium">Player Photo</span>
              <PlayerPhotoUpload
                value={playerForm.photoUrl}
                onChange={(photoUrl) => setPlayerForm((p) => ({ ...p, photoUrl: photoUrl ?? "" }))}
              />
            </div>
          </ResponsiveModalBody>
          <ResponsiveModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPlayerModalOpen(false)}
              disabled={savingPlayer}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingPlayer} className="gap-2">
              {savingPlayer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {savingPlayer ? "Saving…" : editingPlayer ? "Save Changes" : "Add Player"}
            </Button>
          </ResponsiveModalFooter>
        </form>
      </ResponsiveModal>

      <ConfirmDeleteDialog
        open={Boolean(deletingPlayer)}
        title="Remove player from squad?"
        description={
          deletingPlayer
            ? `Remove ${deletingPlayer.fullName} from ${team.name}?`
            : ""
        }
        confirmLabel="Remove"
        busy={deleteBusy}
        onCancel={() => setDeletingPlayer(null)}
        onConfirm={() => void handleDeletePlayer()}
      />
    </div>
  )
}
