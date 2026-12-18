import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Activity,
  Calendar,
  Check,
  ChevronRight,
  ClipboardCheck,
  Copy,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Settings,
  ShieldAlert,
  Trash2,
  Trophy,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  clearCompleted,
  clearDraft,
  listCompleted,
  listDrafts,
  type CompletedMatch,
  type Draft,
  type Fixture,
} from "@/data/scoring"
import { useAdminAuth } from "@/lib/adminAuth"
import { apiFetch } from "@/lib/api"
import { preparePlayerPhoto, uploadPlayerPhoto } from "@/lib/photoUpload"

interface DraftRow {
  fixture: Fixture
  draft: Draft
}

interface AdminSummary {
  tournaments: number
  teams: number
  players: number
  matches: number
  liveMatches: number
  completedMatches: number
  pendingApplications: number
}

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  highlight,
  to,
}: {
  title: string
  value: number | null
  hint: string
  icon: typeof Trophy
  highlight?: boolean
  to?: string
}) {
  const card = (
    <Card className={to ? "transition-colors hover:border-primary/40 hover:bg-accent/40" : undefined}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div
          className={
            highlight
              ? "text-2xl font-bold text-primary"
              : "text-2xl font-bold"
          }
        >
          {value === null ? "—" : value}
        </div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )

  if (!to) return card

  return <Link to={to} className="pressable block">{card}</Link>
}

export function AdminDashboard() {
  const { user } = useAdminAuth()
  const [drafts, setDrafts] = useState<DraftRow[]>([])
  const [completed, setCompleted] = useState<CompletedMatch[]>([])
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [showPhotoUploader, setShowPhotoUploader] = useState(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([])
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)

  const handlePhotoFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploadingPhotos(true)
    setPhotoError(null)
    try {
      const urls: string[] = []
      for (const file of Array.from(files)) {
        const prepared = await preparePlayerPhoto(file)
        try {
          const result = await uploadPlayerPhoto(prepared.file, {
            scope: "admin",
          })
          urls.push(result.url)
        } finally {
          URL.revokeObjectURL(prepared.previewUrl)
        }
      }
      setUploadedPhotos((prev) => [...urls, ...prev])
    } catch (caught) {
      setPhotoError(caught instanceof Error ? caught.message : "Photo upload failed.")
    } finally {
      setUploadingPhotos(false)
      if (photoInputRef.current) photoInputRef.current.value = ""
    }
  }
  const [liveMatchRoute, setLiveMatchRoute] = useState<string>("/admin/matches")

  useEffect(() => {
    setDrafts(listDrafts())
    setCompleted(listCompleted())

    let active = true
    apiFetch<AdminSummary>("/admin/summary")
      .then((data) => {
        if (active) {
          setSummary(data)
          setSummaryError(null)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSummaryError(
            error instanceof Error
              ? error.message
              : "Could not load the admin overview.",
          )
        }
      })

    apiFetch<{ items: Array<{ id: string; status: string }> }>('/admin/matches?pageSize=200')
      .then((data) => {
        if (!active) return
        const items = data.items ?? []
        const validIds = new Set(items.map((item) => item.id))

        const currentDrafts = listDrafts()
        for (const row of currentDrafts) {
          if (!validIds.has(row.fixture.id)) {
            clearDraft(row.fixture.id)
          }
        }
        setDrafts(currentDrafts.filter((row) => validIds.has(row.fixture.id)))

        const currentCompleted = listCompleted()
        for (const match of currentCompleted) {
          if (!validIds.has(match.setup.fixtureId)) {
            clearCompleted(match.setup.fixtureId)
          }
        }
        setCompleted(currentCompleted.filter((match) => validIds.has(match.setup.fixtureId)))

        const firstLive = items.find((item) => item.status === "LIVE")
        setLiveMatchRoute(firstLive ? `/admin/matches/${firstLive.id}/score` : "/admin/matches")
      })
      .catch(() => {
        if (active) setLiveMatchRoute("/admin/matches")
      })

    return () => {
      active = false
    }
  }, [])

  const hasScorecards = drafts.length > 0 || completed.length > 0
  const pendingCount = summary?.pendingApplications ?? 0

  const [confirmDeleteScorecard, setConfirmDeleteScorecard] = useState<{
    kind: "draft" | "completed"
    fixtureId: string
    label: string
  } | null>(null)

  function handleDeleteDraft(fixtureId: string, label: string) {
    setConfirmDeleteScorecard({ kind: "draft", fixtureId, label })
  }

  function handleDeleteCompleted(fixtureId: string, label: string) {
    setConfirmDeleteScorecard({ kind: "completed", fixtureId, label })
  }

  function performDeleteScorecard() {
    if (!confirmDeleteScorecard) return
    if (confirmDeleteScorecard.kind === "draft") {
      clearDraft(confirmDeleteScorecard.fixtureId)
      setDrafts((prev) => prev.filter((row) => row.fixture.id !== confirmDeleteScorecard.fixtureId))
    } else {
      clearCompleted(confirmDeleteScorecard.fixtureId)
      setCompleted((prev) =>
        prev.filter((match) => match.setup.fixtureId !== confirmDeleteScorecard.fixtureId),
      )
    }
    setConfirmDeleteScorecard(null)
  }

  return (
    <div>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Admin dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Welcome back{user?.name ? `, ${user.name}` : ""}. Manage tournaments,
            teams and matches from this portal.
          </p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 text-primary" />
          Secure admin access
        </Badge>
      </div>

      {pendingCount > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-warning-foreground">
              {pendingCount} pending player application{pendingCount !== 1 ? "s" : ""} awaiting approval
            </p>
            <p className="mt-0.5 text-xs text-warning-foreground/80">
              Review and approve or reject new player applications.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/players?tab=registrations">Review Registrations</Link>
          </Button>
        </div>
      )}

      {user?.mustChangePassword ? (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-warning-foreground">
              Your account is using a temporary password
            </p>
            <p className="mt-0.5 text-xs text-warning-foreground/80">
              Change it before sharing access to the admin portal.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/settings">Change password</Link>
          </Button>
        </div>
      ) : null}

      {summaryError ? (
        <div className="mb-6 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {summaryError}
        </div>
      ) : null}

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {!summary && !summaryError
          ? Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                role="status"
                aria-live="polite"
                aria-label="Loading admin summary"
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-4 rounded" />
                </div>
                <Skeleton className="mt-4 h-8 w-16" />
                <Skeleton className="mt-2 h-3 w-28" />
              </div>
            ))
          : (
            <>
              <StatCard
                title="Tournaments"
                value={summary?.tournaments ?? null}
                hint="Across all tournaments"
                icon={Trophy}
                to="/admin/tournaments"
              />
              <StatCard
                title="Teams"
                value={summary?.teams ?? null}
                hint={`${summary?.players ?? "—"} active players`}
                icon={Users}
                to="/admin/teams"
              />
              <StatCard
                title="Matches"
                value={summary?.matches ?? null}
                hint={`${summary?.completedMatches ?? "—"} completed`}
                icon={Calendar}
                to="/admin/matches"
              />
              <StatCard
                title="Live matches"
                value={summary?.liveMatches ?? null}
                hint="Currently in progress"
                icon={Activity}
                highlight
                to={liveMatchRoute}
              />
            </>
          )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button className="h-12 justify-start" asChild>
              <Link to="/admin/matches">
                <FileText className="mr-2 h-4 w-4" />
                Enter scorecard
              </Link>
            </Button>
            <Button className="h-12 justify-start" variant="outline" asChild>
              <Link to="/admin/matches?create=1">
                <Plus className="mr-2 h-4 w-4" />
                Create match
              </Link>
            </Button>
            <Button className="h-12 justify-start" variant="outline" asChild>
              <Link to="/admin/players">
                <Users className="mr-2 h-4 w-4" />
                Manage players
              </Link>
            </Button>
            <Button className="h-12 justify-start" variant="outline" asChild>
              <Link to="/admin/settings">
                <Settings className="mr-2 h-4 w-4" />
                Tournament settings
              </Link>
            </Button>
            <Button
              type="button"
              className="h-12 justify-start"
              variant="outline"
              onClick={() => setShowPhotoUploader((prev) => !prev)}
            >
              <ImagePlus className="mr-2 h-4 w-4" />
              Add photos
            </Button>
            {showPhotoUploader ? (
              <div className="mt-2 rounded-xl border border-border bg-accent/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">Upload photos to storage</div>
                    <p className="text-xs text-muted-foreground">
                      JPG, PNG or WebP up to 5 MB each.
                    </p>
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(event) => void handlePhotoFiles(event.target.files)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={uploadingPhotos}
                    onClick={() => photoInputRef.current?.click()}
                  >
                    {uploadingPhotos ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                        Choose photos
                      </>
                    )}
                  </Button>
                </div>
                {photoError ? (
                  <p className="text-xs text-destructive">{photoError}</p>
                ) : null}
                {uploadedPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {uploadedPhotos.map((url) => (
                      <div
                        key={url}
                        className="group relative overflow-hidden rounded-lg border border-border bg-card"
                      >
                        <img
                          src={url}
                          alt="Uploaded"
                          className="h-24 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(url)
                            setCopiedUrl(url)
                            window.setTimeout(() => setCopiedUrl(null), 2000)
                          }}
                          className="flex w-full items-center justify-center gap-1 border-t border-border bg-background/90 px-2 py-1 text-[11px] font-medium hover:text-primary"
                        >
                          {copiedUrl === url ? (
                            <>
                              <Check className="h-3 w-3 text-primary" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy URL
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Saved scorecards</CardTitle>
            <Badge variant="outline">{drafts.length + completed.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {!hasScorecards ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center">
                <ClipboardCheck className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No scorecards yet. Open Matches &amp; Scoring to start one.
                </p>
                <Button asChild className="mt-4 h-11">
                  <Link to="/admin/matches">Start scorecard</Link>
                </Button>
              </div>
            ) : null}

            {drafts.map(({ fixture, draft }) => (
              <div
                key={`draft-${fixture.id}`}
                className="flex items-center gap-2 rounded-lg border border-border p-2 transition-colors hover:border-primary/40 hover:bg-accent/40"
              >
                <Link
                  to={`/admin/matches/${fixture.id}/score`}
                  className="flex min-w-0 flex-1 items-center gap-3 p-1"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning/10">
                    <FileText className="h-4 w-4 text-warning" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {fixture.teamA} vs {fixture.teamB}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Draft saved{" "}
                      {new Date(draft.updatedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <Badge variant="warning">Draft</Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete draft scorecard for ${fixture.teamA} vs ${fixture.teamB}`}
                  title="Delete scorecard"
                  onClick={() => handleDeleteDraft(fixture.id, `${fixture.teamA} vs ${fixture.teamB}`)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            {completed.map((match) => (
              <div
                key={`completed-${match.setup.fixtureId}`}
                className="flex items-center gap-2 rounded-lg border border-border p-2 transition-colors hover:border-primary/40 hover:bg-accent/40"
              >
                <Link
                  to={`/admin/matches/${match.setup.fixtureId}/score`}
                  className="flex min-w-0 flex-1 items-center gap-3 p-1"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success/10">
                    <ClipboardCheck className="h-4 w-4 text-success" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {match.result}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {new Date(match.completedAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      · {match.setup.oversLimit} overs
                    </div>
                  </div>
                  <Badge variant="success">Completed</Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete saved scorecard: ${match.result}`}
                  title="Delete scorecard"
                  onClick={() => handleDeleteCompleted(match.setup.fixtureId, match.result)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <ConfirmDeleteDialog
        open={Boolean(confirmDeleteScorecard)}
        title="Delete saved scorecard?"
        description={
          confirmDeleteScorecard
            ? `Remove the local scorecard for ${confirmDeleteScorecard.label} from this device?`
            : ""
        }
        onCancel={() => setConfirmDeleteScorecard(null)}
        onConfirm={performDeleteScorecard}
      />
    </div>
  )
}
