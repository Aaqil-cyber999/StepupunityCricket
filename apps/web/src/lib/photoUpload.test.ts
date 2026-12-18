import { describe, it, expect } from "vitest";
import {
  PHOTO_MAX_BYTES,
  PHOTO_VALIDATION_MESSAGES,
  PHOTO_UPLOAD_MESSAGES,
  PHOTO_SUCCESS_MESSAGES,
  PhotoValidationError,
  PhotoUploadError,
} from "./photoUpload";

describe("photoUpload configuration & error types", () => {
  it("enforces a maximum file size limit of 1 MB", () => {
    expect(PHOTO_MAX_BYTES).toBe(1 * 1024 * 1024);
  });

  it("contains all required validation error messages matching specifications", () => {
    expect(PHOTO_VALIDATION_MESSAGES.format).toBe(
      "Invalid file format. Please upload JPG, JPEG, PNG, or WEBP.",
    );
    expect(PHOTO_VALIDATION_MESSAGES.tooLarge).toBe(
      "Image exceeds the 1 MB limit. Please reduce the image size and try again.",
    );
    expect(PHOTO_VALIDATION_MESSAGES.invalid).toBe(
      "This file is not a valid image. Please select another photo.",
    );
    expect(PHOTO_VALIDATION_MESSAGES.dimensions).toBe(
      "Image dimensions are too large. Please select a smaller image.",
    );
  });

  it("contains all required upload error messages matching specifications", () => {
    expect(PHOTO_UPLOAD_MESSAGES.failed).toBe(
      "Photo upload failed. Please try again.",
    );
    expect(PHOTO_UPLOAD_MESSAGES.network).toBe(
      "Connection lost. Check your internet connection and try again.",
    );
    expect(PHOTO_UPLOAD_MESSAGES.server).toBe(
      "Unable to upload your photo right now. Please try again later.",
    );
    expect(PHOTO_UPLOAD_MESSAGES.timeout).toBe(
      "Upload timed out. Please try again.",
    );
  });

  it("contains all required success messages matching specifications", () => {
    expect(PHOTO_SUCCESS_MESSAGES.uploaded).toBe(
      "Profile photo uploaded successfully!",
    );
    expect(PHOTO_SUCCESS_MESSAGES.updated).toBe(
      "Profile photo updated successfully!",
    );
    expect(PHOTO_SUCCESS_MESSAGES.removed).toBe(
      "Profile photo removed successfully!",
    );
  });

  it("PhotoValidationError sets message correctly from code", () => {
    const errFormat = new PhotoValidationError("format");
    expect(errFormat.message).toBe(
      "Invalid file format. Please upload JPG, JPEG, PNG, or WEBP.",
    );
    expect(errFormat.code).toBe("format");

    const errTooLarge = new PhotoValidationError("tooLarge");
    expect(errTooLarge.message).toBe(
      "Image exceeds the 1 MB limit. Please reduce the image size and try again.",
    );
    expect(errTooLarge.code).toBe("tooLarge");
  });

  it("PhotoUploadError sets kind and custom message correctly", () => {
    const err = new PhotoUploadError("network", PHOTO_UPLOAD_MESSAGES.network);
    expect(err.kind).toBe("network");
    expect(err.message).toBe(
      "Connection lost. Check your internet connection and try again.",
    );
  });
});
