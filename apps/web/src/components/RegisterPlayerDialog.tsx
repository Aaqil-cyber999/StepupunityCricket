import { useState, type FormEvent } from "react"
import {
  Clock,
  Loader2,
  Phone,
  Shield,
  User,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { PlayerPhotoUpload } from "@/components/PlayerPhotoUpload"
import { submitPlayerRegistration } from "@/data/playerRegistrations"

interface RegisterPlayerDialogProps {
  open: boolean
  onClose: () => void
}

export function RegisterPlayerDialog({ open, onClose }: RegisterPlayerDialogProps) {
  const [fullName, setFullName] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [contactNumber, setContactNumber] = useState("")
  const [playingRole, setPlayingRole] = useState<
    "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"
  >("BATTER")
  const [photoUrl, setPhotoUrl] = useState("")
  const [photoUploading, setPhotoUploading] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedName, setSubmittedName] = useState<string | null>(null)

  if (!open) return null

  const resetForm = () => {
    setFullName("")
    setDisplayName("")
    setContactNumber("")
    setPlayingRole("BATTER")
    setPhotoUrl("")
    setPhotoUploading(false)
    setError(null)
    setSubmittedName(null)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).")
      return
    }

    if (!contactNumber.trim() || contactNumber.trim().length < 7) {
      setError("Please enter a valid contact number (at least 7 digits).")
      return
    }

    if (photoUploading) {
      setError("Please wait for your photo to finish uploading.")
      return
    }

    setSubmitting(true)
    try {
      const result = await submitPlayerRegistration({
        fullName: fullName.trim(),
        displayName: displayName.trim() || undefined,
        contactNumber: contactNumber.trim(),
        playingRole,
        photoUrl: photoUrl.trim() || undefined,
      })

      if (!result.ok) {
        setError(result.error || "Registration could not be completed.")
        return
      }

      setSubmittedName(fullName.trim())
    } catch {
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl transition-all sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {submittedName ? (
          /* Confirmation State */
          <div className="py-4 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 ring-8 ring-amber-500/5">
              <Clock className="h-8 w-8 animate-pulse" />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-center gap-2">
                <Badge variant="warning" className="px-2.5 py-0.5 text-xs font-semibold">
                  Pending Approval
                </Badge>
              </div>
              <h2 id="dialog-title" className="text-2xl font-bold text-foreground">
                Registration Submitted!
              </h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-sm mx-auto">
                Thank you for registering, <strong>{submittedName}</strong>. Your
                application has been submitted to tournament administrators.
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-secondary/30 p-4 text-left text-xs space-y-2 text-muted-foreground">
              <div className="flex items-start gap-2">
                <Shield className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <span>
                  <strong>What happens next:</strong> Once an administrator approves
                  your application, your official cricket profile will be created
                  and added to the player register.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <UserCheck className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <span>
                  You only need to register <strong>once</strong>. Your permanent profile
                  and statistics will be preserved across all future tournaments.
                </span>
              </div>
            </div>

            <Button onClick={handleClose} className="w-full">
              Done
            </Button>
          </div>
        ) : (
          /* Form State */
          <div>
            <div className="mb-6 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <UserPlus className="h-4 w-4" />
                <span>Player Registration</span>
              </div>
              <h2 id="dialog-title" className="text-2xl font-bold text-foreground">
                Register as a Player
              </h2>
              <p className="text-xs text-muted-foreground">
                Create your permanent player record. Once approved, your profile is
                added to the official register and can be selected in any tournament.
              </p>
            </div>

            {error ? (
              <div className="mb-4 rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive font-medium">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="text-xs font-medium text-foreground">
                  Full Name <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reg-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tariq Mahmood"
                    maxLength={100}
                    className="pl-9 h-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-display" className="text-xs font-medium text-foreground">
                  Display Name <span className="text-muted-foreground">(optional)</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reg-display"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. T. Mahmood"
                    maxLength={50}
                    className="pl-9 h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-contact" className="text-xs font-medium text-foreground">
                  Contact Number <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reg-contact"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    maxLength={20}
                    className="pl-9 h-10"
                    required
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Used for verification and tournament alerts. Never shown publicly.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-role" className="text-xs font-medium text-foreground">
                  Preferred Playing Position <span className="text-destructive">*</span>
                </label>
                <select
                  id="reg-role"
                  value={playingRole}
                  onChange={(e) =>
                    setPlayingRole(
                      e.target.value as "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER",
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

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Profile Photo <span className="text-muted-foreground">(optional)</span>
                </label>
                <PlayerPhotoUpload
                  value={photoUrl || undefined}
                  name={fullName}
                  scope="public"
                  onChange={(url) => setPhotoUrl(url ?? "")}
                  onBusyChange={setPhotoUploading}
                />
              </div>

              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
                Registrations require admin approval before becoming active official profiles.
              </p>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  disabled={submitting || photoUploading}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || photoUploading} className="flex-1">
                  {submitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="mr-2 h-4 w-4" />
                  )}
                  Submit Registration
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
