import { Router } from "express";
import {
  handlePlayerPhotoUpload,
  playerPhotoMiddleware,
} from "../../lib/photoUploadRoute.js";

/**
 * Admin photo uploads. Mounted under the admin router, so requireAdmin and the
 * CSRF double-submit check have already run before the file is touched.
 *
 * Used by the "Add Official Player" form: the image is uploaded first and the
 * returned URL is attached when the player record is created, which means a
 * failed upload can never create a duplicate player.
 */
export const adminUploadsRouter = Router();

adminUploadsRouter.post(
  "/player-photo",
  playerPhotoMiddleware,
  handlePlayerPhotoUpload,
);
