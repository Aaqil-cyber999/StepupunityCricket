import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "../config.js";

/**
 * Player photo pipeline.
 *
 * Files are validated by *content* (sharp sniffs the real format), resized and
 * re-encoded to WebP before they are written anywhere. Only the resulting URL
 * is stored in the database - never the binary itself.
 */

export const PHOTO_MESSAGES = {
  format: "Invalid file format. Please upload JPG, JPEG, PNG, or WEBP.",
  tooLarge: "Image exceeds the 1 MB limit. Please reduce the image size and try again.",
  invalid: "This file is not a valid image. Please select another photo.",
  dimensions: "Image dimensions are too large. Please select a smaller image.",
  uploadFailed: "Photo upload failed. Please try again.",
  server: "Unable to upload your photo right now. Please try again later.",
} as const;

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const MAX_DIMENSION = 6_000;
const MAX_INPUT_PIXELS = 40_000_000;
const OUTPUT_MAX_DIMENSION = 1_024;
const OUTPUT_QUALITY = 82;

export class PhotoValidationError extends Error {
  readonly code:
    | "UNSUPPORTED_FORMAT"
    | "INVALID_IMAGE"
    | "DIMENSIONS_TOO_LARGE"
    | "FILE_TOO_LARGE";

  constructor(
    code:
      | "UNSUPPORTED_FORMAT"
      | "INVALID_IMAGE"
      | "DIMENSIONS_TOO_LARGE"
      | "FILE_TOO_LARGE",
    message: string,
  ) {
    super(message);
    this.name = "PhotoValidationError";
    this.code = code;
  }
}

export interface ProcessedPhoto {
  data: Buffer;
  width: number;
  height: number;
  bytes: number;
  contentType: "image/webp";
}

export interface StoredPhoto {
  url: string;
  key: string;
  width: number;
  height: number;
  bytes: number;
  storage: "supabase" | "local";
}

function isPixelLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("pixel limit") ||
    message.includes("image exceeds") ||
    message.includes("too large")
  );
}

/** Validates the raw upload and returns a normalised WebP image. */
export async function processPlayerPhoto(input: Buffer): Promise<ProcessedPhoto> {
  if (!input || input.length === 0) {
    throw new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid);
  }
  if (input.length > config.maxUploadBytes) {
    throw new PhotoValidationError("FILE_TOO_LARGE", PHOTO_MESSAGES.tooLarge);
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(input, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error",
    }).metadata();
  } catch (error) {
    if (isPixelLimitError(error)) {
      throw new PhotoValidationError("DIMENSIONS_TOO_LARGE", PHOTO_MESSAGES.dimensions);
    }
    throw new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid);
  }

  const format = metadata.format?.toLowerCase();
  if (!format) {
    throw new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid);
  }
  // Validate the real content, not the browser-supplied extension/MIME type.
  if (!ALLOWED_FORMATS.has(format)) {
    throw new PhotoValidationError("UNSUPPORTED_FORMAT", PHOTO_MESSAGES.format);
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (!width || !height || (metadata.pages ?? 1) > 1) {
    throw new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid);
  }
  if (
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width * height > 36_000_000
  ) {
    throw new PhotoValidationError("DIMENSIONS_TOO_LARGE", PHOTO_MESSAGES.dimensions);
  }

  try {
    const { data, info } = await sharp(input, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error",
      animated: false,
    })
      .rotate() // respect EXIF orientation before stripping metadata
      .resize({
        width: OUTPUT_MAX_DIMENSION,
        height: OUTPUT_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: OUTPUT_QUALITY, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    return {
      data,
      width: info.width,
      height: info.height,
      bytes: data.length,
      contentType: "image/webp",
    };
  } catch (error) {
    if (isPixelLimitError(error)) {
      throw new PhotoValidationError("DIMENSIONS_TOO_LARGE", PHOTO_MESSAGES.dimensions);
    }
    throw new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid);
  }
}

function supabaseObjectUrl(key: string): string {
  return `${config.supabase.url}/storage/v1/object/public/${config.supabase.bucket}/${key}`;
}

async function saveToSupabase(
  key: string,
  photo: ProcessedPhoto,
): Promise<StoredPhoto> {
  const response = await fetch(
    `${config.supabase.url}/storage/v1/object/${config.supabase.bucket}/${key}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
        apikey: config.supabase.serviceRoleKey,
        "Content-Type": photo.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "x-upsert": "false",
      },
      body: new Uint8Array(photo.data),
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Supabase Storage upload failed (${response.status}): ${detail.slice(0, 300)}`,
    );
  }

  return {
    url: supabaseObjectUrl(key),
    key,
    width: photo.width,
    height: photo.height,
    bytes: photo.bytes,
    storage: "supabase",
  };
}

async function saveToLocalDisk(
  key: string,
  photo: ProcessedPhoto,
): Promise<StoredPhoto> {
  const destination = path.join(config.uploadDir, key);
  const directory = path.dirname(destination);
  await mkdir(directory, { recursive: true });
  await writeFile(destination, photo.data, { flag: "wx" });

  return {
    url: `/uploads/${key.split(path.sep).join("/")}`,
    key,
    width: photo.width,
    height: photo.height,
    bytes: photo.bytes,
    storage: "local",
  };
}

/**
 * Persists a processed photo. Supabase Storage is used when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are configured; otherwise files stay in UPLOAD_DIR
 * so local development works without cloud credentials.
 */
export async function storePhoto(photo: ProcessedPhoto): Promise<StoredPhoto> {
  const key = `players/${randomUUID()}.webp`;
  if (config.supabase.configured) {
    return saveToSupabase(key, photo);
  }
  return saveToLocalDisk(key, photo);
}

function localKeyFromUrl(url: string): string | null {
  if (!url.startsWith("/uploads/")) return null;
  const key = decodeURIComponent(url.slice("/uploads/".length).split("?")[0]);
  if (!key || key.includes("\0")) return null;
  return key;
}

function supabaseKeyFromUrl(url: string): string | null {
  if (!config.supabase.configured) return null;
  const prefix = `${config.supabase.url}/storage/v1/object/public/${config.supabase.bucket}/`;
  if (!url.startsWith(prefix)) return null;
  const key = decodeURIComponent(url.slice(prefix.length).split("?")[0]);
  return key || null;
}

/** Best-effort cleanup of a previously stored photo. */
export async function deleteStoredPhoto(url: string | null | undefined): Promise<void> {
  if (!url) return;

  const supabaseKey = supabaseKeyFromUrl(url);
  if (supabaseKey) {
    await fetch(
      `${config.supabase.url}/storage/v1/object/${config.supabase.bucket}/${supabaseKey}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
          apikey: config.supabase.serviceRoleKey,
        },
      },
    ).catch(() => undefined);
    return;
  }

  const key = localKeyFromUrl(url);
  if (!key) return;

  const root = path.resolve(config.uploadDir);
  const target = path.resolve(root, key);
  // Never allow a crafted URL to delete outside the upload directory.
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) return;

  await unlink(target).catch(() => undefined);
}

/** True when a client-supplied URL points at storage this API owns. */
export function isManagedPhotoUrl(url: string): boolean {
  return Boolean(localKeyFromUrl(url) || supabaseKeyFromUrl(url));
}
