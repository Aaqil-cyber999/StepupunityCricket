import type { Context } from "hono";
import { createClient } from "@supabase/supabase-js";
import { config } from "./config.ts";

function detectImageExtension(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

let bucketReady = false;

export async function storePlayerPhotoFromContext(
  c: Context,
): Promise<{ url: string } | Response> {
  if (!config.supabase.configured) {
    return c.json(
      {
        error: "STORAGE_NOT_CONFIGURED",
        message: "Supabase Storage is not configured on the Edge Function.",
      },
      503,
    );
  }

  const form = await c.req.formData().catch(() => null);
  if (!form) {
    return c.json(
      { error: "INVALID_UPLOAD", message: "Expected multipart form data." },
      400,
    );
  }

  const file = form.get("photo");
  if (!(file instanceof File)) {
    return c.json(
      { error: "NO_FILE", message: "Choose a photo to upload." },
      400,
    );
  }

  if (file.size === 0) {
    return c.json(
      { error: "EMPTY_FILE", message: "The uploaded file is empty." },
      400,
    );
  }

  if (file.size > config.maxUploadBytes) {
    return c.json(
      {
        error: "FILE_TOO_LARGE",
        message: "Image exceeds the 1 MB limit. Please reduce the image size and try again.",
      },
      413,
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImageExtension(bytes);
  if (!detected) {
    return c.json(
      {
        error: "INVALID_IMAGE",
        message: "Upload a valid JPEG, PNG, or WebP image.",
      },
      400,
    );
  }

  const supabase = createClient(
    config.supabase.url,
    config.supabase.serviceRoleKey,
    { auth: { persistSession: false } },
  );

  if (!bucketReady) {
    await supabase.storage
      .createBucket(config.supabase.bucket, { public: true })
      .catch(() => {});
    bucketReady = true;
  }

  const key = `players/${crypto.randomUUID()}.${detected.ext}`;
  const { error } = await supabase.storage
    .from(config.supabase.bucket)
    .upload(key, bytes, {
      contentType: detected.mime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    return c.json(
      { error: "UPLOAD_FAILED", message: "Could not store the uploaded photo." },
      500,
    );
  }

  const { data } = supabase.storage
    .from(config.supabase.bucket)
    .getPublicUrl(key);

  return { url: data.publicUrl };
}

export async function handlePlayerPhotoUpload(c: Context) {
  const result = await storePlayerPhotoFromContext(c);
  if (result instanceof Response) return result;
  return c.json({ ok: true, url: result.url, photoUrl: result.url }, 201);
}

export async function deleteStoredPhoto(url: string): Promise<void> {
  if (!config.supabase.configured) return;
  const marker = `/storage/v1/object/public/${config.supabase.bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const key = url.slice(idx + marker.length);
  if (!key) return;
  const supabase = createClient(
    config.supabase.url,
    config.supabase.serviceRoleKey,
    { auth: { persistSession: false } },
  );
  await supabase.storage.from(config.supabase.bucket).remove([key]).catch(() => {});
}
