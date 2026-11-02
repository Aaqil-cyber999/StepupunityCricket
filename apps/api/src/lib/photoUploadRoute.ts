import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { config } from "../config.js";
import { fail } from "../routes/admin/shared.js";
import {
  PHOTO_MESSAGES,
  PhotoValidationError,
  processPlayerPhoto,
  storePhoto,
  type StoredPhoto,
} from "./playerPhoto.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1,
    fields: 8,
    parts: 12,
  },
});

/**
 * Accepts exactly one multipart field named "photo" and converts Multer's
 * generic errors into the same user-facing copy the client shows.
 */
export function playerPhotoMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  upload.single("photo")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return fail(res, 413, "FILE_TOO_LARGE", PHOTO_MESSAGES.tooLarge);
      }
      return fail(res, 400, "UPLOAD_REJECTED", PHOTO_MESSAGES.uploadFailed);
    }
    if (error) return next(error);
    return next();
  });
}

/** Validates, resizes, stores and returns a single processed player photo. */
export async function storeUploadedPlayerPhoto(
  file: Express.Multer.File,
): Promise<StoredPhoto> {
  const processed = await processPlayerPhoto(file.buffer);
  return storePhoto(processed);
}

/** Express handler used by both the public and admin upload-only endpoints. */
export async function handlePlayerPhotoUpload(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const file = req.file;
    if (!file) {
      return fail(
        res,
        400,
        "NO_FILE",
        "Choose a photo to upload.",
      );
    }

    const stored = await storeUploadedPlayerPhoto(file);
    return res.status(201).json(stored);
  } catch (error) {
    if (error instanceof PhotoValidationError) {
      const statusCode = error.code === "FILE_TOO_LARGE" ? 413 : 400;
      return fail(res, statusCode, error.code, error.message);
    }
    next(error);
  }
}
