import { Hono } from "hono";
import { handlePlayerPhotoUpload } from "../lib/photoUpload.ts";

export const publicUploadsRouter = new Hono();

publicUploadsRouter.post("/player-photo", handlePlayerPhotoUpload);
