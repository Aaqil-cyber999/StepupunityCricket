import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  handlePlayerPhotoUpload,
  playerPhotoMiddleware,
} from "../lib/photoUploadRoute.js";

/**
 * Public registration photos.
 *
 * A self-service registration does not have a player id yet, so the applicant
 * uploads their photo before submitting the form. The API stores only the
 * processed image and returns its URL; the registration record carries that URL
 * until an admin approves it.
 */
export const publicUploadsRouter = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMITED",
    message: "Too many photo uploads. Please wait and try again.",
  },
});

publicUploadsRouter.post(
  "/player-photo",
  uploadLimiter,
  playerPhotoMiddleware,
  handlePlayerPhotoUpload,
);
