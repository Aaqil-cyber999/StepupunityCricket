import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { config } from "../config.js";
import {
  PHOTO_MESSAGES,
  PhotoValidationError,
  processPlayerPhoto,
  isManagedPhotoUrl,
} from "./playerPhoto.js";

describe("playerPhoto validation & processing", () => {
  it("rejects empty buffers", async () => {
    await expect(processPlayerPhoto(Buffer.alloc(0))).rejects.toThrow(
      new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid),
    );
  });

  it("rejects non-image buffers", async () => {
    const textBuffer = Buffer.from("hello world this is plain text, not an image");
    await expect(processPlayerPhoto(textBuffer)).rejects.toThrow(
      new PhotoValidationError("INVALID_IMAGE", PHOTO_MESSAGES.invalid),
    );
  });

  it("rejects unsupported formats such as GIF", async () => {
    // 1x1 GIF
    const gifBuffer = Buffer.from(
      "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      "base64",
    );
    await expect(processPlayerPhoto(gifBuffer)).rejects.toThrow(
      new PhotoValidationError("UNSUPPORTED_FORMAT", PHOTO_MESSAGES.format),
    );
  });

  it("rejects oversized buffers (> maxUploadBytes)", async () => {
    const hugeBuffer = Buffer.alloc(config.maxUploadBytes + 10);
    await expect(processPlayerPhoto(hugeBuffer)).rejects.toThrow(
      new PhotoValidationError("FILE_TOO_LARGE", PHOTO_MESSAGES.tooLarge),
    );
  });

  it("successfully processes, converts, and resizes a valid PNG", async () => {
    // Create a 2000x1500 test PNG image
    const rawPng = await sharp({
      create: {
        width: 2000,
        height: 1500,
        channels: 3,
        background: { r: 59, g: 130, b: 246 },
      },
    })
      .png()
      .toBuffer();

    const result = await processPlayerPhoto(rawPng);

    expect(result.contentType).toBe("image/webp");
    // Maximum dimension must not exceed 1024px while aspect ratio (4:3) is maintained
    expect(result.width).toBe(1024);
    expect(result.height).toBe(768);
    expect(result.data.length).toBeGreaterThan(0);
  });

  it("successfully processes a small JPEG without upscaling", async () => {
    const rawJpeg = await sharp({
      create: {
        width: 200,
        height: 200,
        channels: 3,
        background: { r: 34, g: 197, b: 94 },
      },
    })
      .jpeg()
      .toBuffer();

    const result = await processPlayerPhoto(rawJpeg);

    expect(result.contentType).toBe("image/webp");
    expect(result.width).toBe(200);
    expect(result.height).toBe(200);
  });

  it("identifies managed local photo URLs", () => {
    expect(isManagedPhotoUrl("/uploads/players/abc-123.webp")).toBe(true);
    expect(isManagedPhotoUrl("https://example.com/external.jpg")).toBe(false);
    expect(isManagedPhotoUrl("/static/avatar.png")).toBe(false);
  });
});
