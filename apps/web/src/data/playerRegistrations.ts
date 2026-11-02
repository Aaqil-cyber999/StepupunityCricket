// ---------------------------------------------------------------------------
// Player application client.
//
// Public visitors submit an application; admins review it and approving it
// creates the official Player record. The API (not localStorage) is the single
// source of truth for both the submission and the approval workflow.
// ---------------------------------------------------------------------------

import type { PlayingRole } from "@stepup/shared"
import { ApiError, apiFetch } from "@/lib/api"

export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface PlayerRegistration {
  id: string
  fullName: string
  displayName?: string | null
  contactNumber: string
  playingRole: PlayingRole
  photoUrl?: string | null
  bio?: string | null
  status: RegistrationStatus
  submittedAt: string
  reviewedAt?: string | null
  reviewedBy?: string | null
  reviewNotes?: string | null
  playerId?: string | null
  player?: { id: string; name: string } | null
}

interface ApplicationsResponse {
  items: PlayerRegistration[]
  total: number
}

function messageFor(error: unknown, fallback: string) {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message || fallback
  }
  return fallback
}

/** Returns registrations, newest first, optionally filtered by status. */
export async function getAllRegistrations(
  status?: RegistrationStatus,
): Promise<PlayerRegistration[]> {
  const suffix = status ? `?status=${status}` : ""
  const response = await apiFetch<ApplicationsResponse>(
    `/admin/player-applications${suffix}`,
  )
  return response.items ?? []
}

/** Returns only PENDING registrations for admin review. */
export async function getPendingRegistrations(): Promise<PlayerRegistration[]> {
  return getAllRegistrations("PENDING")
}

export interface SubmitRegistrationInput {
  fullName: string
  displayName?: string
  contactNumber: string
  playingRole: PlayingRole
  photoUrl?: string
  bio?: string
}

export interface SubmitRegistrationResult {
  ok: boolean
  error?: string
  registration?: PlayerRegistration
}

/** Public self-service player registration submission. */
export async function submitPlayerRegistration(
  input: SubmitRegistrationInput,
): Promise<SubmitRegistrationResult> {
  const fullName = input.fullName.trim()
  const contactNumber = input.contactNumber.trim()

  if (!fullName || fullName.length < 2) {
    return { ok: false, error: "Please enter your full name (minimum 2 characters)." }
  }
  if (!contactNumber || contactNumber.replace(/[^\d]/g, "").length < 7) {
    return { ok: false, error: "Please enter a valid contact number (at least 7 digits)." }
  }

  try {
    const response = await apiFetch<{
      ok: boolean
      application: PlayerRegistration
    }>("/player-applications", {
      method: "POST",
      body: {
        fullName,
        displayName: input.displayName?.trim() || undefined,
        contactNumber,
        playingRole: input.playingRole,
        photoUrl: input.photoUrl?.trim() || undefined,
        bio: input.bio?.trim() || undefined,
      },
    })
    return { ok: true, registration: response.application }
  } catch (error) {
    return {
      ok: false,
      error: messageFor(error, "Registration could not be completed."),
    }
  }
}

/**
 * Admin action: approve a pending registration. The API creates the official
 * Player row and returns the linked application.
 */
export async function approvePlayerRegistration(
  registrationId: string,
  notes?: string,
): Promise<{ ok: boolean; error?: string; registration?: PlayerRegistration }> {
  try {
    const response = await apiFetch<{
      ok: boolean
      application: PlayerRegistration
    }>(`/admin/player-applications/${registrationId}`, {
      method: "PATCH",
      body: { status: "APPROVED", reviewNotes: notes?.trim() || undefined },
    })
    return { ok: true, registration: response.application }
  } catch (error) {
    return {
      ok: false,
      error: messageFor(error, "Approval failed."),
    }
  }
}

/** Admin action: reject a pending registration. */
export async function rejectPlayerRegistration(
  registrationId: string,
  reason?: string,
): Promise<{ ok: boolean; error?: string; registration?: PlayerRegistration }> {
  try {
    const response = await apiFetch<{
      ok: boolean
      application: PlayerRegistration
    }>(`/admin/player-applications/${registrationId}`, {
      method: "PATCH",
      body: { status: "REJECTED", reviewNotes: reason?.trim() || undefined },
    })
    return { ok: true, registration: response.application }
  } catch (error) {
    return {
      ok: false,
      error: messageFor(error, "Rejection failed."),
    }
  }
}

/** Admin action: edit application details. */
export async function updatePlayerRegistration(
  registrationId: string,
  updates: Partial<
    Pick<
      PlayerRegistration,
      "fullName" | "displayName" | "contactNumber" | "playingRole" | "bio" | "photoUrl"
    >
  >,
): Promise<{ ok: boolean; error?: string; registration?: PlayerRegistration }> {
  try {
    const response = await apiFetch<{
      ok: boolean
      application: PlayerRegistration
    }>(`/admin/player-applications/${registrationId}`, {
      method: "PATCH",
      body: updates,
    })
    return { ok: true, registration: response.application }
  } catch (error) {
    return {
      ok: false,
      error: messageFor(error, "Could not save registration details."),
    }
  }
}

/** Admin action: delete an application record. */
export async function deletePlayerRegistration(
  registrationId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await apiFetch(`/admin/player-applications/${registrationId}`, {
      method: "DELETE",
    })
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: messageFor(error, "Could not delete the registration."),
    }
  }
}
