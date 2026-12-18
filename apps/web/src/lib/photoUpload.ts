import { apiFetch, apiUrl, getAuthToken, getCsrfToken } from "@/lib/api"

// ---------------------------------------------------------------------------
// Player photo validation + upload (browser side).
//
// The same rules run again on the API: allowed formats are sniffed from the
// actual bytes, the 5 MB limit is enforced by Multer/sharp, and the server
// resizes to 1024px WebP regardless of what the browser sends.
// ---------------------------------------------------------------------------

export const PHOTO_MAX_BYTES = 1 * 1024 * 1024
export const PHOTO_MAX_DIMENSION = 6_000
export const PHOTO_MAX_PIXELS = 36_000_000
export const PHOTO_OUTPUT_DIMENSION = 1_024

export const PHOTO_VALIDATION_MESSAGES = {
  format: "Invalid file format. Please upload JPG, JPEG, PNG, or WEBP.",
  tooLarge: "Image exceeds the 1 MB limit. Please reduce the image size and try again.",
  invalid: "This file is not a valid image. Please select another photo.",
  dimensions: "Image dimensions are too large. Please select a smaller image.",
} as const

export const PHOTO_UPLOAD_MESSAGES = {
  failed: "Photo upload failed. Please try again.",
  network: "Connection lost. Check your internet connection and try again.",
  server: "Unable to upload your photo right now. Please try again later.",
  timeout: "Upload timed out. Please try again.",
} as const

export const PHOTO_SUCCESS_MESSAGES = {
  uploaded: "Profile photo uploaded successfully!",
  updated: "Profile photo updated successfully!",
  removed: "Profile photo removed successfully!",
} as const

export type PhotoValidationCode = keyof typeof PHOTO_VALIDATION_MESSAGES
export type PhotoUploadFailure = "network" | "server" | "timeout" | "failed" | "validation" | "aborted"

export class PhotoValidationError extends Error {
  readonly code: PhotoValidationCode

  constructor(code: PhotoValidationCode) {
    super(PHOTO_VALIDATION_MESSAGES[code])
    this.name = "PhotoValidationError"
    this.code = code
  }
}

export class PhotoUploadError extends Error {
  readonly kind: PhotoUploadFailure

  constructor(kind: PhotoUploadFailure, message: string) {
    super(message)
    this.name = "PhotoUploadError"
    this.kind = kind
  }
}

export interface PreparedPhoto {
  /** The file that should be uploaded (already compressed when needed). */
  file: File
  /** Object URL for the preview. Revoke it when the preview is replaced. */
  previewUrl: string
  width: number
  height: number
  originalBytes: number
  bytes: number
  resized: boolean
}

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"])
const ALLOWED_EXTENSION = /\.(jpe?g|png|webp)$/i
const KNOWN_VALIDATION_MESSAGES = new Set<string>(
  Object.values(PHOTO_VALIDATION_MESSAGES),
)

function checkFormat(file: File) {
  const type = (file.type || "").toLowerCase()
  // Prefer the MIME type, but fall back to the extension when a phone/browser
  // reports an empty type. The bytes are checked again on the server.
  if (type) {
    if (!ALLOWED_TYPES.has(type)) throw new PhotoValidationError("format")
    return
  }
  if (!ALLOWED_EXTENSION.test(file.name)) throw new PhotoValidationError("format")
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("decode failed"))
    image.src = src
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

async function compress(
  image: HTMLImageElement,
  file: File,
): Promise<{ file: File; previewUrl: string; width: number; height: number; resized: boolean }> {
  const width = image.naturalWidth
  const height = image.naturalHeight
  const largestSide = Math.max(width, height)
  const needsResize = largestSide > PHOTO_OUTPUT_DIMENSION || file.size > 1 * 1024 * 1024

  if (!needsResize) {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      width,
      height,
      resized: false,
    }
  }

  const scale = Math.min(PHOTO_OUTPUT_DIMENSION / width, PHOTO_OUTPUT_DIMENSION / height, 1)
  const targetWidth = Math.max(1, Math.round(width * scale))
  const targetHeight = Math.max(1, Math.round(height * scale))

  const canvas = document.createElement("canvas")
  canvas.width = targetWidth
  canvas.height = targetHeight
  const context = canvas.getContext("2d")
  if (!context) throw new PhotoValidationError("invalid")

  // JPEG has no alpha channel; fill white so transparent PNGs do not go black.
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, targetWidth, targetHeight)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.drawImage(image, 0, 0, targetWidth, targetHeight)

  let blob = await canvasToBlob(canvas, "image/webp", 0.85)
  let extension = "webp"
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", 0.85)
    extension = "jpg"
  }
  if (!blob) throw new PhotoValidationError("invalid")

  const baseName = file.name.replace(/\.[^.]+$/, "") || "player-photo"
  const compressed = new File([blob], `${baseName}.${extension}`, {
    type: blob.type || (extension === "webp" ? "image/webp" : "image/jpeg"),
    lastModified: Date.now(),
  })

  return {
    file: compressed,
    previewUrl: URL.createObjectURL(compressed),
    width: targetWidth,
    height: targetHeight,
    resized: true,
  }
}

/**
 * Validates the selection by decoding it. Rejects unsupported formats, files
 * over 5 MB, corrupt images, and oversized dimensions before any network call.
 */
export async function preparePlayerPhoto(file: File): Promise<PreparedPhoto> {
  checkFormat(file)

  if (file.size > PHOTO_MAX_BYTES) {
    throw new PhotoValidationError("tooLarge")
  }
  if (file.size === 0) {
    throw new PhotoValidationError("invalid")
  }

  const objectUrl = URL.createObjectURL(file)
  let image: HTMLImageElement
  try {
    image = await loadImage(objectUrl)
  } catch {
    URL.revokeObjectURL(objectUrl)
    throw new PhotoValidationError("invalid")
  }

  const width = image.naturalWidth
  const height = image.naturalHeight
  if (!width || !height) {
    URL.revokeObjectURL(objectUrl)
    throw new PhotoValidationError("invalid")
  }
  if (
    width > PHOTO_MAX_DIMENSION ||
    height > PHOTO_MAX_DIMENSION ||
    width * height > PHOTO_MAX_PIXELS
  ) {
    URL.revokeObjectURL(objectUrl)
    throw new PhotoValidationError("dimensions")
  }

  try {
    const prepared = await compress(image, file)
    if (prepared.previewUrl !== objectUrl) URL.revokeObjectURL(objectUrl)
    return {
      ...prepared,
      originalBytes: file.size,
      bytes: prepared.file.size,
    }
  } catch (error) {
    URL.revokeObjectURL(objectUrl)
    if (error instanceof PhotoValidationError) throw error
    throw new PhotoValidationError("invalid")
  }
}

export interface UploadPhotoOptions {
  scope: "public" | "admin"
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export interface UploadedPhoto {
  url: string
  width?: number
  height?: number
}

interface UploadResponse {
  url?: string
  photoUrl?: string
  message?: string
  error?: string
  width?: number
  height?: number
}

/** Uploads one prepared image. Uses XHR so upload progress is available. */
export function uploadPlayerPhoto(
  file: File,
  { scope, onProgress, signal }: UploadPhotoOptions,
): Promise<UploadedPhoto> {
  return new Promise((resolve, reject) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      reject(new PhotoUploadError("network", PHOTO_UPLOAD_MESSAGES.network))
      return
    }

    const xhr = new XMLHttpRequest()
    const path = scope === "admin" ? "/admin/uploads/player-photo" : "/uploads/player-photo"
    xhr.open("POST", apiUrl(path))
    xhr.withCredentials = true
    xhr.timeout = 60_000
    xhr.responseType = "text"

    if (scope === "admin") {
      const bearer = getAuthToken()
      if (bearer) xhr.setRequestHeader("Authorization", `Bearer ${bearer}`)
      const token = getCsrfToken()
      if (token) xhr.setRequestHeader("X-CSRF-Token", token)
    }

    const abort = () => xhr.abort()
    if (signal) {
      if (signal.aborted) {
        reject(new PhotoUploadError("aborted", "Upload cancelled."))
        return
      }
      signal.addEventListener("abort", abort, { once: true })
    }

    const cleanup = () => signal?.removeEventListener("abort", abort)

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) return
      onProgress(Math.round((event.loaded / event.total) * 100))
    }

    xhr.onload = () => {
      cleanup()
      let payload: UploadResponse | null = null
      try {
        payload = xhr.responseText ? (JSON.parse(xhr.responseText) as UploadResponse) : null
      } catch {
        payload = null
      }

      const uploadedUrl = payload?.url ?? payload?.photoUrl
      if (xhr.status >= 200 && xhr.status < 300 && uploadedUrl) {
        onProgress?.(100)
        resolve({ url: uploadedUrl, width: payload?.width, height: payload?.height })
        return
      }

      if (xhr.status === 0) {
        reject(new PhotoUploadError("network", PHOTO_UPLOAD_MESSAGES.network))
        return
      }
      if (xhr.status >= 500) {
        reject(new PhotoUploadError("server", PHOTO_UPLOAD_MESSAGES.server))
        return
      }

      const message = payload?.message?.trim()
      if (xhr.status >= 400 && xhr.status < 500) {
        if (message && KNOWN_VALIDATION_MESSAGES.has(message)) {
          reject(new PhotoUploadError("validation", message))
          return
        }
        if (xhr.status === 429) {
          reject(
            new PhotoUploadError(
              "failed",
              message || PHOTO_UPLOAD_MESSAGES.failed,
            ),
          )
          return
        }
      }

      reject(new PhotoUploadError("failed", message || PHOTO_UPLOAD_MESSAGES.failed))
    }

    xhr.onerror = () => {
      cleanup()
      reject(new PhotoUploadError("network", PHOTO_UPLOAD_MESSAGES.network))
    }
    xhr.ontimeout = () => {
      cleanup()
      reject(new PhotoUploadError("timeout", PHOTO_UPLOAD_MESSAGES.timeout))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new PhotoUploadError("aborted", "Upload cancelled."))
    }

    const body = new FormData()
    body.append("photo", file)
    xhr.send(body)
  })
}

/** Deletes the current photo from an existing player record (admin only). */
export async function removePlayerPhoto(playerId: string): Promise<void> {
  await apiFetch(`/admin/players/${playerId}/photo`, { method: "DELETE" })
}
