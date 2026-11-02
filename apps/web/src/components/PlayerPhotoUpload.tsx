import { useEffect, useRef, useState, type ChangeEvent } from "react"
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  UserRound,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { initials } from "@/lib/playerPresentation"
import {
  PHOTO_SUCCESS_MESSAGES,
  PHOTO_UPLOAD_MESSAGES,
  PhotoUploadError,
  PhotoValidationError,
  preparePlayerPhoto,
  removePlayerPhoto,
  uploadPlayerPhoto,
  type PreparedPhoto,
} from "@/lib/photoUpload"

interface PlayerPhotoUploadProps {
  /** Current saved photo URL (or an already-uploaded registration photo). */
  value?: string
  /** Used for the default avatar when no photo is selected. */
  name?: string
  /** Public registrations use the anonymous upload endpoint. */
  scope?: "public" | "admin"
  onChange: (url: string | undefined) => void
  onBusyChange?: (busy: boolean) => void
  /** When provided, removing calls DELETE /admin/players/:id/photo. */
  playerId?: string
  disabled?: boolean
  className?: string
}

type Status = "idle" | "validating" | "uploading" | "success" | "error"

export function PlayerPhotoUpload({
  value,
  name,
  scope = "public",
  onChange,
  onBusyChange,
  playerId,
  disabled = false,
  className,
}: PlayerPhotoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const preparedRef = useRef<PreparedPhoto | null>(null)
  const previewRef = useRef<string | undefined>(undefined)

  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined)
  const [status, setStatus] = useState<Status>("idle")
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [removing, setRemoving] = useState(false)
  const previousValueRef = useRef(value)

  const busy = status === "validating" || status === "uploading" || removing
  const hasPhoto = Boolean(previewUrl || value)
  const displayUrl = previewUrl || value

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  useEffect(() => {
    setImageFailed(false)
  }, [displayUrl])

  // The parent may reset the form (value becomes empty) while this component
  // stays mounted, for example after an admin creates a player. Only clear the
  // local preview when a previously saved photo is actively removed/reset.
  useEffect(() => {
    const previous = previousValueRef.current
    previousValueRef.current = value
    if (!previous || value || busy) return
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
      previewRef.current = undefined
    }
    setPreviewUrl(undefined)
    setProgress(0)
  }, [value, busy])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  const revokePreview = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
      previewRef.current = undefined
    }
    setPreviewUrl(undefined)
  }

  const openPicker = () => {
    if (busy || disabled) return
    setError(null)
    setSuccess(null)
    setImageFailed(false)
    inputRef.current?.click()
  }

  const runUpload = async (prepared: PreparedPhoto, replacing: boolean) => {
    preparedRef.current = prepared
    setStatus("uploading")
    setProgress(0)
    setError(null)
    setSuccess(null)
    onBusyChange?.(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const uploaded = await uploadPlayerPhoto(prepared.file, {
        scope,
        signal: controller.signal,
        onProgress: setProgress,
      })
      onChange(uploaded.url)
      setStatus("success")
      setSuccess(
        replacing
          ? PHOTO_SUCCESS_MESSAGES.updated
          : PHOTO_SUCCESS_MESSAGES.uploaded,
      )
    } catch (caught) {
      if (caught instanceof PhotoUploadError && caught.kind === "aborted") {
        setStatus("idle")
        setProgress(0)
        return
      }
      // Keep the preview visible so the user can inspect their selected image and retry upload
      setStatus("error")
      setProgress(0)
      setError(
        caught instanceof PhotoUploadError || caught instanceof PhotoValidationError
          ? caught.message
          : PHOTO_UPLOAD_MESSAGES.failed,
      )
    } finally {
      abortRef.current = null
    }
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Allow choosing the same file again after validation/upload errors.
    event.target.value = ""
    if (!file) return

    const replacing = Boolean(value || previewUrl)
    setError(null)
    setSuccess(null)
    setImageFailed(false)
    setStatus("validating")
    setProgress(0)
    onBusyChange?.(true)

    try {
      const prepared = await preparePlayerPhoto(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = prepared.previewUrl
      setPreviewUrl(prepared.previewUrl)
      await runUpload(prepared, replacing)
    } catch (caught) {
      setStatus("error")
      preparedRef.current = null
      setError(
        caught instanceof PhotoValidationError
          ? caught.message
          : "This file is not a valid image. Please select another photo.",
      )
    }
  }

  const retry = () => {
    if (preparedRef.current) {
      void runUpload(preparedRef.current, Boolean(value))
    }
  }

  const cancel = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setStatus("idle")
    setProgress(0)
  }

  const remove = async () => {
    if (busy || disabled) return
    setError(null)
    setSuccess(null)

    if (scope === "admin" && playerId && value) {
      setRemoving(true)
      try {
        await removePlayerPhoto(playerId)
      } catch (caught) {
        setRemoving(false)
        setStatus("error")
        setError(
          caught instanceof Error
            ? caught.message
            : PHOTO_UPLOAD_MESSAGES.server,
        )
        return
      }
      setRemoving(false)
    }

    abortRef.current?.abort()
    abortRef.current = null
    preparedRef.current = null
    revokePreview()
    onChange(undefined)
    setStatus("success")
    setSuccess(PHOTO_SUCCESS_MESSAGES.removed)
    setProgress(0)
  }

  const avatarContent = displayUrl && !imageFailed ? (
    <img
      src={displayUrl}
      alt={name ? `${name}'s profile photo` : "Player profile photo"}
      className="h-full w-full object-cover"
      onError={() => setImageFailed(true)}
    />
  ) : name ? (
    <span aria-hidden="true">{initials(name)}</span>
  ) : (
    <UserRound className="h-9 w-9 opacity-80" aria-hidden="true" />
  )

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div
          onClick={!busy && !disabled && !hasPhoto ? openPicker : undefined}
          className={cn(
            "relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-2xl font-bold text-white shadow-sm ring-1 ring-border sm:h-28 sm:w-28",
            !busy && !disabled && !hasPhoto && "cursor-pointer transition-opacity hover:opacity-90",
            !displayUrl || imageFailed ? "bg-gradient-to-br from-primary/80 to-primary" : "bg-secondary",
          )}
          title={!hasPhoto ? "Click to add photo" : undefined}
        >
          {avatarContent}
          {busy ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              {status === "uploading" ? (
                <span className="text-[11px] font-semibold">{progress}%</span>
              ) : (
                <span className="text-[10px] font-medium">Checking…</span>
              )}
            </div>
          ) : null}
          {!busy && hasPhoto ? (
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled}
              className="absolute inset-0 flex items-center justify-center bg-black/0 text-transparent transition-colors hover:bg-black/45 hover:text-white focus-visible:bg-black/45 focus-visible:text-white focus-visible:outline-none"
              aria-label="Replace profile photo"
            >
              <Camera className="h-6 w-6" />
            </button>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={hasPhoto ? "outline" : "default"}
              onClick={openPicker}
              disabled={busy || disabled}
              className="gap-2"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : hasPhoto ? (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
              )}
              {hasPhoto ? "Replace Photo" : "Add Photo"}
            </Button>

            {status === "uploading" ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={cancel}
                className="gap-1 text-xs"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </Button>
            ) : null}

            {status === "error" && preparedRef.current ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={retry}
                disabled={busy || disabled}
                className="gap-1 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry upload
              </Button>
            ) : null}

            {hasPhoto ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={remove}
                disabled={busy || disabled}
                className="gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </Button>
            ) : null}
          </div>

          <p className="text-[11px] text-muted-foreground">
            JPG, JPEG, PNG or WEBP · up to 5 MB. Your photo is resized automatically.
          </p>

          {status === "uploading" ? (
            <div
              className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-label="Photo upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${Math.max(4, progress)}%` }}
              />
            </div>
          ) : null}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="sr-only"
        onChange={handleFile}
        disabled={busy || disabled}
        tabIndex={-1}
        aria-hidden="true"
      />

      <div aria-live="polite" className="space-y-2">
        {error ? (
          <p className="flex items-start gap-1.5 text-xs font-medium text-destructive">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
        {success ? (
          <p className="flex items-start gap-1.5 text-xs font-medium text-emerald-500">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
