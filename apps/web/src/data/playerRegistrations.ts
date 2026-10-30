// ---------------------------------------------------------------------------
// Player Registration & Permanent Management System
// Handles public self-service registration, admin approvals, unique Player ID
// generation (STU001, STU002...), and integration with official player records.
// ---------------------------------------------------------------------------

import {
  players as initialPlayers,
  type PlayerRecord,
  type RecentPerformance,
  type TournamentPerformance,
} from "./players"

export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface PlayerRegistration {
  id: string
  fullName: string
  displayName?: string
  contactNumber: string
  playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"
  photoUrl?: string
  bio?: string
  status: RegistrationStatus
  submittedAt: string
  reviewedAt?: string
  reviewedBy?: string
  reviewNotes?: string
  assignedPlayerId?: string // e.g. "STU011"
}

const REGISTRATIONS_STORAGE_KEY = "stepup_player_registrations"
const APPROVED_PLAYERS_STORAGE_KEY = "stepup_permanent_players"

// Initial pending demo submissions so admins have real items to review right away
const initialRegistrations: PlayerRegistration[] = [
  {
    id: "reg-101",
    fullName: "Tariq Mahmood",
    contactNumber: "+91 98765 43210",
    playingRole: "BATTER",
    photoUrl: "",
    bio: "Top-order aggressive right-handed batsman with 4 years of club experience.",
    status: "PENDING",
    submittedAt: new Date(Date.now() - 3600000 * 4).toISOString(), // 4 hours ago
  },
  {
    id: "reg-102",
    fullName: "Zubair Ahmed",
    contactNumber: "+91 98111 22334",
    playingRole: "BOWLER",
    photoUrl: "",
    bio: "Right-arm express fast bowler. Can bowl 135+ kph and hit the deck hard.",
    status: "PENDING",
    submittedAt: new Date(Date.now() - 3600000 * 26).toISOString(), // 1 day ago
  },
  {
    id: "reg-103",
    fullName: "Farhan Siddiqui",
    contactNumber: "+91 97222 33445",
    playingRole: "ALL_ROUNDER",
    photoUrl: "",
    bio: "Middle-order batsman and off-spin bowler. Experienced in local T20 leagues.",
    status: "PENDING",
    submittedAt: new Date(Date.now() - 3600000 * 48).toISOString(), // 2 days ago
  },
]

function readRegistrationsFromStorage(): PlayerRegistration[] {
  if (typeof window === "undefined") return initialRegistrations
  try {
    const raw = window.localStorage.getItem(REGISTRATIONS_STORAGE_KEY)
    if (!raw) {
      window.localStorage.setItem(
        REGISTRATIONS_STORAGE_KEY,
        JSON.stringify(initialRegistrations),
      )
      return initialRegistrations
    }
    return JSON.parse(raw) as PlayerRegistration[]
  } catch {
    return initialRegistrations
  }
}

function writeRegistrationsToStorage(items: PlayerRegistration[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(items))
    window.dispatchEvent(new Event("player_registrations_updated"))
  } catch (e) {
    console.error("Failed to save registrations", e)
  }
}

function readExtraPlayersFromStorage(): PlayerRecord[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(APPROVED_PLAYERS_STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as PlayerRecord[]
  } catch {
    return []
  }
}

function writeExtraPlayersToStorage(items: PlayerRecord[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(APPROVED_PLAYERS_STORAGE_KEY, JSON.stringify(items))
    window.dispatchEvent(new Event("permanent_players_updated"))
  } catch (e) {
    console.error("Failed to save approved players", e)
  }
}

/** Returns all registrations (Pending, Approved, Rejected). */
export function getAllRegistrations(): PlayerRegistration[] {
  return readRegistrationsFromStorage()
}

/** Returns only Pending registrations for admin review. */
export function getPendingRegistrations(): PlayerRegistration[] {
  return getAllRegistrations().filter((r) => r.status === "PENDING")
}

/**
 * Normalizes contact numbers to compare duplicates (removes spaces, hyphens, parentheses).
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-\(\)\.]/g, "")
}

/**
 * Generates the next sequential Player ID (e.g. STU001, STU002, STU011...).
 */
export function generateNextPlayerId(): string {
  const allCurrentPlayers = getAllOfficialPlayers()
  const allRegistrations = getAllRegistrations()

  let maxNum = 0

  // Scan players
  for (const player of allCurrentPlayers) {
    if (player.playerId && player.playerId.startsWith("STU")) {
      const num = parseInt(player.playerId.replace("STU", ""), 10)
      if (!Number.isNaN(num) && num > maxNum) {
        maxNum = num
      }
    }
  }

  // Scan registrations with assigned IDs
  for (const reg of allRegistrations) {
    if (reg.assignedPlayerId && reg.assignedPlayerId.startsWith("STU")) {
      const num = parseInt(reg.assignedPlayerId.replace("STU", ""), 10)
      if (!Number.isNaN(num) && num > maxNum) {
        maxNum = num
      }
    }
  }

  const nextNum = maxNum + 1
  return `STU${String(nextNum).padStart(3, "0")}`
}

export interface SubmitRegistrationInput {
  fullName: string
  displayName?: string
  contactNumber: string
  playingRole: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER"
  photoUrl?: string
  // bio?: string // removed per request
}

export interface SubmitRegistrationResult {
  ok: boolean
  error?: string
  registration?: PlayerRegistration
}

/**
 * Public self-service player registration submission.
 * Validates fields and ensures no duplicate contact number exists.
 */
export function submitPlayerRegistration(
  input: SubmitRegistrationInput,
): SubmitRegistrationResult {
  const fullName = input.fullName.trim()
  const rawContact = input.contactNumber.trim()
  const normalized = normalizePhone(rawContact)

  if (!fullName || fullName.length < 2) {
    return { ok: false, error: "Please enter your full name (minimum 2 characters)." }
  }
  if (!normalized || normalized.length < 7) {
    return { ok: false, error: "Please enter a valid contact number (at least 7 digits)." }
  }

  const registrations = getAllRegistrations()
  const officialPlayers = getAllOfficialPlayers()

  // Check duplicate in official players
  const duplicatePlayer = officialPlayers.find(
    (p) => p.contactNumber && normalizePhone(p.contactNumber) === normalized,
  )
  if (duplicatePlayer) {
    return {
      ok: false,
      error: `A player with this contact number is already registered under Player ID ${duplicatePlayer.playerId}.`,
    }
  }

  // Check duplicate in pending registrations
  const duplicatePending = registrations.find(
    (r) => r.status === "PENDING" && normalizePhone(r.contactNumber) === normalized,
  )
  if (duplicatePending) {
    return {
      ok: false,
      error:
        "A player registration with this contact number is already submitted and pending admin approval.",
    }
  }

  const newReg: PlayerRegistration = {
    id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fullName,
    displayName: input.displayName?.trim() || undefined,
    contactNumber: rawContact,
    playingRole: input.playingRole,
    photoUrl: input.photoUrl?.trim() || undefined,
    status: "PENDING",
    submittedAt: new Date().toISOString(),
  }

  const updated = [newReg, ...registrations]
  writeRegistrationsToStorage(updated)

  return { ok: true, registration: newReg }
}

/**
 * Admin action: Approve a pending player registration.
 * Generates unique Player ID (e.g. STU011) and permanently adds player to directory.
 */
export function approvePlayerRegistration(
  registrationId: string,
  reviewerName = "Admin",
  notes?: string,
): { ok: boolean; error?: string; player?: PlayerRecord } {
  const registrations = getAllRegistrations()
  const regIndex = registrations.findIndex((r) => r.id === registrationId)
  if (regIndex === -1) {
    return { ok: false, error: "Registration not found." }
  }

  const reg = registrations[regIndex]!
  if (reg.status === "APPROVED") {
    return { ok: false, error: "This registration has already been approved." }
  }

  const generatedId = generateNextPlayerId()
  const slug = reg.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || `player-${generatedId.toLowerCase()}`

  // Ensure unique slug
  const allPlayers = getAllOfficialPlayers()
  let finalSlug = slug
  let counter = 2
  while (allPlayers.some((p) => p.slug === finalSlug)) {
    finalSlug = `${slug}-${counter}`
    counter += 1
  }

  // Create permanent player record
  const newPlayer: PlayerRecord = {
    playerId: generatedId,
    slug: finalSlug,
    name: reg.fullName,
    contactNumber: reg.contactNumber,
    team: "Free Agent",
    teamShort: "FA",
    teamColor: "#64748b",
    role: reg.playingRole,
    battingStyle: "Right hand bat",
    bowlingStyle: reg.playingRole === "BOWLER" ? "Right arm medium" : "Does not bowl",
    age: 24,
    bio: reg.displayName || `Registered player. Permanent Player ID: ${generatedId}.`,
    photoUrl: reg.photoUrl,
    stats: {
      tournamentsCount: 0,
      matches: 0,
      innings: 0,
      runs: 0,
      highScore: "0",
      average: null,
      strikeRate: null,
      fifties: 0,
      hundreds: 0,
      fours: 0,
      sixes: 0,
      bowlingInnings: 0,
      overs: "0.0",
      runsConceded: 0,
      wickets: 0,
      bestFigures: "-",
      bowlingAverage: null,
      economy: null,
      bowlingStrikeRate: null,
      catches: 0,
      stumpings: 0,
      runOuts: 0,
      playerOfMatch: 0,
    },
    recent: [],
    tournamentHistory: [],
  }

  // Update registration record
  const updatedReg: PlayerRegistration = {
    ...reg,
    status: "APPROVED",
    assignedPlayerId: generatedId,
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewerName,
    reviewNotes: notes,
  }

  registrations[regIndex] = updatedReg
  writeRegistrationsToStorage(registrations)

  // Save new permanent player
  const extraPlayers = readExtraPlayersFromStorage()
  writeExtraPlayersToStorage([...extraPlayers, newPlayer])

  return { ok: true, player: newPlayer }
}

/**
 * Admin action: Reject a pending registration.
 */
export function rejectPlayerRegistration(
  registrationId: string,
  reviewerName = "Admin",
  reason?: string,
): { ok: boolean; error?: string } {
  const registrations = getAllRegistrations()
  const regIndex = registrations.findIndex((r) => r.id === registrationId)
  if (regIndex === -1) {
    return { ok: false, error: "Registration not found." }
  }

  registrations[regIndex] = {
    ...registrations[regIndex]!,
    status: "REJECTED",
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewerName,
    reviewNotes: reason || "Did not meet tournament registration requirements.",
  }

  writeRegistrationsToStorage(registrations)
  return { ok: true }
}

/**
 * Admin action: Edit registration details before or after approval.
 */
export function updatePlayerRegistration(
  registrationId: string,
  updates: Partial<Pick<PlayerRegistration, "fullName" | "contactNumber" | "playingRole" | "bio">>,
): { ok: boolean; error?: string } {
  const registrations = getAllRegistrations()
  const regIndex = registrations.findIndex((r) => r.id === registrationId)
  if (regIndex === -1) {
    return { ok: false, error: "Registration not found." }
  }

  registrations[regIndex] = {
    ...registrations[regIndex]!,
    ...updates,
  }

  writeRegistrationsToStorage(registrations)
  return { ok: true }
}

/**
 * Admin action: Delete a registration record.
 */
export function deletePlayerRegistration(registrationId: string): { ok: boolean } {
  const registrations = getAllRegistrations().filter((r) => r.id !== registrationId)
  writeRegistrationsToStorage(registrations)
  return { ok: true }
}

/**
 * Returns all official permanent approved players, combining base roster
 * with approved self-service registrations.
 */
export function getAllOfficialPlayers(): PlayerRecord[] {
  const extras = readExtraPlayersFromStorage()
  return [...initialPlayers, ...extras]
}
