import { Hono } from "hono";
import { handlePlayerPhotoUpload } from "../../lib/photoUpload.ts";

export const adminUploadsRouter = new Hono();

adminUploadsRouter.post("/player-photo", handlePlayerPhotoUpload);
