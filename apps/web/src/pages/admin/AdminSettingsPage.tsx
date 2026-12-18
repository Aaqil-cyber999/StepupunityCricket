import { useEffect, useState, type FormEvent } from "react"
import { Download, KeyRound, Loader2, Save, Settings } from "lucide-react"
import {
  teamBalancingModes,
  type SystemSettings,
  type TeamBalancingMode,
} from "@stepup/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  AdminAlert,
  AdminField,
  AdminLoading,
  AdminPageHeader,
  AdminSelect,
} from "@/components/admin/AdminUI"
import { AdminAccountsCard } from "@/components/admin/AdminAccountsCard"
import { apiFetch } from "@/lib/api"
import { errorMessage, formatDate, useAdminQuery } from "@/lib/adminApi"
import { useAdminAuth } from "@/lib/adminAuth"

interface SettingsResponse {
  settings: SystemSettings
  canEdit: boolean
  updatedAt: string | null
}

const balancingLabels: Record<TeamBalancingMode, string> = {
  balanced: "Balanced",
  random: "Random",
  manual: "Manual",
}

function NumberSetting({
  id,
  label,
  hint,
  value,
  min,
  max,
  nullable,
  disabled,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  value: number | null
  min: number
  max: number
  nullable?: boolean
  disabled?: boolean
  onChange: (value: number | null) => void
}) {
  return (
    <AdminField label={label} htmlFor={id} hint={hint}>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => {
          const raw = event.target.value
          onChange(raw === "" ? (nullable ? null : min) : Number(raw))
        }}
      />
    </AdminField>
  )
}

function ToggleSetting({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-3"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-input accent-[var(--primary)]"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? (
          <span className="block text-xs text-muted-foreground">{hint}</span>
        ) : null}
      </span>
    </label>
  )
}

export function AdminSettingsPage() {
  const { user, refresh } = useAdminAuth()
  const { data, error, reload } = useAdminQuery<SettingsResponse>(
    "/admin/settings",
  )

  const [draft, setDraft] = useState<SystemSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [changing, setChanging] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [backupError, setBackupError] = useState<string | null>(null)

  const handleDownloadBackup = async () => {
    if (backingUp) return
    setBackupError(null)
    setBackingUp(true)
    try {
      const payload = await apiFetch<{ exportedAt: string; tables: Record<string, unknown[]> }>(
        "/admin/settings/backup",
      )
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `stepup-db-backup-${payload.exportedAt.slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (caught) {
      setBackupError(errorMessage(caught, "Could not export database backup."))
    } finally {
      setBackingUp(false)
    }
  }
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null)

  useEffect(() => {
    if (data?.settings) setDraft(data.settings)
  }, [data])

  const set = <K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev))

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft) return
    setSaveError(null)
    setNotice(null)
    setSaving(true)
    try {
      await apiFetch("/admin/settings", { method: "PUT", body: draft })
      setNotice("Settings saved.")
      reload()
    } catch (caught) {
      setSaveError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const handlePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError(null)
    setPasswordNotice(null)

    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.")
      return
    }

    setChanging(true)
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setPasswordNotice("Password changed.")
      await refresh()
    } catch (caught) {
      setPasswordError(errorMessage(caught))
    } finally {
      setChanging(false)
    }
  }

  const canEdit = data?.canEdit ?? false
  const disabled = !canEdit || !draft

  return (
    <div>
      <AdminPageHeader
        title="Settings"
        description="Scoring defaults, standings rules and your admin password."
      >
        {data?.updatedAt ? (
          <span className="text-xs text-muted-foreground">
            Last updated {formatDate(data.updatedAt, true)}
          </span>
        ) : null}
      </AdminPageHeader>

      {error ? <AdminAlert>{error}</AdminAlert> : null}
      {!draft && !error ? <AdminLoading label="Loading settings…" /> : null}

      {draft ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <form className="space-y-4" onSubmit={handleSave}>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Settings className="h-4 w-4 text-primary" />
                  Scoring defaults
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {saveError ? <AdminAlert>{saveError}</AdminAlert> : null}
                {notice ? <AdminAlert tone="success">{notice}</AdminAlert> : null}
                {!canEdit ? (
                  <AdminAlert tone="warning">
                    Only a super admin can change these values. You can still view them.
                  </AdminAlert>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberSetting
                    id="s-wide"
                    label="Runs for a wide"
                    value={draft.wideRuns}
                    min={0}
                    max={10}
                    disabled={disabled}
                    onChange={(value) => set("wideRuns", value ?? 0)}
                  />
                  <NumberSetting
                    id="s-noball"
                    label="Runs for a no-ball"
                    value={draft.noBallRuns}
                    min={0}
                    max={10}
                    disabled={disabled}
                    onChange={(value) => set("noBallRuns", value ?? 0)}
                  />
                  <NumberSetting
                    id="s-bpo"
                    label="Balls per over"
                    value={draft.ballsPerOver}
                    min={1}
                    max={12}
                    disabled={disabled}
                    onChange={(value) => set("ballsPerOver", value ?? 6)}
                  />
                  <NumberSetting
                    id="s-maxovers"
                    label="Max overs per bowler"
                    hint="Leave blank for unlimited"
                    value={draft.maxOversPerBowler}
                    min={1}
                    max={60}
                    nullable
                    disabled={disabled}
                    onChange={(value) => set("maxOversPerBowler", value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Points &amp; standings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <NumberSetting
                    id="s-win"
                    label="Points for a win"
                    value={draft.pointsForWin}
                    min={0}
                    max={10}
                    disabled={disabled}
                    onChange={(value) => set("pointsForWin", value ?? 0)}
                  />
                  <NumberSetting
                    id="s-tie"
                    label="Points for a tie"
                    value={draft.pointsForTie}
                    min={0}
                    max={10}
                    disabled={disabled}
                    onChange={(value) => set("pointsForTie", value ?? 0)}
                  />
                  <NumberSetting
                    id="s-nr"
                    label="Points for no result"
                    value={draft.pointsForNoResult}
                    min={0}
                    max={10}
                    disabled={disabled}
                    onChange={(value) => set("pointsForNoResult", value ?? 0)}
                  />
                </div>

                <ToggleSetting
                  id="s-nrr"
                  label="Use net run rate in tie-breaks"
                  checked={draft.nrrEnabled}
                  disabled={disabled}
                  onChange={(checked) => set("nrrEnabled", checked)}
                />
                <ToggleSetting
                  id="s-tied"
                  label="Count tied matches as played"
                  checked={draft.countTiedMatchesAsPlayed}
                  disabled={disabled}
                  onChange={(checked) => set("countTiedMatchesAsPlayed", checked)}
                />
                <ToggleSetting
                  id="s-noresult"
                  label="Count no-results as played"
                  hint="Only when at least one legal ball was bowled"
                  checked={draft.countNoResultMatchesAsPlayed}
                  disabled={disabled}
                  onChange={(checked) => set("countNoResultMatchesAsPlayed", checked)}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Rankings &amp; visibility</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberSetting
                    id="s-mininn"
                    label="Minimum innings for averages"
                    value={draft.minInningsForAverages}
                    min={1}
                    max={100}
                    disabled={disabled}
                    onChange={(value) => set("minInningsForAverages", value ?? 1)}
                  />
                  <NumberSetting
                    id="s-minballs"
                    label="Minimum balls for rate rankings"
                    value={draft.minBallsForRateRankings}
                    min={1}
                    max={1000}
                    disabled={disabled}
                    onChange={(value) => set("minBallsForRateRankings", value ?? 1)}
                  />
                  <NumberSetting
                    id="s-defaultovers"
                    label="Default overs per innings"
                    value={draft.defaultOversPerInnings}
                    min={1}
                    max={90}
                    disabled={disabled}
                    onChange={(value) => set("defaultOversPerInnings", value ?? 20)}
                  />
                  <NumberSetting
                    id="s-defaultplayers"
                    label="Default players per side"
                    value={draft.defaultPlayersPerSide}
                    min={2}
                    max={15}
                    disabled={disabled}
                    onChange={(value) => set("defaultPlayersPerSide", value ?? 11)}
                  />
                  <NumberSetting
                    id="s-defaultsquad"
                    label="Default squad size"
                    value={draft.defaultMaxSquadSize}
                    min={2}
                    max={30}
                    disabled={disabled}
                    onChange={(value) => set("defaultMaxSquadSize", value ?? 15)}
                  />
                  <AdminField label="Team balancing mode" htmlFor="s-mode">
                    <AdminSelect
                      id="s-mode"
                      value={draft.teamBalancingMode}
                      disabled={disabled}
                      onChange={(event) =>
                        set(
                          "teamBalancingMode",
                          event.target.value as TeamBalancingMode,
                        )
                      }
                    >
                      {teamBalancingModes.map((mode) => (
                        <option key={mode} value={mode}>
                          {balancingLabels[mode]}
                        </option>
                      ))}
                    </AdminSelect>
                  </AdminField>
                </div>

                <ToggleSetting
                  id="s-live"
                  label="Show live scores publicly"
                  hint="Drafts of LIVE matches appear on the public site"
                  checked={draft.showLiveScoresPublicly}
                  disabled={disabled}
                  onChange={(checked) => set("showLiveScoresPublicly", checked)}
                />

                <Button type="submit" disabled={disabled || saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save settings
                </Button>
              </CardContent>
            </Card>
          </form>

          <div className="space-y-4">
            <AdminAccountsCard />
            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <KeyRound className="h-4 w-4 text-primary" />
                  Change password
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={handlePassword} noValidate>
                  {passwordError ? <AdminAlert>{passwordError}</AdminAlert> : null}
                  {passwordNotice ? (
                    <AdminAlert tone="success">{passwordNotice}</AdminAlert>
                  ) : null}

                  <AdminField label="Current password" htmlFor="pw-current">
                    <Input
                      id="pw-current"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </AdminField>
                  <AdminField
                    label="New password"
                    htmlFor="pw-new"
                    hint="At least 10 characters, including a letter and a digit"
                  >
                    <Input
                      id="pw-new"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      required
                    />
                  </AdminField>
                  <AdminField label="Confirm new password" htmlFor="pw-confirm">
                    <Input
                      id="pw-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      required
                    />
                  </AdminField>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={
                      changing ||
                      !currentPassword ||
                      !newPassword ||
                      !confirmPassword
                    }
                  >
                    {changing ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="mr-2 h-4 w-4" />
                    )}
                    Update password
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your account</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Signed in as</span>
                  <span className="font-medium">{user?.name}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Role</span>
                  <Badge variant="outline">
                    {user?.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">E-mail</span>
                  <span className="truncate text-xs">{user?.email}</span>
                </div>
                {user?.mustChangePassword ? (
                  <AdminAlert tone="warning">
                    You are still using a temporary password. Change it above.
                  </AdminAlert>
                ) : null}
              </CardContent>
            </Card>

            {canEdit ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Database backup</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Download a complete JSON snapshot of all tournaments, teams, players,
                    matches, scorecards, standings, and custom fixtures.
                  </p>
                  {backupError ? <AdminAlert tone="error">{backupError}</AdminAlert> : null}
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full gap-2"
                    disabled={backingUp}
                    onClick={() => void handleDownloadBackup()}
                  >
                    {backingUp ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    {backingUp ? "Exporting backup…" : "Download Full Backup (JSON)"}
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
